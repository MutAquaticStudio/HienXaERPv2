"use client";

import { FileSpreadsheet } from "lucide-react";
import { useRef, useState } from "react";
import { useSelection } from "@/components/lists/bulk-selection";
import { fileNameFrom } from "@/components/report-export-button";
import { DateField } from "@/components/ui/date-field";
import { Dialog } from "@/components/ui/dialog";
import { exportPeriodPresets, exportPeriodProblem, PERIOD_EXPORT_MAX_CUSTOMERS } from "@/modules/customers/period-export";
import styles from "./customer-period-export.module.css";

const searchFold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLocaleLowerCase("vi-VN").trim();

export type ExportCustomer = { id: string; code: string; display_name: string };

/** "Xuất Excel" on the customers list: starts from the rows ticked in the table; no customer chosen means everyone. */
export function CustomerPeriodExport({ customers }: { customers: readonly ExportCustomer[] }) {
  const { selected } = useSelection();
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="button button-secondary" onClick={() => setOpen(true)}><FileSpreadsheet aria-hidden size={18} />Xuất Excel</button>
    {open && <ExportDialog customers={customers} initial={selected} onClose={() => setOpen(false)} />}
  </>;
}

function ExportDialog({ customers, initial, onClose }: { customers: readonly ExportCustomer[]; initial: ReadonlySet<string>; onClose: () => void }) {
  const presets = exportPeriodPresets();
  const [period, setPeriod] = useState({ from: presets[2].from, to: presets[2].to });
  const [preset, setPreset] = useState(0);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(initial);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const word = searchFold(search);
  const shown = word ? customers.filter((row) => searchFold(`${row.code} ${row.display_name}`).includes(word)) : customers;

  function change(next: Partial<typeof period>) { setPeriod((current) => ({ ...current, ...next })); setMessage(null); }
  function toggle(id: string) {
    setChosen((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
    setMessage(null);
  }

  async function run() {
    const problem = form.current?.querySelector('[aria-invalid="true"]') ? "Sửa lại ngày chưa đúng rồi bấm tải." : exportPeriodProblem(period.from, period.to)
      ?? (chosen.size > PERIOD_EXPORT_MAX_CUSTOMERS ? `Chọn tối đa ${PERIOD_EXPORT_MAX_CUSTOMERS} khách, hoặc bỏ chọn hết để xuất tất cả.` : null);
    if (problem) { setMessage({ text: problem, error: true }); return; }
    setBusy(true);
    setMessage({ text: "Đang tạo file Excel…", error: false });
    try {
      const response = await fetch("/api/customers/period-export", { method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...period, customerIds: [...chosen] }) });
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: unknown } | null;
        setMessage({ text: typeof body?.error === "string" ? body.error : "Chưa tạo được file. Thử lại sau ít phút.", error: true });
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = fileNameFrom(response.headers.get("content-disposition"), "Công nợ khách hàng.xlsx");
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      setMessage({ text: "Đã tải file Excel. Mở trong mục Tải xuống của máy.", error: false });
    } catch {
      setMessage({ text: "Mất kết nối khi tạo file. Kiểm tra mạng rồi bấm lại.", error: true });
    } finally { setBusy(false); }
  }

  return <Dialog title="Xuất Excel công nợ khách hàng" size="lg" onClose={onClose} description="Bảng đối chiếu công nợ theo mẫu in của cửa hàng: hàng và dịch vụ từng ngày, tiền đã trả, số dư cuối kỳ.">
    <form ref={form} className="form-stack" onSubmit={(event) => { event.preventDefault(); void run(); }}>
      <div className={`date-field-quick ${styles.presets}`} role="group" aria-label="Chọn nhanh khoảng ngày">
        {presets.map((item) => <button key={item.label} type="button" disabled={busy} aria-pressed={item.from === period.from && item.to === period.to}
          onClick={() => { change({ from: item.from, to: item.to }); setPreset((count) => count + 1); }}>{item.label}</button>)}
      </div>
      <div className={styles.dates} key={preset}>
        <DateField name="from" label="Từ ngày" defaultValue={period.from} quick={false} disabled={busy} onChange={(from) => change({ from })} />
        <DateField name="to" label="Đến ngày" defaultValue={period.to} quick={false} disabled={busy} onChange={(to) => change({ to })} />
      </div>
      <div className="field"><label htmlFor="period-export-search">Khách hàng</label>
        <input id="period-export-search" type="search" value={search} placeholder="Tìm theo tên hoặc mã" autoComplete="off" onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} /></div>
      <div className={styles.choice}><strong aria-live="polite">{chosen.size ? `Xuất ${chosen.size} khách đã chọn` : "Chưa chọn khách nào: xuất tất cả khách có phát sinh trong kỳ"}</strong>
        {chosen.size > 0 && <button type="button" className="link-button" disabled={busy} onClick={() => { setChosen(new Set()); setMessage(null); }}>Bỏ chọn hết</button>}</div>
      <ul className={styles.list} aria-label="Chọn khách hàng">
        {shown.map((row) => <li key={row.id}><label><input type="checkbox" checked={chosen.has(row.id)} disabled={busy} onChange={() => toggle(row.id)} /><span>{row.display_name}</span><small className="mono muted">{row.code}</small></label></li>)}
        {!shown.length && <li className="empty-inline">Không có khách hàng phù hợp.</li>}
      </ul>
      <div className={styles.foot}>
        {message && (message.error ? <p className="form-message error" role="alert">{message.text}</p> : <p className={styles.status} role="status">{message.text}</p>)}
        <button type="submit" className="button button-primary" disabled={busy}><FileSpreadsheet aria-hidden size={18} />{busy ? "Đang tạo…" : "Tải file Excel"}</button>
      </div>
    </form>
  </Dialog>;
}
