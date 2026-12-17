import { randomUUID } from "node:crypto";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { SendToCustomerZalo } from "@/components/zalo/send-to-customer";
import { loadCompanyProfile } from "@/lib/company/profile";
import { requireInternalPermission } from "@/lib/access/context";
import { formatBusinessDate } from "@/lib/core/business-time";
import { formatVnd, vnd } from "@/lib/core/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { shortVnd } from "@/modules/dashboard/format";
import { loadTodayReceived } from "@/modules/dashboard/home";
import { debtTotals, filterDebts, groupDebtsByCustomer, overdueSince, payFilter, type OpenReceivable, type PayFilter } from "@/modules/finance/customer-debts";
import { financeSourceLabel } from "@/modules/finance/presentation";
import { QuickPaymentForm } from "@/modules/finance/quick-payment-form";
import type { MoneyAccount } from "@/modules/finance/quick-payment";
import { paymentReceivedMessage, zaloChatLink } from "@/modules/zalo/customer-messages";

type Query = { customer?: string; payment?: string; q?: string; loc?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIMIT = 5000;
const OPEN_LINES = 5;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
const localNow = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()).replace(" ", "T");
const money = (value: bigint) => formatVnd(vnd(value.toString()));
const FILTERS: { key: PayFilter; label: string }[] = [{ key: "tat-ca", label: "Tất cả" }, { key: "qua-han", label: "Quá hạn" }, { key: "no-nhieu", label: "Nợ nhiều nhất" }];

/**
 * Thu tiền theo giao diện gọn (14/12): chọn khách đang nợ → một màn ghi thu → màn "Đã thu" có gửi biên nhận Zalo.
 * Màn rộng (Owner 17/12, từ 1024px): số liệu trên cùng, danh sách khách bên trái, khách đang chọn và ô thu tiền bên phải.
 * Điện thoại giữ nguyên: chưa chọn khách thì chỉ thấy danh sách, chọn rồi thì chỉ thấy phần thu tiền.
 */
