import { expect, it } from "vitest";
import { homeDeliveries, shortTime } from "./home-lists";

const now = new Date("2026-12-17T05:00:00Z"); // 12:00 giờ Việt Nam

it("shows the clock for today and the day for other days", () => {
  expect(shortTime("2026-12-17T07:30:00Z", now)).toBe("14:30");
  expect(shortTime("2026-12-15T01:00:00Z", now)).toBe("15/12 08:00");
});

it("names the carrier and flags late deliveries", () => {
  const names = new Map([["e1", "Đại"]]);
  const rows = homeDeliveries([
    { id: "a", customer_name_snapshot: "Anh Hòa", scheduled_at: "2026-12-15T01:00:00Z", employee_id: "e1", external_carrier_name: null },
    { id: "b", customer_name_snapshot: "Chị Lan", scheduled_at: "2026-12-17T07:30:00Z", employee_id: null, external_carrier_name: null },
    { id: "c", customer_name_snapshot: "Văn An", scheduled_at: null, employee_id: null, external_carrier_name: "NCC Văn An" },
  ], names, now, new Map([["a", "0912345678"]]));
  expect(rows[0]).toEqual({ id: "a", customer: "Anh Hòa", time: "15/12 08:00", carrier: "Đại", late: "Trễ 2 ngày", carrierPhone: "0912345678" });
  expect(rows[1].carrierPhone).toBeNull();
  expect(rows[1]).toMatchObject({ time: "14:30", carrier: "Chưa phân người", late: null });
  expect(rows[2]).toMatchObject({ time: "Chưa hẹn giờ", carrier: "NCC Văn An", late: null });
});
