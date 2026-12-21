import { describe, expect, it } from "vitest";
import { deliveryStatus, deliveryTab, goodsByDelivery, lateness, lateNote, sortWaiting, vehicleName } from "./simple-board";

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
    expect(deliveryStatus(row("PLANNED"), names).text).toBe("Chưa phân người");
    expect(deliveryStatus(row("ASSIGNED", { employee_id: "e1" }), names).text).toBe("Đã phân cho anh Tuấn · chờ bốc hàng");
    expect(deliveryStatus(row("DISPATCHED", { external_carrier_name: "Khách tự lấy" }), names).text).toBe("Khách tự lấy đang giao");
    expect(deliveryStatus(row("RESULT_SUBMITTED", { result_kind: "PARTIAL" }), names)).toEqual({ text: "Tài xế báo thiếu / hỏng — cần kiểm tra", tone: "warning", check: true });
    expect(deliveryStatus(row("VERIFIED", { result_kind: "FULL" }), names).text).toBe("Đã giao, nợ đã tự ghi cho khách");
    expect(deliveryStatus(row("VERIFIED", { result_kind: "FAILED" }), names).text).toBe("Không giao được, hàng đã về kho");
  });

  it("flags late deliveries in days, or hours on the same day", () => {
    const now = new Date("2026-12-16T09:30:00+07:00");
    expect(lateness(null, now)).toBeNull();
    expect(lateness("2026-12-16T10:00:00+07:00", now)).toBeNull();
    expect(lateness("2026-12-16T06:00:00+07:00", now)?.text).toBe("Trễ 3 giờ");
    expect(lateness("2026-12-16T09:00:00+07:00", now)?.text).toBe("Trễ 1 giờ");
    expect(lateness("2026-12-15T23:00:00+07:00", now)?.text).toBe("Trễ 1 ngày");
    expect(lateness("2026-12-13T08:00:00+07:00", now)?.text).toBe("Trễ 3 ngày");
  });

  it("puts unassigned first, then the longest late, then the nearest appointment", () => {
    const d = (id: string, execution_state: string, scheduled_at: string | null) => ({ id, execution_state, scheduled_at });
    const sorted = sortWaiting([d("near", "ASSIGNED", "2026-12-18T08:00:00Z"), d("none", "ASSIGNED", null), d("late1", "ASSIGNED", "2026-12-15T08:00:00Z"),
      d("planned", "PLANNED", "2026-12-20T08:00:00Z"), d("late3", "ASSIGNED", "2026-12-13T08:00:00Z"), d("next", "ASSIGNED", "2026-12-17T08:00:00Z")]);
    expect(sorted.map((row) => row.id)).toEqual(["planned", "late3", "late1", "next", "near", "none"]);
  });

  it("summarises the goods of each delivery", () => {
    const line = (delivery_id: string, name: string) => ({ delivery_id, material_name_snapshot: name, planned_base_quantity: "2.5", base_uom_symbol: "m3" });
    const goods = goodsByDelivery([line("d1", "Cát"), line("d1", "Đá"), line("d1", "Sỏi"), line("d1", "Gạch"), line("d2", "Cát")]);
    expect(goods.get("d1")).toBe("Cát 2,5 m3, Đá 2,5 m3, Sỏi 2,5 m3 +1");
    expect(goods.get("d2")).toBe("Cát 2,5 m3");
  });
});

it("words a late note and a vehicle without repeating Xe", () => {
  expect(lateNote("Trễ 3 ngày", "Trường")).toBe("Phiếu đã trễ 3 ngày. Gọi Trường hỏi lại.");
  expect(vehicleName("Xe điện")).toBe("Xe điện");
  expect(vehicleName("xe cn to")).toBe("xe cn to");
  expect(vehicleName("29C-123.45")).toBe("Xe 29C-123.45");
});
