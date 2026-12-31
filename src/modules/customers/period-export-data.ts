import "server-only";

import Decimal from "decimal.js";
import { businessDay, shiftBusinessDay } from "@/lib/core/business-time";
import type { createServerSupabase } from "@/lib/supabase/server";
import type { LedgerAdjustment, LedgerCharge, LedgerCustomer, LedgerLine, LedgerPayment } from "./period-export";

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;
type Page = PromiseLike<{ data: unknown; error: unknown }>;
type One<T> = T | T[] | null;
type Obligation = { id: string; customer_id: string; recorded_at: string; original_amount_vnd: string; opening_source_id: string | null; delivery_verification_id: string | null; service_verification_id: string | null };
type GoodsLine = { id: string; delivery_verification_id: string; billable_base_quantity: string; receivable_amount_vnd: string;
  delivery_lines: One<{ unit_price_vnd: string | null; conversion_numerator: string; conversion_denominator: string;
    sales_order_lines: One<{ line_number: number; material_name_snapshot: string; ordered_uom_id: string; sales_orders: One<{ order_number: string }> }> }> };
type ServiceLine = { id: string; billable_quantity: string; service_jobs: One<{ job_number: string; service_type: string; unit_label: string | null }> };

const PAGE = 1000;
const CHUNK = 80;
const PARALLEL = 6;
const one = <T,>(value: One<T>) => (Array.isArray(value) ? value[0] : value) ?? null;

/** Every row of a read, page by page: a statement with missing lines would be worse than no file, so any failure stops it. */
async function readAll<T>(page: (from: number, to: number) => Page): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error("PERIOD_EXPORT_READ_FAILED");
    const part = (data ?? []) as T[];
    rows.push(...part);
    if (part.length < PAGE) return rows;
  }
}

/** The same read for a long list of ids, a URL-sized handful at a time. */
async function readByIds<T>(ids: readonly (string | null)[], page: (ids: string[], from: number, to: number) => Page): Promise<T[]> {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  const chunks = Array.from({ length: Math.ceil(unique.length / CHUNK) }, (_, index) => unique.slice(index * CHUNK, (index + 1) * CHUNK));
  const rows: T[] = [];
  for (let index = 0; index < chunks.length; index += PARALLEL) {
    const parts = await Promise.all(chunks.slice(index, index + PARALLEL).map((chunk) => readAll<T>((from, to) => page(chunk, from, to))));
    rows.push(...parts.flat());
  }
  return rows;
}

/** Unit price only when it multiplies back to the amount; a rounded price would look like a mistake on paper. */
export function exactUnitPrice(amount: string, quantity: string) {
  const count = new Decimal(quantity);
  if (count.isZero()) return null;
  const price = new Decimal(amount).div(count);
  return price.isInteger() ? price.toFixed() : null;
}

/**
 * The customers' account up to the end of the period: every charge, change and payment (earlier ones make the opening
 * balance), with goods and services spelled out for the charges of the period. Read with the person's own session (RLS).
 */
