import { ContactButtons } from "@/components/contact/contact-buttons";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BanknoteArrowDown } from "lucide-react";
import { DebtTabs } from "@/components/finance/finance-tabs";
import { DebtReminder } from "@/components/zalo/debt-reminder";
import { loadCompanyProfile } from "@/lib/company/profile";
import { requireInternalAccess, requireInternalPermission } from "@/lib/access/context";
import { formatBusinessDate } from "@/lib/core/business-time";
import { formatVnd, vnd } from "@/lib/core/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { shortVnd } from "@/modules/dashboard/format";
import { loadMonthReceived } from "@/modules/dashboard/home";
import { debtSort, debtTotals, groupDebtsByCustomer, matchesCustomer, sortDebts, type DebtSortKey, type OpenReceivable } from "@/modules/finance/customer-debts";
import { financeSourceLabel } from "@/modules/finance/presentation";
import { QuickPaymentForm } from "@/modules/finance/quick-payment-form";
import type { MoneyAccount } from "@/modules/finance/quick-payment";
import { bankTransferNote } from "@/modules/finance/transfer-note";
import { debtReminderMessage, type DebtMessage, zaloChatLink } from "@/modules/zalo/customer-messages";

type Query = { tab?: string; loc?: string; q?: string; customer?: string; sort?: string; dir?: string; thu?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPEN_LINES = 5;
const localNow = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()).replace(" ", "T");
const COLUMNS: { key: DebtSortKey; label: string; numeric?: boolean }[] = [
  { key: "ten", label: "Tên khách" }, { key: "no", label: "Đang nợ", numeric: true }, { key: "qua-han", label: "Quá hạn", numeric: true },
  { key: "lau-nhat", label: "Quá hạn lâu nhất", numeric: true }, { key: "khoan", label: "Số khoản", numeric: true }];
const LIMIT = 5000;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());

/**
 * "Công nợ" theo giao diện gọn (14/12): mỗi khách một dòng, đã cộng sẵn; lọc khách quá hạn; Nhắc qua Zalo (mở Zalo với tin
 * soạn sẵn, nhân viên tự bấm gửi) và Thu tiền. Danh sách từng khoản vẫn ở "Phải thu khách hàng".
 * Màn rộng (Owner 17/12, từ 1024px): 3 thẻ số liệu, bảng gọn bên trái (bấm tiêu đề cột để xếp), khách đang chọn bên phải với
 * tin nhắc xem trước và ô thu tiền đang có. Dưới 1024px giữ nguyên thẻ từng khách.
 */
