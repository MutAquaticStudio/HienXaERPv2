"use client";

import { useRouter } from "next/navigation";
import { Fragment, useMemo, useState, useTransition } from "react";
import { formatQuantity } from "@/lib/core/quantity";
import { formatVnd, vnd } from "@/lib/core/money";
import { adjustPrice, isValidAdjustment, priceChange, ROUNDING_STEPS, type AdjustMode, type RoundingStep } from "@/modules/pricing/bulk-adjust";
import { savePriceBookAction, type PriceBookResult } from "@/modules/pricing/price-book-actions";
import { baseUnitsPerUnit, splitPriceByUnits } from "@/modules/pricing/unit-split";
import { MoneyInput } from "@/components/ui/money-input";

export type PriceBookRow = {
  materialId: string; code: string; name: string; group: string; uomId: string; uom: string;
  currentVnd: string | null; costVnd: string | null;
  /** In a group price book: the general (retail) price, for comparison. */
  generalVnd?: string | null;
  /** Prices of the other selling units in this book, e.g. "bao 300.000 ₫". */
  otherUnits?: string[];
  target: { ruleId: string; version: number } | null;
  /** Các đơn vị bán khác (xe cn nhỏ, ô tô, tấn…): 1 đơn vị = numerator/denominator đơn vị gốc; giá của từng đơn vị lưu riêng. */
  units?: UnitPriceRow[];
};
export type UnitPriceRow = { uomId: string; uom: string; numerator: string; denominator: string; currentVnd: string | null; generalVnd?: string | null;
  target: { ruleId: string; version: number } | null };

/** Một ô giá trong bảng: đơn vị gốc (khóa = materialId) hoặc một đơn vị khác (khóa = materialId|uomId). */
type Entry = { key: string; row: PriceBookRow; uomId: string; currentVnd: string | null; target: { ruleId: string; version: number } | null };
const unitKey = (materialId: string, uomId: string) => `${materialId}|${uomId}`;
function entriesOf(row: PriceBookRow): Entry[] {
  return [{ key: row.materialId, row, uomId: row.uomId, currentVnd: row.currentVnd, target: row.target },
    ...(row.units ?? []).map((unit) => ({ key: unitKey(row.materialId, unit.uomId), row, uomId: unit.uomId, currentVnd: unit.currentVnd, target: unit.target }))];
}

const money = (value: bigint) => formatVnd(vnd(value.toString()));

