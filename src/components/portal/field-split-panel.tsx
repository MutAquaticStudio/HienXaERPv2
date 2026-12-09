"use client";

import { useRef, useState } from "react";

import styles from "@/components/portal/portal.module.css";
import fd from "@/components/portal/field-dispatch.module.css";
import { perTripQuantity } from "@/modules/delivery/split";
import { fieldSplitDeliveryAction } from "@/modules/portal/field-dispatch-actions";

const quantity = (value: string) => Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 6 });

/**
 * D104 "Tách chuyến": the lead worker types the number of trips; every line is shared evenly and each trip becomes its own
 * waiting delivery to give to a different person. The same choice retried after an unclear outcome keeps its operation id.
 */
export function FieldSplitPanel({ deliveryId, version, lines, disabled, onDone }: {
  deliveryId: string; version: number; lines: { material_name: string; quantity: string; unit: string }[];
  disabled: boolean; onDone: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [trips, setTrips] = useState(2);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const operations = useRef(new Map<string, string>());

  async function split() {
    const key = `${deliveryId}:${version}:${trips}`;
    let operationId = operations.current.get(key);
    if (!operationId) { operationId = crypto.randomUUID(); operations.current.set(key, operationId); }
    setBusy(true); setMessage("");
    const result = await fieldSplitDeliveryAction({ deliveryId, trips, version, operationId }).catch(() => null);
    setBusy(false);
    if (result?.ok) { onDone(`Đã tách thành ${result.numbers.length || trips} phiếu: ${result.numbers.join(", ")}. Giao từng phiếu cho từng người.`); return; }
    if (result && !result.unknown) operations.current.delete(key);
    setMessage(result?.message ?? "Chưa tách được. Kiểm tra kết nối rồi bấm lại; hệ thống không tách hai lần.");
  }

  if (!open) return <button type="button" className={styles.buttonSecondary} disabled={disabled} onClick={() => setOpen(true)}>Tách chuyến</button>;
  return <div className={fd.splitBox}>
    <label className={fd.splitLabel}>Số chuyến (2–20)
      <input type="number" inputMode="numeric" min={2} max={20} value={trips}
        onChange={(event) => { const next = Math.round(Number(event.target.value)); if (Number.isFinite(next)) { setTrips(Math.min(20, Math.max(2, next))); setMessage(""); } }} /></label>
    <ul className={fd.lines} aria-label="Mỗi chuyến chở">
      {lines.map((line, index) => <li key={index}><span>{line.material_name}</span><strong>~{quantity(perTripQuantity(line.quantity, trips))} {line.unit}/chuyến</strong></li>)}
    </ul>
    <p className={fd.hint}>Phiếu này sẽ được thay bằng {trips} phiếu nhỏ, mỗi phiếu giao cho một người. Chuyến 1 giữ phần dư nếu chia không đều.</p>
    {message && <p className={fd.declined} role="alert">{message}</p>}
    <div className={fd.actions} data-two="">
      <button type="button" className={styles.button} disabled={busy || disabled} onClick={split}>{busy ? "Đang tách..." : `Tách thành ${trips} phiếu`}</button>
      <button type="button" className={styles.buttonSecondary} disabled={busy} onClick={() => { setOpen(false); setMessage(""); }}>Không tách</button>
    </div>
  </div>;
}
