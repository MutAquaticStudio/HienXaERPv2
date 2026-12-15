import Link from "next/link";
import { requireInternalPermission } from "@/lib/access/context";
import { formatVnd, vnd } from "@/lib/core/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { weekdayLabel } from "@/modules/attendance/presentation";
import { shortVnd } from "@/modules/dashboard/format";
import { availableCenterReports } from "@/modules/reports/center";
import { FINANCE_REPORTS } from "@/modules/reports/finance-table";
import { availableReportKinds } from "@/modules/reports/server";
import { changeText, SIMPLE_KINDS, simpleKind, simplePeriod } from "@/modules/reports/simple-period";
import { everyDay, loadProfit, loadSales } from "@/modules/reports/simple-report";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
const money = (value: bigint) => formatVnd(vnd(value.toString()));

function Change({ current, previous, word }: { current: bigint | null; previous: bigint | null; word: string }) {
  const change = changeText(current, previous);
  if (!change) return previous !== null ? <span>Kỳ trước {shortVnd(previous)}</span> : null;
  return <span><b className={change.up ? "up" : "down"}>{change.text}</b> {word}</span>;
}

/**
 * Báo cáo gọn (Owner 15/12): mở ra là thấy bán được bao nhiêu và lãi bao nhiêu trong Hôm nay · Tuần này · Tháng này, so với
 * cùng kỳ trước, và doanh thu từng ngày. Các báo cáo bảng chi tiết (xuất Excel) giữ nguyên, có link ở cuối màn.
 */
export default async function SimpleReportPage({ searchParams }: { searchParams: Promise<{ ky?: string }> }) {
  const access = await requireInternalPermission("dashboard.read");
  const query = await searchParams;
  const period = simplePeriod(simpleKind(query.ky), today());
  const canSales = access.permissions.has("orders.read");
  const canProfit = access.permissions.has("finance.profit.read");
  const supabase = await createServerSupabase();
  const [sales, salesBefore, profit, profitBefore] = await Promise.all([
    canSales ? loadSales(supabase, access.branchId, period.from, period.to) : null,
    canSales ? loadSales(supabase, access.branchId, period.prevFrom, period.prevTo) : null,
    canProfit ? loadProfit(supabase, access.branchId, period.from, period.to) : null,
    canProfit ? loadProfit(supabase, access.branchId, period.prevFrom, period.prevTo) : null,
  ]);
  const lai = profit ? profit.profitVnd ?? profit.grossVnd : null;
  const laiBefore = profitBefore ? profitBefore.profitVnd ?? profitBefore.grossVnd : null;
  const laiWord = profit && profit.profitVnd === null && profit.grossVnd !== null ? "Lãi gộp (chưa trừ chi phí)" : "Lãi";
  const days = period.kind === "hom-nay" ? [] : everyDay(period.from, period.to).reverse();
  const top = sales ? [...sales.byDay.values()].reduce((max, value) => value > max ? value : max, 0n) : 0n;
  const detailed = [
    ...availableCenterReports(access.permissions).map((report) => ({ href: `/admin/reports?report=${report.key}`, label: `${report.group} · ${report.label}` })),
    ...availableReportKinds(access.permissions).map((kind) => ({ href: `/admin/reports?report=${kind}`, label: FINANCE_REPORTS[kind].label })),
  ];

  return <div className="page-stack debts simple-report">
    <header className="page-heading"><div><h1>Báo cáo</h1><p className="lede">Bán được bao nhiêu, lãi bao nhiêu {period.word}.</p></div></header>
    <nav className="debts-chips" aria-label="Chọn kỳ">{SIMPLE_KINDS.map((item) =>
      <Link key={item.id} href={item.id === "thang" ? "/admin/bao-cao" : `/admin/bao-cao?ky=${item.id}`} aria-current={period.kind === item.id ? "true" : undefined}>{item.label}</Link>)}</nav>

    {(sales || profit) && <section aria-labelledby="report-head">
      <h2 id="report-head" className="sr-only">Bán và lãi {period.word}</h2>
      <div className="debts-totals report-figures">
        {sales && <div><small>Bán được</small><strong title={money(sales.revenueVnd)}>{shortVnd(sales.revenueVnd)}</strong>
          <span>{sales.orders} đơn · <Change current={sales.revenueVnd} previous={salesBefore?.revenueVnd ?? null} word={period.compareWord} /></span></div>}
        {profit && <div><small>{laiWord}</small>
          {lai !== null ? <><strong className={lai < 0n ? "down" : undefined} title={money(lai)}>{shortVnd(lai)}</strong>
            <span><Change current={lai} previous={laiBefore} word={period.compareWord} /></span></>
            : <><strong>—</strong><span>{profit.missingCost ? "Chưa tính được: có hàng đã giao chưa có giá vốn" : "Chưa đủ số liệu"}</span></>}</div>}
      </div>
      {profit?.expenseVnd !== null && profit?.expenseVnd !== undefined && <p className="muted report-note">Đã trừ chi phí vận hành {shortVnd(profit.expenseVnd)}.</p>}
    </section>}
    {!sales && !profit && <p className="empty-inline debts-empty">Tài khoản này chưa được xem doanh thu và lãi. Nhờ quản lý cấp quyền.</p>}

    {sales && days.length > 0 && <section className="buying-section" aria-labelledby="report-days">
      <h2 id="report-days">Bán từng ngày</h2>
      <ul className="simple-stock-list report-days">{days.map((day) => {
        const amount = sales.byDay.get(day) ?? 0n;
        const width = top > 0n ? Number((amount * 1000n) / top) / 10 : 0;
        return <li key={day} className="simple-stock-row report-day">
          <span className="report-day-label">{weekdayLabel(day)} {day.slice(8, 10)}/{day.slice(5, 7)}</span>
          <span className="report-bar" aria-hidden><i style={{ width: `${width}%` }} /></span>
          <strong title={money(amount)}>{amount ? shortVnd(amount) : "—"}</strong>
        </li>;
      })}</ul>
    </section>}

    {detailed.length > 0 && <details className="buying-section report-more">
      <summary>Báo cáo chi tiết, xuất Excel ({detailed.length})</summary>
      <ul className="report-links">{detailed.map((item) => <li key={item.href}><Link href={item.href}>{item.label}</Link></li>)}</ul>
    </details>}
  </div>;
}
