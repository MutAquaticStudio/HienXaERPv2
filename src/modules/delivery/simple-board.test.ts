import { describe, expect, it } from "vitest";
import { deliveryStatus, deliveryTab, goodsByDelivery } from "./simple-board";

const names = new Map([["e1", "anh Tuấn"]]);
const row = (execution_state: string, extra: Partial<{ result_kind: string | null; external_carrier_name: string | null; employee_id: string | null }> = {}) =>
  ({ execution_state, result_kind: null, external_carrier_name: null, employee_id: null, ...extra });

describe("Giao hàng gọn", () => {
  it("falls back to the first tab", () => {
    expect(deliveryTab("dang")).toBe("dang");
    expect(deliveryTab("x")).toBe("cho");
    expect(deliveryTab(undefined)).toBe("cho");
  });

  it("says where each delivery stands and flags what the office checks", () => {
    expect(deliveryStatus(row("PLANNED"), names).text).toBe("Chưa giao cho ai");
    expect(deliveryStatus(row("ASSIGNED", { employee_id: "e1" }), names).text).toBe("Đã giao cho anh Tuấn — chờ lấy hàng lên xe");
    expect(deliveryStatus(row("DISPATCHED", { external_carrier_name: "Khách tự lấy" }), names).text).toBe("Khách tự lấy đang giao");
    expect(deliveryStatus(row("RESULT_SUBMITTED", { result_kind: "PARTIAL" }), names)).toEqual({ text: "Tài xế báo thiếu / hỏng — cần kiểm tra", tone: "warning", check: true });
    expect(deliveryStatus(row("VERIFIED", { result_kind: "FULL" }), names).text).toBe("Đã giao, nợ đã tự ghi cho khách");
    expect(deliveryStatus(row("VERIFIED", { result_kind: "FAILED" }), names).text).toBe("Không giao được, hàng đã về kho");
  });

  it("summarises the goods of each delivery", () => {
    const line = (delivery_id: string, name: string) => ({ delivery_id, material_name_snapshot: name, planned_base_quantity: "2.5", base_uom_symbol: "m3" });
    const goods = goodsByDelivery([line("d1", "Cát"), line("d1", "Đá"), line("d1", "Sỏi"), line("d1", "Gạch"), line("d2", "Cát")]);
    expect(goods.get("d1")).toBe("Cát 2,5 m3, Đá 2,5 m3, Sỏi 2,5 m3 +1");
    expect(goods.get("d2")).toBe("Cát 2,5 m3");
  });
});
