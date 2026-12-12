"use client";

import Decimal from "decimal.js";
import { useRef, useState } from "react";

import styles from "@/components/portal/portal.module.css";
import fd from "@/components/portal/field-dispatch.module.css";
import { isExactEntryQuantity } from "@/lib/core/quantity";
import { normalizeQuantity, perTripQuantity, SPLIT_MAX_PARTS, SPLIT_MIN_PARTS } from "@/modules/delivery/split";
import { fieldSplitDeliveryAction, fieldSplitDeliveryLinesAction } from "@/modules/portal/field-dispatch-actions";

const quantity = (value: Decimal.Value) => new Decimal(value).toNumber().toLocaleString("vi-VN", { maximumFractionDigits: 6 });
type Line = { id?: string; material_name: string; quantity: string; unit: string };

/** What Chuyến 1 keeps of a line: planned minus what Chuyến 2..n take (negative = chia quá). */
function leftOf(line: Line, takes: (string | undefined)[]) {
  return takes.reduce((left, value) => {
    const amount = normalizeQuantity(value);
    return amount && isExactEntryQuantity(amount, true) ? left.minus(amount) : left;
  }, new Decimal(line.quantity));
}

/**
 * D104 + D106 "Tách chuyến": the lead worker picks the number of trips and writes what each trip carries (or "Chia đều");
 * Chuyến 1 keeps whatever is left. Each trip becomes its own waiting delivery to give to a different person. The same
 * choice retried after an unclear outcome keeps its operation id.
 */
