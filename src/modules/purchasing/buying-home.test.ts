import { describe, expect, it } from "vitest";
import { arrivalWord, groupPayablesBySupplier, ordersNeedingSupply, overdueSuppliers, purchaseArrival, sortWaiting, splitSupplierName, supplierDebtTotals } from "./buying-home";

const payable = (id: string, supplier: string, amount: string, due: string, state = "OPEN") =>
  ({ id, supplier_id: supplier, supplier_name: supplier === "s1" ? "Văn An" : "Thép Hòa Phát", source_label: "PO", due_date: due, outstanding_amount_vnd: amount, state });

it("adds each supplier's debt into one line, overdue first, with what falls due within a week", () => {
  const debts = groupPayablesBySupplier([
    payable("1", "s1", "1000000", "2026-12-20"),
    payable("2", "s1", "500000", "2026-12-30"),
    payable("3", "s2", "200000", "2026-12-01", "OVERDUE"),
  ], "2026-12-15");
  expect(debts.map((debt) => debt.supplierName)).toEqual(["Thép Hòa Phát", "Văn An"]);
  expect(debts[0]).toMatchObject({ totalVnd: 200000n, overdueVnd: 200000n, oldestOverdueDays: 14, dueSoonVnd: 0n, count: 1 });
  expect(debts[1]).toMatchObject({ totalVnd: 1500000n, overdueVnd: 0n, dueSoonVnd: 1000000n, nextDue: "2026-12-20", count: 2 });
  expect(supplierDebtTotals(debts)).toEqual({ totalVnd: 1700000n, overdueVnd: 200000n, dueSoonVnd: 1000000n });
});

it("lists confirmed orders still short of goods, in the unit the customer ordered, soonest first", () => {
  const line = (id: string, order: string, remaining: string) => ({ sales_order_line_id: id, sales_order_id: order, order_number: `DH-${order}`,
    material_name_snapshot: "Xi măng", ordered_quantity: "20", ordered_uom_id: "bao", required_base_quantity: "1000", remaining_base_quantity: remaining });
  const needs = ordersNeedingSupply([line("l1", "o1", "500"), line("l2", "o1", "0"), line("l3", "o2", "1000"), line("l4", "o3", "50")],
    new Map([["o1", { customerName: "Anh Hòa", requestedAt: "2026-12-16T01:00:00Z" }], ["o2", { customerName: "Chị Yên", requestedAt: "2026-12-15T01:00:00Z" }]]),
    (uom) => uom === "bao" ? "Bao" : "");
  expect(needs.map((need) => need.customerName)).toEqual(["Chị Yên", "Anh Hòa"]);
  expect(needs[1].lines).toEqual([{ lineId: "l1", name: "Xi măng", missing: "10", symbol: "Bao" }]);
});

it("says when a purchase arrives and puts late ones first", () => {
  expect(arrivalWord(null, "2026-12-15")).toBe("Chưa hẹn ngày");
  expect(arrivalWord("2026-12-15T03:00:00Z", "2026-12-15")).toBe("Về hôm nay");
  expect(arrivalWord("2026-12-16T03:00:00Z", "2026-12-15")).toBe("Về ngày mai");
  expect(arrivalWord("2026-12-12T03:00:00Z", "2026-12-15")).toBe("Trễ, hẹn 12/12");
  expect(arrivalWord("2026-12-20T03:00:00Z", "2026-12-15")).toBe("Hẹn 20/12");
  const row = (id: string, expected: string | null) => ({ id, purchase_order_number: id, supplier_name_snapshot: "", destination_type: "WAREHOUSE", destination_name_snapshot: "", state: "CONFIRMED", expected_at: expected });
  expect(sortWaiting([row("c", null), row("b", "2026-12-20"), row("a", "2026-12-10")]).map((item) => item.id)).toEqual(["a", "b", "c"]);
});

describe("màn rộng Mua hàng", () => {
  it("tách ghi chú trong ngoặc ở cuối tên nhà cung cấp, không đụng tên khác", () => {
    expect(splitSupplierName("Văn An (sắt, giao thẳng cho khách)")).toEqual({ main: "Văn An", note: "sắt, giao thẳng cho khách" });
    expect(splitSupplierName("Hải")).toEqual({ main: "Hải", note: null });
    expect(splitSupplierName("(chỉ ghi chú)")).toEqual({ main: "(chỉ ghi chú)", note: null });
    expect(splitSupplierName("Cty (A) Bình")).toEqual({ main: "Cty (A) Bình", note: null });
  });
  it("đếm nhà cung cấp quá hạn và lâu nhất bao nhiêu ngày; trạng thái đơn mua", () => {
    const debts = groupPayablesBySupplier([
      { id: "1", supplier_id: "s1", supplier_name: "A", source_label: "x", due_date: "2026-11-01", outstanding_amount_vnd: "100", state: "OVERDUE" },
      { id: "2", supplier_id: "s2", supplier_name: "B", source_label: "x", due_date: "2026-12-10", outstanding_amount_vnd: "100", state: "OVERDUE" },
      { id: "3", supplier_id: "s3", supplier_name: "C", source_label: "x", due_date: "2099-01-01", outstanding_amount_vnd: "100", state: "OPEN" },
    ], "2026-12-17");
    expect(overdueSuppliers(debts)).toEqual({ count: 2, oldestDays: 46 });
    expect(purchaseArrival("CLOSED").label).toBe("Đã về");
    expect(purchaseArrival("CONFIRMED").label).toBe("Chờ về");
    expect(purchaseArrival("DRAFT").label).toBe("Chờ về");
    expect(purchaseArrival("CANCELLED").label).toBe("Đã hủy");
  });
});
