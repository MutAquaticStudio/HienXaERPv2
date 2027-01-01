import { formatPortalMoney as money } from "@/modules/portal/money";
import { salesStateLabel } from "@/modules/portal/presentation";
import { orderStatusWord, orderTrack } from "@/modules/portal/tracking";
import { TrackCard } from "@/components/portal/track-card";
import { randomUUID } from "node:crypto";

import Link from "next/link";
import { ChartColumn, ChevronRight, CreditCard, Plus, RotateCcw, Wrench } from "lucide-react";
import { businessDay, formatBusinessDate, shiftBusinessDay } from "@/lib/core/business-time";
import { formatQuantity } from "@/lib/core/quantity";
import { QUOTATIONS_ENABLED } from "@/lib/features";

import reportStyles from "@/components/portal/ordered-report.module.css";
import styles from "@/components/portal/portal.module.css";
import { getCustomerPortalSnapshot, loadOrderedReport, requestQuotationChangeAction } from "@/modules/portal/actions";
import { goodsByOrder, goodsText, type OrderGood } from "@/modules/portal/frequent-goods";
import { goodsSummary, ORDERED_REPORT_MAX_DAYS, orderedReportHref } from "@/modules/portal/ordered-report";
import { quickReorders, type QuickReorder } from "@/modules/portal/quick-reorder";
import { getCustomerServiceRequests } from "@/modules/portal/service-actions";
import { isOpenStage, requestTitle, serviceStageLabel, serviceStageTone, wishText } from "@/modules/portal/service-request";


const notices: Record<string, string> = {
  registered: "Đã tạo tài khoản. Cửa hàng đã nhận thông tin của bạn — bạn có thể đặt hàng ngay.",
  "password-changed": "Đã đổi mật khẩu.",
  "order-not-allowed": "Tài khoản của bạn chỉ theo dõi giao nhận, không đặt hàng được. Liên hệ cửa hàng nếu cần đặt hàng.",
};

