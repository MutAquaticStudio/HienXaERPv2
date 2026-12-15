"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Dialog } from "@/components/ui/dialog";
import { savePriceGroupAction, type PriceGroupResult } from "@/modules/pricing/price-group-actions";

/**
 * Mã nhóm tự sinh từ tên (Owner 15/12: chỉ gõ tên nhà, không phải nghĩ mã): bỏ dấu, viết hoa, khoảng trắng → "_".
 * Không bao giờ trùng mã nhóm đã có (kể cả nhóm đã ngừng), vì lưu trùng mã là sửa tên nhóm cũ.
 */
export function priceGroupCode(name: string, taken: readonly string[]) {
  const base = name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "D").toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 34).replace(/_+$/, "");
  const root = base.length >= 2 ? base : `NHOM${base ? `_${base}` : ""}`;
  const used = new Set(taken.map((code) => code.toUpperCase()));
  if (!used.has(root)) return root;
  for (let n = 2; ; n += 1) if (!used.has(`${root}_${n}`)) return `${root}_${n}`;
}

/** Nút "Tạo bảng giá mới" trên trang Giá bán: gõ tên (vd "Anh Hòa 125") → tạo nhóm giá → mở ngay bảng giá của nhóm để nhập giá. */
export function NewPriceBook({ takenCodes, takenNames }: { takenCodes: string[]; takenNames: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<{ code: string; name: string; operationId: string } | null>(null);
  const [result, setResult] = useState<PriceGroupResult | null>(null);
  const [pending, startTransition] = useTransition();

  function close() { setOpen(false); setResult(null); setSent(null); }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim().replace(/\s+/g, " ");
    if (!name) { setResult({ success: false, message: "Gõ tên bảng giá, ví dụ tên nhà hoặc tên khách." }); return; }
    // Thử lại sau lỗi chưa rõ kết quả: gửi đúng mã, tên và mã thao tác cũ để hệ thống không tạo trùng.
    const retry = sent?.name === name;
    if (!retry && takenNames.some((item) => item.toLocaleLowerCase("vi") === name.toLocaleLowerCase("vi"))) {
      setResult({ success: false, message: `Đã có bảng giá “${name}”. Chọn nó ở ô Bảng giá, hoặc đặt tên khác.` }); return;
    }
    const payload = retry && sent ? sent : { code: priceGroupCode(name, takenCodes), name, operationId: crypto.randomUUID() };
    setSent(payload);
    startTransition(async () => {
      try {
        const saved = await savePriceGroupAction({ operationId: payload.operationId, code: payload.code, name: payload.name, active: true });
        setResult(saved);
        if (saved.success) { close(); router.push(`/admin/products/pricing?book=${encodeURIComponent(payload.code)}`); }
      } catch {
        setResult({ success: false, outcomeUnknown: true, message: "Chưa rõ đã tạo được chưa. Bấm “Tạo lại” để kiểm tra; hệ thống không tạo trùng." });
      }
    });
  }

  return <>
    <button type="button" className="button button-primary" onClick={() => setOpen(true)}>+ Tạo bảng giá mới</button>
    {open && <Dialog title="Tạo bảng giá mới" eyebrow="Bảng giá riêng" onClose={close} initialFocusId="new-price-book-name"
      description="Mỗi nhà / mỗi khách một bảng giá. Tạo xong sẽ mở ngay bảng giá này để nhập giá; hàng chưa nhập giá thì theo giá chung.">
      <form className="form-grid" onSubmit={submit}>
        <div className="field field-full"><label htmlFor="new-price-book-name">Tên bảng giá *</label>
          <input id="new-price-book-name" name="name" required maxLength={80} autoComplete="off" placeholder="Ví dụ: Anh Hòa 125"
            onChange={() => { if (result && !result.outcomeUnknown) setResult(null); }} /></div>
        {result && !result.success && <p className="form-message field-full" role="status">{result.message}</p>}
        <div className="form-actions field-full">
          <button type="button" className="button button-secondary" onClick={close}>Thôi</button>
          <button className="button button-primary" type="submit" disabled={pending}>{pending ? "Đang tạo..." : result?.outcomeUnknown ? "Tạo lại" : "Tạo và nhập giá"}</button>
        </div>
      </form>
    </Dialog>}
  </>;
}
