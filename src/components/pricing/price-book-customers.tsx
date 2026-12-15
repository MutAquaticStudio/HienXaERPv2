"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { assignPriceGroupCustomerAction, type PriceGroupResult } from "@/modules/pricing/price-group-actions";

export type BookCustomer = { id: string; code: string; name: string; tierCode: string | null; tierName: string | null };

const plain = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

/**
 * "Khách dùng bảng giá này" trên trang Giá bán (Owner 15/12): khách trong nhóm được tính đúng giá nhóm và thấy giá đó khi
 * tự đặt trên app khách. Gõ tên để tìm khách, bấm "Gán"; "Bỏ ra" đưa khách về giá chung.
 */
export function PriceBookCustomers({ code, name, customers, canAssign }: { code: string; name: string; customers: BookCustomer[]; canAssign: boolean }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [result, setResult] = useState<PriceGroupResult | null>(null);
  // Một mã thao tác cho mỗi lần bấm; giữ lại khi chưa rõ kết quả để bấm lại không lưu trùng.
  const [attempt, setAttempt] = useState<{ key: string; operationId: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const members = customers.filter((customer) => customer.tierCode === code);
  const matches = useMemo(() => {
    const words = plain(search.trim());
    if (!words) return [];
    return customers.filter((customer) => customer.tierCode !== code && (plain(customer.name).includes(words) || plain(customer.code).includes(words))).slice(0, 6);
  }, [customers, code, search]);

  function run(customer: BookCustomer, next: string | null) {
    if (pending) return;
    const key = `${customer.id}:${next ?? ""}`;
    const operationId = attempt?.key === key ? attempt.operationId : crypto.randomUUID();
    setAttempt({ key, operationId });
    startTransition(async () => {
      let saved: PriceGroupResult;
      try { saved = await assignPriceGroupCustomerAction({ operationId, customerId: customer.id, code: next, expectedCode: customer.tierCode }); }
      catch { saved = { success: false, outcomeUnknown: true, message: "Chưa rõ đã lưu được chưa. Bấm lại đúng thao tác này để kiểm tra; hệ thống không lưu trùng." }; }
      setResult(saved);
      if (saved.success) { setAttempt(null); setSearch(""); router.refresh(); }
    });
  }

  return <section className="card card-pad price-book-customers" aria-labelledby="price-book-customers-title">
    <h2 id="price-book-customers-title">Khách dùng bảng giá “{name}”</h2>
    {members.length ? <ul className="price-book-members">{members.map((customer) => <li key={customer.id}>
      <span><strong>{customer.name}</strong> <small className="muted">{customer.code}</small></span>
      {canAssign && <button type="button" className="button button-secondary button-compact" disabled={pending} onClick={() => run(customer, null)}
        aria-label={`Bỏ ${customer.name} khỏi bảng giá`}>Bỏ ra</button>}
    </li>)}</ul>
      : <p className="quality-callout">Chưa có khách nào dùng bảng giá này, nên giá nhập ở đây chưa áp cho ai. Gán khách để khách được tính và thấy đúng giá này khi tự đặt hàng trên app.</p>}
    {members.length > 0 && <p className="muted price-book-customers-note">Khách trong bảng giá này đặt trên app sẽ thấy và được tính giá ở đây; hàng chưa nhập giá thì theo giá chung.</p>}
    {canAssign && <div className="price-book-assign">
      <label htmlFor="price-book-customer-search">Thêm khách vào bảng giá này</label>
      <input id="price-book-customer-search" type="search" value={search} autoComplete="off" placeholder="Gõ tên hoặc mã khách"
        onChange={(event) => { setSearch(event.target.value); if (!result?.outcomeUnknown) setResult(null); }} />
      {matches.length > 0 && <ul className="price-book-matches">{matches.map((customer) => <li key={customer.id}>
        <span><strong>{customer.name}</strong> <small className="muted">{customer.code}{customer.tierName ? ` · đang dùng bảng giá “${customer.tierName}”` : ""}</small></span>
        <button type="button" className="button button-primary button-compact" disabled={pending} onClick={() => run(customer, code)}
          aria-label={`Gán ${customer.name} vào bảng giá`}>{customer.tierName ? "Chuyển sang" : "Gán"}</button>
      </li>)}</ul>}
      {search.trim() && !matches.length && <p className="muted">Không thấy khách nào khớp.</p>}
    </div>}
    {result && <p className={`form-message${result.success ? " success" : ""}`} role="status">{result.message}</p>}
  </section>;
}