export default async function QuickPaymentPage({ searchParams }: { searchParams: Promise<Query> }) {
  const access = await requireInternalPermission("finance.payment.post");
  const query = await searchParams;
  const customerId = UUID.test(query.customer ?? "") ? query.customer! : null;
  const paymentId = UUID.test(query.payment ?? "") ? query.payment! : null;
  const search = (query.q ?? "").slice(0, 80);
  const filter = payFilter(query.loc);
  const supabase = await createServerSupabase();

  const [receivables, received] = await Promise.all([
    supabase.from("receivable_read").select("id, customer_id, customer_name, site_name, source_label, due_date, outstanding_amount_vnd::text, state")
      .eq("branch_id", access.branchId).gt("outstanding_amount_vnd", 0).order("due_date").order("id").limit(LIMIT),
    access.permissions.has("finance.ar.read") ? loadTodayReceived(supabase, access.branchId) : Promise.resolve(undefined),
  ]);
  if (receivables.error) throw new Error("Không thể tải công nợ khách hàng.");
  const all = groupDebtsByCustomer((receivables.data ?? []) as OpenReceivable[], today());
  const totals = debtTotals(all);
  const shown = filterDebts(all, filter, search);
  const href = (params: { customer?: string | null; loc?: PayFilter; q?: string }) => {
    const next = new URLSearchParams();
    if (params.customer) next.set("customer", params.customer);
    if (params.q) next.set("q", params.q);
    if (params.loc && params.loc !== "tat-ca") next.set("loc", params.loc);
    return next.size ? `/admin/debts/thu-tien?${next}` : "/admin/debts/thu-tien";
  };
  const keep = { q: search || undefined, loc: filter };

  const list = <section className="pay-list-col" aria-label="Khách đang nợ">
    <form className="debts-search" action="/admin/debts/thu-tien" role="search">
      {filter !== "tat-ca" && <input type="hidden" name="loc" value={filter} />}
      {customerId && <input type="hidden" name="customer" value={customerId} />}
      <label className="sr-only" htmlFor="pay-q">Tên khách trả tiền</label>
      <input id="pay-q" name="q" type="search" defaultValue={search} placeholder="Gõ tên khách trả tiền" autoComplete="off" />
      <button type="submit" className="button button-secondary">Tìm</button>
    </form>
    <nav className="debts-chips pay-filters wide-only" aria-label="Lọc khách nợ">{FILTERS.map((item) =>
      <Link key={item.key} scroll={false} href={href({ customer: customerId, q: keep.q, loc: item.key })} aria-current={filter === item.key ? "true" : undefined}>{item.label}</Link>)}</nav>
    {!shown.length ? <p className="empty-inline debts-empty">{all.length ? "Không có khách nào khớp tên này." : "Không có khách nào đang nợ."}</p>
      : <ul className="pay-pick">{shown.map((debt) => <li key={debt.customerId}><Link scroll={false} href={href({ customer: debt.customerId, ...keep })}
        aria-current={debt.customerId === customerId ? "true" : undefined}>
        <span><strong>{debt.customerName}</strong>
          <small className="phone-only">Đang nợ {shortVnd(debt.totalVnd)}</small>
          <small className="wide-only">Nợ {shortVnd(debt.totalVnd)}{debt.overdueVnd > 0n && <> · <span className="pay-late-text">quá hạn {shortVnd(debt.overdueVnd)}</span></>}</small></span>
        {debt.overdueVnd > 0n && <>
          <span className="debt-badge late phone-only">quá hạn {shortVnd(debt.overdueVnd)}</span>
          <span className="debt-badge late wide-only">quá hạn {debt.oldestOverdueDays} ngày</span></>}</Link></li>)}</ul>}
  </section>;

  const stats = <div className="pay-stats wide-only" aria-label="Số liệu công nợ">
    <div><small>Tổng khách đang nợ</small><strong title={money(totals.totalVnd)}>{shortVnd(totals.totalVnd)}</strong><span>{all.length} khách</span></div>
    <div className="overdue"><small>Tổng quá hạn</small><strong title={money(totals.overdueVnd)}>{shortVnd(totals.overdueVnd)}</strong><span>{totals.overdueCustomers} khách</span></div>
    {received !== undefined && <div><small>Đã thu hôm nay</small><strong title={received === null ? undefined : money(received)}>{received === null ? "—" : shortVnd(received)}</strong>
      <span>{received === null ? "Chưa tải được" : "từ các phiếu thu trong ngày"}</span></div>}
  </div>;

  const lede = <p className="lede">Chọn khách trả tiền. Khách quá hạn lâu nhất ở trên cùng.</p>;
  const layout = (detail: React.ReactNode, phoneHead?: React.ReactNode) => <div className={`page-stack debts pay-desk${customerId ? " pay-picked" : ""}`}>
    <header className={`page-heading${phoneHead === null ? " wide-only" : ""}`}><div><h1>Thu tiền</h1>
      {phoneHead ? <><div className="phone-only">{phoneHead}</div><div className="wide-only">{lede}</div></> : lede}</div></header>
    {stats}
    <div className="pay-cols">{list}<section className="pay-detail-col" aria-label="Thu tiền của khách">{detail}</section></div>
  </div>;

  if (!customerId) return layout(<p className="pay-detail-empty">Chọn một khách bên trái để thu tiền</p>);

  const [customerResult, accountResult, paymentResult, company] = await Promise.all([
    supabase.from("customers").select("id, display_name, phone").eq("id", customerId).eq("branch_id", access.branchId).maybeSingle(),
    supabase.from("finance_accounts").select("id, code, name, account_kind, shown_to_customers").eq("branch_id", access.branchId).eq("active", true).order("code").limit(100),
    paymentId ? supabase.from("payment_read").select("id, payment_number, amount_vnd::text, method, effective_at").eq("id", paymentId).eq("branch_id", access.branchId).eq("customer_id", customerId).maybeSingle() : Promise.resolve({ data: null }),
    paymentId ? loadCompanyProfile(supabase).catch(() => null) : Promise.resolve(null),
  ]);
  const customer = customerResult.data as { id: string; display_name: string; phone: string | null } | null;
  const changeCustomer = <Link href={href(keep)}>Chọn khách khác</Link>;
  if (!customer) return layout(<p className="form-message">Không tìm thấy khách này. {changeCustomer}</p>);
  const debt = all.find((item) => item.customerId === customer.id);
  const owedVnd = debt?.totalVnd ?? 0n;
  const payment = paymentResult.data as { id: string; payment_number: string; amount_vnd: string; method: string; effective_at: string } | null;

  if (payment) {
    const text = paymentReceivedMessage({ company: company?.legal_name ?? null, paymentNumber: payment.payment_number, customerName: customer.display_name,
      amountVnd: payment.amount_vnd, paidAt: payment.effective_at, outstandingVnd: owedVnd.toString() });
    return layout(<>
      <section className="pay-done" aria-labelledby="pay-done-title">
        <CircleCheck aria-hidden size={56} strokeWidth={1.8} />
        <h1 id="pay-done-title">Đã thu {formatVnd(vnd(payment.amount_vnd))}</h1>
        <p>{customer.display_name} · {payment.method === "CASH" ? "Tiền mặt" : "Chuyển khoản"} · {owedVnd > 0n ? `còn nợ ${money(owedVnd)}` : "đã hết nợ"}</p>
        <p className="muted">Phiếu thu {payment.payment_number}. Tiền đã trừ vào khoản đến hạn sớm nhất trước.</p>
      </section>
      <SendToCustomerZalo label="Gửi biên nhận qua Zalo" text={text} zaloUrl={zaloChatLink(customer.phone)}
        pdfUrl={`/api/payments/${payment.id}/voucher/pdf`} pdfName={`${payment.payment_number}.pdf`} />
      <div className="pay-done-actions">
        <Link className="button button-secondary" href="/admin">Về Hôm nay</Link>
        <Link className="button button-secondary" href="/admin/debts">Về Công nợ</Link>
      </div>
    </>, null);
  }

  const detailLinks = <p className="lede"><Link href={href(keep)}>Đổi khách</Link> · <Link href={`/admin/receivables?customer=${customer.id}`}>Ghi thu chi tiết từng khoản</Link></p>;
  if (!debt) return layout(<p className="empty-inline debts-empty">{customer.display_name} không còn nợ.</p>, detailLinks);

  const accounts: MoneyAccount[] = ((accountResult.data ?? []) as { id: string; code: string; name: string; account_kind: "CASH" | "BANK"; shown_to_customers: boolean | null }[])
    .map((row) => ({ id: row.id, code: row.code, name: row.name, kind: row.account_kind, shownToCustomers: !!row.shown_to_customers }));
  const since = overdueSince(debt);
  const lineLabel = (line: OpenReceivable) => `${financeSourceLabel(line.source_label)}${line.site_name ? ` · ${line.site_name}` : ""}`;
  const doneHref = href({ customer: customer.id, ...keep });
  return layout(<>
    <div className="pay-customer wide-only">
      <div className="pay-customer-head">
        <div><h2>{customer.display_name}</h2>{customer.phone ? <a href={`tel:${customer.phone}`}>{customer.phone}</a> : <span className="muted">Chưa có số điện thoại</span>}</div>
        <div className="pay-customer-owed"><small>Đang nợ</small><strong>{money(debt.totalVnd)}</strong>
          {debt.overdueVnd > 0n && <span>Quá hạn {money(debt.overdueVnd)}{since && ` từ ${formatBusinessDate(since)}`}</span>}</div>
      </div>
      <div className="pay-lines-head"><h3>Đơn còn nợ</h3><Link className="home-see-all" href={`/admin/receivables?customer=${customer.id}`}>Xem tất cả ({debt.lines.length})</Link></div>
      <ul className="pay-lines">{debt.lines.slice(0, OPEN_LINES).map((line) => <li key={line.id} className={line.state === "OVERDUE" ? "late" : undefined}>
        <span><strong>{lineLabel(line)}</strong><small>hạn {formatBusinessDate(line.due_date)}{line.state === "OVERDUE" && " · quá hạn"}</small></span>
        <b>{formatVnd(vnd(line.outstanding_amount_vnd))}</b></li>)}</ul>
    </div>
    <QuickPaymentForm key={customer.id} partyId={customer.id} partyName={customer.display_name} totalVnd={debt.totalVnd.toString()} overdueVnd={debt.overdueVnd.toString()}
      obligations={debt.lines.map((line) => ({ id: line.id, sourceLabel: lineLabel(line), dueDate: line.due_date, outstandingAmountVnd: line.outstanding_amount_vnd }))}
      accounts={accounts} defaultEffectiveAt={localNow()} operationId={randomUUID()} actorScope={`${access.authUserId}:${access.branchId}`}
      doneHref={doneHref} wideExtras />
  </>, detailLinks);
}
