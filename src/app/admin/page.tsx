import Link from "next/link";
import { Suspense } from "react";
import { BanknoteArrowDown, ChartColumn, MessageCircle, Plus } from "lucide-react";
import { TodayList } from "@/components/dashboard/today-list";
import { requireInternalPermission } from "@/lib/access/context";
import { formatVnd, vnd } from "@/lib/core/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { shortVnd } from "@/modules/dashboard/format";
import { loadTodayNumbers } from "@/modules/dashboard/home";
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
      <Figure label="Đã thu" value={numbers.receivedVnd} href="/admin/cashbook" />
      <Figure label="Khách đang nợ" value={numbers.owedVnd} href="/admin/receivables" note={overdue} />
    </div>
  </section>;
}

/** Màn "Hôm nay" (giao diện gọn, Owner duyệt 14/12): ba việc chính, việc cần xử lý, ba con số trong ngày. */
export default async function AdminHome() {
  const access = await requireInternalPermission("dashboard.read");
  const can = (permission: string) => access.permissions.has(permission);
  const actions = [
    can("orders.create") && { href: "/admin/orders/new", label: "Tạo đơn", icon: Plus, primary: true },
    can("finance.ar.read") && { href: "/admin/receivables", label: "Thu tiền", icon: BanknoteArrowDown, primary: false },
    can("finance.ar.read") && { href: "/admin/receivables?state=OVERDUE", label: "Nhắc nợ", icon: MessageCircle, primary: false },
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
    <section aria-labelledby="home-todo-title">
      <h2 className="home-section-title" id="home-todo-title">Cần bạn xử lý</h2>
      <div className="home-todo">
        <Suspense fallback={<p className="muted home-loading">Đang tải việc cần xử lý...</p>}><TodayTodo access={access} /></Suspense>
      </div>
    </section>
    <Suspense fallback={<p className="muted home-loading">Đang tải số liệu hôm nay...</p>}><TodayFigures access={access} /></Suspense>
    <p className="home-more"><Link href="/admin/overview"><ChartColumn aria-hidden size={18} />Xem tổng quan chi tiết (biểu đồ, lợi nhuận, quỹ tiền)</Link></p>
  </div>;
}