export async function loadPeriodLedger(supabase: Supabase, branchId: string, input: { customerIds: string[]; from: string; to: string }) {
  const { customerIds, from, to } = input;
  const picked = customerIds.length > 0;
  const before = `${shiftBusinessDay(to, 1)}T00:00:00+07:00`;
  const forCustomers = <T,>(page: (ids: string[] | null, from: number, to: number) => Page) =>
    picked ? readByIds<T>(customerIds, (ids, start, end) => page(ids, start, end)) : readAll<T>((start, end) => page(null, start, end));

  const [customerRows, obligations, adjustmentRows, paymentRows] = await Promise.all([
    forCustomers<{ id: string; code: string; display_name: string; phone: string | null }>((ids, start, end) => {
      const request = supabase.from("customers").select("id, code, display_name, phone").eq("branch_id", branchId);
      return (ids ? request.in("id", ids) : request).order("id").range(start, end);
    }),
    forCustomers<Obligation>((ids, start, end) => {
      const request = supabase.from("receivable_obligations")
        .select("id, customer_id, recorded_at, original_amount_vnd::text, opening_source_id, delivery_verification_id, service_verification_id").eq("branch_id", branchId).lt("recorded_at", before);
      return (ids ? request.in("customer_id", ids) : request).order("id").range(start, end);
    }),
    // Few rows, and each belongs to a charge read above; those of other customers are dropped when the statements are built.
    readAll<{ obligation_id: string; amount_delta_vnd: string; adjustment_kind: string; recorded_at: string }>((start, end) =>
      supabase.from("receivable_adjustments").select("id, obligation_id, amount_delta_vnd::text, adjustment_kind, recorded_at").lt("recorded_at", before).order("id").range(start, end)),
    forCustomers<{ id: string; customer_id: string; direction: "RECEIPT" | "DISBURSEMENT"; amount_vnd: string; effective_at: string; reversal_of_payment_id: string | null }>((ids, start, end) => {
      const request = supabase.from("payments").select("id, customer_id, direction, amount_vnd::text, effective_at, reversal_of_payment_id").eq("branch_id", branchId).lt("effective_at", before);
      return (ids ? request.in("customer_id", ids) : request.not("customer_id", "is", null)).order("id").range(start, end);
    }),
  ]);

  const current = obligations.filter((row) => businessDay(row.recorded_at) >= from);
  const [goodsRows, serviceRows, unitRows] = await Promise.all([
    readByIds<GoodsLine>(current.map((row) => row.delivery_verification_id), (ids, start, end) => supabase.from("delivery_verification_lines")
      .select("id, delivery_verification_id, billable_base_quantity::text, receivable_amount_vnd::text, delivery_lines(unit_price_vnd::text, conversion_numerator::text, conversion_denominator::text, sales_order_lines(line_number, material_name_snapshot, ordered_uom_id, sales_orders(order_number)))")
      .in("delivery_verification_id", ids).order("id").range(start, end)),
    readByIds<ServiceLine>(current.map((row) => row.service_verification_id), (ids, start, end) => supabase.from("service_verifications")
      .select("id, billable_quantity::text, service_jobs(job_number, service_type, unit_label)").in("id", ids).order("id").range(start, end)),
    current.length ? readAll<{ id: string; symbol: string }>((start, end) => supabase.from("units_of_measure").select("id, symbol").order("id").range(start, end)) : Promise.resolve([]),
  ]);
  const units = new Map(unitRows.map((row) => [row.id, row.symbol]));
  const services = new Map(serviceRows.map((row) => [row.id, row]));
  const goods = new Map<string, GoodsLine[]>();
  for (const row of goodsRows) goods.set(row.delivery_verification_id, [...(goods.get(row.delivery_verification_id) ?? []), row]);

  const detail = (row: Obligation): { document: string | null; lines: LedgerLine[] } => {
    const plain = (name: string): LedgerLine[] => [{ name, unit: null, quantity: null, unitPrice: null, amount: row.original_amount_vnd }];
    if (row.opening_source_id) return { document: null, lines: plain("Nợ cũ chuyển sang") };
    if (row.service_verification_id) {
      const service = services.get(row.service_verification_id);
      const job = service ? one(service.service_jobs) : null;
      const quantity = service && !new Decimal(service.billable_quantity).isZero() ? new Decimal(service.billable_quantity).toFixed() : null;
      return { document: job?.job_number ?? null, lines: [{ name: job?.service_type ?? "Dịch vụ", unit: job?.unit_label ?? null, quantity,
        unitPrice: quantity ? exactUnitPrice(row.original_amount_vnd, quantity) : null, amount: row.original_amount_vnd }] };
    }
    let document: string | null = null;
    const lines = (goods.get(row.delivery_verification_id ?? "") ?? []).map((item) => {
      const delivery = one(item.delivery_lines);
      const order = delivery ? one(delivery.sales_order_lines) : null;
      document ??= (order ? one(order.sales_orders)?.order_number : null) ?? null;
      const quantity = order && delivery ? new Decimal(item.billable_base_quantity).mul(delivery.conversion_denominator).div(delivery.conversion_numerator).toDecimalPlaces(6).toFixed() : null;
      return { position: order?.line_number ?? 0, empty: new Decimal(item.billable_base_quantity).isZero() && item.receivable_amount_vnd === "0",
        line: { name: order?.material_name_snapshot ?? "Hàng đã giao", unit: order ? units.get(order.ordered_uom_id) ?? null : null, quantity,
          unitPrice: order && delivery ? delivery.unit_price_vnd : null, amount: item.receivable_amount_vnd } satisfies LedgerLine };
    }).filter((item) => !item.empty).sort((a, b) => a.position - b.position).map((item) => item.line);
    // Lines this person may not read: one plain line with the right amount, never a statement that does not add up.
    const total = lines.reduce((sum, item) => sum + BigInt(item.amount), 0n);
    return { document, lines: total === BigInt(row.original_amount_vnd) ? lines : plain("Hàng đã giao") };
  };

  const customers: LedgerCustomer[] = customerRows.map((row) => ({ id: row.id, code: row.code, name: row.display_name, phone: row.phone }));
  const charges: LedgerCharge[] = obligations.map((row) => {
    const inPeriod = businessDay(row.recorded_at) >= from;
    const { document, lines } = inPeriod ? detail(row) : { document: null, lines: null };
    return { id: row.id, customerId: row.customer_id, at: row.recorded_at, amount: row.original_amount_vnd, document, lines };
  });
  const adjustments: LedgerAdjustment[] = adjustmentRows.map((row) => ({ chargeId: row.obligation_id, at: row.recorded_at, amount: row.amount_delta_vnd, kind: row.adjustment_kind }));
  const payments: LedgerPayment[] = paymentRows.map((row) => ({ id: row.id, customerId: row.customer_id, at: row.effective_at, direction: row.direction, amount: row.amount_vnd, reversalOf: row.reversal_of_payment_id }));
  return { customers, charges, adjustments, payments };
}
