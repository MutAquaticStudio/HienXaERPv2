import { expect, it } from "vitest";
import { orderJourney } from "./journey";

it("lists the order journey with the delivery on its way as the current step (concept Theo dõi đơn)", () => {
  const steps = orderJourney({ state: "CONFIRMED", channel: "CUSTOMER_PORTAL", fulfillment_state: "PARTIAL", ordered_at: "2026-10-29T09:05:00Z", deliveries: [
    { id: "d1", state: "VERIFIED", delivered_at: "2026-10-30T02:42:00Z" },
    { id: "d2", state: "DISPATCHED", scheduled_at: "2026-10-30T03:45:00Z" },
    { id: "d3", state: "CANCELLED" },
  ] })!;
  expect(steps.map((step) => `${step.label}|${step.state}`)).toEqual([
    "Đã gửi đơn|done", "Cửa hàng đã nhận đơn|done", "Lượt giao 1: Đã giao|done", "Lượt giao 2: Đang trên đường tới|current", "Giao xong · có ảnh tại công trình|todo"]);
  expect(steps[3]).toMatchObject({ at: "2026-10-30T03:45:00Z", approx: true });
  expect(orderJourney({ state: "CANCELLED", deliveries: [] })).toBeNull();
  expect(orderJourney({ state: "DRAFT", channel: "CUSTOMER_PORTAL", deliveries: [] })!.map((step) => step.state)).toEqual(["done", "current", "todo"]);
});

it("shows the real loading time once the goods are on the truck (cổng khách gọn)", () => {
  const steps = orderJourney({ state: "CONFIRMED", channel: "CUSTOMER_PORTAL", fulfillment_state: "UNFULFILLED", ordered_at: "2026-12-14T00:00:00Z",
    deliveries: [{ id: "d1", state: "DISPATCHED", loaded_at: "2026-12-14T01:10:00Z", scheduled_at: "2026-12-14T02:00:00Z" }] }) ?? [];
  expect(steps.find((step) => step.key === "d1")).toMatchObject({ label: "Đã lên hàng, đang tới", at: "2026-12-14T01:10:00Z", approx: false });
});
