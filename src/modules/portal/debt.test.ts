import { describe, expect, it } from "vitest";
import { debtBuckets, debtGoods, debtHeadline, debtOrderLine, dueStatus } from "./debt";

describe("customer debt summary (concept Khách · Công nợ)", () => {
  it("labels due dates: overdue N days, N days left, the date, not set", () => {
    expect(dueStatus("2026-10-21", "2026-10-30")).toEqual({ tone: "overdue", label: "Quá hạn 9 ngày · hạn 21/10" });
    expect(dueStatus("2026-11-02", "2026-10-30")).toEqual({ tone: "soon", label: "Còn 3 ngày · hạn 02/11" });
    expect(dueStatus("2026-10-30", "2026-10-30").label).toBe("Đến hạn hôm nay · hạn 30/10");
    expect(dueStatus("2026-11-27", "2026-10-30")).toEqual({ tone: "later", label: "Hạn 27/11" });
    expect(dueStatus(null, "2026-10-30").tone).toBe("later");
  });

  it("splits the outstanding into in time / soon / overdue for the bar", () => {
    const buckets = debtBuckets([
      { due_date: "2026-10-21", outstanding_amount_vnd: "12000000" },
      { due_date: "2026-11-02", outstanding_amount_vnd: "18200000" },
      { due_date: "2026-11-27", outstanding_amount_vnd: "15100000" },
    ], "2026-10-30");
    expect(buckets.total).toBe("45300000");
    expect(buckets.overdue).toEqual({ amount: "12000000", percent: 26.4 });
    expect(buckets.soon.amount).toBe("18200000");
    expect(buckets.later.amount).toBe("15100000");
    expect(debtBuckets([], "2026-10-30").overdue.percent).toBe(0);
  });
});

describe("công nợ dễ hiểu (cổng khách gọn)", () => {
  const money = (value: string) => `${value} đ`;
  const today = "2026-12-14";
  it("answers first: owed, overdue or what to pay next", () => {
    expect(debtHeadline([], "0", today, money)).toEqual({ tone: "clear", title: "Anh/chị không còn nợ", detail: "Cảm ơn anh/chị đã thanh toán đủ." });
    expect(debtHeadline([{ due_date: "2026-12-10", outstanding_amount_vnd: "300" }, { due_date: "2026-12-30", outstanding_amount_vnd: "700" }], "1000", today, money))
      .toEqual({ tone: "overdue", title: "Anh/chị đang nợ 1000 đ", detail: "Trong đó 300 đ đã quá hạn — anh/chị trả sớm giúp cửa hàng nhé." });
    expect(debtHeadline([{ due_date: "2026-12-30", outstanding_amount_vnd: "700" }, { due_date: "2026-12-18", outstanding_amount_vnd: "200" },
      { due_date: "2026-12-18", outstanding_amount_vnd: "100" }], "1000", today, money))
      .toMatchObject({ tone: "soon", detail: "Cần trả 300 đ trước ngày 18/12." });
    expect(debtHeadline([{ due_date: today, outstanding_amount_vnd: "500" }], "500", today, money)).toMatchObject({ detail: "Cần trả 500 đ hôm nay." });
    expect(debtHeadline([{ due_date: null, outstanding_amount_vnd: "500" }], "500", today, money)).toMatchObject({ tone: "later", detail: "Cửa hàng chưa chốt hạn trả." });
  });
  it("says what a debt is for, from its order", () => {
    const orders = [{ number: "DH-1", ordered_at: "2026-12-12T03:00:00Z", lines: [
      { material_name: "Cát vàng", quantity: "2", uom_symbol: "khối" }, { material_name: "Xi măng", quantity: "20", uom_symbol: "bao" },
      { material_name: "Gạch", quantity: "1000", uom_symbol: "viên" }] }];
    expect(debtGoods("DH-1", orders, (value) => value)).toBe("2 khối Cát vàng · 20 bao Xi măng · và 1 món khác");
    expect(debtOrderLine("DH-1", orders)).toBe("Đơn DH-1 · đặt 12/12");
    expect(debtGoods("Số dư đầu kỳ", orders, (value) => value)).toBeUndefined();
    expect(debtOrderLine("Số dư đầu kỳ", orders)).toBe("Số dư đầu kỳ");
  });
});
