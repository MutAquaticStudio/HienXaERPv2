import { expect, it } from "vitest";

import { frequentGoods, goodsByOrder, goodsText } from "./frequent-goods";
import { orderedReportSchema } from "./ordered-report-schema";

const order = (id: string, day: string, quantity: string, state = "CONFIRMED") => ({ order_id: id, order_number: `SO-${id}`, day, quantity, state });
const good = (material_id: string, name: string, uom_symbol: string, orders: ReturnType<typeof order>[]) =>
  ({ material_id, name, uom_symbol, ordered_qty: "0", delivered_qty: "0", remaining_qty: "0", orders });
const report = orderedReportSchema.parse({
  from: "2026-10-02", to: "2027-01-01", generated_at: "2027-01-01T00:00:00Z", role: "OWNER", show_money: false,
  order_count: 9, cancelled_count: 1, material_kinds: 4, delivered_kinds: 4, days: [], services: [],
  goods: [
    good("cat", "Cát đen", "Gầu", [order("o1", "2026-11-14", "1")]),
    good("cat", "Cát đen", "Xe điện", [order("o9", "2026-12-31", "3"), order("o8", "2026-12-22", "2"), order("o7", "2026-12-21", "1")]),
    good("da", "Đá", "Xe điện", [order("o2", "2026-11-22", "3")]),
    good("gach", "Gạch đen", "Viên", [order("o3", "2026-11-18", "1000"), order("o4", "2026-12-12", "500"), order("o5", "2026-12-13", "700", "CANCELLED")]),
    good("xi", "Xi măng Bút Sơn PC30", "Bao", [order("o9", "2026-12-31", "20"), order("o8", "2026-12-22", "20"), order("o6", "2026-12-19", "10")]),
  ],
});

it("lists the goods bought at least twice, most often first, in their usual unit with the latest quantity", () => {
  expect(frequentGoods(report)).toEqual([
    { materialId: "cat", uomSymbol: "Xe điện", quantity: "3", orders: 4 },
    { materialId: "xi", uomSymbol: "Bao", quantity: "20", orders: 3 },
    { materialId: "gach", uomSymbol: "Viên", quantity: "500", orders: 2 },
  ]);
  expect(frequentGoods(report, 1)).toHaveLength(1);
  expect(frequentGoods({ ...report, goods: [] })).toEqual([]);
});

it("gives the goods of each order", () => {
  const byOrder = goodsByOrder(report);
  expect(byOrder.get("o9")).toEqual([{ material_name: "Cát đen", quantity: "3", uom_symbol: "Xe điện" }, { material_name: "Xi măng Bút Sơn PC30", quantity: "20", uom_symbol: "Bao" }]);
  expect(byOrder.get("o2")).toEqual([{ material_name: "Đá", quantity: "3", uom_symbol: "Xe điện" }]);
  expect(byOrder.get("missing")).toBeUndefined();
});

it("tells an order by its first goods and counts the rest", () => {
  const lines = [{ material_name: "Cát đen", quantity: "3.000000", uom_symbol: "xe" }, { material_name: "Xi măng", quantity: "20", uom_symbol: "bao" }, { material_name: "Gạch", quantity: "500", uom_symbol: "viên" }];
  expect(goodsText(lines)).toBe("3 xe Cát đen · 20 bao Xi măng · và 1 món khác");
  expect(goodsText(lines.slice(0, 2))).toBe("3 xe Cát đen · 20 bao Xi măng");
  expect(goodsText([])).toBe("");
});
