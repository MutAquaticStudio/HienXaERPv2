import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, BanknoteArrowDown, BanknoteArrowUp } from "lucide-react";
import { requireInternalPermission } from "@/lib/access/context";
import { CASHBOOK_PERMISSIONS, requireAnyPermission } from "@/lib/access/policy";
import { formatVnd, vnd } from "@/lib/core/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { shortVnd } from "@/modules/dashboard/format";
import { accountWord, businessToday, dayRange, dayTotals, dayWord, pickDay, shiftDay, type DayPayment, type MoneyAccountRow } from "@/modules/finance/cash-day";

type Period = { opening_vnd: string; receipts_vnd: string; disbursements_vnd: string; closing_vnd: string; payment_count: number };
const LIMIT = 300;
const time = (at: string) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(at));
const money = (value: bigint | string) => formatVnd(vnd(value.toString()));

/**
 * Sổ quỹ gọn (Owner 15/12: mở ra là thấy hôm nay thu chi gì): thu / chi của ngày ở trên, quỹ còn bao nhiêu theo từng quỹ,
 * rồi từng khoản thu chi trong ngày, mới nhất trên cùng. Chỉ đọc; ghi thu, ghi chi và xử lý chuyển khoản dùng các màn sẵn có.
 */
export default async function CashDayPage({ searchParams }: { searchParams: Promise<{ ngay?: string }> }) {
  const access = await requireInternalPermission("finance.ar.read");
  requireAnyPermission(access, CASHBOOK_PERMISSIONS);
  const query = await searchParams;
  const today = businessToday();
  const day = pickDay(query.ngay, today);
  const range = dayRange(day);
  const can = { post: access.permissions.has("finance.payment.post"), expense: access.permissions.has("finance.expense.manage") };
  const supabase = await createServerSupabase();
  const [accountResult, paymentResult, totalResult, bankResult] = await Promise.all([
    supabase.from("finance_accounts").select("id, name, account_kind, active").eq("branch_id", access.branchId).order("code"),
    supabase.from("payment_read").select("id, payment_number, direction, counterparty_name, account_id, amount_vnd::text, effective_at, posting_state, reversal_of_payment_id")
      .eq("branch_id", access.branchId).gte("effective_at", range.fromAt).lt("effective_at", range.toAt)
      .order("effective_at", { ascending: false }).order("id", { ascending: false }).limit(LIMIT),
    supabase.rpc("cashbook_period_summary", { target_branch_id: access.branchId, from_at: range.fromAt, to_at: range.toAt, target_account_id: null }),
    can.post ? supabase.from("bank_transactions").select("id", { count: "exact", head: true }).eq("branch_id", access.branchId).eq("state", "NEEDS_REVIEW")
      : Promise.resolve({ count: 0, error: null }),
  ]);
  if (accountResult.error || paymentResult.error || totalResult.error) throw new Error("Không thể tải sổ quỹ.");
  const accounts = (accountResult.data ?? []) as MoneyAccountRow[];
  const shown = accounts.filter((account) => account.active);
  const balances = await Promise.all(shown.map((account) => supabase.rpc("cashbook_period_summary",
    { target_branch_id: access.branchId, from_at: range.fromAt, to_at: range.toAt, target_account_id: account.id })));
  const total = totalResult.data as Period;
  const rows = (paymentResult.data ?? []) as DayPayment[];
  const sums = dayTotals(rows);
  const wordOf = new Map(accounts.map((account) => [account.id, accountWord(account, accounts)]));
  const waiting = bankResult.count ?? 0;
  const isToday = day === today;
  const word = dayWord(day, today);

  return <div className="page-stack debts cash-day">
    <header className="page-heading"><div><h1>Sổ quỹ</h1><p className="lede">{isToday ? "Hôm nay thu chi gì, quỹ còn bao nhiêu." : `Thu chi ${word.toLocaleLowerCase("vi-VN")}.`}</p></div></header>

    {(can.post || can.expense) && <div className="simple-stock-actions cash-day-actions">
      {can.post && <Link className="button button-primary" href="/admin/debts/thu-tien"><BanknoteArrowDown aria-hidden size={20} />Thu tiền</Link>}
      {can.expense && <Link className="button button-secondary" href="/admin/so-quy/ghi-chi"><BanknoteArrowUp aria-hidden size={20} />Ghi chi</Link>}
    </div>}

    {waiting > 0 && <Link className="cash-day-waiting" href="/admin/so-quy/chuyen-khoan">
      <strong>{waiting} khoản chuyển khoản chờ xử lý</strong><span>Tiền đã vào ngân hàng nhưng chưa biết của khách nào — bấm để xử lý</span></Link>}

    <nav className="debts-chips" aria-label="Chọn ngày">
      <Link href="/admin/so-quy" aria-current={isToday ? "true" : undefined}>Hôm nay</Link>
      <Link href={`/admin/so-quy?ngay=${shiftDay(today, -1)}`} aria-current={day === shiftDay(today, -1) ? "true" : undefined}>Hôm qua</Link>
      <form action="/admin/so-quy" className="cash-day-pick">
        <label className="sr-only" htmlFor="cash-day">Chọn ngày khác</label>
        <input id="cash-day" type="date" name="ngay" defaultValue={day} max={today} />
        <button type="submit" className="button button-secondary">Xem</button>
      </form>
    </nav>

    <section aria-labelledby="cash-day-sum">
      <h2 id="cash-day-sum" className="sr-only">Thu chi {word}</h2>
      <div className="debts-totals cash-day-totals">
        <div className="in"><small>Thu {word.toLocaleLowerCase("vi-VN")}</small><strong title={money(sums.inVnd)}>+{shortVnd(sums.inVnd)}</strong><span>{sums.inCount} khoản</span></div>
        <div className="out"><small>Chi {word.toLocaleLowerCase("vi-VN")}</small><strong title={money(sums.outVnd)}>−{shortVnd(sums.outVnd)}</strong><span>{sums.outCount} khoản</span></div>
      </div>
    </section>

    <section className="buying-section" aria-labelledby="cash-day-left">
      <h2 id="cash-day-left">{isToday ? "Quỹ còn" : `Quỹ cuối ngày ${word.toLocaleLowerCase("vi-VN")}`}</h2>
      <ul className="simple-stock-list">
        {shown.map((account, index) => {
          const period = balances[index].data as Period | null;
          return <li key={account.id} className="simple-stock-row cash-day-fund">
            <span className="simple-stock-name">{wordOf.get(account.id)}<small className="muted">{period ? `Đầu ngày ${money(period.opening_vnd)}` : "Chưa tải được"}</small></span>
            <span className="simple-stock-qty"><strong>{period ? money(period.closing_vnd) : "—"}</strong></span>
          </li>;
        })}
        <li className="simple-stock-row cash-day-fund total"><span className="simple-stock-name">Tổng quỹ</span><span className="simple-stock-qty"><strong>{money(total.closing_vnd)}</strong></span></li>
      </ul>
    </section>

    <section className="buying-section" aria-labelledby="cash-day-list">
      <h2 id="cash-day-list">Từng khoản <span className="muted">{rows.length}</span></h2>
      {!rows.length ? <p className="empty-inline debts-empty">{isToday ? "Hôm nay chưa thu chi khoản nào." : "Ngày này không có khoản thu chi nào."}</p>
        : <ul className="simple-stock-list cash-day-rows">{rows.map((row) => {
          const incoming = row.direction === "RECEIPT";
          const undone = row.posting_state === "REVERSED" || !!row.reversal_of_payment_id;
          return <li key={row.id} className={`simple-stock-row cash-day-row ${incoming ? "in" : "out"}${undone ? " undone" : ""}`}>
            <a href={`/api/payments/${row.id}/voucher/pdf`} target="_blank" rel="noreferrer">
              <span className="cash-day-icon" aria-hidden>{incoming ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}</span>
              <span className="simple-stock-name">{row.counterparty_name || (incoming ? "Thu khác" : "Chi khác")}
                <small className="muted">{incoming ? "Thu" : "Chi"} · {wordOf.get(row.account_id) ?? "Quỹ"} · {time(row.effective_at)} · <span className="mono">{row.payment_number}</span>{undone && " · Đã đảo"}</small></span>
              <span className="simple-stock-qty"><strong>{incoming ? "+" : "−"}{money(row.amount_vnd)}</strong></span>
            </a>
          </li>;
        })}</ul>}
      {rows.length === LIMIT && <p className="muted">Đang hiện {LIMIT} khoản mới nhất của ngày.</p>}
    </section>

    <p className="muted cash-day-more"><Link href={`/admin/cashbook?from=${day}&to=${day}`}>Sổ quỹ chi tiết</Link> — lọc theo kỳ, đối chiếu, đảo phiếu, xuất file.</p>
  </div>;
}
