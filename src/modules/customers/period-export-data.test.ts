// @vitest-environment node
import { expect, it, vi } from "vitest";
import { buildStatements } from "./period-export";
import { exactUnitPrice, loadPeriodLedger } from "./period-export-data";

vi.mock("server-only", () => ({}));

type Row = Record<string, unknown>;
/** The few PostgREST filters the loader uses, over rows in memory. Embedded rows are given already nested. */
function fakeSupabase(tables: Record<string, Row[]>, options: { failing?: string; reads?: string[] } = {}) {
  return { from(table: string) {
    let rows = [...(tables[table] ?? [])];
    const query = {
      select() { options.reads?.push(table); return query; },
      eq(column: string, value: unknown) { rows = rows.filter((row) => row[column] === value); return query; },
      lt(column: string, value: string) { rows = rows.filter((row) => Date.parse(String(row[column])) < Date.parse(value)); return query; },
      in(column: string, values: unknown[]) { rows = rows.filter((row) => values.includes(row[column])); return query; },
      not(column: string) { rows = rows.filter((row) => row[column] != null); return query; },
      order(column: string) { rows.sort((a, b) => String(a[column]).localeCompare(String(b[column]))); return query; },
      range(from: number, to: number) { return Promise.resolve(table === options.failing ? { data: null, error: { message: "boom" } } : { data: rows.slice(from, to + 1), error: null }); },
    };
    return query;
  } } as unknown as Parameters<typeof loadPeriodLedger>[0];
}

const branch = "b1";
const charge = (id: string, customer: string, at: string, amount: string, source: Partial<Row> = {}): Row =>
  ({ id, branch_id: branch, customer_id: customer, recorded_at: at, original_amount_vnd: amount, opening_source_id: null, delivery_verification_id: null, service_verification_id: null, ...source });
const goodsLine = (id: string, verification: string, quantity: string, amount: string, line: { price: string | null; numerator?: string; denominator?: string; position?: number; name: string; unit: string; order?: string }): Row =>
  ({ id, delivery_verification_id: verification, billable_base_quantity: quantity, receivable_amount_vnd: amount, delivery_lines: { unit_price_vnd: line.price, conversion_numerator: line.numerator ?? "1.000000",
    conversion_denominator: line.denominator ?? "1.000000", sales_order_lines: { line_number: line.position ?? 1, material_name_snapshot: line.name, ordered_uom_id: line.unit, sales_orders: { order_number: line.order ?? "SO-2026-000010" } } } });
const tables = (): Record<string, Row[]> => ({
  customers: [{ id: "c1", branch_id: branch, code: "KH001", display_name: "Anh Tư", phone: "0909" }, { id: "c2", branch_id: branch, code: "KH002", display_name: "Chị Ba", phone: null },
    { id: "c9", branch_id: "other", code: "KH900", display_name: "Chi nhánh khác", phone: null }],
  receivable_obligations: [
    charge("o-old", "c1", "2026-11-20T02:05:00+00:00", "5000000", { delivery_verification_id: "v-old" }),
    charge("o-goods", "c1", "2026-12-02T02:05:00+00:00", "2270000", { delivery_verification_id: "v1" }),
    charge("o-service", "c1", "2026-12-02T03:05:00+00:00", "440000", { service_verification_id: "s1" }),
    charge("o-opening", "c2", "2026-12-08T10:34:00+00:00", "200000", { opening_source_id: "src" }),
    charge("o-hidden", "c2", "2026-12-09T02:05:00+00:00", "900000", { delivery_verification_id: "v-hidden" }),
    // 31/12 at 23:30 Việt Nam time is still inside December; 01/01 at 00:30 is not.
    charge("o-last", "c2", "2026-12-31T16:30:00+00:00", "100000", { delivery_verification_id: "v-last" }),
    charge("o-next", "c2", "2026-12-31T17:30:00+00:00", "777000", { delivery_verification_id: "v-next" }),
    { ...charge("o-other", "c9", "2026-12-03T02:05:00+00:00", "1"), branch_id: "other" },
  ],
  receivable_adjustments: [{ id: "a1", obligation_id: "o-goods", amount_delta_vnd: "-70000", adjustment_kind: "PRICE", recorded_at: "2026-12-05T04:00:00+00:00" },
    { id: "a2", obligation_id: "o-goods", amount_delta_vnd: "-1", adjustment_kind: "PRICE", recorded_at: "2027-01-02T04:00:00+00:00" }],
  payments: [{ id: "p1", branch_id: branch, customer_id: "c1", direction: "RECEIPT", amount_vnd: "3000000", effective_at: "2026-12-07T05:00:00+00:00", reversal_of_payment_id: null },
    { id: "p-supplier", branch_id: branch, customer_id: null, direction: "DISBURSEMENT", amount_vnd: "50000000", effective_at: "2026-12-07T05:00:00+00:00", reversal_of_payment_id: null }],
  delivery_verification_lines: [
    goodsLine("l2", "v1", "0.500000", "400000", { price: "400000", denominator: "2.000000", position: 2, name: "Cát đen", unit: "u-xe" }),
    goodsLine("l1", "v1", "20.000000", "1670000", { price: "83500", position: 1, name: "Xi măng Bút Sơn PC30", unit: "u-bao" }),
    goodsLine("l3", "v1", "8.000000", "200000", { price: "100000", numerator: "4.000000", position: 3, name: "Đá 1x2", unit: "u-oto" }),
    goodsLine("l0", "v1", "0.000000", "0", { price: "1700", position: 4, name: "Gạch đặc", unit: "u-bao" }),
    goodsLine("l9", "v-last", "1.000000", "100000", { price: "100000", name: "Cát vàng", unit: "u-xe", order: "SO-2026-000099" }),
    goodsLine("l-old", "v-old", "1.000000", "5000000", { price: "5000000", name: "Không đọc tới", unit: "u-xe" }),
  ],
  service_verifications: [{ id: "s1", billable_quantity: "2.000000", service_jobs: { job_number: "SRV-202612-000113", service_type: "Chạc", unit_label: "Xe cn nhỏ" } }],
  units_of_measure: [{ id: "u-bao", symbol: "Bao" }, { id: "u-xe", symbol: "Xe cn nhỏ" }, { id: "u-oto", symbol: "Ô tô" }],
});
const december = { customerIds: [], from: "2026-12-01", to: "2026-12-31" };

