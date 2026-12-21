import { businessDay, businessDaysBetween } from "@/lib/core/business-time";
import { formatQuantity } from "@/lib/core/quantity";

/** Giao diện gọn (14/12): the office's delivery screen has three tabs. */
export type DeliveryTab = "cho" | "dang" | "da";
export const DELIVERY_TABS: { id: DeliveryTab; label: string; states: string[] }[] = [
  { id: "cho", label: "Chờ giao", states: ["PLANNED", "ASSIGNED"] },
  { id: "dang", label: "Đang giao", states: ["DISPATCHED", "ARRIVED"] },
  // Reports the office still has to check first, then what was delivered.
  { id: "da", label: "Đã giao", states: ["RESULT_SUBMITTED", "VERIFIED"] },
];

export function deliveryTab(value: string | undefined): DeliveryTab {
  return DELIVERY_TABS.some((tab) => tab.id === value) ? value as DeliveryTab : "cho";
}

export type BoardDelivery = { execution_state: string; result_kind: string | null; external_carrier_name: string | null; employee_id: string | null };

/** Who has it, in a few words. */
export function carrierName(row: BoardDelivery, names: ReadonlyMap<string, string>) {
  return row.external_carrier_name ?? (row.employee_id ? names.get(row.employee_id) ?? "tài xế" : null);
}

/** One line telling where the delivery stands, and whether the office has something to do. */
export function deliveryStatus(row: BoardDelivery, names: ReadonlyMap<string, string>): { text: string; tone: "info" | "warning" | "success" | "muted"; check?: boolean } {
  const who = carrierName(row, names);
  switch (row.execution_state) {
    // "Đã giao" is kept for goods the customer has received; before that the delivery is only "phân" to someone.
    case "PLANNED": return { text: "Chưa phân người", tone: "warning" };
    case "ASSIGNED": return { text: `Đã phân cho ${who ?? "tài xế"} · chờ bốc hàng`, tone: "info" };
    case "DISPATCHED": case "ARRIVED": return { text: `${who ?? "Tài xế"} đang giao`, tone: "info" };
    case "RESULT_SUBMITTED": return { text: row.result_kind === "FULL" ? "Đã giao, chờ văn phòng xác minh" : "Tài xế báo thiếu / hỏng — cần kiểm tra", tone: "warning", check: true };
    case "VERIFIED": return { text: row.result_kind === "FULL" ? "Đã giao, nợ đã tự ghi cho khách"
      : row.result_kind === "PARTIAL" ? "Giao thiếu đã kiểm tra, nợ ghi theo số giao được" : "Không giao được, hàng đã về kho", tone: row.result_kind === "FULL" ? "success" : "muted" };
    default: return { text: "", tone: "muted" };
  }
}

/** "Trễ 2 ngày" once the appointment is on an earlier business day, "Trễ 3 giờ" on the same day; null when not late yet. */
export function lateness(scheduledAt: string | null, now: Date = new Date()) {
  if (!scheduledAt) return null;
  const late = now.getTime() - new Date(scheduledAt).getTime();
  if (!(late > 0)) return null;
  const days = businessDaysBetween(businessDay(scheduledAt), businessDay(now));
  return { ms: late, text: days >= 1 ? `Trễ ${days} ngày` : `Trễ ${Math.max(1, Math.floor(late / 3_600_000))} giờ` };
}

/** "Phiếu đã trễ 3 ngày. Gọi Trường hỏi lại." from `lateness().text` ("Trễ 3 ngày"), for a note still waiting on the driver. */
export function lateNote(lateText: string, driverName: string) {
  return `Phiếu đã ${lateText.charAt(0).toLowerCase()}${lateText.slice(1)}. Gọi ${driverName} hỏi lại.`;
}

/** "Xe điện" stays "Xe điện", "29C-123.45" becomes "Xe 29C-123.45": never "Xe Xe điện". */
export function vehicleName(plate: string) {
  return /^xe(\s|$)/i.test(plate.trim()) ? plate.trim() : `Xe ${plate.trim()}`;
}

/** Chờ giao: nobody assigned first, then the late ones (longest late first), then the nearest appointment; no appointment last. */
export function sortWaiting<T extends { execution_state: string; scheduled_at: string | null }>(rows: T[]) {
  const time = (row: T) => row.scheduled_at ? new Date(row.scheduled_at).getTime() : Number.POSITIVE_INFINITY;
  return [...rows].sort((a, b) => Number(b.execution_state === "PLANNED") - Number(a.execution_state === "PLANNED") || time(a) - time(b));
}

export type BoardLine = { delivery_id: string; material_name_snapshot: string; planned_base_quantity: string; base_uom_symbol: string };

/** "Xi măng 50 bao, Cát 3 m3" — the goods on each delivery, first three then "+N". */
export function goodsByDelivery(lines: BoardLine[]) {
  const grouped = new Map<string, BoardLine[]>();
  for (const line of lines) grouped.set(line.delivery_id, [...(grouped.get(line.delivery_id) ?? []), line]);
  return new Map([...grouped].map(([id, rows]) => [id, rows.slice(0, 3).map((row) => `${row.material_name_snapshot} ${formatQuantity(row.planned_base_quantity)} ${row.base_uom_symbol}`).join(", ")
    + (rows.length > 3 ? ` +${rows.length - 3}` : "")]));
}
