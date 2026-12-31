import { businessDay, businessDaysBetween, isBusinessDay, shiftBusinessDay } from "@/lib/core/business-time";
import { dayText } from "@/modules/reports/export-table";

/**
 * Owner 31/12/2026: "Xuất Excel" ở Khách hàng — bảng đối chiếu công nợ theo mẫu in của cửa hàng: nợ đầu kỳ, hàng và dịch vụ
 * từng ngày, tiền đã trả, số dư cuối kỳ; của các khách đã chọn, không chọn ai thì mọi khách có phát sinh trong kỳ.
 */
export const PERIOD_EXPORT_MAX_DAYS = 366;
export const PERIOD_EXPORT_MAX_CUSTOMERS = 200;

/** Why a period cannot be exported, in words; null when it can. */
export function exportPeriodProblem(from: string, to: string) {
  if (!isBusinessDay(from) || !isBusinessDay(to)) return "Chọn đủ Từ ngày và Đến ngày.";
  if (from > to) return "Từ ngày phải trước hoặc bằng Đến ngày.";
  if (businessDaysBetween(from, to) >= PERIOD_EXPORT_MAX_DAYS) return "Mỗi lần xuất tối đa 1 năm. Chọn khoảng ngày ngắn hơn.";
  return null;
}

export function exportPeriodPresets(today = businessDay()) {
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const month = `${today.slice(0, 7)}-01`;
  const lastMonthEnd = shiftBusinessDay(month, -1);
  return [
    { label: "Hôm nay", from: today, to: today },
    { label: "Tuần này", from: shiftBusinessDay(today, -weekday), to: today },
    { label: "Tháng này", from: month, to: today },
    { label: "Tháng trước", from: `${lastMonthEnd.slice(0, 7)}-01`, to: lastMonthEnd },
  ];
}

export type LedgerCustomer = { id: string; code: string; name: string; phone: string | null };
export type LedgerLine = { name: string; unit: string | null; quantity: string | null; unitPrice: string | null; amount: string };
/** One delivery, service or carried-over debt charged to a customer. `lines` (they add up to `amount`) only for charges of the period. */
export type LedgerCharge = { id: string; customerId: string; at: string; amount: string; document: string | null; lines: LedgerLine[] | null };
/** A change to a charge after it was recorded: a price correction, goods returned, an order cancelled. */
export type LedgerAdjustment = { chargeId: string; at: string; amount: string; kind: string };
export type LedgerPayment = { id: string; customerId: string; at: string; direction: "RECEIPT" | "DISBURSEMENT"; amount: string; reversalOf: string | null };

export type StatementRow = { day: string; label: string; unit: string | null; quantity: string | null; unitPrice: string | null; amount: string | null; paid: string | null; document: string | null };
export type Statement = { customer: LedgerCustomer; opening: bigint; charged: bigint; paid: bigint; closing: bigint; lastPaymentDay: string | null; rows: StatementRow[] };

const ADJUSTMENT_LABEL: Record<string, string> = { PRICE: "Điều chỉnh giá", RETURN: "Hàng trả lại" };

/**
 * Each customer's statement for the period, as a plain running account: what was charged, minus what was paid. A balance
 * below zero is money the customer paid ahead. Money paid counts on the day it was paid, whichever order it was set against.
 * A charge cancelled in full inside the period, and a receipt cancelled inside the period, are left off: nothing happened.
 */
