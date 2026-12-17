"use client";

import { useId, useState, type ReactNode } from "react";
import { MessageCircle } from "lucide-react";

/**
 * Nút "Nhắc" ở Công nợ (Owner 16/12): bấm Nhắc thì hiện tin soạn sẵn ngay dưới hàng nút — các nút không đổi chỗ. Chỉ hai nút:
 * "Chép tin" và "Mở Zalo khách"; nhân viên dán vào Zalo rồi tự bấm Gửi. Ứng dụng không tự gửi tin nào.
 * `listText` (nếu có) là tin kèm danh sách đơn, chép bằng nút riêng.
 */
export function DebtReminder({ text, listText, zaloUrl, children, inline = false }: {
  text: string; listText?: string | null; zaloUrl: string | null; children?: ReactNode;
  /** Công nợ màn rộng (Owner 17/12): tin xem trước luôn hiện ở cột phải, không có nút "Nhắc". Vẫn chỉ chép tin và mở Zalo. */
  inline?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const panelId = useId();

  function copy(value: string, done: string) {
    const clipboard = typeof navigator === "undefined" ? undefined : navigator.clipboard;
    if (!clipboard) { setStatus("Không chép được; chọn và chép tin ở trên."); return; }
    void clipboard.writeText(value).then(() => setStatus(done), () => setStatus("Không chép được; chọn và chép tin ở trên."));
  }

  if (inline) return <div className="debt-remind-body debt-remind-inline">{body()}</div>;

  function body() {
    return <>
      <pre className="debt-remind-text">{text}</pre>
      <div className="debt-remind-actions">
        <button type="button" className="button button-primary" onClick={() => copy(text, zaloUrl ? "Đã chép tin. Bấm “Mở Zalo khách”, dán vào khung chat rồi bấm Gửi." : "Đã chép tin. Mở Zalo của khách, dán vào rồi bấm Gửi.")}>Chép tin</button>
        {zaloUrl
          ? <a className="button button-secondary" href={zaloUrl} target="_blank" rel="noopener noreferrer">Mở Zalo khách</a>
          : <span className="button button-secondary" aria-disabled="true">Mở Zalo khách</span>}
      </div>
      {listText && <button type="button" className="link-button" onClick={() => copy(listText, "Đã chép tin kèm danh sách đơn.")}>Chép kèm danh sách đơn</button>}
      {!zaloUrl && <p className="muted">Khách chưa có số di động dùng Zalo; thêm số ở hồ sơ khách để mở Zalo trực tiếp.</p>}
      <p className="form-message debt-remind-status" role="status">{status}</p>
    </>;
  }

  return <>
    <div className="debt-card-actions">
      <button type="button" className="button button-secondary" aria-expanded={open} aria-controls={panelId}
        onClick={() => { setOpen(!open); setStatus(""); }}><MessageCircle aria-hidden size={18} />Nhắc</button>
      {children}
    </div>
    {open && <div className="debt-remind-body" id={panelId}>{body()}</div>}
  </>;
}
