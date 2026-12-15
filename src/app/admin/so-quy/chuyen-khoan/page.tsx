import { randomUUID } from "node:crypto";
import Link from "next/link";
import { requireInternalPermission } from "@/lib/access/context";
import { formatBusinessDateTime } from "@/lib/core/business-time";
import { formatVnd, vnd } from "@/lib/core/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { dismissBankTransactionAction, resolveBankTransactionAction } from "@/modules/finance/actions";
import { BANK_REASON, suggestCustomers, type WaitingCustomer } from "@/modules/finance/bank-waiting";

type Line = { id: string; amount_vnd: string; content: string | null; gateway: string | null; reference_code: string | null; transaction_at: string; reason: string;
  customer_id: string | null; payment_request: { code: string } | null };
const UUID = /^[0-9a-f-]{36}$/i;

/**
 * Chuyển khoản chờ xử lý gọn (Sổ quỹ gọn phần 3): mỗi khoản tiền về chưa nhận ra khách là một thẻ — số tiền, nội dung chuyển khoản,
 * vì sao chờ — với nút "Ghi cho <khách>" cho khách có vẻ là người chuyển, chọn khách khác, hoặc "Không phải tiền khách trả".
 * Dùng đúng hai lệnh của Sổ quỹ chi tiết (ghi phiếu thu trừ nợ cũ nhất trước / bỏ qua không ghi sổ).
 */
export default async function BankWaitingPage({ searchParams }: { searchParams: Promise<{ notice?: string; error?: string; payment?: string }> }) {
  const access = await requireInternalPermission("finance.payment.post");
  const query = await searchParams;
  const supabase = await createServerSupabase();
  const [lineResult, customerResult] = await Promise.all([
    supabase.from("bank_transactions").select("id, amount_vnd::text, content, gateway, reference_code, transaction_at, reason, customer_id, payment_request:payment_requests(code)")
      .eq("branch_id", access.branchId).eq("state", "NEEDS_REVIEW").order("received_at", { ascending: false }).limit(50),
    supabase.from("customers").select("id, code, display_name, phone").eq("branch_id", access.branchId).eq("active", true).order("display_name").limit(1000),
  ]);
  if (lineResult.error || customerResult.error) throw new Error("Không thể tải các khoản chuyển khoản chờ xử lý.");
  const lines = (lineResult.data ?? []) as unknown as Line[];
  const customers: WaitingCustomer[] = ((customerResult.data ?? []) as { id: string; code: string; display_name: string; phone: string | null }[])
    .map((row) => ({ id: row.id, code: row.code, name: row.display_name, phone: row.phone }));
  const paymentId = query.payment && UUID.test(query.payment) ? query.payment : null;
  const total = lines.reduce((sum, line) => sum + BigInt(line.amount_vnd), 0n);

  return <div className="page-stack debts bank-waiting">
    <header className="page-heading"><div><h1>Chuyển khoản chờ xử lý</h1>
      <p className="lede">Tiền đã vào ngân hàng nhưng chưa biết của khách nào · <Link href="/admin/so-quy">Về Sổ quỹ</Link></p></div></header>

    {query.notice === "bank-transaction-posted" && <p className="form-message success" role="status">Đã ghi phiếu thu và trừ nợ khách (khoản cũ nhất trước).
      {paymentId && <> <a href={`/api/payments/${paymentId}/voucher/pdf`}>Tải phiếu thu</a></>}</p>}
    {query.notice === "bank-transaction-dismissed" && <p className="form-message success" role="status">Đã bỏ qua khoản đó, không ghi vào sổ.</p>}
    {query.error && <p className="form-message error" role="alert">{query.error}</p>}

    {lines.length === 0 ? <p className="empty-inline debts-empty">Không còn khoản nào chờ. Khách chuyển khoản có ghi mã đơn hoặc mã khách thì tiền tự vào sổ.</p>
      : <>
        <p className="bank-waiting-sum"><strong>{lines.length} khoản</strong> · tổng {formatVnd(vnd(total.toString()))}</p>
        <ul className="debts-list bank-waiting-list">{lines.map((line) => {
          const picks = suggestCustomers(line.content, customers, line.customer_id);
          return <li key={line.id} className="bank-waiting-card">
            <div className="bank-waiting-head"><strong>+{formatVnd(vnd(line.amount_vnd))}</strong><span>{formatBusinessDateTime(line.transaction_at)} · {line.gateway ?? "Ngân hàng"}</span></div>
            <p className="bank-waiting-content">{line.content?.trim() || "Không có nội dung chuyển khoản"}</p>
            <p className="muted bank-waiting-reason">{BANK_REASON[line.reason] ?? "Cần kiểm tra"}{line.payment_request ? ` · yêu cầu ${line.payment_request.code}` : ""}</p>
            {picks.length > 0 && <div className="bank-waiting-picks">{picks.map((customer, index) => <form key={customer.id} action={resolveBankTransactionAction}>
              <input type="hidden" name="transactionId" value={line.id} /><input type="hidden" name="customerId" value={customer.id} />
              <input type="hidden" name="operationId" value={randomUUID()} /><input type="hidden" name="back" value="so-quy" />
              <button className={`button ${index === 0 ? "button-primary" : "button-secondary"}`} type="submit">Ghi cho {customer.name}</button></form>)}</div>}
            <details className="bank-waiting-other"><summary>{picks.length ? "Của khách khác" : "Chọn khách đã chuyển"}</summary>
              <form action={resolveBankTransactionAction} className="bank-waiting-choose">
                <input type="hidden" name="transactionId" value={line.id} /><input type="hidden" name="operationId" value={randomUUID()} /><input type="hidden" name="back" value="so-quy" />
                <label className="sr-only" htmlFor={`bank-customer-${line.id}`}>Khách hàng</label>
                <select id={`bank-customer-${line.id}`} name="customerId" required defaultValue=""><option value="" disabled>Chọn khách hàng</option>
                  {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name} · {customer.code}</option>)}</select>
                <button className="button button-primary" type="submit">Ghi phiếu thu</button>
              </form></details>
            <form action={dismissBankTransactionAction}>
              <input type="hidden" name="transactionId" value={line.id} /><input type="hidden" name="operationId" value={randomUUID()} /><input type="hidden" name="back" value="so-quy" />
              <button className="bank-waiting-skip" type="submit">Không phải tiền khách trả — bỏ qua</button></form>
          </li>;
        })}</ul>
      </>}
    <p className="muted"><Link href="/admin/cashbook#bank">Xem ở Sổ quỹ chi tiết</Link></p>
  </div>;
}