export function buildStatements(input: { customers: LedgerCustomer[]; charges: LedgerCharge[]; adjustments: LedgerAdjustment[]; payments: LedgerPayment[]; picked: boolean; from: string; to: string }): Statement[] {
  const { from, to } = input;
  const inPeriod = (day: string) => day >= from && day <= to;
  const charges = new Map(input.charges.map((row) => [row.id, { ...row, day: businessDay(row.at) }]));
  const payments = new Map(input.payments.map((row) => [row.id, { ...row, day: businessDay(row.at) }]));
  const reversed = new Map(input.payments.flatMap((row) => row.reversalOf ? [[row.reversalOf, businessDay(row.at)] as const] : []));

  type Entry = { at: string; order: number; row: StatementRow };
  const state = new Map(input.customers.map((customer) => [customer.id, { opening: 0n, entries: [] as Entry[], lastPaymentDay: null as string | null }]));

  const adjustmentsOf = new Map<string, { day: string; at: string; amount: bigint; kind: string }[]>();
  for (const row of input.adjustments) {
    const day = businessDay(row.at);
    if (!charges.has(row.chargeId) || day > to) continue;
    adjustmentsOf.set(row.chargeId, [...(adjustmentsOf.get(row.chargeId) ?? []), { day, at: row.at, amount: BigInt(row.amount), kind: row.kind }]);
  }

  for (const charge of charges.values()) {
    const target = state.get(charge.customerId);
    if (!target || charge.day > to) continue;
    const changes = adjustmentsOf.get(charge.id) ?? [];
    if (charge.day < from) target.opening += BigInt(charge.amount);
    else {
      // Cancelled in full within the period: neither the charge nor its cancellation is a line.
      if (changes.length && BigInt(charge.amount) + changes.reduce((sum, item) => sum + item.amount, 0n) === 0n) continue;
      const lines = charge.lines?.length ? charge.lines : [{ name: "Hàng đã giao", unit: null, quantity: null, unitPrice: null, amount: charge.amount }];
      lines.forEach((line, index) => target.entries.push({ at: charge.at, order: index, row: { day: charge.day, label: line.name, unit: line.unit, quantity: line.quantity, unitPrice: line.unitPrice, amount: line.amount, paid: null, document: charge.document } }));
    }
    const byDay = new Map<string, { at: string; amount: bigint; kinds: Set<string> }>();
    for (const change of changes) {
      if (change.day < from) { target.opening += change.amount; continue; }
      const group = byDay.get(change.day) ?? { at: change.at, amount: 0n, kinds: new Set<string>() };
      byDay.set(change.day, { at: group.at < change.at ? group.at : change.at, amount: group.amount + change.amount, kinds: group.kinds.add(change.kind) });
    }
    for (const [day, group] of byDay) {
      if (group.amount === 0n) continue;
      const kind = group.kinds.size === 1 ? ADJUSTMENT_LABEL[[...group.kinds][0]] : undefined;
      target.entries.push({ at: group.at, order: 1000, row: { day, label: `${kind ?? "Điều chỉnh"} (hàng ngày ${dayText(charge.day)})`, unit: null, quantity: null, unitPrice: null, amount: group.amount.toString(), paid: null, document: charge.document } });
    }
  }

  for (const payment of payments.values()) {
    const target = state.get(payment.customerId);
    if (!target || payment.day > to) continue;
    const signed = payment.direction === "RECEIPT" ? BigInt(payment.amount) : -BigInt(payment.amount);
    const original = payment.reversalOf ? payments.get(payment.reversalOf) : undefined;
    const reversedOn = reversed.get(payment.id);
    if (payment.direction === "RECEIPT" && !payment.reversalOf && !(reversedOn && reversedOn <= to) && (!target.lastPaymentDay || payment.day > target.lastPaymentDay)) target.lastPaymentDay = payment.day;
    if (payment.day < from) { target.opening -= signed; continue; }
    // A receipt entered and cancelled inside the period never counted.
    if ((reversedOn && inPeriod(reversedOn)) || (original && inPeriod(original.day))) continue;
    const label = payment.direction === "RECEIPT" ? (payment.reversalOf ? "Hủy phiếu hoàn tiền" : "Thanh toán công nợ")
      : payment.reversalOf ? `Hủy phiếu thu${original ? ` ngày ${dayText(original.day)}` : ""}` : "Hoàn tiền cho khách";
    target.entries.push({ at: payment.at, order: 2000, row: { day: payment.day, label, unit: null, quantity: null, unitPrice: null, amount: null, paid: signed.toString(), document: null } });
  }

  return input.customers.flatMap((customer): Statement[] => {
    const target = state.get(customer.id)!;
    if (!input.picked && !target.entries.length) return [];
    const rows = target.entries.sort((a, b) => a.row.day.localeCompare(b.row.day) || Date.parse(a.at) - Date.parse(b.at) || a.order - b.order).map((entry) => entry.row);
    const charged = rows.reduce((sum, row) => sum + BigInt(row.amount ?? "0"), 0n);
    const paid = rows.reduce((sum, row) => sum + BigInt(row.paid ?? "0"), 0n);
    return [{ customer, opening: target.opening, charged, paid, closing: target.opening + charged - paid, lastPaymentDay: target.lastPaymentDay, rows }];
  }).sort((a, b) => a.customer.name.localeCompare(b.customer.name, "vi", { numeric: true }) || a.customer.code.localeCompare(b.customer.code));
}

/** Rows of one business day after another, in order: the unit the Excel file boxes and totals. */
export function groupByDay<T extends { day: string }>(rows: readonly T[]) {
  const groups: { day: string; rows: T[] }[] = [];
  for (const row of rows) {
    const last = groups[groups.length - 1];
    if (last?.day === row.day) last.rows.push(row); else groups.push({ day: row.day, rows: [row] });
  }
  return groups;
}
