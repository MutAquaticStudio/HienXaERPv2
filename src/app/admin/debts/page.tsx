import Link from "next/link";
import { redirect } from "next/navigation";
import { BanknoteArrowDown } from "lucide-react";
import { DebtTabs } from "@/components/finance/finance-tabs";
import { DebtReminder } from "@/components/zalo/debt-reminder";
import { loadCompanyProfile } from "@/lib/company/profile";
import { requireInternalAccess, requireInternalPermission } from "@/lib/access/context";
import { formatVnd, vnd } from "@/lib/core/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { shortVnd } from "@/modules/dashboard/format";
import { debtTotals, groupDebtsByCustomer, matchesCustomer, type OpenReceivable } from "@/modules/finance/customer-debts";
import { bankTransferNote } from "@/modules/finance/transfer-note";
import { debtReminderMessage, type DebtMessage, zaloChatLink } from "@/modules/zalo/customer-messages";

type Query = { tab?: string; loc?: string; q?: string };
const LIMIT = 5000;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());

/**
 * "Công nợ" theo giao diện gọn (14/12): mỗi khách một dòng, đã cộng sẵn; lọc khách quá hạn; Nhắc qua Zalo (mở Zalo với tin
 * soạn sẵn, nhân viên tự bấm gửi) và Thu tiền. Danh sách từng khoản vẫn ở "Phải thu khách hàng".
 */