/** KiotViet-style "Thiết lập giá": edit many general prices inline, preview the change, save them together. */
export function PriceBookEditor({ rows, operationId, today, canManage, showCost, tierCode }: { rows: PriceBookRow[]; operationId: string; today: string; canManage: boolean; showCost: boolean;
  /** Customer price group being edited; absent for the general price book. */
  tierCode?: string }) {
  const router = useRouter();
  const [next, setNext] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [mode, setMode] = useState<AdjustMode>("percent");
  const [amount, setAmount] = useState("");
  const [step, setStep] = useState<RoundingStep>(1000);
  const [effectiveDate, setEffectiveDate] = useState(today);
  const [result, setResult] = useState<PriceBookResult | null>(null);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState<Set<string>>(new Set());

  const changes = useMemo(() => rows.flatMap(entriesOf).flatMap((entry) => {
    const digits = next[entry.key];
    if (!digits || (entry.currentVnd !== null && BigInt(digits) === BigInt(entry.currentVnd))) return [];
    return [{ entry, price: BigInt(digits) }];
  }), [rows, next]);
  const withUnits = rows.filter((row) => row.units?.length);
  const allOpen = withUnits.length > 0 && withUnits.every((row) => open.has(row.materialId));
  function setDigits(key: string, value: string) {
    setResult(null);
    setNext((current) => { const copy = { ...current }; if (value && value !== "0") copy[key] = value; else delete copy[key]; return copy; });
  }
  const allSelected = rows.length > 0 && rows.every((row) => selected.has(row.materialId));

  function applyAdjustment() {
    let applied = 0;
    let skipped = 0;
    const updates: Record<string, string> = {};
    for (const row of rows) {
      if (!selected.has(row.materialId)) continue;
      for (const entry of entriesOf(row)) {
        // Đơn vị khác chưa có giá riêng thì bỏ qua, không tính là lỗi.
        if (entry.key !== row.materialId && entry.currentVnd === null) continue;
        const result = entry.currentVnd === null ? null : adjustPrice(BigInt(entry.currentVnd), mode, amount, step);
        if (result === null) { skipped += 1; continue; }
        updates[entry.key] = result.toString();
        applied += 1;
      }
    }
    setNext((current) => ({ ...current, ...updates }));
    setResult(null);
    setNotice(`Đã tính ${applied} giá mới${skipped ? `; bỏ qua ${skipped} dòng chưa có giá hiện tại hoặc ra giá không hợp lệ` : ""}. Kiểm tra cột chênh lệch trước khi lưu.`);
  }

  function save() {
    if (!changes.length || pending) return;
    const items = changes.map(({ entry, price }) => ({ materialId: entry.row.materialId, uomId: entry.uomId, priceVnd: price.toString(), ...(tierCode ? { tierCode } : {}),
      ...(entry.target ? { supersedesId: entry.target.ruleId, expectedVersion: entry.target.version } : {}) }));
    startTransition(async () => {
      try {
        const saved = await savePriceBookAction({ operationId, effectiveDate, items });
        setResult(saved);
        if (saved.success) { setNext({}); setSelected(new Set()); setNotice(""); router.refresh(); }
      } catch {
        setResult({ success: false, outcomeUnknown: true, message: "Chưa xác định kết quả lưu. Giữ nguyên nội dung và bấm Lưu lại; hệ thống không lưu trùng." });
      }
    });
  }

  return <div className="price-book">
    {canManage && <section className="card card-pad price-book-tools" aria-label="Điều chỉnh hàng loạt">
      <span className="price-book-selection">{selected.size} dòng đã chọn</span>
      <label>Cách điều chỉnh<select value={mode} onChange={(event) => setMode(event.target.value as AdjustMode)}><option value="percent">Tăng/giảm theo %</option><option value="amount">Tăng/giảm số tiền</option></select></label>
      <label>{mode === "percent" ? "Phần trăm (âm để giảm)" : "Số tiền ₫ (âm để giảm)"}<input inputMode="decimal" value={amount} placeholder={mode === "percent" ? "Ví dụ 10 hoặc -5" : "Ví dụ 2000 hoặc -1000"} onChange={(event) => setAmount(event.target.value)} /></label>
      <label>Làm tròn<select value={step} onChange={(event) => setStep(Number(event.target.value) as RoundingStep)}>{ROUNDING_STEPS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      <button type="button" className="button button-secondary" disabled={!selected.size || !isValidAdjustment(mode, amount)} onClick={applyAdjustment}>Áp dụng cho dòng đã chọn</button>
      {notice && <p className="muted price-book-notice" role="status">{notice}</p>}
    </section>}

    <section className="card list-main">
      {withUnits.length > 0 && <div className="price-book-units-bar">
        <span className="muted">Giá theo xe cn nhỏ, ô tô, tấn… lưu riêng từng đơn vị; khách đặt theo đơn vị nào thì tính giá đơn vị đó.</span>
        <button type="button" className="button button-secondary button-compact" onClick={() => setOpen(allOpen ? new Set() : new Set(withUnits.map((row) => row.materialId)))}>
          {allOpen ? "Ẩn giá theo xe" : "Mở giá theo xe cho tất cả"}</button>
      </div>}
      <div className="table-wrap"><table className={`price-book-table${canManage ? " price-book-selectable" : ""}`}>
        <thead><tr>
          {canManage && <th><input type="checkbox" aria-label="Chọn tất cả" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((row) => row.materialId)))} /></th>}
          <th>Mã</th><th>Tên vật tư</th><th>ĐVT</th>{showCost && <th className="numeric">Giá vốn</th>}{tierCode && <th className="numeric">Giá chung</th>}<th className="numeric">Giá hiện tại</th>{canManage && <><th className="numeric">Giá mới</th><th className="numeric">Chênh lệch</th></>}
        </tr></thead>
        <tbody>{rows.map((row) => {
          const digits = next[row.materialId] ?? "";
          const price = digits ? BigInt(digits) : null;
          const change = price !== null ? priceChange(row.currentVnd === null ? null : BigInt(row.currentVnd), price) : null;
          const changed = price !== null && (row.currentVnd === null || price !== BigInt(row.currentVnd));
          const unitCount = row.units?.length ?? 0;
          const unitChanges = (row.units ?? []).filter((unit) => next[unitKey(row.materialId, unit.uomId)]).length;
          const isOpen = open.has(row.materialId) || unitChanges > 0;
          // Giá gợi ý cho đơn vị khác: quy đổi từ giá đơn vị gốc đang nhập (hoặc giá hiện tại), làm tròn 1.000 ₫.
          const basePrice = price ?? (row.currentVnd ? BigInt(row.currentVnd) : null);
          return <Fragment key={row.materialId}><tr className={changed ? "price-book-changed" : undefined}>
            {canManage && <td className="price-book-pick"><input type="checkbox" aria-label={`Chọn ${row.name}`} checked={selected.has(row.materialId)} onChange={() => setSelected((current) => { const copy = new Set(current); if (copy.has(row.materialId)) copy.delete(row.materialId); else copy.add(row.materialId); return copy; })} /></td>}
            <td className="mono price-book-code" data-label="Mã">{row.code}</td>
            <td className="price-book-name" data-label="Tên vật tư"><strong>{row.name}</strong><small className="table-subline">{row.group}</small>
              {unitCount > 0 && <button type="button" className="price-book-units-toggle" aria-expanded={isOpen} onClick={() => setOpen((current) => { const copy = new Set(current); if (copy.has(row.materialId)) copy.delete(row.materialId); else copy.add(row.materialId); return copy; })}>
                {isOpen ? "▾" : "▸"} Giá theo {row.units!.slice(0, 2).map((unit) => unit.uom.toLowerCase()).join(", ")}{unitCount > 2 ? "…" : ""} ({unitCount})</button>}</td>
            <td data-label="ĐVT">{row.uom}</td>
            {showCost && <td className="numeric mono" data-label="Giá vốn">{row.costVnd ? formatVnd(vnd(row.costVnd)) : "—"}</td>}
            {tierCode && <td className="numeric mono" data-label="Giá chung">{row.generalVnd ? formatVnd(vnd(row.generalVnd)) : "—"}</td>}
            <td className="numeric mono" data-label="Giá hiện tại">{row.currentVnd ? formatVnd(vnd(row.currentVnd)) : <span className="muted">{tierCode ? "Theo giá chung" : "Chưa có"}</span>}
              {!isOpen && row.otherUnits?.length ? <small className="table-subline">{row.otherUnits.join(" · ")}</small> : null}</td>
            {canManage && <>
              <td className="numeric" data-label="Giá mới"><MoneyInput aria-label={`Giá mới ${row.name}`} value={digits} placeholder={row.currentVnd ? new Intl.NumberFormat("vi-VN").format(BigInt(row.currentVnd)) : "Nhập giá"}
                onValue={(value) => setDigits(row.materialId, value)} /></td>
              <td className="numeric mono price-book-diff" data-label="Chênh lệch">{changed && change ? <span className={change.amount < 0n ? "price-down" : "price-up"}>{change.amount > 0n ? "+" : ""}{money(change.amount)}{change.percent !== null && <small className="table-subline">{change.amount > 0n ? "+" : ""}{change.percent}%</small>}</span> : null}</td>
            </>}
          </tr>
          {isOpen && row.units!.map((unit) => {
            const key = unitKey(row.materialId, unit.uomId);
            const unitDigits = next[key] ?? "";
            const unitPrice = unitDigits ? BigInt(unitDigits) : null;
            const unitChange = unitPrice !== null ? priceChange(unit.currentVnd === null ? null : BigInt(unit.currentVnd), unitPrice) : null;
            const unitChanged = unitPrice !== null && (unit.currentVnd === null || unitPrice !== BigInt(unit.currentVnd));
            const suggestion = basePrice ? splitPriceByUnits({ uomId: row.uomId, numerator: "1", denominator: "1" }, basePrice, [unit], 1000).get(unit.uomId) ?? null : null;
            const ratio = formatQuantity(baseUnitsPerUnit(unit).toDecimalPlaces(6).toFixed());
            return <tr key={key} className={`price-book-unit-row${unitChanged ? " price-book-changed" : ""}`}>
              {canManage && <td className="price-book-pick" />}
              <td className="price-book-code" />
              <td className="price-book-name" data-label="Đơn vị"><span className="price-book-unit-name">↳ {unit.uom}</span><small className="table-subline">1 {unit.uom.toLowerCase()} = {ratio} {row.uom.toLowerCase()}</small></td>
              <td className="price-book-uom" data-label="ĐVT">{unit.uom}</td>
              {showCost && <td />}
              {tierCode && <td className="numeric mono" data-label="Giá chung">{unit.generalVnd ? formatVnd(vnd(unit.generalVnd)) : "—"}</td>}
              <td className="numeric mono" data-label="Giá hiện tại">{unit.currentVnd ? formatVnd(vnd(unit.currentVnd)) : <span className="muted">{tierCode ? "Theo giá chung" : "Chưa có"}</span>}</td>
              {canManage && <>
                <td className="numeric" data-label="Giá mới"><MoneyInput aria-label={`Giá mới ${row.name} theo ${unit.uom}`} value={unitDigits}
                  placeholder={unit.currentVnd ? new Intl.NumberFormat("vi-VN").format(BigInt(unit.currentVnd)) : "Nhập giá"} onValue={(value) => setDigits(key, value)} />
                  {suggestion !== null && !unitDigits && (unit.currentVnd === null || suggestion !== BigInt(unit.currentVnd)) && <button type="button" className="price-book-suggest" onClick={() => setDigits(key, suggestion.toString())}
                    aria-label={`Điền ${money(suggestion)} cho ${row.name} theo ${unit.uom}`}>Theo giá {row.uom.toLowerCase()}: {money(suggestion)}</button>}</td>
                <td className="numeric mono price-book-diff" data-label="Chênh lệch">{unitChanged && unitChange ? <span className={unitChange.amount < 0n ? "price-down" : "price-up"}>{unitChange.amount > 0n ? "+" : ""}{money(unitChange.amount)}{unitChange.percent !== null && <small className="table-subline">{unitChange.amount > 0n ? "+" : ""}{unitChange.percent}%</small>}</span> : null}</td>
              </>}
            </tr>;
          })}</Fragment>;
        })}</tbody>
      </table>{!rows.length && <p className="empty-inline">Không có vật tư đang bán phù hợp.</p>}</div>
    </section>

    {canManage && <section className="card card-pad price-book-save" aria-label="Lưu bảng giá">
      <label>Ngày áp dụng<input type="date" min={today} value={effectiveDate} onChange={(event) => setEffectiveDate(event.target.value)} /></label>
      <button type="button" className="button button-primary" disabled={!changes.length || pending} onClick={save}>{pending ? "Đang lưu..." : `Lưu bảng giá (${changes.length} thay đổi)`}</button>
      {result && <p className={`form-message${result.success ? " success" : ""}`} role="status">{result.message}</p>}
      <p className="muted">Tất cả giá được lưu cùng lúc: nếu một dòng lỗi, không dòng nào bị thay đổi. Đơn đã chốt giữ giá cũ.</p>
    </section>}
  </div>;
}
