import { describe, expect, it } from "vitest";
import { sumTodayOrders, sumTodayReceipts } from "./home-numbers";

describe("số của màn Hôm nay", () => {
  it("cộng đơn đã xác nhận, bỏ đơn hủy và nháp", () => {
    expect(sumTodayOrders([
      { total_vnd: "1200000", commercial_state: "CONFIRMED" },
      { total_vnd: "300000", commercial_state: "CLOSED" },
      { total_vnd: "999", commercial_state: "CANCELLED" },
      { total_vnd: "5", commercial_state: "DRAFT" },
    ])).toBe(1_500_000n);
  });

  it("cộng phiếu thu, bỏ phiếu đã hủy và phiếu hủy", () => {
    expect(sumTodayReceipts([
      { id: "a", amount_vnd: "500000", reversal_of_payment_id: null },
      { id: "b", amount_vnd: "200000", reversal_of_payment_id: null },
      { id: "c", amount_vnd: "200000", reversal_of_payment_id: "b" },
    ])).toBe(500_000n);
    expect(sumTodayReceipts([])).toBe(0n);
  });
});
