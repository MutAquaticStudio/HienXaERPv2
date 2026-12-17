import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { loadTodayFacts, todayItems } from "./today";

describe("Cần xử lý hôm nay (D56)", () => {
  it("lists what needs doing, most urgent first, and leaves out what is done or not visible", () => {
    const items = todayItems({
      waitingDeliveries: { count: 7, earliestAt: "2026-11-04T04:52:00Z", late: 1, declined: 1 },
      bankReview: { count: 1, latestAmountVnd: "10500000", latestAt: "2026-11-02T03:00:00Z" },
      portalOrders: { count: 1, firstNumber: "SO-2026-000080", firstCustomer: "An Phát" },
      openShifts: { count: 1, firstName: "Thợ 01", firstDay: "2026-11-02" },
      draftPurchases: { count: 0, supplier: null },
      unreconciled: null,
    });
    expect(items.map((item) => item.key)).toEqual(["deliveries", "shifts", "bank", "portal"]);
    expect(items[0]).toMatchObject({ count: 7, href: "/admin/dispatch", action: "Phân giao", tone: "warning", detail: "Sớm nhất 11:52 · 1 phiếu trễ hẹn · 1 phiếu thợ từ chối" });
    expect(items[1].detail).toBe("Thợ 01 · vào ca ngày 02/11/2026");
    expect(items[2].detail).toBe("+10.500.000 ₫ · 02/11/2026");
    expect(todayItems({})).toEqual([]);
  });

  it("puts deliveries reported short or damaged first, for the office to check (giao diện gọn)", () => {
    const items = todayItems({ waitingDeliveries: { count: 1, earliestAt: null, late: 0, declined: 0 },
      deliveriesToCheck: { count: 2, firstNumber: "GH-0012", firstCustomer: "An Phát" } });
    expect(items.map((item) => item.key)).toEqual(["delivery-check", "deliveries"]);
    expect(items[0]).toMatchObject({ count: 2, title: "Phiếu giao báo thiếu / hỏng cần kiểm tra", detail: "GH-0012 · An Phát",
      href: "/admin/deliveries?state=RESULT_SUBMITTED", action: "Kiểm tra", tone: "warning" });
  });

  it("reads nothing the user may not see", async () => {
    const supabase = { rpc: vi.fn(), from: vi.fn() };
    const facts = await loadTodayFacts(supabase as never, "b1", new Set(["dashboard.read"]), new Date("2026-11-04T02:00:00Z"));
    expect(supabase.rpc).not.toHaveBeenCalled();
    expect(supabase.from).not.toHaveBeenCalled();
    expect(todayItems(facts)).toEqual([]);
  });

  it("counts overdue customers once each, from open receivables past their due date (M3)", async () => {
    const chain = { select: vi.fn(), eq: vi.fn(), gt: vi.fn(), lt: vi.fn(), order: vi.fn(), limit: vi.fn() };
    for (const key of ["select", "eq", "gt", "lt", "order"] as const) chain[key].mockReturnValue(chain);
    chain.limit.mockResolvedValue({ error: null, data: [
      { customer_id: "c1", customer_name: "Anh Ba", due_date: "2026-11-01", outstanding_amount_vnd: "1000000" },
      { customer_id: "c1", customer_name: "Anh Ba", due_date: "2026-11-20", outstanding_amount_vnd: "250000" },
      { customer_id: "c2", customer_name: "Chị Tư", due_date: "2026-12-01", outstanding_amount_vnd: "500000" },
    ] });
    const supabase = { rpc: vi.fn(), from: vi.fn(() => chain) };
    const facts = await loadTodayFacts(supabase as never, "b1", new Set(["finance.ar.read"]), new Date("2026-12-17T02:00:00Z"));
    expect(supabase.from).toHaveBeenCalledWith("receivable_read");
    expect(chain.lt).toHaveBeenCalledWith("due_date", "2026-12-17");
    expect(facts.overdueDebts).toEqual({ count: 2, overdueVnd: "1750000", firstCustomer: "Anh Ba" });
    expect(todayItems(facts)).toEqual([{ key: "overdue", count: 2, title: "Khách quá hạn nợ", detail: "Anh Ba · Tổng quá hạn 1.750.000 ₫",
      href: "/admin/debts?loc=qua-han", action: "Nhắc nợ", tone: "warning" }]);
  });
});