export default async function CustomerHomePage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const notice = notices[(await searchParams).notice ?? ""];
  const snapshot = await getCustomerPortalSnapshot();
  // D75: the customer's service requests; a failure here must not take the home page down.
  // D98: what the customer ordered yesterday, in one line; unreadable or empty → no line, the page is never held up by it.
  // Cổng khách dễ hiểu: the orders of the snapshot carry no goods, and "SO-2026-001942" tells a customer nothing — the goods
  // of each recent order are read from the same report over the last three months (no row when it cannot be read).
  const yesterday = shiftBusinessDay(businessDay(), -1);
  const [requestsResult, yesterdayResult, recentResult] = await Promise.all([
    getCustomerServiceRequests().catch(() => null),
    loadOrderedReport({ customerId: snapshot.customer.id, from: yesterday, to: yesterday }).catch(() => null),
    loadOrderedReport({ customerId: snapshot.customer.id, from: shiftBusinessDay(businessDay(), -(ORDERED_REPORT_MAX_DAYS - 1)), to: businessDay() }).catch(() => null),
  ]);
  const bought = recentResult?.status === "ok" ? goodsByOrder(recentResult.report) : new Map<string, OrderGood[]>();
  const serviceRequests = requestsResult?.requests ?? [];
  const yesterdayReport = yesterdayResult?.status === "ok" && yesterdayResult.report.order_count > 0 ? yesterdayResult.report : null;
  const openServices = serviceRequests.filter((request) => isOpenStage(request.stage));
  const firstService = openServices[0];
  // FB10: only the account owner orders; the accountant follows orders, debts and payments.
  const canOrder = snapshot.membership_role === "OWNER";
  const waiting = snapshot.orders.filter((order) => order.channel === "CUSTOMER_PORTAL" && order.state === "DRAFT").length;
  const canRespondToQuote = snapshot.quotation?.can_respond === true;
  // Cổng khách gọn — "hàng tới chưa": every order still on its way, and the ones delivered today, each in one sentence.
  const today = businessDay();
  const running = snapshot.orders.flatMap((order) => {
    const track = orderTrack(order);
    if (!track) return [];
    if (track.tone === "done" && !order.deliveries.some((delivery) => delivery.delivered_at && businessDay(delivery.delivered_at) === today)) return [];
    return [{ order, track }];
  });
  const shownRunning = running.slice(0, 3);
  // FB18: "Đặt lại nhanh" — the latest orders that went through, one tap to the order form with their goods.
  const reorderable = snapshot.orders.filter((order) => order.state !== "CANCELLED" && order.state !== "DRAFT").slice(0, 2);
  // Concept "Khách · Trang chủ": the goods of each reorder card.
  const linesOf = (order: (typeof snapshot.orders)[number]): OrderGood[] => order.lines?.length ? order.lines : bought.get(order.id) ?? [];
  const goods = (order: (typeof snapshot.orders)[number]) => linesOf(order).slice(0, 2).map((line) => `${formatQuantity(line.quantity)} ${line.uom_symbol} ${line.material_name}`).join(" · ");
  const allGoods = (order: (typeof snapshot.orders)[number]) => goodsText(linesOf(order));
  const cards = quickReorders(
    reorderable.map((order): QuickReorder => ({ key: order.id, kind: "goods", at: order.ordered_at ?? "", title: goods(order) || order.number || "Đơn hàng", site: order.site_name, href: `/customer/orders/new?from=${order.id}` })),
    serviceRequests.filter((request) => request.stage !== "CANCELLED" && request.stage !== "REJECTED" && request.stage !== "SCHEDULE_CANCELLED")
      .map((request): QuickReorder => ({ key: request.id, kind: "service", at: request.submitted_at, title: requestTitle(request), site: request.site_name, href: `/customer/services/new?from=${request.id}` })),
  );
  // Cổng khách gọn: most customers order again what they ordered last time — the latest goods order is one big button.
  const lastOrder = reorderable[0];
  const otherCards = cards.filter((card) => card.key !== lastOrder?.id);
  return (
    <div className={styles.page}>
      {notice && <p className={styles.status} role="status">{notice}</p>}
      <header className={styles.greeting}>
        <div><p>Hiền Xa · Vật liệu xây dựng</p><h1>{snapshot.customer.display_name}</h1></div>
      </header>

      {shownRunning.length > 0 && <section className={styles.trackList} aria-label="Đơn đang giao">
        {shownRunning.map(({ order, track }) => <TrackCard key={order.id} href={"/customer/orders/" + order.id} number={order.number} site={order.site_name} track={track} goods={allGoods(order) || undefined} />)}
        {running.length > shownRunning.length && <Link className={styles.link} href="/customer/orders">Xem cả {running.length} đơn đang chạy</Link>}
      </section>}
      {canOrder && <section className={styles.orderHero} aria-label="Đặt hàng">
        {lastOrder ? <>
          <p className={styles.orderHeroLabel}>Lần trước anh/chị đặt{lastOrder.ordered_at ? ` (${formatBusinessDate(lastOrder.ordered_at).slice(0, 5)})` : ""}</p>
          <strong className={styles.orderHeroGoods}>{allGoods(lastOrder) || lastOrder.number || "Đơn hàng"}</strong>
          {lastOrder.site_name && <small className={styles.orderHeroSite}>{lastOrder.site_name}</small>}
          <Link className={styles.orderHeroMain} href={`/customer/orders/new?from=${lastOrder.id}`}><RotateCcw aria-hidden size={22} />Đặt lại như lần trước</Link>
        </> : <Link className={styles.orderHeroMain} href="/customer/orders/new"><Plus aria-hidden size={22} strokeWidth={2.4} />Đặt hàng</Link>}
        <div className={styles.orderHeroMore}>
          {lastOrder && <Link href="/customer/orders/new"><Plus aria-hidden size={18} strokeWidth={2.4} />Đặt hàng khác</Link>}
          <Link href="/customer/services/new"><Wrench aria-hidden size={18} />Đặt dịch vụ</Link>
        </div>
      </section>}
      {firstService && <Link className={styles.svcHomeCard} href={`/customer/services/${firstService.id}`} aria-label={`Yêu cầu dịch vụ ${requestTitle(firstService)}, ${serviceStageLabel(firstService.stage)}`}>
        <span className={styles.svcHomeTop}><span>YÊU CẦU DỊCH VỤ{openServices.length > 1 ? ` · ${openServices.length} ĐANG XỬ LÝ` : ""}</span>
          <span className={styles.reqChip} data-tone={serviceStageTone(firstService.stage)}>{serviceStageLabel(firstService.stage)}</span></span>
        <span className={styles.svcHomeMain}><span className={styles.svcHomeIcon}><Wrench aria-hidden size={24} /></span>
          <span><strong>{requestTitle(firstService)}</strong><small>{[firstService.stage === "SUBMITTED" ? wishText(firstService) : null, firstService.site_name].filter(Boolean).join(" · ")}</small></span></span>
      </Link>}
      {waiting > 0 && <p className={styles.status} role="status">{waiting} đơn đang chờ cửa hàng duyệt. <Link className={styles.link} href="/customer/orders">Xem đơn</Link></p>}

      {QUOTATIONS_ENABLED && snapshot.quotation ? (
        <section className={styles.card + " " + styles.cardAccent}>
          <span className={styles.badge}>BÁO GIÁ · {salesStateLabel(snapshot.quotation.state)}</span>
          <h2>{snapshot.quotation.number ?? "Báo giá hiện tại"}</h2>
          <p>Các phản hồi áp dụng cho phiên bản báo giá hiện tại.</p>
          <div className={styles.actions}>
            <Link className={styles.button} href={"/customer/quotations/" + snapshot.quotation.id}>{canRespondToQuote ? "Xem và chấp nhận" : "Xem báo giá"}</Link>
          </div>
          {canRespondToQuote && <form action={requestQuotationChangeAction} className={styles.form}>
            <input name="revision_id" type="hidden" value={snapshot.quotation.current_revision_id} />
            <input name="operation_id" type="hidden" value={randomUUID()} />
            <div className={styles.field}>
              <label htmlFor="quote-change-reason">Yêu cầu điều chỉnh báo giá</label>
              <textarea id="quote-change-reason" maxLength={1000} minLength={10} name="reason" required />
            </div>
            <button className={styles.buttonSecondary} type="submit">Gửi yêu cầu theo phiên bản này</button>
          </form>}
        </section>
      ) : null}

      {canOrder && otherCards.length > 0 && <section aria-labelledby="reorder">
        <div className={styles.cardHead}><h2 id="reorder">Đặt lại đơn khác</h2><Link className={styles.headLink} href="/customer/orders">Tất cả đơn</Link></div>
        <div className={styles.reorderGrid}>{otherCards.map((card) => <article key={card.key} className={styles.reorderCard}>
          <small>{card.kind === "service" ? "Dịch vụ" : "Hàng hóa"} · {card.at ? formatBusinessDate(card.at).slice(0, 5) : "trước"}{card.site ? ` · ${card.site}` : ""}</small>
          <strong>{card.title}</strong>
          <Link className={styles.reorderButton} href={card.href}>Đặt lại</Link>
        </article>)}</div>
      </section>}

      {snapshot.can_view_debt && snapshot.debt && <Link className={`${styles.card} ${styles.debtRow}`} href="/customer/debts">
        <span className={styles.debtIcon}><CreditCard aria-hidden size={20} /></span>
        <span><small>Công nợ còn lại</small><strong>{money(snapshot.debt.outstanding_amount_vnd)}</strong></span>
        {Number(snapshot.debt.overdue_amount_vnd) > 0 && <span className={styles.overdueChip}>Quá hạn {money(snapshot.debt.overdue_amount_vnd)}</span>}
      </Link>}

      {yesterdayReport && <Link className={reportStyles.homeRow} href={orderedReportHref({ from: yesterday, to: yesterday })}>
        <span className={reportStyles.homeIcon}><ChartColumn aria-hidden size={22} /></span>
        <span><strong>Hôm qua anh/chị đặt {yesterdayReport.material_kinds} món</strong>
          <small>{goodsSummary(yesterdayReport)}{yesterdayReport.show_money && yesterdayReport.total_vnd !== undefined ? ` · Tổng ${money(yesterdayReport.total_vnd)}` : ""}</small>
          <small className={reportStyles.homeLink}>Xem báo cáo</small></span>
        <ChevronRight aria-hidden size={18} />
      </Link>}
      <section className={styles.card} aria-labelledby="recent-orders">
        <div className={styles.cardHead}><h2 id="recent-orders">Đơn gần đây</h2><span className={styles.hint}>{snapshot.orders.length} đơn</span></div>
        {snapshot.orders.length ? <ul className={styles.orderList}>{snapshot.orders.slice(0, 4).map((order) => <li key={order.id}>
          <Link href={"/customer/orders/" + order.id}><span><strong>{allGoods(order) || order.number || "Đơn mới gửi"}</strong>
            <small className={styles.hint}>{[order.ordered_at ? formatBusinessDate(order.ordered_at).slice(0, 5) : null, order.site_name, goods(order) ? order.number : null].filter(Boolean).join(" · ")}</small></span>
            <span className={`${styles.badge} ${order.channel === "CUSTOMER_PORTAL" && order.state === "DRAFT" ? styles.badgeWarm : ""}`}>{orderStatusWord(order)}</span></Link>
        </li>)}</ul> : <p className={styles.empty}>Chưa có đơn hàng.</p>}
        <Link className={styles.link} href="/customer/orders">Xem tiến trình giao nhận</Link>
      </section>
    </div>
  );
}

