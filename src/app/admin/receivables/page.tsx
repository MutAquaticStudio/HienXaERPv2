import { formatBusinessDate } from "@/lib/core/business-time";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { ActionNotice } from "@/components/sales/action-notice";
import { ListPager } from "@/components/ui/list-pager";
import { requireInternalPermission } from "@/lib/access/context";
import { CORE_LIST_PAGE_SIZE, parseCoreListQuery, ilikePattern } from "@/lib/core-list";
import { formatVnd, vnd } from "@/lib/core/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { ExistingPaymentAllocationForm, type ExistingPayment } from "@/modules/finance/existing-payment-allocation-form";
import { CommandRecoveryNotice } from "@/components/reliable-command-form";
import { PaymentForm, type PaymentTarget } from "@/modules/finance/payment-form";
import { CustomerCreditPanel, type CustomerCreditRow, type ReturnFinanceRow } from "@/modules/finance/customer-credit-panel";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { DebtTabs } from "@/components/finance/finance-tabs";
import { FormDialog } from "@/components/ui/form-dialog";
import { MoneyInput } from "@/components/ui/money-input";
import { recordCarriedDebtAction } from "@/modules/finance/actions";

type Receivable = { id: string; customer_id: string; site_id: string | null; customer_name: string; site_name: string | null; source_label: string; original_amount_vnd: string; outstanding_amount_vnd: string; due_date: string; recorded_at: string; state: string };
type Account = { id: string; code: string; name: string };
type Query = { notice?: string; error?: string; payment?: string; customer?: string; state?: string; q?: string; page?: string; paymentPage?: string; creditPage?: string; returnPage?: string };

function localNow() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()).replace(" ", "T");
}

