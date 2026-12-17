import { describe, expect, it } from "vitest";
import { debtSort, debtTotals, filterDebts, groupDebtsByCustomer, matchesCustomer, overdueSince, payFilter, sortDebts, type OpenReceivable } from "./customer-debts";

const row = (id: string, customer: string, amount: string, due: string, state = "OPEN"): OpenReceivable => ({
  id, customer_id: customer, customer_name: customer === "c1" ? "Anh Hùng" : customer === "c2" ? "Chị Lan" : "Đức", site_name: null,
  source_label: "Phiếu giao", due_date: due, outstanding_amount_vnd: amount, state });

describe("công nợ theo khách", () => {
  it("gộp mỗi khách một dòng, khách quá hạn lâu nhất lên đầu", () => {
    const debts = groupDebtsByCustomer([
      row("1", "c1", "1000000", "2026-11-04", "OVERDUE"),
      row("2", "c1", "500000", "2026-12-20"),
      row("3", "c2", "9000000", "2026-12-30"),
      row("4", "c3", "200000", "2026-12-04", "OVERDUE"),
      row("5", "c3", "0", "2026-10-01", "OVERDUE"),
    ], "2026-12-14");
    expect(debts.map((debt) => [debt.customerName, debt.totalVnd, debt.overdueVnd, debt.oldestOverdueDays])).toEqual([
      ["Anh Hùng", 1_500_000n, 1_000_000n, 40],
      ["Đức", 200_000n, 200_000n, 10],
      ["Chị Lan", 9_000_000n, 0n, 0],
    ]);
    expect(debtTotals(debts)).toEqual({ totalVnd: 10_700_000n, overdueVnd: 1_200_000n, overdueCustomers: 2 });
  });

  it("tìm tên không cần gõ dấu", () => {
    expect(matchesCustomer("Anh Đức", "duc")).toBe(true);
    expect(matchesCustomer("Chị Lan", "HUNG")).toBe(false);
    expect(matchesCustomer("Chị Lan", " ")).toBe(true);
  });

  it("lọc màn Thu tiền: Quá hạn chỉ giữ khách quá hạn, Nợ nhiều nhất xếp theo tổng nợ", () => {
    const debts = groupDebtsByCustomer([
      row("1", "c1", "1000000", "2026-11-04", "OVERDUE"),
      row("2", "c1", "500000", "2026-11-20", "OVERDUE"),
      row("3", "c2", "9000000", "2026-12-30"),
      row("4", "c3", "200000", "2026-12-04", "OVERDUE"),
    ], "2026-12-14");
    expect(filterDebts(debts, "tat-ca", "").map((debt) => debt.customerName)).toEqual(["Anh Hùng", "Đức", "Chị Lan"]);
    expect(filterDebts(debts, "qua-han", "").map((debt) => debt.customerName)).toEqual(["Anh Hùng", "Đức"]);
    expect(filterDebts(debts, "no-nhieu", "").map((debt) => debt.customerName)).toEqual(["Chị Lan", "Anh Hùng", "Đức"]);
    expect(filterDebts(debts, "no-nhieu", "duc").map((debt) => debt.customerName)).toEqual(["Đức"]);
    expect(overdueSince(debts[0])).toBe("2026-11-04");
    expect(overdueSince(debts[2])).toBeNull();
    expect(payFilter("qua-han")).toBe("qua-han");
    expect(payFilter("x")).toBe("tat-ca");
  });
});

describe("xếp bảng Công nợ", () => {
  const debts = groupDebtsByCustomer([
    row("1", "c1", "1000000", "2026-11-04", "OVERDUE"),
    row("2", "c2", "9000000", "2026-12-30"),
    row("3", "c2", "100000", "2026-12-31"),
    row("4", "c3", "200000", "2026-12-04", "OVERDUE"),
  ], "2026-12-14");
  it("không chọn cột thì giữ cách xếp sẵn", () => {
    expect(sortDebts(debts, debtSort(undefined, undefined))).toBe(debts);
    expect(debtSort("x", "asc")).toBeNull();
  });
  it("xếp theo từng cột, tên mặc định tăng dần, số mặc định giảm dần", () => {
    const names = (sort: ReturnType<typeof debtSort>) => sortDebts(debts, sort).map((debt) => debt.customerName);
    expect(names(debtSort("no", undefined))).toEqual(["Chị Lan", "Anh Hùng", "Đức"]);
    expect(names(debtSort("no", "asc"))).toEqual(["Đức", "Anh Hùng", "Chị Lan"]);
    expect(names(debtSort("qua-han", undefined))).toEqual(["Anh Hùng", "Đức", "Chị Lan"]);
    expect(names(debtSort("lau-nhat", "asc"))).toEqual(["Chị Lan", "Đức", "Anh Hùng"]);
    expect(names(debtSort("khoan", undefined))[0]).toBe("Chị Lan");
    expect(names(debtSort("ten", undefined))).toEqual(["Anh Hùng", "Chị Lan", "Đức"]);
  });
});