export default async function DebtsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const access = await requireInternalAccess();
  const query = await searchParams;
  const canReceivable = access.permissions.has("finance.ar.read"), canPayable = access.permissions.has("finance.ap.read");
  if (canPayable && (query.tab === "phai-tra" || !canReceivable)) redirect("/admin/payables");
  if (!canReceivable) await requireInternalPermission("finance.ar.read");
  const canPost = access.permissions.has("finance.payment.post");

  const supabase = await createServerSupabase();
  const [receivables, company, bankResult] = await Promise.all([
    supabase.from("receivable_read").select("id, customer_id, customer_name, site_name, source_label, source_type, sales_order_id, recorded_at, due_date, outstanding_amount_vnd::text, state")
      .eq("branch_id", access.branchId).gt("outstanding_amount_vnd", 0).order("due_date").limit(LIMIT),
    loadCompanyProfile(supabase).catch(() => null),
    supabase.from("finance_accounts").select("bank_name, bank_account_number, bank_account_holder, bank_qr_note_prefix").eq("branch_id", access.branchId).eq("shown_to_customers", true).eq("active", true).maybeSingle(),
  ]);
  if (receivables.error) throw new Error("Không thể tải công nợ khách hàng.");
  const rows = (receivables.data ?? []) as OpenReceivable[];
  const all = groupDebtsByCustomer(rows, today());
  const totals = debtTotals(all);
  const overdueOnly = query.loc === "qua-han";
  const search = (query.q ?? "").slice(0, 80);
  const visible = all.filter((debt) => (!overdueOnly || debt.overdueVnd > 0n) && matchesCustomer(debt.customerName, search));

  const ids = visible.map((debt) => debt.customerId);
  const customerResult = ids.length ? await supabase.from("customers").select("id, code, phone").in("id", ids) : { data: [] };
  const customers = new Map(((customerResult.data ?? []) as { id: string; code: string; phone: string | null }[]).map((row) => [row.id, row]));
  const bank = bankResult.data as { bank_name: string; bank_account_number: string; bank_account_holder: string; bank_qr_note_prefix: string | null } | null;
  // Tài khoản nhận tiền: tài khoản đặt "hiện cho khách", nếu chưa có thì tài khoản ghi ở Cài đặt › Thông tin công ty.
  const account: DebtMessage["bank"] = bank ? { bankName: bank.bank_name, accountNumber: bank.bank_account_number, holder: bank.bank_account_holder }
    : company?.bank_account_number ? { bankName: company.bank_name, accountNumber: company.bank_account_number, holder: company.bank_account_holder } : null;
  const day = today();
  const href = (params: Record<string, string | undefined>) => {
    const search = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => !!entry[1]));
    return search.size ? `/admin/debts?${search}` : "/admin/debts";
  };

  return <div className="page-stack debts">
    <header className="page-heading"><div><h1>Công nợ</h1><p className="lede">Mỗi khách một dòng, đã cộng sẵn. Khách quá hạn lâu nhất ở trên cùng.</p></div></header>
    <DebtTabs active="/admin/debts" permissions={access.permissions} />
    <div className="debts-totals">
      <div><small>Tổng khách nợ</small><strong title={formatVnd(vnd(totals.totalVnd.toString()))}>{shortVnd(totals.totalVnd)}</strong><span>{all.length} khách</span></div>
      <div className="overdue"><small>Quá hạn</small><strong title={formatVnd(vnd(totals.overdueVnd.toString()))}>{shortVnd(totals.overdueVnd)}</strong><span>{totals.overdueCustomers} khách</span></div>
    </div>
    <form className="debts-search" action="/admin/debts" role="search">
      {overdueOnly && <input type="hidden" name="loc" value="qua-han" />}
      <label className="sr-only" htmlFor="debts-q">Tìm khách</label>
      <input id="debts-q" name="q" type="search" defaultValue={search} placeholder="Gõ tên khách" autoComplete="off" />
      <button type="submit" className="button button-secondary">Tìm</button>
    </form>
    <nav className="debts-chips" aria-label="Lọc khách nợ">
      <Link href={href({ q: search || undefined })} aria-current={!overdueOnly ? "true" : undefined}>Tất cả {all.length}</Link>
      <Link href={href({ loc: "qua-han", q: search || undefined })} aria-current={overdueOnly ? "true" : undefined}>Quá hạn {totals.overdueCustomers}</Link>
    </nav>
    {rows.length === LIMIT && <p className="muted">Đang hiện {LIMIT.toLocaleString("vi-VN")} khoản nợ đầu tiên; tổng có thể chưa đủ. Xem đủ ở “Phải thu khách hàng”.</p>}
    {!visible.length ? <p className="empty-inline debts-empty">{all.length ? "Không có khách nào khớp bộ lọc." : "Không còn khách nào nợ."}</p>
      : <ul className="debts-list">{visible.map((debt) => {
        const customer = customers.get(debt.customerId);
        const message: DebtMessage = { customerName: debt.customerName, today: day, bank: account,
          transferNote: bank && customer ? bankTransferNote(bank.bank_qr_note_prefix, null, customer.code) : null,
          lines: debt.lines.map((line) => ({ opening: line.source_type === "OPENING_BALANCE", orderKey: line.sales_order_id ?? line.id,
            recordedAt: line.recorded_at ?? line.due_date, dueDate: line.due_date, siteName: line.site_name, outstandingVnd: line.outstanding_amount_vnd })) };
        const text = debtReminderMessage(message);
        const listText = debt.lines.some((line) => line.source_type !== "OPENING_BALANCE") ? debtReminderMessage(message, { withOrders: true }) : null;
        return <li key={debt.customerId} className="debt-card">
          <div className="debt-card-head">
            <Link href={`/admin/customers/${debt.customerId}`}>{debt.customerName}</Link>
            <strong title={formatVnd(vnd(debt.totalVnd.toString()))}>{formatVnd(vnd(debt.totalVnd.toString()))}</strong>
          </div>
          <p className="debt-card-state">{debt.overdueVnd > 0n
            ? <span className="debt-badge late">Quá hạn {formatVnd(vnd(debt.overdueVnd.toString()))} · lâu nhất {debt.oldestOverdueDays} ngày</span>
            : <span className="debt-badge">Trong hạn</span>}
            <span className="muted"> · {debt.lines.length} khoản</span></p>
          <DebtReminder text={text} listText={listText} zaloUrl={zaloChatLink(customer?.phone)}>
            {canPost && <Link className="button button-primary" href={`/admin/debts/thu-tien?customer=${debt.customerId}`}><BanknoteArrowDown aria-hidden size={18} />Thu tiền</Link>}
          </DebtReminder>
        </li>;
      })}</ul>}
  </div>;
}