export default async function ReceivablesPage({ searchParams }: { searchParams: Promise<Query> }) {
  const access = await requireInternalPermission("finance.ar.read");
  const query = await searchParams;
  const list = parseCoreListQuery(query);
  const customerId = /^[0-9a-f-]{36}$/i.test(query.customer ?? "") ? query.customer : undefined;
  const supabase = await createServerSupabase();
  let request = supabase.from("receivable_read").select("id, customer_id, site_id, customer_name, site_name, source_label, original_amount_vnd::text, outstanding_amount_vnd::text, due_date, recorded_at, state").eq("branch_id", access.branchId).gt("outstanding_amount_vnd", 0);
  if (list.q) request = request.or(`customer_name.ilike.${ilikePattern(list.q)},site_name.ilike.${ilikePattern(list.q)},source_label.ilike.${ilikePattern(list.q)}`);
  if (list.state) request = request.eq("state", list.state);
  if (customerId) request = request.eq("customer_id", customerId);
  const paymentList = parseCoreListQuery({ page: query.paymentPage });
  const creditList = parseCoreListQuery({ page: query.creditPage });
  const returnList = parseCoreListQuery({ page: query.returnPage });
  const canPost = access.permissions.has("finance.payment.post");
  const [pageResult, selectedResult, accountResult, partyResult, sourceResult, creditResult, returnResult] = await Promise.all([
    request.order("due_date").order("id").range(list.from, list.to + 1),
    customerId ? supabase.from("receivable_read").select("id, customer_id, customer_name, site_name, source_label, outstanding_amount_vnd::text, due_date").eq("branch_id", access.branchId).eq("customer_id", customerId).gt("outstanding_amount_vnd", 0).order("due_date").order("id").range(0, CORE_LIST_PAGE_SIZE) : Promise.resolve({ data: [], error: null }),
    customerId && canPost ? supabase.from("finance_accounts").select("id, code, name").eq("branch_id", access.branchId).eq("active", true).order("code").limit(100) : Promise.resolve({ data: [] }),
    customerId ? supabase.from("customers").select("display_name").eq("id", customerId).eq("branch_id", access.branchId).maybeSingle() : Promise.resolve({ data: null }),
    customerId && canPost ? supabase.from("payment_allocation_source_read").select("id, payment_number, available_amount_vnd::text, advance_remaining_vnd::text")
      .eq("branch_id", access.branchId).eq("direction", "RECEIPT").eq("customer_id", customerId).gt("available_amount_vnd", 0)
      .order("posted_at", { ascending: false }).order("id").range(paymentList.from, paymentList.to + 1) : Promise.resolve({ data: [], error: null }),
    customerId ? supabase.from("customer_credit_read").select("id, return_case_id, delivery_number, order_number, approved_credit_vnd::text, amount_vnd::text, remaining_vnd::text, refunded_vnd::text, offset_vnd::text")
      .eq("branch_id", access.branchId).eq("customer_id", customerId).order("approved_at", { ascending: false }).order("id").range(creditList.from, creditList.to + 1) : Promise.resolve({ data: [], error: null }),
    customerId ? supabase.from("customer_return_finance_read").select("id, delivery_number, order_number, material_name_snapshot, base_quantity, maximum_credit_vnd::text, legacy_adjustment_exists, legacy_credit_amount_vnd::text")
      .eq("branch_id", access.branchId).eq("customer_id", customerId).order("id").range(returnList.from, returnList.to + 1) : Promise.resolve({ data: [], error: null }),
  ]);
  if (pageResult.error || selectedResult.error || sourceResult.error || creditResult.error || returnResult.error) throw new Error("Không thể tải phải thu.");
  const pageRows = (pageResult.data ?? []) as Receivable[];
  const hasNext = pageRows.length > CORE_LIST_PAGE_SIZE;
  const rows = pageRows.slice(0, CORE_LIST_PAGE_SIZE);
  const selectedFetched = (selectedResult.data ?? []) as Receivable[];
  const selected = selectedFetched.slice(0, CORE_LIST_PAGE_SIZE);
  const sourceFetched = (sourceResult.data ?? []) as ExistingPayment[];
  const paymentSources = sourceFetched.slice(0, CORE_LIST_PAGE_SIZE);
  const creditFetched = (creditResult.data ?? []) as CustomerCreditRow[];
  const credits = creditFetched.slice(0, CORE_LIST_PAGE_SIZE);
  const returnFetched = (returnResult.data ?? []) as ReturnFinanceRow[];
  const pendingReturns = returnFetched.slice(0, CORE_LIST_PAGE_SIZE);
  const accounts = (accountResult.data ?? []) as Account[];
  const selectedName = selected[0]?.customer_name ?? partyResult.data?.display_name;
  return <div className="page-stack ledger-desk"><header className="page-heading"><div><h1>Công nợ phải thu</h1><p className="lede">Theo dõi số phải thu còn lại sau các khoản điều chỉnh và thanh toán.</p></div><Link className="button button-secondary" href="/admin/cashbook">Mở sổ quỹ</Link></header><DebtTabs active="/admin/receivables" permissions={access.permissions} />
    <ActionNotice notice={query.notice} error={query.error} reference={query.payment} />
    <AutoFilterForm>{customerId && <input type="hidden" name="customer" value={customerId} />}<label>Tìm kiếm<input name="q" defaultValue={list.q} placeholder="Khách, công trình, nguồn" /></label><label>Trạng thái<select name="state" defaultValue={list.state}><option value="">Tất cả còn dư</option><option value="OVERDUE">Quá hạn</option></select></label>{(list.q || list.state || customerId) && <Link className="code-link" href="/admin/receivables">Xóa lọc</Link>}</AutoFilterForm>
    <div className="ledger-cols ledger-split">
    <section className={`ledger-detail-col ledger-party${customerId ? "" : " wide-only"}`} aria-label="Khách đang chọn">
    {!customerId && <p className="ledger-detail-empty">Chọn một khách bên trái để xem và ghi thu</p>}
    {customerId && <p className="form-message">Đang xem công nợ của {selectedName ?? "khách hàng đã chọn"}. Chọn các khoản cần thanh toán trước khi ghi thu.</p>}
    {customerId && selectedName && canPost && accounts.length > 0 && <FormDialog label="Ghi thu" title="Ghi thu" size="lg" buttonClassName="button button-primary"
      defaultOpen={!query.notice && !query.error && !query.payment && !query.paymentPage && !query.creditPage && !query.returnPage && !query.page}><PaymentForm actorScope={access.authUserId + ":" + access.branchId} direction="RECEIPT" partyId={customerId} partyName={selectedName} accounts={accounts} obligations={selected.map((item): PaymentTarget => ({ id: item.id, sourceLabel: `${item.source_label} · ${item.site_name ?? "Chưa gắn công trình"}`, dueDate: item.due_date, outstandingAmountVnd: item.outstanding_amount_vnd }))} initialHasNext={selectedFetched.length > CORE_LIST_PAGE_SIZE} defaultEffectiveAt={localNow()} redirectTo={`/admin/receivables?customer=${customerId}`} operationId={randomUUID()} /></FormDialog>}
    {customerId && selectedName && access.permissions.has("finance.ar.adjust") && <FormDialog label="Ghi nợ cũ chuyển sang" title="Ghi nợ cũ chuyển sang" size="lg" buttonClassName="button button-secondary">
      <form className="command-panel" action={recordCarriedDebtAction}><input type="hidden" name="customerId" value={customerId} /><input type="hidden" name="operationId" value={randomUUID()} />
        <p className="muted">Dùng cho công nợ của khách từ các kỳ trước khi dùng phần mềm. Khoản này hiện là &quot;Số dư đầu kỳ&quot; và được thu tiền như các khoản nợ khác.</p>
        <div className="field"><label>Số tiền còn nợ (VND)</label><MoneyInput name="amount" placeholder="100.000" required /></div>
        <div className="field"><label>Nợ tính đến ngày</label><input name="asOf" type="date" defaultValue={localNow().slice(0, 10)} max={localNow().slice(0, 10)} required /></div>
        <div className="field"><label>Ghi chú (nguồn của khoản nợ)</label><textarea name="note" minLength={3} maxLength={500} required placeholder="Ví dụ: nợ các tháng trước theo sổ" /></div>
        <button className="button button-primary action-full" type="submit">Ghi nợ cũ</button></form></FormDialog>}
    {customerId && selectedName && canPost && !accounts.length && <p className="form-message">Cần tạo tài khoản tiền tại Sổ quỹ trước khi ghi nhận thu.</p>}
    {customerId && selectedName && canPost && <ExistingPaymentAllocationForm actorScope={access.authUserId + ":" + access.branchId} direction="RECEIPT" partyId={customerId}
      payments={paymentSources} obligations={selected.map((item): PaymentTarget => ({ id: item.id, sourceLabel: item.source_label, dueDate: item.due_date, outstandingAmountVnd: String(item.outstanding_amount_vnd) }))}
      hasMore={selectedFetched.length > CORE_LIST_PAGE_SIZE} redirectTo={`/admin/receivables?customer=${customerId}`} operationId={randomUUID()} />}
    {customerId && canPost && paymentSources.length === 0 && <CommandRecoveryNotice command="allocate_payment" scope={`${access.authUserId}:${access.branchId}:RECEIPT:${customerId}`} />}
    {customerId && canPost && (paymentList.page > 1 || sourceFetched.length > CORE_LIST_PAGE_SIZE) && <nav className="list-pagination" aria-label="Phân trang phiếu tiền đã có"><span>Trang phiếu tiền {paymentList.page}</span><div className="action-cluster">
      {paymentList.page > 1 && <Link className="button button-secondary" href={`/admin/receivables?customer=${customerId}&paymentPage=${paymentList.page - 1}`}>Phiếu trước</Link>}
      {sourceFetched.length > CORE_LIST_PAGE_SIZE && <Link className="button button-secondary" href={`/admin/receivables?customer=${customerId}&paymentPage=${paymentList.page + 1}`}>Phiếu tiếp</Link>}
    </div></nav>}
    {customerId && <CustomerCreditPanel customerId={customerId} pending={pendingReturns} credits={credits} accounts={accounts}
      targetsHasNext={selectedFetched.length > CORE_LIST_PAGE_SIZE}
      targets={selected.map((item): PaymentTarget => ({ id: item.id, sourceLabel: item.source_label, dueDate: item.due_date, outstandingAmountVnd: String(item.outstanding_amount_vnd) }))}
      actorScope={`${access.authUserId}:${access.branchId}`} canApprove={access.permissions.has("finance.ar.adjust")} canSettle={canPost}
      approvalOperations={Object.fromEntries(pendingReturns.map(row => [row.id, randomUUID()]))}
      refundOperations={Object.fromEntries(credits.map(row => [row.id, randomUUID()]))}
      offsetOperations={Object.fromEntries(credits.map(row => [row.id, randomUUID()]))} defaultRefundedAt={localNow()} />}
    {customerId && [{ list: creditList, more: creditFetched.length > CORE_LIST_PAGE_SIZE, param: "creditPage", label: "khoản có" },
      { list: returnList, more: returnFetched.length > CORE_LIST_PAGE_SIZE, param: "returnPage", label: "hàng trả" }].map(pager =>
      (pager.list.page > 1 || pager.more) && <nav className="list-pagination" aria-label={`Phân trang ${pager.label}`} key={pager.param}>
        <span>Trang {pager.label} {pager.list.page}</span><div className="action-cluster">
          {pager.list.page > 1 && <Link className="button button-secondary" href={`/admin/receivables?customer=${customerId}&${pager.param}=${pager.list.page - 1}`}>Trang trước</Link>}
          {pager.more && <Link className="button button-secondary" href={`/admin/receivables?customer=${customerId}&${pager.param}=${pager.list.page + 1}`}>Trang sau</Link>}
        </div></nav>)}
    </section>
    <section className="card ledger-compact"><div className="section-head"><h2>{rows.length} khoản còn dư trên trang này</h2><span className="scope-chip">25 / trang</span></div><div className="table-wrap"><table><thead><tr><th>Khách / công trình</th><th>Nguồn</th><th className="wide-hide">Phát sinh</th><th>Hạn</th><th className="wide-hide">Gốc</th><th>Còn lại</th><th></th></tr></thead><tbody>{rows.map((item) => <tr key={item.id} aria-current={item.customer_id === customerId ? "true" : undefined}><td><Link className="ledger-row-link" href={`/admin/receivables?customer=${item.customer_id}`}>{item.customer_name}</Link><small className="table-subline">{item.site_name ?? "Chưa gắn công trình"}</small></td><td>{item.source_label}</td><td className="wide-hide">{formatBusinessDate(item.recorded_at)}</td><td>{formatBusinessDate(item.due_date)}</td><td className="mono wide-hide">{formatVnd(vnd(item.original_amount_vnd))}</td><td className="mono"><strong>{formatVnd(vnd(item.outstanding_amount_vnd))}</strong><small className="table-subline">{item.state === "OVERDUE" ? "Quá hạn" : "Còn hạn"}</small></td><td><Link className="code-link" href={`/admin/receivables/${item.id}`}>Chi tiết</Link> · <Link className="code-link" href={`/admin/receivables?customer=${item.customer_id}`}>Ghi thu</Link></td></tr>)}</tbody></table>{!rows.length && <p className="empty-inline">Không có khoản phải thu phù hợp.</p>}</div><ListPager page={list.page} hasNext={hasNext} params={{ q: list.q, state: list.state, customer: customerId }} /></section>
    </div>
  </div>;
}
