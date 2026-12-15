"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { formatQuantity } from "@/lib/core/quantity";
import { supplierReorderAction } from "@/modules/purchasing/reorder-actions";
import type { ReorderLine, SupplierReorder } from "@/modules/purchasing/reorder";
import type { PurchaseFormOptions } from "@/modules/purchasing/form-options";

const dayText = (value: string) => {
  const [, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(value)).split("-");
  return `${day}/${month}`;
};

/**
 * Mua hàng gọn — tạo đơn mua nhanh (15/12/2026, Owner: "tạo đơn mua chậm"): once a supplier is chosen, its last order can
 * be put back in one tap ("Đặt lại như lần trước") and each item of its price book added with one tap, in the unit the
 * supplier sells it. Goods the form cannot buy (not in the material list) are left out. Lines already on the order stay.
 */
export function QuickReorder({ supplierId, supplierName, materials, onAdd }: { supplierId: string; supplierName: string;
  materials: PurchaseFormOptions["materials"]; onAdd: (lines: ReorderLine[]) => void }) {
  const [data, setData] = useState<{ supplierId: string; value: SupplierReorder } | null>(null);
  const [reordered, setReordered] = useState("");
  useEffect(() => {
    let live = true;
    supplierReorderAction(supplierId).then((value) => { if (live) setData({ supplierId, value }); }).catch(() => { if (live) setData({ supplierId, value: { last: null, items: [] } }); });
    return () => { live = false; };
  }, [supplierId]);
  if (!data || data.supplierId !== supplierId) return <p className="quick-reorder muted" role="status">Đang xem lần trước mua của {supplierName}…</p>;

  const known = (line: { materialId: string; uomId: string }) => materials.find((item) => item.id === line.materialId && item.uoms.some((uom) => uom.id === line.uomId));
  const last = data.value.last ? { ...data.value.last, lines: data.value.last.lines.filter((line) => known(line)) } : null;
  const items = data.value.items.filter((item) => known(item))
    .sort((a, b) => known(a)!.name.localeCompare(known(b)!.name, "vi"));
  if (!last?.lines.length && !items.length) return null;
  const describe = (line: ReorderLine) => {
    const material = known(line)!;
    return `${material.name} ${formatQuantity(line.quantity)} ${material.uoms.find((uom) => uom.id === line.uomId)?.symbol ?? ""}`.trim();
  };

  return <section className="quick-reorder" aria-label={`Mua nhanh của ${supplierName}`}>
    {last && last.lines.length > 0 && <div className="quick-reorder-last">
      <p><strong>Lần trước</strong> <span className="muted">{dayText(last.createdAt)} · {last.number}</span><br />{last.lines.map(describe).join(" · ")}</p>
      <button type="button" className="button button-primary" disabled={reordered === supplierId}
        onClick={() => { setReordered(supplierId); onAdd(last.lines); }}><RotateCcw aria-hidden size={18} />{reordered === supplierId ? "Đã thêm hàng lần trước" : "Đặt lại như lần trước"}</button>
    </div>}
    {items.length > 0 && <div className="quick-reorder-items">
      <p className="muted">Hàng của {supplierName} — bấm để thêm</p>
      <div className="quick-reorder-chips">{items.map((item) => <button key={`${item.materialId}:${item.uomId}`} type="button" className="chip-button"
        onClick={() => onAdd([{ ...item, quantity: "1" }])}>+ {known(item)!.name} <small>{known(item)!.uoms.find((uom) => uom.id === item.uomId)?.symbol}</small></button>)}</div>
    </div>}
  </section>;
}
