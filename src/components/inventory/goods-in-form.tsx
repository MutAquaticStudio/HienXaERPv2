"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Decimal from "decimal.js";
import { Plus, Trash2 } from "lucide-react";
import { formatQuantity } from "@/lib/core/quantity";
import { normalizeDecimalInput, normalizeVndInput } from "@/lib/core/vn-number";
import { receiveGoodsAction } from "@/modules/inventory/goods-in-actions";

export type GoodsInMaterial = { id: string; code: string; name: string; symbol: string; onHand: string };
type Line = { key: number; materialId: string; quantity: string; unitCost: string };

/**
 * "Hàng về" (Kho gọn): chọn hàng, gõ số lượng về và giá nhập (giá tạm cũng được), bấm Lưu là kho cộng ngay. Không ghi nợ
 * nhà cung cấp (Owner 14/12/2026). A material with nothing in stock needs a price, so its value can be booked.
 */
export function GoodsInForm({ materials, warehouses }: { materials: GoodsInMaterial[]; warehouses: { id: string; name: string }[] }) {
  const router = useRouter();
  const [lines, setLines] = useState<Line[]>([{ key: 1, materialId: "", quantity: "", unitCost: "" }]);
  const [warehouseId, setWarehouseId] = useState(warehouses.length === 1 ? warehouses[0].id : "");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "warning"; text: string } | null>(null);
  // Kept across a retry of the same entry so the server replays rather than adding twice; reset when anything changes.
  const [attempt, setAttempt] = useState<{ operationId: string; cutoffAt: string } | null>(null);
  const byId = new Map(materials.map((row) => [row.id, row]));
  const update = (key: number, patch: Partial<Line>) => { setAttempt(null); setLines((rows) => rows.map((row) => row.key === key ? { ...row, ...patch } : row)); };

  async function save() {
    setMessage(null);
    if (!warehouseId) return setMessage({ tone: "error", text: "Chọn kho nhận hàng." });
    const filled = lines.filter((line) => line.materialId || line.quantity.trim());
    if (!filled.length) return setMessage({ tone: "error", text: "Chọn hàng và gõ số lượng về." });
    const payload = [];
    for (const line of filled) {
      const material = byId.get(line.materialId);
      const quantity = normalizeDecimalInput(line.quantity);
      const unitCost = line.unitCost.trim() ? normalizeVndInput(line.unitCost) : null;
      if (!material) return setMessage({ tone: "error", text: "Có dòng chưa chọn hàng." });
      if (!quantity || new Decimal(quantity).lte(0)) return setMessage({ tone: "error", text: `${material.name}: gõ số lượng về lớn hơn 0.` });
      if (line.unitCost.trim() && (!unitCost || unitCost === "0")) return setMessage({ tone: "error", text: `${material.name}: giá nhập không hợp lệ.` });
      if (!unitCost && new Decimal(material.onHand).lte(0)) return setMessage({ tone: "error", text: `${material.name} đang hết trong kho: gõ giá nhập mỗi ${material.symbol} (giá tạm cũng được).` });
      payload.push({ materialId: material.id, quantity, unitCost });
    }
    const current = attempt ?? { operationId: crypto.randomUUID(), cutoffAt: new Date().toISOString() };
    setAttempt(current);
    setPending(true);
    try {
      const result = await receiveGoodsAction({ ...current, warehouseId, note, lines: payload });
      if (result.status === "SUCCESS") { router.push("/admin/kho?notice=goods-in"); return; }
      if (result.status === "FAILED") setAttempt(null);
      setMessage({ tone: result.status === "FAILED" ? "error" : "warning", text: result.message });
    } catch {
      setMessage({ tone: "warning", text: "Chưa xác định được kết quả. Bấm Lưu lại đúng như cũ để kiểm tra; hệ thống không cộng trùng." });
    } finally {
      setPending(false);
    }
  }

  return <div className="goods-in">
    {warehouses.length > 1 && <div className="field"><label htmlFor="goods-in-warehouse">Kho nhận hàng</label>
      <select id="goods-in-warehouse" value={warehouseId} onChange={(event) => { setAttempt(null); setWarehouseId(event.target.value); }}>
        <option value="" disabled>Chọn kho</option>{warehouses.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></div>}
    <ol className="goods-in-lines">{lines.map((line, index) => {
      const material = byId.get(line.materialId);
      return <li key={line.key} className="goods-in-line">
        <div className="field"><label htmlFor={`goods-in-material-${line.key}`}>Hàng {lines.length > 1 ? index + 1 : ""}</label>
          <select id={`goods-in-material-${line.key}`} value={line.materialId} onChange={(event) => update(line.key, { materialId: event.target.value })}>
            <option value="">Chọn hàng</option>
            {materials.map((row) => <option key={row.id} value={row.id} disabled={row.id !== line.materialId && lines.some((other) => other.materialId === row.id)}>{row.name}</option>)}
          </select>
          {material && <small className="muted">Trong kho đang có {formatQuantity(material.onHand)} {material.symbol}</small>}</div>
        <div className="goods-in-numbers">
          <div className="field"><label htmlFor={`goods-in-qty-${line.key}`}>Số lượng về{material ? ` (${material.symbol})` : ""}</label>
            <input id={`goods-in-qty-${line.key}`} inputMode="decimal" autoComplete="off" value={line.quantity} onChange={(event) => update(line.key, { quantity: event.target.value })} /></div>
          <div className="field"><label htmlFor={`goods-in-cost-${line.key}`}>Giá nhập mỗi {material?.symbol || "đơn vị"} (đ)</label>
            <input id={`goods-in-cost-${line.key}`} inputMode="numeric" autoComplete="off" value={line.unitCost} placeholder={material && new Decimal(material.onHand).gt(0) ? "Để trống: giữ giá đang có" : ""} onChange={(event) => update(line.key, { unitCost: event.target.value })} /></div>
        </div>
        {lines.length > 1 && <button type="button" className="button button-secondary goods-in-remove" onClick={() => { setAttempt(null); setLines((rows) => rows.filter((row) => row.key !== line.key)); }}><Trash2 aria-hidden size={16} />Bỏ dòng này</button>}
      </li>;
    })}</ol>
    <button type="button" className="button button-secondary" onClick={() => { setAttempt(null); setLines((rows) => [...rows, { key: Math.max(...rows.map((row) => row.key)) + 1, materialId: "", quantity: "", unitCost: "" }]); }}><Plus aria-hidden size={18} />Thêm hàng</button>
    <div className="field"><label htmlFor="goods-in-note">Ghi chú (không bắt buộc)</label>
      <input id="goods-in-note" maxLength={300} value={note} placeholder="Ví dụ: xe cát anh Hùng" onChange={(event) => { setAttempt(null); setNote(event.target.value); }} /></div>
    {message && <p className={`form-message ${message.tone}`} role="alert">{message.text}</p>}
    <button type="button" className="button button-primary goods-in-save" disabled={pending} onClick={save}>{pending ? "Đang lưu..." : "Lưu — cộng vào kho"}</button>
  </div>;
}