export function FieldSplitPanel({ deliveryId, version, lines, disabled, onDone }: {
  deliveryId: string; version: number; lines: Line[];
  disabled: boolean; onDone: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [trips, setTrips] = useState(SPLIT_MIN_PARTS);
  // What is typed in the trip box, kept apart so "2" → "" → "3" never snaps to the maximum.
  const [tripsDraft, setTripsDraft] = useState(String(SPLIT_MIN_PARTS));
  /** takes[lineIndex][tripIndex] for Chuyến 2..n (tripIndex 1..n-1), in the unit shown. */
  const [takes, setTakes] = useState<string[][]>(() => lines.map(() => []));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const operations = useRef(new Map<string, string>());
  const custom = lines.length > 0 && lines.every((line) => line.id);
  const tripNumbers = Array.from({ length: trips }, (_, index) => index + 1);

  function applyTrips(next: number) {
    const clamped = Math.min(SPLIT_MAX_PARTS, Math.max(SPLIT_MIN_PARTS, next));
    setTrips(clamped); setTripsDraft(String(clamped)); setMessage("");
  }
  function typeTrips(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 2);
    setTripsDraft(digits);
    const next = Number(digits);
    if (digits && next >= SPLIT_MIN_PARTS && next <= SPLIT_MAX_PARTS) { setTrips(next); setMessage(""); }
  }
  function setTake(lineIndex: number, tripIndex: number, value: string) {
    setTakes((current) => current.map((row, index) => {
      if (index !== lineIndex) return row;
      const next = [...row]; next[tripIndex] = value; return next;
    }));
    setMessage("");
  }
  function evenly() {
    setTakes(lines.map((line) => {
      const each = perTripQuantity(line.quantity, trips);
      return ["", ...Array.from({ length: trips - 1 }, () => (new Decimal(each).gt(0) ? each : ""))];
    }));
    setMessage("");
  }

  /** The request for the custom split, or a message saying what to fix. */
  function plan(): { takes: { delivery_line_id: string; quantity: string }[][] } | { error: string } {
    const result = Array.from({ length: trips - 1 }, () => [] as { delivery_line_id: string; quantity: string }[]);
    for (const [lineIndex, line] of lines.entries()) {
      const row = (takes[lineIndex] ?? []).slice(1, trips);
      for (const [offset, value] of row.entries()) {
        const amount = normalizeQuantity(value);
        if (!amount) continue;
        if (!isExactEntryQuantity(amount, true)) return { error: `${line.material_name}: số lượng chỉ gồm chữ số, tối đa 6 chữ số sau dấu phẩy.` };
        if (new Decimal(amount).gt(0)) result[offset].push({ delivery_line_id: line.id!, quantity: new Decimal(amount).toFixed() });
      }
      if (leftOf(line, row).isNegative()) return { error: `${line.material_name}: chia quá số lượng của phiếu.` };
    }
    const empty = result.findIndex((trip) => trip.length === 0);
    if (empty >= 0) return { error: `Chuyến ${empty + 2} chưa có hàng. Điền hàng cho chuyến đó hoặc giảm số chuyến.` };
    if (lines.every((line, index) => !leftOf(line, (takes[index] ?? []).slice(1, trips)).gt(0))) {
      return { error: "Chuyến 1 không còn hàng. Bớt hàng ở chuyến khác hoặc giảm số chuyến." };
    }
    return { takes: result };
  }

  async function split() {
    const request = custom ? plan() : null;
    if (request && "error" in request) { setMessage(request.error); return; }
    const key = `${deliveryId}:${version}:${trips}:${request ? JSON.stringify(request.takes) : "even"}`;
    let operationId = operations.current.get(key);
    if (!operationId) { operationId = crypto.randomUUID(); operations.current.set(key, operationId); }
    setBusy(true); setMessage("");
    const result = await (request
      ? fieldSplitDeliveryLinesAction({ deliveryId, version, operationId, takes: request.takes })
      : fieldSplitDeliveryAction({ deliveryId, trips, version, operationId })).catch(() => null);
    setBusy(false);
    if (result?.ok) { onDone(`Đã tách thành ${result.numbers.length || trips} phiếu: ${result.numbers.join(", ")}. Giao từng phiếu cho từng người.`); return; }
    if (result && !result.unknown) operations.current.delete(key);
    setMessage(result?.message ?? "Chưa tách được. Kiểm tra kết nối rồi bấm lại; hệ thống không tách hai lần.");
  }

  if (!open) return <button type="button" className={styles.buttonSecondary} disabled={disabled} onClick={() => setOpen(true)}>Tách chuyến</button>;
  return <div className={fd.splitBox}>
    <label className={fd.splitLabel} htmlFor={`split-trips-${deliveryId}`}>Số chuyến (2–20)</label>
    <div className={fd.splitCount}>
      <button type="button" className={styles.buttonSecondary} aria-label="Bớt một chuyến" disabled={trips <= SPLIT_MIN_PARTS} onClick={() => applyTrips(trips - 1)}>−</button>
      <input id={`split-trips-${deliveryId}`} type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={tripsDraft}
        onFocus={(event) => event.target.select()} onChange={(event) => typeTrips(event.target.value)} onBlur={() => setTripsDraft(String(trips))} />
      <button type="button" className={styles.buttonSecondary} aria-label="Thêm một chuyến" disabled={trips >= SPLIT_MAX_PARTS} onClick={() => applyTrips(trips + 1)}>+</button>
    </div>
    {custom ? <>
      <button type="button" className={styles.buttonSecondary} onClick={evenly}>Chia đều {trips} chuyến</button>
      <p className={fd.hint}>Điền hàng cho Chuyến 2 trở đi theo ý mình (bỏ trống = không chở dòng đó). Chuyến 1 tự giữ phần còn lại.</p>
      {tripNumbers.map((trip) => <fieldset key={trip} className={fd.splitTrip}>
        <legend>Chuyến {trip}{trip === 1 ? " · phần còn lại" : ""}</legend>
        {lines.map((line, lineIndex) => {
          if (trip === 1) {
            const left = leftOf(line, (takes[lineIndex] ?? []).slice(1, trips));
            return <div key={lineIndex} className={fd.splitRow}><span>{line.material_name}</span>
              <strong data-negative={left.isNegative() ? "" : undefined}>{quantity(left)} {line.unit}</strong></div>;
          }
          return <label key={lineIndex} className={fd.splitRow}><span>{line.material_name} <small>(có {quantity(line.quantity)} {line.unit})</small></span>
            <span className={fd.splitInput}><input inputMode="decimal" autoComplete="off" placeholder="0" aria-label={`${line.material_name} cho Chuyến ${trip} (${line.unit})`}
              value={takes[lineIndex]?.[trip - 1] ?? ""} onChange={(event) => setTake(lineIndex, trip - 1, event.target.value)} /><small>{line.unit}</small></span></label>;
        })}
      </fieldset>)}
    </> : <ul className={fd.lines} aria-label="Mỗi chuyến chở">
      {lines.map((line, index) => <li key={index}><span>{line.material_name}</span><strong>~{quantity(perTripQuantity(line.quantity, trips))} {line.unit}/chuyến</strong></li>)}
    </ul>}
    <p className={fd.hint}>Phiếu này sẽ được thay bằng {trips} phiếu nhỏ, mỗi phiếu giao cho một người.</p>
    {message && <p className={fd.declined} role="alert">{message}</p>}
    <div className={fd.actions} data-two="">
      <button type="button" className={styles.button} disabled={busy || disabled} onClick={split}>{busy ? "Đang tách..." : `Tách thành ${trips} phiếu`}</button>
      <button type="button" className={styles.buttonSecondary} disabled={busy} onClick={() => { setOpen(false); setMessage(""); }}>Không tách</button>
    </div>
  </div>;
}
