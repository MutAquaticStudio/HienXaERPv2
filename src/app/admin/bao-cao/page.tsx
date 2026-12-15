import Link from "next/link";
import { requireInternalPermission } from "@/lib/access/context";
import { formatVnd, vnd } from "@/lib/core/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { weekdayLabel } from "@/modules/attendance/presentation";
import { RingChart, type RingPart } from "@/components/ui/ring-chart";
import { shortVnd } from "@/modules/dashboard/format";
import { availableCenterReports } from "@/modules/reports/center";
import { FINANCE_REPORTS } from "@/modules/reports/finance-table";
import { availableReportKinds } from "@/modules/reports/server";
import { changeText, SIMPLE_KINDS, simpleKind, simplePeriod } from "@/modules/reports/simple-period";
import { formatQuantity } from "@/lib/core/quantity";
import { everyDay, loadProfit, loadSales, loadTopCustomers, loadTopDebts, loadTopGoods, loadSpending } from "@/modules/reports/simple-report";

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
const money = (value: bigint) => formatVnd(vnd(value.toString()));
// Màu nhóm (thứ tự cố định, đã kiểm tra phân biệt được với người mù màu) và màu trạng thái công nợ.
const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17"];
const OTHER = "#a39e96";
const STATUS = { good: "#0aac23", warning: "#fbb315", critical: "#dc3c3d" };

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
  const canDebt = access.permissions.has("finance.ar.read");
  const canSpend = access.permissions.has("finance.expense.read");
  const supabase = await createServerSupabase();
  const [sales, salesBefore, profit, profitBefore, goods, buyers, debts, spending] = await Promise.all([
    canSales ? loadSales(supabase, access.branchId, period.from, period.to) : null,
    canSales ? loadSales(supabase, access.branchId, period.prevFrom, period.prevTo) : null,
    canProfit ? loadProfit(supabase, access.branchId, period.from, period.to) : null,
    canProfit ? loadProfit(supabase, access.branchId, period.prevFrom, period.prevTo) : null,
    canSales ? loadTopGoods(supabase, access.branchId, period.from, period.to, 5) : null,
    canSales ? loadTopCustomers(supabase, access.branchId, period.from, period.to, 5) : null,
    canDebt ? loadTopDebts(supabase, access.branchId, today(), 5) : null,
    canSpend ? loadSpending(supabase, access.branchId, period.from, period.to, 6) : null,
  ]);
  const lai = profit ? profit.profitVnd ?? profit.grossVnd : null;
  const laiBefore = profitBefore ? profitBefore.profitVnd ?? profitBefore.grossVnd : null;
  const laiWord = profit && profit.profitVnd === null && profit.grossVnd !== null ? "Lãi gộp (chưa trừ chi phí)" : "Lãi";
  const days = period.kind === "hom-nay" ? [] : everyDay(period.from, period.to);
  const top = sales ? [...sales.byDay.values()].reduce((max, value) => value > max ? value : max, 0n) : 0n;
  const detailed = [
    ...availableCenterReports(access.permissions).map((report) => ({ href: `/admin/reports?report=${report.key}`, label: `${report.group} · ${report.label}` })),
    ...availableReportKinds(access.permissions).map((kind) => ({ href: `/admin/reports?report=${kind}`, label: FINANCE_REPORTS[kind].label })),
  ];
  // Vòng "Tiền bán hàng đi đâu": doanh thu = giá vốn + chi phí + lãi. Chỉ vẽ khi đủ số và không lỗ (lỗ thì phần lãi âm, không chia vòng được).
  const split: RingPart[] | null = profit && profit.revenueVnd !== null && profit.revenueVnd > 0n && profit.grossVnd !== null && profit.profitVnd !== null
    && profit.expenseVnd !== null && profit.profitVnd >= 0n && profit.grossVnd <= profit.revenueVnd ? [
      { label: "Giá vốn hàng", value: profit.revenueVnd - profit.grossVnd, color: SERIES[0], display: shortVnd(profit.revenueVnd - profit.grossVnd) },
      { label: "Chi phí", value: profit.expenseVnd, color: SERIES[1], display: shortVnd(profit.expenseVnd) },
      { label: "Lãi", value: profit.profitVnd, color: SERIES[2], display: shortVnd(profit.profitVnd) },
    ] : null;
  const spendParts: RingPart[] = spending?.ready ? spending.items.map((item, index) => ({ label: item.label, value: item.amountVnd,
    color: item.label === "Các khoản khác" ? OTHER : SERIES[index] ?? OTHER, display: shortVnd(item.amountVnd) })) : [];
  const debtParts: RingPart[] = debts ? [
    { label: "Chưa tới hạn", value: debts.buckets.notDueVnd, color: STATUS.good, display: shortVnd(debts.buckets.notDueVnd) },
    { label: "Quá hạn tới 60 ngày", value: debts.buckets.lateVnd, color: STATUS.warning, display: shortVnd(debts.buckets.lateVnd) },
    { label: "Quá hạn trên 60 ngày", value: debts.buckets.over60Vnd, color: STATUS.critical, display: shortVnd(debts.buckets.over60Vnd) },
  ] : [];
  const goodsTop = goods?.[0]?.amountVnd ?? 0n;
  const buyersTop = buyers?.[0]?.amountVnd ?? 0n;
  const pct = (value: bigint, max: bigint) => max > 0n ? Number((value * 1000n) / max) / 10 : 0;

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
    </section>}
    {!sales && !profit && !debts && !spending && <p className="empty-inline debts-empty">Tài khoản này chưa được xem doanh thu và lãi. Nhờ quản lý cấp quyền.</p>}

    <div className="report-board">
      {sales && days.length > 0 && <section className="report-tile report-tile-wide" aria-labelledby="report-days">
        <h2 id="report-days">Bán từng ngày</h2>
        <div className="report-columns" role="list">{days.map((day) => {
          const amount = sales.byDay.get(day) ?? 0n;
          const label = `${weekdayLabel(day)} ${day.slice(8, 10)}/${day.slice(5, 7)}`;
          return <div key={day} role="listitem" className="report-column" title={`${label}: ${amount ? money(amount) : "không bán"}`}
            aria-label={`${label}: ${amount ? shortVnd(amount) : "không bán"}`}>
            <span className="report-column-bar"><i style={{ height: `${Math.max(pct(amount, top), amount ? 3 : 0)}%` }} /></span>
            <small>{period.kind === "tuan" ? weekdayLabel(day) : Number(day.slice(8, 10)) % 5 === 1 || days.length <= 10 ? day.slice(8, 10) : ""}</small>
          </div>;
        })}</div>
        <p className="report-columns-note muted">Cao nhất {shortVnd(top)} một ngày. Rê chuột hoặc chạm vào cột để xem từng ngày.</p>
      </section>}

      {profit && <section className="report-tile" aria-labelledby="report-split">
        <h2 id="report-split">Tiền bán hàng đi đâu</h2>
        {split ? <RingChart parts={split} label="Tiền bán hàng đi đâu" center={profit.revenueVnd ? shortVnd(profit.revenueVnd) : "—"} sub="doanh thu" />
          : <p className="empty-inline debts-empty">{profit.missingCost ? "Chưa vẽ được: có hàng đã giao chưa có giá vốn." : lai !== null && lai < 0n ? `Kỳ này lỗ ${shortVnd(-lai)}.` : `Chưa có doanh thu ${period.word}.`}</p>}
      </section>}

      {spending && <section className="report-tile" aria-labelledby="report-spend">
        <div className="report-tile-head"><h2 id="report-spend">Tiền chi vào đâu</h2><Link href="/admin/expenses">Từng khoản</Link></div>
        {!spending.ready ? <p className="empty-inline debts-empty">Chưa xem được chi phí {period.word}.</p>
          : spendParts.length ? <RingChart parts={spendParts} label="Tiền chi vào đâu" center={shortVnd(spending.totalVnd)} sub="đã chi" />
          : <p className="empty-inline debts-empty">Chưa có khoản chi nào {period.word}.</p>}
      </section>}

      {debts && <section className="report-tile" aria-labelledby="report-debts">
        <div className="report-tile-head"><h2 id="report-debts">Khách còn nợ</h2><Link href="/admin/debts">Công nợ</Link></div>
        {debts.rows.length ? <>
          <RingChart parts={debtParts} label="Khách còn nợ tới hôm nay" center={shortVnd(debts.totalVnd)} sub={`${debts.customers} khách`} />
          <ol className="report-mini">{debts.rows.map((item) => <li key={item.code || item.name}>
            <Link href={`/admin/debts?q=${encodeURIComponent(item.name)}`}>{item.name}</Link>
            <strong title={money(item.totalVnd)} className={item.over60Vnd > 0n ? "late" : undefined}>{shortVnd(item.totalVnd)}</strong></li>)}</ol></>
          : <p className="empty-inline debts-empty">Không khách nào còn nợ.</p>}
      </section>}

      {goods && <section className="report-tile" aria-labelledby="report-goods">
        <h2 id="report-goods">Hàng bán chạy</h2>
        {goods.length ? <ol className="report-meters">{goods.map((item) => <li key={item.code}>
          <span><span className="report-meter-name"><b title={item.name}>{item.name}</b>{item.quantities.length > 0 && <small>{item.quantities.map((q) => `${formatQuantity(q.quantity)} ${q.unit}`.trim()).join(" · ")}</small>}</span>
            <strong title={money(item.amountVnd)}>{shortVnd(item.amountVnd)}</strong></span>
          <span className="report-bar" aria-hidden><i style={{ width: `${pct(item.amountVnd, goodsTop)}%` }} /></span>
        </li>)}</ol> : <p className="empty-inline debts-empty">Chưa giao hàng nào {period.word}.</p>}
      </section>}

      {buyers && <section className="report-tile" aria-labelledby="report-buyers">
        <h2 id="report-buyers">Khách mua nhiều</h2>
        {buyers.length ? <ol className="report-meters">{buyers.map((item) => <li key={item.name}>
          <span><span className="report-meter-name"><b title={item.name}>{item.name}</b><small>{item.orders} đơn</small></span>
            <strong title={money(item.amountVnd)}>{shortVnd(item.amountVnd)}</strong></span>
          <span className="report-bar" aria-hidden><i style={{ width: `${pct(item.amountVnd, buyersTop)}%` }} /></span>
        </li>)}</ol> : <p className="empty-inline debts-empty">Chưa có khách mua {period.word}.</p>}
      </section>}
    </div>

    {detailed.length > 0 && <details className="buying-section report-more">
      <summary>Báo cáo chi tiết, xuất Excel ({detailed.length})</summary>
      <ul className="report-links">{detailed.map((item) => <li key={item.href}><Link href={item.href}>{item.label}</Link></li>)}</ul>
    </details>}
  </div>;
}
