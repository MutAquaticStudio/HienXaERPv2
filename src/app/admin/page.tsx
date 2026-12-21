import Link from "next/link";
import { Suspense } from "react";
import { BanknoteArrowDown, ChartColumn, MessageCircle, Plus } from "lucide-react";
import { ContactButtons } from "@/components/contact/contact-buttons";
import { TodayList } from "@/components/dashboard/today-list";
import { requireInternalPermission } from "@/lib/access/context";
import { formatVnd, vnd } from "@/lib/core/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { shortVnd } from "@/modules/dashboard/format";
import { loadLatestOrders, loadTodayDeliveries, loadTodayNumbers } from "@/modules/dashboard/home";
import { shortTime } from "@/modules/dashboard/home-lists";
import { loadTodayFacts, todayItems } from "@/modules/dashboard/today";

type Access = Awaited<ReturnType<typeof requireInternalPermission>>;

function todayLabel(now = new Date()) {
  const text = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", weekday: "long", day: "2-digit", month: "2-digit" }).format(now);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

async function TodayTodo({ access }: { access: Access }) {
  const supabase = await createServerSupabase();
  const items = todayItems(await loadTodayFacts(supabase, access.branchId, access.permissions));
  return <TodayList items={items} />;
}

function Figure({ label, value, href, note }: { label: string; value: bigint | null | undefined; href?: string; note?: string | null }) {
  if (value === undefined) return null;
  const body = <>
    <small>{label}</small>
    <strong title={value === null ? undefined : formatVnd(vnd(value.toString()))}>{value === null ? "—" : shortVnd(value)}</strong>
    {value === null ? <span className="home-figure-note">Chưa tải được</span> : note ? <span className="home-figure-note">{note}</span> : null}
  </>;
  return href ? <Link className="home-figure" href={href}>{body}</Link> : <div className="home-figure">{body}</div>;
}

async function TodayFigures({ access }: { access: Access }) {
  const supabase = await createServerSupabase();
  const numbers = await loadTodayNumbers(supabase, access.branchId, access.permissions);
  if (numbers.soldVnd === undefined && numbers.receivedVnd === undefined && numbers.owedVnd === undefined) return null;
  const overdue = typeof numbers.overdueVnd === "bigint" && numbers.overdueVnd > 0n ? `Quá hạn ${shortVnd(numbers.overdueVnd)}` : null;
  return <section aria-labelledby="home-numbers-title">
    <h2 className="home-section-title" id="home-numbers-title">Số liệu hôm nay</h2>
    <div className="home-figures">
      <Figure label="Bán" value={numbers.soldVnd} href="/admin/orders" />
      <Figure label="Đã thu" value={numbers.receivedVnd} href="/admin/so-quy" />
      <Figure label="Khách đang nợ" value={numbers.owedVnd} href="/admin/debts" note={overdue} />
    </div>
  </section>;
}

/**
 * Phiếu hẹn giao hôm nay và phiếu trễ, tối đa 5 dòng (màn rộng 17/12; điện thoại thêm 21/12, ngay dưới "Cần bạn xử lý").
 * Phiếu trễ có cờ đỏ và nút Gọi người giao khi phiếu có số của họ. Bấm cả dòng mở Giao hàng.
 */
async function TodayDeliveries({ access }: { access: Access }) {
  const items = await loadTodayDeliveries(await createServerSupabase(), access.branchId, access.permissions);
  if (items === undefined) return null;
  return <section className="home-deliveries" aria-labelledby="home-deliveries-title">
    <div className="home-section-head">
      <h2 className="home-section-title" id="home-deliveries-title">Giao hàng hôm nay</h2>
      <Link className="home-see-all" href="/admin/giao-hang">Xem tất cả</Link>
    </div>
    <div className="home-panel">
      {items === null ? <p className="home-panel-empty">Chưa tải được phiếu giao.</p>
        : !items.length ? <p className="home-panel-empty">Hôm nay chưa có phiếu giao</p>
        : <ul className="home-rows">{items.map((item) => <li key={item.id} className="home-row" data-row-href="/admin/giao-hang">
            <span className="home-row-main"><Link href="/admin/giao-hang" className="home-row-link"><strong>{item.customer}</strong></Link><small>{item.carrier}</small></span>
            <span className="home-row-side">{item.late ? <span className="home-late">{item.late}</span> : null}<span>{item.time}</span>
              {item.late && <ContactButtons phone={item.carrierPhone} who={item.carrier} callLabel={`Gọi ${item.carrier}`} className="home-row-call" withZalo={false} />}</span>
          </li>)}</ul>}
    </div>
  </section>;
}

/** 5 đơn tạo gần nhất, bấm mở đơn (màn rộng 17/12; điện thoại thêm 21/12). */
async function LatestOrders({ access }: { access: Access }) {
  const orders = await loadLatestOrders(await createServerSupabase(), access.branchId, access.permissions);
  if (orders === undefined) return null;
  return <section className="home-latest" aria-labelledby="home-orders-title">
    <h2 className="home-section-title" id="home-orders-title">Đơn mới nhất</h2>
    <div className="home-panel">
      {orders === null ? <p className="home-panel-empty">Chưa tải được đơn.</p>
        : !orders.length ? <p className="home-panel-empty">Hôm nay chưa có đơn</p>
        : <ul className="home-rows">{orders.map((order) => <li key={order.id}>
          <Link href={`/admin/orders/${order.id}`} className="home-row" aria-label={`Mở đơn ${order.order_number} của ${order.customer_name_snapshot}`}>
            <span className="home-row-main"><strong>{order.customer_name_snapshot}</strong><small>{shortTime(order.created_at)}</small></span>
            <span className="home-row-side home-row-money">{formatVnd(vnd(order.total_vnd))}</span>
          </Link></li>)}</ul>}
    </div>
  </section>;
}

/** Màn "Hôm nay" (giao diện gọn, Owner duyệt 14/12): ba việc chính, việc cần xử lý, ba con số trong ngày. */
export default async function AdminHome() {
  const access = await requireInternalPermission("dashboard.read");
  const can = (permission: string) => access.permissions.has(permission);
  const actions = [
    can("orders.create") && { href: "/admin/orders/new", label: "Tạo đơn", icon: Plus, primary: true },
    can("finance.payment.post") && { href: "/admin/debts/thu-tien", label: "Thu tiền", icon: BanknoteArrowDown, primary: false },
    can("finance.ar.read") && { href: "/admin/debts?loc=qua-han", label: "Nhắc nợ", icon: MessageCircle, primary: false },
  ].filter((item): item is { href: string; label: string; icon: typeof Plus; primary: boolean } => !!item);

  return <div className="home">
    <header className="home-head">
      <h1>Hôm nay</h1>
      <p className="home-date">{todayLabel()}</p>
    </header>
    {actions.length > 0 && <nav className="home-actions" aria-label="Việc chính">
      {actions.map(({ href, label, icon: Icon, primary }) => <Link key={label} href={href} className={primary ? "home-action primary" : "home-action"}>
        <Icon aria-hidden size={28} strokeWidth={2.2} />{label}
      </Link>)}
    </nav>}
    {/* Màn rộng từ 1024px (Owner 17/12): hai cột 60/40. Dưới 1024px một cột (Owner 21/12): Cần bạn xử lý, Giao hàng
        hôm nay, Đơn mới nhất, rồi Số liệu hôm nay. */}
    <div className="home-columns">
      <div className="home-column">
        <section aria-labelledby="home-todo-title">
          <h2 className="home-section-title" id="home-todo-title">Cần bạn xử lý</h2>
          <div className="home-todo">
            <Suspense fallback={<p className="muted home-loading">Đang tải việc cần xử lý...</p>}><TodayTodo access={access} /></Suspense>
          </div>
        </section>
        <Suspense fallback={<p className="muted home-loading home-deliveries">Đang tải phiếu giao...</p>}><TodayDeliveries access={access} /></Suspense>
      </div>
      <div className="home-column">
        <div className="home-later"><Suspense fallback={<p className="muted home-loading">Đang tải số liệu hôm nay...</p>}><TodayFigures access={access} /></Suspense></div>
        <Suspense fallback={<p className="muted home-loading home-latest">Đang tải đơn mới nhất...</p>}><LatestOrders access={access} /></Suspense>
        <p className="home-more home-later"><Link href="/admin/overview"><ChartColumn aria-hidden size={18} />Xem tổng quan chi tiết (biểu đồ, lợi nhuận, quỹ tiền)</Link></p>
      </div>
    </div>
  </div>;
}
