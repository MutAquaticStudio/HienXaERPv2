import { expect, it } from "vitest";
import { lastPurchaseLines } from "./reorder";

it("keeps the last order's lines in order, adding up the same material and unit", () => {
  expect(lastPurchaseLines([
    { material_id: "xm", ordered_uom_id: "bao", quantity: "20.000000" },
    { material_id: "sat", ordered_uom_id: "cay", quantity: "10" },
    { material_id: "xm", ordered_uom_id: "bao", quantity: "0.5" },
    { material_id: "xm", ordered_uom_id: "tan", quantity: "1" },
  ])).toEqual([
    { materialId: "xm", uomId: "bao", quantity: "20.5" },
    { materialId: "sat", uomId: "cay", quantity: "10" },
    { materialId: "xm", uomId: "tan", quantity: "1" },
  ]);
});
