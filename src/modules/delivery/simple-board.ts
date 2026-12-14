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
    case "PLANNED": return { text: "Chưa giao cho ai", tone: "warning" };
    case "ASSIGNED": return { text: `Đã giao cho ${who ?? "tài xế"} — chờ lấy hàng lên xe`, tone: "info" };
    case "DISPATCHED": case "ARRIVED": return { text: `${who ?? "Tài xế"} đang giao`, tone: "info" };
    case "RESULT_SUBMITTED": return { text: row.result_kind === "FULL" ? "Đã giao, chờ văn phòng xác minh" : "Tài xế báo thiếu / hỏng — cần kiểm tra", tone: "warning", check: true };
    case "VERIFIED": return { text: row.result_kind === "FULL" ? "Đã giao, nợ đã tự ghi cho khách"
      : row.result_kind === "PARTIAL" ? "Giao thiếu đã kiểm tra, nợ ghi theo số giao được" : "Không giao được, hàng đã về kho", tone: row.result_kind === "FULL" ? "success" : "muted" };
    default: return { text: "", tone: "muted" };
  }
}

export type BoardLine = { delivery_id: string; material_name_snapshot: string; planned_base_quantity: string; base_uom_symbol: string };

/** "Xi măng 50 bao, Cát 3 m3" — the goods on each delivery, first three then "+N". */
export function goodsByDelivery(lines: BoardLine[]) {
  const grouped = new Map<string, BoardLine[]>();
  for (const line of lines) grouped.set(line.delivery_id, [...(grouped.get(line.delivery_id) ?? []), line]);
  return new Map([...grouped].map(([id, rows]) => [id, rows.slice(0, 3).map((row) => `${row.material_name_snapshot} ${formatQuantity(row.planned_base_quantity)} ${row.base_uom_symbol}`).join(", ")
    + (rows.length > 3 ? ` +${rows.length - 3}` : "")]));
}