export default async function DebtsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const access = await requireInternalAccess();
  const query = await searchParams;
  const canReceivable = access.permissions.has("finance.ar.read"), canPayable = access.permissions.has("finance.ap.read");
  if (canPayable && (query.tab === "phai-tra" || !canReceivable)) redirect("/admin/payables");
  if (!canReceivable) await requireInternalPermission("finance.ar.read");
  const canPost = access.permissions.has("finance.payment.post");

  const customerId = UUID.test(query.customer ?? "") ? query.customer! : null;
  const sort = debtSort(query.sort, query.dir);
  const paying = canPost && query.thu === "1" && !!customerId;
  const supabase = await createServerSupabase();
  const [receivables, company, bankResult, monthReceived, accountResult] = await Promise.all([
    supabase.from("receivable_read").select("id, customer_id, customer_name, site_name, source_label, source_type, sales_order_id, recorded_at, due_date, outstanding_amount_vnd::text, state")
      .eq("branch_id", access.branchId).gt("outstanding_amount_vnd", 0).order("due_date").limit(LIMIT),
    loadCompanyProfile(supabase).catch(() => null),
    supabase.from("finance_accounts").select("bank_name, bank_account_number, bank_account_holder, bank_qr_note_prefix").eq("branch_id", access.branchId).eq("shown_to_customers", true).eq("active", true).maybeSingle(),
    loadMonthReceived(supabase, access.branchId),
    paying ? supabase.from("finance_accounts").select("id, code, name, account_kind, shown_to_customers").eq("branch_id", access.branchId).eq("active", true).order("code").limit(100) : Promise.resolve({ data: [] }),
  ]);
  if (receivables.error) throw new Error("Không thể tải công nợ khách hàng.");
  const rows = (receivables.data ?? []) as OpenReceivable[];
  const all = groupDebtsByCustomer(rows, today());
  const totals = debtTotals(all);
  const overdueOnly = query.loc === "qua-han";
  const search = (query.q ?? "").slice(0, 80);
  const visible = all.filter((debt) => (!overdueOnly || debt.overdueVnd > 0n) && matchesCustomer(debt.customerName, search));

  const rowsShown = sortDebts(visible, sort);
  // Màn rộng (Owner 20/12): mở trang chưa chọn ai thì khung bên phải hiện khách đầu danh sách. Điện thoại không có khung này.
  const pickedId = customerId ?? rowsShown[0]?.customerId ?? null;
  const picked = pickedId ? all.find((debt) => debt.customerId === pickedId) ?? null : null;
  const ids = [...new Set([...visible.map((debt) => debt.customerId), ...(picked ? [picked.customerId] : [])])];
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
  // Màn rộng: giữ khách đang chọn và cột đang xếp khi đổi bộ lọc; bỏ cả hai thì về đúng địa chỉ cũ.
  const keep = { customer: customerId ?? undefined, sort: sort?.key, dir: sort ? sort.dir : undefined };
  const filters = { loc: overdueOnly ? "qua-han" : undefined, q: search || undefined };
  const message = (debt: (typeof all)[number]) => {
    const customer = customers.get(debt.customerId);
    const value: DebtMessage = { customerName: debt.customerName, today: day, bank: account,
      transferNote: bank && customer ? bankTransferNote(bank.bank_qr_note_prefix, null, customer.code) : null,
      lines: debt.lines.map((line) => ({ opening: line.source_type === "OPENING_BALANCE", orderKey: line.sales_order_id ?? line.id,
        recordedAt: line.recorded_at ?? line.due_date, dueDate: line.due_date, siteName: line.site_name, outstandingVnd: line.outstanding_amount_vnd })) };
    return { text: debtReminderMessage(value),
      listText: debt.lines.some((line) => line.source_type !== "OPENING_BALANCE") ? debtReminderMessage(value, { withOrders: true }) : null };
  };

  return <div className="page-stack debts ledger-desk desk-page">
    <header className="page-heading"><div><h1>Công nợ</h1><p className="lede">Mỗi khách một dòng, đã cộng sẵn. Khách quá hạn lâu nhất ở trên cùng.</p></div></header>
    <DebtTabs active="/admin/debts" permissions={access.permissions} />
    <div className="debts-totals ledger-totals">
      <div><small>Tổng khách nợ</small><strong title={formatVnd(vnd(totals.totalVnd.toString()))}>{shortVnd(totals.totalVnd)}</strong><span>{all.length} khách</span></div>
      <div className="overdue"><small>Quá hạn</small><strong title={formatVnd(vnd(totals.overdueVnd.toString()))}>{shortVnd(totals.overdueVnd)}</strong><span>{totals.overdueCustomers} khách</span></div>
      <div className="wide-only"><small>Đã thu tháng này</small><strong title={monthReceived === null ? undefined : formatVnd(vnd(monthReceived.toString()))}>{monthReceived === null ? "—" : shortVnd(monthReceived)}</strong>
        <span>{monthReceived === null ? "Chưa tải được" : "từ các phiếu thu trong tháng"}</span></div>
    </div>
    <div className="ledger-cols">
    <section className="ledger-list-col" aria-label="Danh sách khách nợ">
    <form className="debts-search" action="/admin/debts" role="search">
      {overdueOnly && <input type="hidden" name="loc" value="qua-han" />}
      {Object.entries(keep).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
      <label className="sr-only" htmlFor="debts-q">Tìm khách</label>
      <input id="debts-q" name="q" type="search" defaultValue={search} placeholder="Gõ tên khách" autoComplete="off" />
      <button type="submit" className="button button-secondary">Tìm</button>
    </form>
    <nav className="debts-chips" aria-label="Lọc khách nợ">
      <Link scroll={false} href={href({ q: search || undefined, ...keep })} aria-current={!overdueOnly ? "true" : undefined}>Tất cả {all.length}</Link>
      <Link scroll={false} href={href({ loc: "qua-han", q: search || undefined, ...keep })} aria-current={overdueOnly ? "true" : undefined}>Quá hạn {totals.overdueCustomers}</Link>
    </nav>
    {rows.length === LIMIT && <p className="muted">Đang hiện {LIMIT.toLocaleString("vi-VN")} khoản nợ đầu tiên; tổng có thể chưa đủ. Xem đủ ở “Phải thu khách hàng”.</p>}
    {!visible.length ? <p className="empty-inline debts-empty">{all.length ? "Không có khách nào khớp bộ lọc." : "Không còn khách nào nợ."}</p>
      : <><ul className="debts-list phone-only">{visible.map((debt) => {
        const customer = customers.get(debt.customerId);
        const { text, listText } = message(debt);
        return <li key={debt.customerId} className="debt-card" data-row-href={`/admin/customers/${debt.customerId}`}>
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
      })}</ul>
      <div className="ledger-table-wrap wide-only"><table className="ledger-table">
        <thead><tr>{COLUMNS.map((column) => {
          const on = sort?.key === column.key;
          const next = on ? (sort.dir === "asc" ? "desc" : "asc") : column.key === "ten" ? "asc" : "desc";
          return <th key={column.key} className={column.numeric ? "num" : undefined} aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}>
            <Link scroll={false} href={href({ ...filters, customer: keep.customer, sort: column.key, dir: next })}>{column.label}{on && <span aria-hidden="true">{sort.dir === "asc" ? " ▲" : " ▼"}</span>}</Link></th>;
        })}</tr></thead>
        <tbody>{rowsShown.map((debt) => <tr key={debt.customerId} aria-current={debt.customerId === pickedId ? "true" : undefined}
          data-row-href={href({ ...filters, customer: debt.customerId, sort: keep.sort, dir: keep.dir })}>
          <td><Link scroll={false} className="ledger-row-link" href={href({ ...filters, customer: debt.customerId, sort: keep.sort, dir: keep.dir })}>{debt.customerName}</Link></td>
          <td className="num">{shortVnd(debt.totalVnd)}</td>
          <td className="num ledger-late">{debt.overdueVnd > 0n ? shortVnd(debt.overdueVnd) : "—"}</td>
          <td className="num">{debt.oldestOverdueDays > 0 ? `${debt.oldestOverdueDays} ngày` : "—"}</td>
          <td className="num">{debt.lines.length}</td>
        </tr>)}</tbody>
      </table></div></>}
    </section>
    <section className="ledger-detail-col wide-only" aria-label="Khách đang chọn">
      {!picked ? <p className="ledger-detail-empty">{customerId ? "Khách này không còn nợ." : "Chọn một khách bên trái để xem và nhắc nợ"}</p> : (() => {
        const customer = customers.get(picked.customerId);
        const { text, listText } = message(picked);
        const lineLabel = (line: OpenReceivable) => `${financeSourceLabel(line.source_label)}${line.site_name ? ` · ${line.site_name}` : ""}`;
        const accounts: MoneyAccount[] = ((accountResult.data ?? []) as { id: string; code: string; name: string; account_kind: "CASH" | "BANK"; shown_to_customers: boolean | null }[])
          .map((row) => ({ id: row.id, code: row.code, name: row.name, kind: row.account_kind, shownToCustomers: !!row.shown_to_customers }));
        return <>
          <div className="pay-customer-head">
            <div><h2><Link href={`/admin/customers/${picked.customerId}`}>{picked.customerName}</Link></h2>
              {customer?.phone ? <span>{customer.phone}</span> : <span className="muted">Chưa có số điện thoại</span>}
              <ContactButtons phone={customer?.phone} who={picked.customerName} className="pay-customer-contact" /></div>
            {canPost && !paying && <Link className="button button-primary" scroll={false} href={href({ ...filters, ...keep, customer: picked.customerId, thu: "1" })}><BanknoteArrowDown aria-hidden size={18} />Thu tiền</Link>}
          </div>
          <dl className="ledger-facts">
            <div><dt>Đang nợ</dt><dd>{formatVnd(vnd(picked.totalVnd.toString()))}</dd></div>
            <div className="overdue"><dt>Quá hạn</dt><dd>{picked.overdueVnd > 0n ? formatVnd(vnd(picked.overdueVnd.toString())) : "Không"}</dd></div>
            <div><dt>Quá hạn lâu nhất</dt><dd>{picked.oldestOverdueDays > 0 ? `${picked.oldestOverdueDays} ngày` : "—"}</dd></div>
          </dl>
          {paying ? <div className="ledger-pay">
            <div className="pay-lines-head"><h3>Thu tiền</h3><Link className="home-see-all" scroll={false} href={href({ ...filters, ...keep })}>Đóng</Link></div>
            <QuickPaymentForm key={picked.customerId} partyId={picked.customerId} partyName={picked.customerName} totalVnd={picked.totalVnd.toString()} overdueVnd={picked.overdueVnd.toString()}
              obligations={picked.lines.map((line) => ({ id: line.id, sourceLabel: lineLabel(line), dueDate: line.due_date, outstandingAmountVnd: line.outstanding_amount_vnd }))}
              accounts={accounts} defaultEffectiveAt={localNow()} operationId={randomUUID()} actorScope={`${access.authUserId}:${access.branchId}`}
              doneHref={`/admin/debts/thu-tien?customer=${picked.customerId}`} wideExtras />
          </div> : <>
            <div className="pay-lines-head"><h3>Khoản còn nợ</h3><Link className="home-see-all" href={`/admin/receivables?customer=${picked.customerId}`}>Xem tất cả ({picked.lines.length})</Link></div>
            <ul className="pay-lines">{picked.lines.slice(0, OPEN_LINES).map((line) => <li key={line.id} className={line.state === "OVERDUE" ? "late" : undefined}>
              <span><strong>{lineLabel(line)}</strong><small>hạn {formatBusinessDate(line.due_date)}{line.state === "OVERDUE" && " · quá hạn"}</small></span>
              <b>{formatVnd(vnd(line.outstanding_amount_vnd))}</b></li>)}</ul>
            <div className="pay-lines-head"><h3>Tin nhắc nợ</h3></div>
            <DebtReminder inline text={text} listText={listText} zaloUrl={zaloChatLink(customer?.phone)} />
          </>}
        </>;
      })()}
    </section>
    </div>
  </div>;
}
