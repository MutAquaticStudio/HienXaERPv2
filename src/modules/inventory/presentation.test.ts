import { describe, expect, it } from "vitest";
import { inventoryMovementLabel } from "./presentation";

describe("inventoryMovementLabel", () => {
  it("names a cost correction in Vietnamese", () => {
    expect(inventoryMovementLabel("COST_CORRECTION")).toBe("Điều chỉnh giá vốn");
  });

  it("keeps the existing labels and a safe fallback", () => {
    expect(inventoryMovementLabel("PURCHASE_RECEIPT")).toBe("Nhận hàng NCC");
    expect(inventoryMovementLabel("KHONG_RO")).toBe("Phát sinh kho");
  });
});
