import { randomUUID } from "node:crypto";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { SendToCustomerZalo } from "@/components/zalo/send-to-customer";
import { loadCompanyProfile } from "@/lib/company/profile";
import { requireInternalPermission } from "@/lib/access/context";
import { formatVnd, vnd } from "@/lib/core/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { shortVnd } from "@/modules/dashboard/format";
import { groupDebtsByCustomer, matchesCustomer, type OpenReceivable } from "@/modules/finance/customer-debts";
import { financeSourceLabel } from "@/modules/finance/presentation";
import { QuickPaymentForm } from "@/modules/finance/quick-payment-form";
import type { MoneyAccount } from "@/modules/finance/quick-payment";
import { paymentReceivedMessage, zaloChatLink } from "@/modules/zalo/customer-messages";

type Query = { customer?: string; payment?: string; q?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIMIT = 5000;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
const localNow = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()).replace(" ", "T");

/** Thu tiền theo giao diện gọn (14/12): chọn khách đang nợ → một màn ghi thu → màn "Đã thu" có gửi biên nhận Zalo. */
export default async function QuickPaymentPage({ searchParams }: { searchParams: Promise<Query> }) {
  const access = await requireInternalPermission("finance.payment.post");
  const query = await searchParams;
  const customerId = UUID.test(query.customer ?? "") ? query.customer! : null;
  const paymentId = UUID.test(query.payment ?? "") ? query.payment! : null;
  const supabase = await createServerSupabase();

  let request = supabase.from("receivable_read").select("id, customer_id, customer_name, site_name, source_label, due_date, outstanding_amount_vnd::text, state")
    .eq("branch_id", access.branchId).gt("outstanding_amount_vnd", 0);
  if (customerId) request = request.eq("customer_id", customerId);
  const { data, error } = await request.order("due_date").order("id").limit(LIMIT);
  if (error) throw new Error("Không thể tải công nợ khách hàng.");
  const debts = groupDebtsByCustomer((data ?? []) as OpenReceivable[], today());

  if (!customerId) {
    const search = (query.q ?? "").slice(0, 80);
    const shown = debts.filter((debt) => matchesCustomer(debt.customerName, search));
    return <div className="page-stack debts">
      <header className="page-heading"><div><h1>Thu tiền</h1><p className="lede">Chọn khách trả tiền. Khách quá hạn lâu nhất ở trên cùng.</p></div></header>
      <form className="debts-search" action="/admin/debts/thu-tien" role="search">
        <label className="sr-only" htmlFor="pay-q">Tên khách trả tiền</label>
        <input id="pay-q" name="q" type="search" defaultValue={search} placeholder="Gõ tên khách trả tiền" autoComplete="off" />
        <button type="submit" className="button button-secondary">Tìm</button>
      </form>
      {!shown.length ? <p className="empty-inline debts-empty">{debts.length ? "Không có khách nào khớp tên này." : "Không có khách nào đang nợ."}</p>
        : <ul className="pay-pick">{shown.map((debt) => <li key={debt.customerId}><Link href={`/admin/debts/thu-tien?customer=${debt.customerId}`}>
          <span><strong>{debt.customerName}</strong><small>Đang nợ {shortVnd(debt.totalVnd)}</small></span>
          {debt.overdueVnd > 0n && <span className="debt-badge late">quá hạn {shortVnd(debt.overdueVnd)}</span>}</Link></li>)}</ul>}
    </div>;
  }

  const [customerResult, accountResult, paymentResult, company] = await Promise.all([
    supabase.from("customers").select("id, display_name, phone").eq("id", customerId).eq("branch_id", access.branchId).maybeSingle(),
    supabase.from("finance_accounts").select("id, code, name, account_kind, shown_to_customers").eq("branch_id", access.branchId).eq("active", true).order("code").limit(100),
    paymentId ? supabase.from("payment_read").select("id, payment_number, amount_vnd::text, method, effective_at").eq("id", paymentId).eq("branch_id", access.branchId).eq("customer_id", customerId).maybeSingle() : Promise.resolve({ data: null }),
    paymentId ? loadCompanyProfile(supabase).catch(() => null) : Promise.resolve(null),
  ]);
  const customer = customerResult.data as { id: string; display_name: string; phone: string | null } | null;
  if (!customer) return <div className="page-stack debts"><h1>Thu tiền</h1><p className="form-message">Không tìm thấy khách này. <Link href="/admin/debts/thu-tien">Chọn khách khác</Link></p></div>;
  const debt = debts[0];
  const owedVnd = debt?.totalVnd ?? 0n;
  const payment = paymentResult.data as { id: string; payment_number: string; amount_vnd: string; method: string; effective_at: string } | null;

  if (payment) {
    const text = paymentReceivedMessage({ company: company?.legal_name ?? null, paymentNumber: payment.payment_number, customerName: customer.display_name,
      amountVnd: payment.amount_vnd, paidAt: payment.effective_at, outstandingVnd: owedVnd.toString() });
    return <div className="page-stack debts">
      <section className="pay-done" aria-labelledby="pay-done-title">
        <CircleCheck aria-hidden size={56} strokeWidth={1.8} />
        <h1 id="pay-done-title">Đã thu {formatVnd(vnd(payment.amount_vnd))}</h1>
        <p>{customer.display_name} · {payment.method === "CASH" ? "Tiền mặt" : "Chuyển khoản"} · {owedVnd > 0n ? `còn nợ ${formatVnd(vnd(owedVnd.toString()))}` : "đã hết nợ"}</p>
        <p className="muted">Phiếu thu {payment.payment_number}. Tiền đã trừ vào khoản đến hạn sớm nhất trước.</p>
      </section>
      <SendToCustomerZalo label="Gửi biên nhận qua Zalo" text={text} zaloUrl={zaloChatLink(customer.phone)}
        pdfUrl={`/api/payments/${payment.id}/voucher/pdf`} pdfName={`${payment.payment_number}.pdf`} />
      <div className="pay-done-actions">
        <Link className="button button-secondary" href="/admin">Về Hôm nay</Link>
        <Link className="button button-secondary" href="/admin/debts">Về Công nợ</Link>
      </div>
    </div>;
  }

  const accounts: MoneyAccount[] = ((accountResult.data ?? []) as { id: string; code: string; name: string; account_kind: "CASH" | "BANK"; shown_to_customers: boolean | null }[])
    .map((row) => ({ id: row.id, code: row.code, name: row.name, kind: row.account_kind, shownToCustomers: !!row.shown_to_customers }));
  return <div className="page-stack debts">
    <header className="page-heading"><div><h1>Thu tiền</h1><p className="lede"><Link href="/admin/debts/thu-tien">Đổi khách</Link> · <Link href={`/admin/receivables?customer=${customer.id}`}>Ghi thu chi tiết từng khoản</Link></p></div></header>
    {!debt ? <p className="empty-inline debts-empty">{customer.display_name} không còn nợ.</p>
      : <QuickPaymentForm customerId={customer.id} customerName={customer.display_name} totalVnd={debt.totalVnd.toString()} overdueVnd={debt.overdueVnd.toString()}
        obligations={debt.lines.map((line) => ({ id: line.id, sourceLabel: `${financeSourceLabel(line.source_label)}${line.site_name ? ` · ${line.site_name}` : ""}`, dueDate: line.due_date, outstandingAmountVnd: line.outstanding_amount_vnd }))}
        accounts={accounts} defaultEffectiveAt={localNow()} operationId={randomUUID()} actorScope={`${access.authUserId}:${access.branchId}`} />}
  </div>;
}
