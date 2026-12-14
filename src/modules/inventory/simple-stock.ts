import Decimal from "decimal.js";
import { matchesCustomer } from "@/modules/finance/customer-debts";

/** "Kho" theo giao diện gọn: mỗi mặt hàng một dòng với số còn bán được và trạng thái. */
export const STOCK_FILTERS = [
  { id: "tat-ca", label: "Tất cả" },
  { id: "sap-het", label: "Sắp hết" },
  { id: "het", label: "Hết hàng" },
] as const;
export type StockFilter = (typeof STOCK_FILTERS)[number]["id"];

export function stockFilter(value: string | undefined): StockFilter {
  return STOCK_FILTERS.some((item) => item.id === value) ? value as StockFilter : "tat-ca";
}

export type StockMaterial = { id: string; code: string; name: string; symbol: string };
export type StockPosition = { material_id: string; on_hand_base_quantity: string; available_base_quantity: string; inventory_value_vnd?: string | null };
/** held = chờ xuất giao + đã hứa cho đơn chưa lập phiếu giao. */
export type StockRow = StockMaterial & { onHand: string; held: string; available: string; state: "het" | "sap-het" | "con" };

/**
 * One row per material over every warehouse of the branch. "Còn bán được" = tồn − chờ xuất giao − đã hứa cho đơn
 * (as automatic sourcing counts it). Hết hàng: nothing left to sell; sắp hết: under the low-stock threshold.
 * Hết hàng first, then sắp hết, then by name.
 */
export function stockRows(materials: StockMaterial[], positions: StockPosition[], promised: Map<string, string>, low: Set<string>): StockRow[] {
  const totals = new Map<string, { onHand: Decimal; available: Decimal }>();
  for (const row of positions) {
    const current = totals.get(row.material_id) ?? { onHand: new Decimal(0), available: new Decimal(0) };
    totals.set(row.material_id, { onHand: current.onHand.plus(row.on_hand_base_quantity), available: current.available.plus(row.available_base_quantity) });
  }
  const order = { het: 0, "sap-het": 1, con: 2 } as const;
  return materials.map((material) => {
    const total = totals.get(material.id) ?? { onHand: new Decimal(0), available: new Decimal(0) };
    const held = new Decimal(promised.get(material.id) ?? "0");
    const available = total.available.minus(held);
    const state: StockRow["state"] = available.lte(0) ? "het" : low.has(material.id) ? "sap-het" : "con";
    return { ...material, onHand: total.onHand.toFixed(), held: total.onHand.minus(available).toFixed(), available: available.toFixed(), state };
  }).sort((left, right) => order[left.state] - order[right.state] || left.name.localeCompare(right.name, "vi"));
}

export function filterStock(rows: StockRow[], filter: StockFilter, search: string) {
  return rows.filter((row) => (filter === "tat-ca" || row.state === filter)
    && (matchesCustomer(row.name, search) || matchesCustomer(row.code, search)));
}

/** Tiền hàng đang nằm trong kho; null when some position has no value the actor may read. */
export function stockValue(positions: StockPosition[]): bigint | null {
  if (positions.some((row) => row.inventory_value_vnd == null)) return null;
  return positions.reduce((total, row) => total + BigInt(row.inventory_value_vnd ?? "0"), 0n);
}
