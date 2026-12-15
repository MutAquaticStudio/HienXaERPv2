import Decimal from "decimal.js";

export type ReorderLine = { materialId: string; uomId: string; quantity: string };
export type SupplierReorder = {
  last: { number: string; createdAt: string; lines: ReorderLine[] } | null;
  /** The supplier's goods (purchase price book), in the unit the supplier sells them. */
  items: { materialId: string; uomId: string }[];
};

/**
 * The lines of the last purchase order, one per material and unit (the same pair twice is added up), in order. A pair
 * with no quantity left after adding is dropped.
 */
export function lastPurchaseLines(rows: { material_id: string; ordered_uom_id: string; quantity: string }[]): ReorderLine[] {
  const lines: ReorderLine[] = [];
  for (const row of rows) {
    const same = lines.find((line) => line.materialId === row.material_id && line.uomId === row.ordered_uom_id);
    if (same) same.quantity = addDecimal(same.quantity, row.quantity);
    else lines.push({ materialId: row.material_id, uomId: row.ordered_uom_id, quantity: trimDecimal(row.quantity) });
  }
  return lines.filter((line) => new Decimal(line.quantity).gt(0));
}

const addDecimal = (left: string, right: string) => new Decimal(left).plus(right).toFixed();
const trimDecimal = (value: string) => new Decimal(value.trim()).toFixed();
