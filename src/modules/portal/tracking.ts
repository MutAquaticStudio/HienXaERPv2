import { businessDay, businessInputValue, shiftBusinessDay } from "@/lib/core/business-time";
import { portalOrderStateLabel } from "./presentation";
import type { CustomerDelivery, CustomerOrder } from "./types";

/** wait: shop approving · prep: goods being prepared · road: truck on the way · here: truck at the site · done: delivered. */
export type TrackTone = "wait" | "prep" | "road" | "here" | "done";
export type OrderTrack = {
  tone: TrackTone;
  /** One plain sentence: "Xe đang tới", "Đã giao lúc 9:40". */
  title: string;
  /** Short facts under it: times, trips delivered. */
  detail: string[];
  /** "Anh Tâm · 29C-123.45" when a driver or truck is known. */
  driver?: string;
  delivery?: CustomerDelivery;
};

const DELIVERED = ["RESULT_SUBMITTED", "VERIFIED"];
const PREPARING = ["PLANNED", "ASSIGNED"];

/** "9:40" today, "9:40 hôm qua" / "9:40 ngày mai", else "9:40 15/12" — always Vietnam time. */
export function trackTime(value: string | undefined, now: Date = new Date()) {
  if (!value) return "";
  const local = businessInputValue(value);
  if (!local) return "";
  const [day, clock] = local.split("T");
  const [hour, minute] = clock.split(":");
  const time = `${Number(hour)}:${minute}`;
  const today = businessDay(now);
  if (day === today) return time;
  if (day === shiftBusinessDay(today, -1)) return `${time} hôm qua`;
  if (day === shiftBusinessDay(today, 1)) return `${time} ngày mai`;
  return `${time} ${day.slice(8, 10)}/${day.slice(5, 7)}`;
}

function driverLine(delivery?: CustomerDelivery) {
  const parts = [delivery?.driver_name, delivery?.vehicle_plate].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}

/**
 * Cổng khách gọn — "hàng tới chưa": where an order stands, in one sentence, from the delivery that matters most now
 * (on the road, then at the site, then the next one being prepared). Null for a cancelled order.
 */
export function orderTrack(order: Pick<CustomerOrder, "state" | "channel" | "fulfillment_state" | "deliveries">, now: Date = new Date()): OrderTrack | null {
  if (order.state === "CANCELLED") return null;
  if (order.state === "DRAFT") {
    return { tone: "wait", title: "Chờ cửa hàng duyệt", detail: ["Cửa hàng sẽ báo khi duyệt đơn"] };
  }
  const deliveries = order.deliveries.filter((delivery) => delivery.state !== "CANCELLED");
  const delivered = deliveries.filter((delivery) => DELIVERED.includes(delivery.state ?? ""));
  const trips = deliveries.length > 1 && delivered.length ? [`Đã giao ${delivered.length}/${deliveries.length} lượt`] : [];
  const time = (value?: string) => trackTime(value, now);

  const road = deliveries.find((delivery) => delivery.state === "DISPATCHED");
  if (road) {
    return { tone: "road", title: "Xe đang tới", delivery: road, driver: driverLine(road),
      detail: [...trips, road.loaded_at ? `Lên hàng lúc ${time(road.loaded_at)}` : "", road.scheduled_at ? `Dự kiến tới ~${time(road.scheduled_at)}` : ""].filter(Boolean) };
  }
  const here = deliveries.find((delivery) => delivery.state === "ARRIVED");
  if (here) {
    return { tone: "here", title: "Xe đã tới công trình", delivery: here, driver: driverLine(here),
      detail: [...trips, "Anh/chị ra nhận hàng nhé"] };
  }
  const next = deliveries.find((delivery) => PREPARING.includes(delivery.state ?? ""));
  if (next) {
    return { tone: "prep", title: "Đang chuẩn bị hàng", delivery: next, driver: driverLine(next),
      detail: [...trips, next.scheduled_at ? `Dự kiến giao ~${time(next.scheduled_at)}` : "Cửa hàng đang xếp xe"] };
  }
  if (delivered.length) {
    const last = [...delivered].sort((a, b) => (b.delivered_at ?? "").localeCompare(a.delivered_at ?? ""))[0];
    const finished = order.fulfillment_state === "FULFILLED" || order.fulfillment_state === "CLOSED_REMAINDER";
    return { tone: "done", title: last.delivered_at ? `Đã giao lúc ${time(last.delivered_at)}` : "Đã giao", delivery: last,
      detail: [...(deliveries.length > 1 && delivered.length === deliveries.length ? [`Đủ ${deliveries.length} lượt`] : trips), finished ? "" : "Cửa hàng đang đối chiếu số lượng"].filter(Boolean) };
  }
  return { tone: "prep", title: "Đang chuẩn bị hàng", detail: ["Cửa hàng đang xếp xe"] };
}

/** The short word on an order in a list: where the goods are while it runs ("Xe đang tới"), its state otherwise. */
export function orderStatusWord(order: Pick<CustomerOrder, "state" | "channel" | "fulfillment_state" | "deliveries">) {
  const track = orderTrack(order);
  return track && track.tone !== "done" && track.tone !== "wait" ? track.title : portalOrderStateLabel(order);
}
