import { lateness } from "@/modules/delivery/simple-board";

/** Phiếu giao chưa xong (chờ giao / đang giao) — khối "Giao hàng hôm nay" trên màn Hôm nay. */
export const OPEN_DELIVERY_STATES = ["PLANNED", "ASSIGNED", "DISPATCHED", "ARRIVED"] as const;
export const HOME_LIST_SIZE = 5;

export type HomeDeliveryRow = { id: string; customer_name_snapshot: string; scheduled_at: string | null; employee_id: string | null; external_carrier_name: string | null };
export type HomeDeliveryItem = { id: string; customer: string; time: string; carrier: string; late: string | null; carrierPhone: string | null };
export type HomeOrderRow = { id: string; order_number: string; customer_name_snapshot: string; total_vnd: string; created_at: string };

const day = (value: Date | string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(value));
const clock = (value: string) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value));
const dayMonth = (value: string) => { const [, m, d] = day(value).split("-"); return `${d}/${m}`; };

/** "08:30" trong ngày, "15/12 08:30" nếu là ngày khác. */
export function shortTime(value: string, now: Date = new Date()) {
  return day(value) === day(now) ? clock(value) : `${dayMonth(value)} ${clock(value)}`;
}

/** Dòng của khối "Giao hàng hôm nay": tên khách, giờ hẹn, người giao, cờ trễ. */
export function homeDeliveries(rows: readonly HomeDeliveryRow[], names: ReadonlyMap<string, string>, now: Date = new Date(),
  phones: ReadonlyMap<string, string> = new Map()): HomeDeliveryItem[] {
  return rows.map((row) => ({
    id: row.id,
    customer: row.customer_name_snapshot,
    time: row.scheduled_at ? shortTime(row.scheduled_at, now) : "Chưa hẹn giờ",
    carrier: row.external_carrier_name ?? (row.employee_id ? names.get(row.employee_id) ?? "Tài xế" : "Chưa phân người"),
    late: lateness(row.scheduled_at, now)?.text ?? null,
    // Số của người giao ghi lúc phân giao (nhân viên chưa có số trong app): không có thì không hiện nút Gọi.
    carrierPhone: phones.get(row.id) ?? null,
  }));
}
