import Link from "next/link";
import { revalidatePath } from "next/cache";
import { AnnouncementHistory } from "@/components/announcements/announcement-history";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { NotificationList } from "@/components/notifications/notification-bell";
import { PushToggle } from "@/components/notifications/push-toggle";
import { requireInternalAccess } from "@/lib/access/context";
import { createServerSupabase } from "@/lib/supabase/server";
import { loadAnnouncementHistory } from "@/modules/announcements/server";
import { getNotificationFeedAction, markNotificationsReadAction, type NotificationItem } from "@/modules/notifications/actions";
import { categoryFilter, LOG_CATEGORIES } from "@/modules/notifications/classify";

const PAGE = 50;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** "Đánh dấu đã đọc tất cả": only when the owner presses it (never run automatically). Read state is per login; no notification is deleted. */
async function markAllRead() {
  "use server";
  await markNotificationsReadAction({ ids: null });
  revalidatePath("/admin/notifications");
}

type Query = { before?: string; ngay?: string; loai?: string };

function nextDay(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/** M3 (Owner 17/12/2026): Nhật ký: every notification of the branch the login may see (RLS), newest first, by day and type. */
export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Query> }) {
  const access = await requireInternalAccess();
  const query = await searchParams;
  const before = query.before && !Number.isNaN(Date.parse(query.before)) ? new Date(query.before).toISOString() : null;
  const day = query.ngay && DAY.test(query.ngay) && !Number.isNaN(Date.parse(query.ngay)) ? query.ngay : null;
  const category = categoryFilter(query.loai);
  const supabase = await createServerSupabase();

  let list = supabase.from("notifications").select("id, kind, title, body, link, created_at").eq("branch_id", access.branchId);
  if (day) list = list.gte("created_at", `${day}T00:00:00+07:00`).lt("created_at", `${nextDay(day)}T00:00:00+07:00`);
  if (category) list = list.or(category);
  if (before) list = list.lt("created_at", before);
  const filtered = !!(day || category);
  const [rows, feed, announcements] = await Promise.all([
    list.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(PAGE),
    getNotificationFeedAction({ limit: 1 }),
    before || filtered ? Promise.resolve(null) : loadAnnouncementHistory("OFFICE"),
  ]);
  const found = rows.error ? null : (rows.data ?? []) as Omit<NotificationItem, "read">[];
  const reads = found?.length
    ? await supabase.from("notification_reads").select("notification_id").in("notification_id", found.map((row) => row.id))
    : { data: [] as { notification_id: string }[], error: null };
  const readIds = new Set((reads.data ?? []).map((row) => row.notification_id));
  const items: NotificationItem[] = (found ?? []).map((row) => ({ ...row, read: readIds.has(row.id) }));
  const last = items.at(-1);
  const keep = (extra: Record<string, string>) => {
    const params = new URLSearchParams();
    if (day) params.set("ngay", day);
    if (category && query.loai) params.set("loai", query.loai);
    for (const [key, value] of Object.entries(extra)) params.set(key, value);
    const text = params.toString();
    return `/admin/notifications${text ? `?${text}` : ""}`;
  };

  return <>
    <header className="page-heading"><div><h1>Nhật ký thông báo</h1>
      <p className="lede">Mọi tin của chi nhánh, mới nhất trên cùng. Việc cần làm nằm ở chuông; tin ở đây không làm tăng số trên chuông.</p></div>
      {feed && feed.unread > 0 && <form action={markAllRead}><button className="button button-secondary" type="submit">Đánh dấu đã đọc tất cả ({feed.unread})</button></form>}</header>
    <section className="card card-pad" aria-labelledby="log-title">
      <h2 id="log-title" className="sr-only">Nhật ký</h2>
      <AutoFilterForm className="log-filters" aria-label="Lọc nhật ký">
        <label>Ngày<input type="date" name="ngay" defaultValue={day ?? ""} /></label>
        <label>Loại<select name="loai" defaultValue={category ? query.loai : ""}>
          <option value="">Tất cả</option>
          {LOG_CATEGORIES.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
        </select></label>
        {filtered && <Link className="code-link" href="/admin/notifications">Bỏ lọc</Link>}
      </AutoFilterForm>
      {found ? <NotificationList items={items} /> : <p className="form-message" role="alert">Chưa tải được nhật ký. Hãy tải lại trang.</p>}
      <p className="inline-actions">
        {before && <Link className="code-link" href={keep({})}>Mới nhất</Link>}
        {items.length === PAGE && last && <Link className="code-link" href={keep({ before: last.created_at })}>Cũ hơn</Link>}
      </p>
    </section>
    {!before && !filtered && <section className="card card-pad" aria-labelledby="office-announcements">
      <div className="section-head flush"><h2 id="office-announcements">Thông báo cập nhật</h2>
        {access.permissions.has("roles.manage") && <Link className="button button-secondary" href="/admin/notifications/updates">Soạn thông báo</Link>}</div>
      <AnnouncementHistory items={announcements} surface="OFFICE" first={3}
        emptyText="Chưa có thông báo cập nhật. Giá chung đổi, tính năng mới hay quy định mới sẽ hiện ở đây và ở lần mở trang chủ tiếp theo." />
    </section>}
    <section className="card card-pad"><h2>Thông báo trên điện thoại</h2>
      <PushToggle />
      {access.permissions.has("roles.manage") && <p className="muted">Chọn thông báo nào báo về điện thoại, ai nhận và giờ yên lặng ở <Link className="code-link" href="/admin/settings/automation">Quy tắc tự động</Link>.</p>}
    </section>
  </>;
}
