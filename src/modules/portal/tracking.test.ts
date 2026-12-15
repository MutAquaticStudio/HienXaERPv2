import { expect, it } from "vitest";
import { orderTrack, trackTime } from "./tracking";
import type { CustomerDelivery } from "./types";

// 14/12/2026 10:00 in Vietnam.
const now = new Date("2026-12-14T03:00:00Z");
const order = (deliveries: CustomerDelivery[], patch: Record<string, string> = {}) =>
  ({ state: "CONFIRMED", channel: "CUSTOMER_PORTAL" as const, fulfillment_state: "UNFULFILLED", deliveries, ...patch });
const trip = (id: string, patch: Partial<CustomerDelivery>): CustomerDelivery => ({ id, number: `PG-${id}`, state: "PLANNED", ...patch });

it("writes times in Vietnam time, with the day when it is not today", () => {
  expect(trackTime("2026-12-14T01:10:00Z", now)).toBe("8:10");
  expect(trackTime("2026-12-13T01:10:00Z", now)).toBe("8:10 hôm qua");
  expect(trackTime("2026-12-15T02:30:00Z", now)).toBe("9:30 ngày mai");
  expect(trackTime("2026-12-20T02:30:00Z", now)).toBe("9:30 20/12");
  expect(trackTime(undefined, now)).toBe("");
});

it("says plainly where the goods are", () => {
  expect(orderTrack(order([], { state: "CANCELLED" }), now)).toBeNull();
  expect(orderTrack(order([], { state: "DRAFT" }), now)).toMatchObject({ tone: "wait", title: "Chờ cửa hàng duyệt" });
  expect(orderTrack(order([]), now)).toMatchObject({ tone: "prep", title: "Đang chuẩn bị hàng", detail: ["Cửa hàng đang xếp xe"] });
  expect(orderTrack(order([trip("1", { state: "ASSIGNED", scheduled_at: "2026-12-14T07:00:00Z", driver_name: "Anh Tâm", vehicle_plate: "29C-123.45" })]), now))
    .toMatchObject({ tone: "prep", detail: ["Dự kiến giao ~14:00"], driver: "Anh Tâm · 29C-123.45" });
  expect(orderTrack(order([trip("1", { state: "DISPATCHED", loaded_at: "2026-12-14T01:10:00Z", scheduled_at: "2026-12-14T02:00:00Z", vehicle_plate: "29C-123.45" })]), now))
    .toMatchObject({ tone: "road", title: "Xe đang tới", detail: ["Lên hàng lúc 8:10", "Dự kiến tới ~9:00"], driver: "29C-123.45" });
  expect(orderTrack(order([trip("1", { state: "ARRIVED" })]), now)).toMatchObject({ tone: "here", title: "Xe đã tới công trình" });
  expect(orderTrack(order([trip("1", { state: "VERIFIED", delivered_at: "2026-12-14T02:40:00Z" })], { fulfillment_state: "FULFILLED" }), now))
    .toEqual(expect.objectContaining({ tone: "done", title: "Đã giao lúc 9:40", detail: [] }));
  expect(orderTrack(order([trip("1", { state: "RESULT_SUBMITTED" })]), now))
    .toMatchObject({ tone: "done", title: "Đã giao", detail: ["Cửa hàng đang đối chiếu số lượng"] });
});

it("follows the trip that matters now and counts the trips delivered", () => {
  const track = orderTrack(order([
    trip("1", { state: "VERIFIED", delivered_at: "2026-12-14T01:00:00Z" }),
    trip("2", { state: "CANCELLED", driver_name: "Không ai" }),
    trip("3", { state: "DISPATCHED" }),
    trip("4", { state: "PLANNED" }),
  ], { fulfillment_state: "PARTIAL" }), now);
  expect(track).toMatchObject({ tone: "road", title: "Xe đang tới", detail: ["Đã giao 1/3 lượt"] });
  expect(track?.delivery?.id).toBe("3");
  expect(orderTrack(order([trip("1", { state: "VERIFIED", delivered_at: "2026-12-14T01:00:00Z" }), trip("2", { state: "VERIFIED", delivered_at: "2026-12-14T02:00:00Z" })],
    { fulfillment_state: "FULFILLED" }), now)).toMatchObject({ title: "Đã giao lúc 9:00", detail: ["Đủ 2 lượt"] });
});
