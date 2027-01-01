// Cổng khách dễ tìm hàng: what this customer buys again and again, read from "Báo cáo hàng đã đặt" (D98) — the goods they
// already see in their own report, nothing new is stored or decided here. Cancelled orders do not count.
import { formatQuantity } from "@/lib/core/quantity";
import type { OrderedReport } from "@/modules/portal/ordered-report-schema";

/** Goods bought at least twice in the period: the unit they are usually bought in and the quantity of the latest order. */
export type FrequentGood = { materialId: string; uomSymbol: string; quantity: string; orders: number };
export type OrderGood = { material_name: string; quantity: string; uom_symbol: string };

const counts = (state: string | null | undefined) => state !== "CANCELLED";

export function frequentGoods(report: OrderedReport, limit = 6): FrequentGood[] {
  type Unit = { orders: number; lastDay: string; lastQuantity: string };
  const byMaterial = new Map<string, { position: number; orders: number; lastDay: string; units: Map<string, Unit> }>();
  report.goods.forEach((good, position) => {
    for (const order of good.orders) {
      if (!counts(order.state)) continue;
      const material = byMaterial.get(good.material_id) ?? { position, orders: 0, lastDay: "", units: new Map<string, Unit>() };
      const unit = material.units.get(good.uom_symbol) ?? { orders: 0, lastDay: "", lastQuantity: order.quantity };
      unit.orders += 1;
      if (order.day > unit.lastDay) { unit.lastDay = order.day; unit.lastQuantity = order.quantity; }
      material.orders += 1;
      if (order.day > material.lastDay) material.lastDay = order.day;
      material.units.set(good.uom_symbol, unit);
      byMaterial.set(good.material_id, material);
    }
  });
  return [...byMaterial.entries()].filter(([, material]) => material.orders >= 2)
    .sort(([, left], [, right]) => right.orders - left.orders || right.lastDay.localeCompare(left.lastDay) || left.position - right.position)
    .slice(0, limit)
    .map(([materialId, material]) => {
      const [uomSymbol, unit] = [...material.units.entries()].sort(([, left], [, right]) => right.orders - left.orders || right.lastDay.localeCompare(left.lastDay))[0];
      return { materialId, uomSymbol, quantity: unit.lastQuantity, orders: material.orders };
    });
}

/** The goods of each order in the report, so a page can say "20 Bao Xi măng · 3 Xe Cát đen" where it only has an order number. */
export function goodsByOrder(report: OrderedReport): Map<string, OrderGood[]> {
  const byOrder = new Map<string, OrderGood[]>();
  for (const good of report.goods) {
    for (const order of good.orders) {
      const goods = byOrder.get(order.order_id) ?? [];
      goods.push({ material_name: good.name, quantity: order.quantity, uom_symbol: good.uom_symbol });
      byOrder.set(order.order_id, goods);
    }
  }
  return byOrder;
}

/** An order told by its goods: "3 Xe điện Cát đen · 20 Bao Xi măng · và 1 món khác". Empty when the goods are not known. */
export function goodsText(lines: OrderGood[], shown = 2): string {
  const named = lines.slice(0, shown).map((line) => `${formatQuantity(line.quantity)} ${line.uom_symbol} ${line.material_name}`);
  return lines.length > shown ? [...named, `và ${lines.length - shown} món khác`].join(" · ") : named.join(" · ");
}