it("spells out goods in the unit the customer ordered, services, and debt carried over", async () => {
  const ledger = await loadPeriodLedger(fakeSupabase(tables()), branch, december);
  expect(ledger.customers.map((customer) => customer.code)).toEqual(["KH001", "KH002"]);
  const byId = new Map(ledger.charges.map((item) => [item.id, item]));
  expect([...byId.keys()].sort()).toEqual(["o-goods", "o-hidden", "o-last", "o-old", "o-opening", "o-service"]);
  expect(byId.get("o-goods")).toMatchObject({ document: "SO-2026-000010", lines: [
    { name: "Xi măng Bút Sơn PC30", unit: "Bao", quantity: "20", unitPrice: "83500", amount: "1670000" },
    { name: "Cát đen", unit: "Xe cn nhỏ", quantity: "1", unitPrice: "400000", amount: "400000" },
    { name: "Đá 1x2", unit: "Ô tô", quantity: "2", unitPrice: "100000", amount: "200000" },
  ] });
  expect(byId.get("o-service")).toMatchObject({ document: "SRV-202612-000113", lines: [{ name: "Chạc", unit: "Xe cn nhỏ", quantity: "2", unitPrice: "220000", amount: "440000" }] });
  expect(byId.get("o-opening")).toMatchObject({ document: null, lines: [{ name: "Nợ cũ chuyển sang", quantity: null, amount: "200000" }] });
  // Lines the person may not read: one plain line with the right amount.
  expect(byId.get("o-hidden")?.lines).toEqual([{ name: "Hàng đã giao", unit: null, quantity: null, unitPrice: null, amount: "900000" }]);
  expect(byId.get("o-last")).toMatchObject({ document: "SO-2026-000099" });
  // Before the period: only the amount, for the opening balance.
  expect(byId.get("o-old")).toMatchObject({ amount: "5000000", lines: null });
  expect(ledger.adjustments).toEqual([{ chargeId: "o-goods", at: "2026-12-05T04:00:00+00:00", amount: "-70000", kind: "PRICE" }]);
  expect(ledger.payments).toEqual([{ id: "p1", customerId: "c1", at: "2026-12-07T05:00:00+00:00", direction: "RECEIPT", amount: "3000000", reversalOf: null }]);

  const [first, second] = buildStatements({ ...ledger, picked: false, from: december.from, to: december.to });
  expect(first).toMatchObject({ opening: 5000000n, charged: 2640000n, paid: 3000000n, closing: 4640000n });
  expect(second).toMatchObject({ opening: 0n, charged: 1200000n, paid: 0n, closing: 1200000n });
});

it("reads only the chosen customers, and no goods at all when the period has none", async () => {
  const reads: string[] = [];
  const ledger = await loadPeriodLedger(fakeSupabase(tables(), { reads }), branch, { customerIds: ["c2", "c9"], from: "2027-01-02", to: "2027-01-31" });
  expect(ledger.customers.map((customer) => customer.code)).toEqual(["KH002"]);
  expect(ledger.charges.map((item) => [item.id, item.lines])).toEqual([["o-hidden", null], ["o-last", null], ["o-next", null], ["o-opening", null]]);
  expect(ledger.payments).toEqual([]);
  expect(reads.sort()).toEqual(["customers", "payments", "receivable_adjustments", "receivable_obligations"]);
});

it("stops rather than hand over a statement with something missing", async () => {
  await expect(loadPeriodLedger(fakeSupabase(tables(), { failing: "payments" }), branch, december)).rejects.toThrow("PERIOD_EXPORT_READ_FAILED");
  await expect(loadPeriodLedger(fakeSupabase(tables(), { failing: "delivery_verification_lines" }), branch, december)).rejects.toThrow("PERIOD_EXPORT_READ_FAILED");
});

it("prints a unit price only when it multiplies back to the amount", () => {
  expect(exactUnitPrice("440000", "2")).toBe("220000");
  expect(exactUnitPrice("100000", "3")).toBeNull();
  expect(exactUnitPrice("100000", "0")).toBeNull();
});
