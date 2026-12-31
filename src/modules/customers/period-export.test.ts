import { expect, it } from "vitest";
import { buildStatements, exportPeriodPresets, exportPeriodProblem, groupByDay, type LedgerAdjustment, type LedgerCharge, type LedgerPayment } from "./period-export";

const customers = [{ id: "c1", code: "KH001", name: "Anh Tư", phone: "0909" }, { id: "c2", code: "KH002", name: "Chị Ba", phone: null }];
const at = (day: string, hour = "09:05") => `${day}T${hour}:00+07:00`;
const goods = (id: string, customerId: string, day: string, amount: string, name = "Cát đen"): LedgerCharge =>
  ({ id, customerId, at: at(day), amount, document: `SO-${id}`, lines: [{ name, unit: "Xe", quantity: "1", unitPrice: amount, amount }] });
const receipt = (id: string, customerId: string, day: string, amount: string, reversalOf: string | null = null, direction: LedgerPayment["direction"] = "RECEIPT"): LedgerPayment =>
  ({ id, customerId, at: at(day, "15:00"), direction, amount, reversalOf });
const build = (input: { charges?: LedgerCharge[]; adjustments?: LedgerAdjustment[]; payments?: LedgerPayment[]; picked?: boolean; from?: string; to?: string }) =>
  buildStatements({ customers, charges: input.charges ?? [], adjustments: input.adjustments ?? [], payments: input.payments ?? [], picked: input.picked ?? false, from: input.from ?? "2026-12-01", to: input.to ?? "2026-12-31" });

it("opens with what was owed before the period and closes with opening + charged − paid", () => {
  const [statement, ...others] = build({
    charges: [{ id: "old", customerId: "c1", at: at("2026-11-20"), amount: "5000000", document: null, lines: null }, goods("a", "c1", "2026-12-02", "800000"), goods("b", "c1", "2026-12-05", "350000")],
    payments: [receipt("p0", "c1", "2026-11-25", "1000000"), receipt("p1", "c1", "2026-12-05", "4500000")],
  });
  expect(others).toEqual([]);
  expect(statement).toMatchObject({ opening: 4000000n, charged: 1150000n, paid: 4500000n, closing: 650000n, lastPaymentDay: "2026-12-05" });
  expect(statement.rows.map((row) => [row.day, row.label, row.amount, row.paid])).toEqual([
    ["2026-12-02", "Cát đen", "800000", null], ["2026-12-05", "Cát đen", "350000", null], ["2026-12-05", "Thanh toán công nợ", null, "4500000"],
  ]);
});

it("shows money paid ahead as a balance below zero", () => {
  const [statement] = build({ charges: [goods("a", "c1", "2026-12-02", "800000")], payments: [receipt("p", "c1", "2026-12-01", "2000000")] });
  expect(statement.closing).toBe(-1200000n);
});

it("leaves off an order cancelled in full inside the period, and keeps a price correction as its own line", () => {
  const [statement] = build({
    charges: [goods("gone", "c1", "2026-12-15", "1600000"), goods("kept", "c1", "2026-12-16", "450000", "Sắt 14")],
    adjustments: [{ chargeId: "gone", at: at("2026-12-17"), amount: "-1600000", kind: "OTHER" }, { chargeId: "gone", at: at("2026-12-29"), amount: "1600000", kind: "OTHER" },
      { chargeId: "gone", at: at("2026-12-29", "09:06"), amount: "-1600000", kind: "RETURN" }, { chargeId: "kept", at: at("2026-12-20"), amount: "-70000", kind: "PRICE" }],
  });
  expect(statement.rows.map((row) => [row.day, row.label, row.amount])).toEqual([["2026-12-16", "Sắt 14", "450000"], ["2026-12-20", "Điều chỉnh giá (hàng ngày 16/12/2026)", "-70000"]]);
  expect(statement).toMatchObject({ charged: 380000n, closing: 380000n });
});

it("counts a cancellation made in the period against a charge from before it", () => {
  const [statement] = build({ charges: [{ id: "old", customerId: "c1", at: at("2026-11-28"), amount: "900000", document: null, lines: null }],
    adjustments: [{ chargeId: "old", at: at("2026-11-29"), amount: "-100000", kind: "PRICE" }, { chargeId: "old", at: at("2026-12-03"), amount: "-800000", kind: "RETURN" }] });
  expect(statement).toMatchObject({ opening: 800000n, charged: -800000n, closing: 0n });
  expect(statement.rows[0]).toMatchObject({ day: "2026-12-03", label: "Hàng trả lại (hàng ngày 28/11/2026)", amount: "-800000" });
});

it("drops a receipt entered and cancelled inside the period, and shows a cancellation of an earlier receipt", () => {
  const [statement] = build({ picked: true, payments: [receipt("p1", "c1", "2026-12-08", "500000"), receipt("r1", "c1", "2026-12-09", "500000", "p1", "DISBURSEMENT"),
    receipt("p0", "c1", "2026-11-30", "300000"), receipt("r0", "c1", "2026-12-02", "300000", "p0", "DISBURSEMENT")] });
  expect(statement.rows.map((row) => [row.label, row.paid])).toEqual([["Hủy phiếu thu ngày 30/11/2026", "-300000"]]);
  expect(statement).toMatchObject({ opening: -300000n, paid: -300000n, closing: 0n, lastPaymentDay: null });
});

it("lists only customers with something in the period unless they were chosen, and ignores what comes after the period", () => {
  const charges = [goods("a", "c2", "2026-12-02", "800000"), goods("late", "c1", "2027-01-02", "100000")];
  expect(build({ charges }).map((statement) => statement.customer.code)).toEqual(["KH002"]);
  const picked = build({ charges, picked: true });
  expect(picked.map((statement) => [statement.customer.code, statement.rows.length, statement.closing])).toEqual([["KH001", 0, 0n], ["KH002", 1, 800000n]]);
});

it("keeps the lines of a day together and in order", () => {
  const [statement] = build({ charges: [goods("b", "c1", "2026-12-05", "350000", "Gạch đặc"), goods("a", "c1", "2026-12-02", "800000")], payments: [receipt("p", "c1", "2026-12-02", "100000")] });
  expect(groupByDay(statement.rows).map((group) => [group.day, group.rows.map((row) => row.label)])).toEqual([["2026-12-02", ["Cát đen", "Thanh toán công nợ"]], ["2026-12-05", ["Gạch đặc"]]]);
});

it("explains a period that cannot be exported and offers ready-made periods", () => {
  expect(exportPeriodProblem("2026-12-01", "2026-12-31")).toBeNull();
  expect(exportPeriodProblem("", "2026-12-31")).toBe("Chọn đủ Từ ngày và Đến ngày.");
  expect(exportPeriodProblem("2026-12-31", "2026-12-01")).toBe("Từ ngày phải trước hoặc bằng Đến ngày.");
  expect(exportPeriodProblem("2025-12-30", "2026-12-31")).toContain("tối đa 1 năm");
  expect(exportPeriodPresets("2026-12-31")).toEqual([
    { label: "Hôm nay", from: "2026-12-31", to: "2026-12-31" }, { label: "Tuần này", from: "2026-12-28", to: "2026-12-31" },
    { label: "Tháng này", from: "2026-12-01", to: "2026-12-31" }, { label: "Tháng trước", from: "2026-11-01", to: "2026-11-30" },
  ]);
});
