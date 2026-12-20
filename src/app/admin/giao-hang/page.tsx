import Link from "next/link";
import { requireInternalPermission } from "@/lib/access/context";
import { formatBusinessDateTime } from "@/lib/core/business-time";
import { createServerSupabase } from "@/lib/supabase/server";
import { DELIVERY_TABS, deliveryStatus, deliveryTab, goodsByDelivery, lateness, sortWaiting, type BoardLine } from "@/modules/delivery/simple-board";

type Row = { id: string; delivery_number: string; execution_state: string; result_kind: string | null; customer_name_snapshot: string; site_name_snapshot: string | null;
  scheduled_at: string | null; employee_id: string | null; external_carrier_name: string | null; verified_at: string | null };
const COLUMNS = "id, delivery_number, execution_state, result_kind, customer_name_snapshot, site_name_snapshot, scheduled_at, employee_id, external_carrier_name, verified_at";
const LIMIT = 60;

/**
 * "Giao hàng" theo giao diện gọn (14/12): ba thẻ Chờ giao / Đang giao / Đã giao. Phiếu tự có khi xác nhận đơn; tài xế bấm
 * "Đã giao" là nợ tự ghi. Chỉ phiếu tài xế báo "Thiếu / hỏng" cần văn phòng kiểm tra. Phân xe, lịch theo tài xế, bản đồ ở
 * "Điều phối chi tiết".
 */
export default async function SimpleDeliveriesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const access = await requireInternalPermission("delivery.read");
  const tab = deliveryTab((await searchParams).tab);
  const states = DELIVERY_TABS.find((item) => item.id === tab)!.states;
  const supabase = await createServerSupabase();
  const now = new Date();
  const read = () => supabase.from("delivery_read").select(COLUMNS).eq("branch_id", access.branchId);
  const count = () => supabase.from("delivery_read").select("id", { count: "exact", head: true }).eq("branch_id", access.branchId);
  const byTime = (query: ReturnType<typeof read>) => query.order("scheduled_at", { ascending: true, nullsFirst: false }).limit(LIMIT);
  const [counts, lateCounts, toCheck, main] = await Promise.all([
    Promise.all(DELIVERY_TABS.map((item) => count().in("execution_state", item.id === "da" ? ["RESULT_SUBMITTED"] : item.states))),
    // Not finished and past the appointment: the late ones on Chờ giao / Đang giao.
    Promise.all(DELIVERY_TABS.map((item) => item.id === "da" ? Promise.resolve({ count: 0 }) : count().in("execution_state", item.states).lt("scheduled_at", now.toISOString()))),
    tab === "da" ? read().eq("execution_state", "RESULT_SUBMITTED").order("created_at").limit(LIMIT) : Promise.resolve({ data: [], error: null }),
    tab === "da" ? read().eq("execution_state", "VERIFIED").order("verified_at", { ascending: false }).limit(LIMIT)
      // Chờ giao reads the unassigned ones apart so they always come first, however many are assigned.
      : tab === "cho" ? Promise.all([byTime(read().eq("execution_state", "PLANNED")), byTime(read().eq("execution_state", "ASSIGNED"))])
        .then(([planned, assigned]) => ({ data: [...(planned.data ?? []), ...(assigned.data ?? [])], error: planned.error ?? assigned.error }))
      : byTime(read().in("execution_state", states)),
  ]);
  if (main.error || toCheck.error) throw new Error("Không thể tải phiếu giao.");
  const loaded = [...(toCheck.data ?? []), ...(main.data ?? [])] as Row[];
  const rows = tab === "cho" ? sortWaiting(loaded).slice(0, LIMIT) : loaded;
  const ids = rows.map((row) => row.id);
  const employeeIds = [...new Set(rows.map((row) => row.employee_id).filter((id): id is string => !!id))];
  const [lineResult, employeeResult] = await Promise.all([
    ids.length ? supabase.from("delivery_line_read").select("delivery_id, material_name_snapshot, planned_base_quantity, base_uom_symbol").in("delivery_id", ids) : Promise.resolve({ data: [] }),
    employeeIds.length ? supabase.from("employees").select("id, display_name").in("id", employeeIds) : Promise.resolve({ data: [] }),
  ]);
  const goods = goodsByDelivery((lineResult.data ?? []) as BoardLine[]);
  const names = new Map(((employeeResult.data ?? []) as { id: string; display_name: string }[]).map((row) => [row.id, row.display_name]));
  const canAssign = access.permissions.has("delivery.assign");
  const canVerify = access.permissions.has("delivery.verify");

  return <div className="page-stack simple-deliveries desk-page">
    <header className="page-heading"><div><h1>Giao hàng</h1><p className="lede">Xác nhận đơn là có phiếu. Tài xế bấm “Đã giao” là nợ tự ghi; chỉ phiếu báo thiếu / hỏng cần bạn kiểm tra.</p></div>
      <div className="action-cluster"><Link className="button button-secondary" href="/admin/dispatch">Điều phối chi tiết</Link></div></header>
    <nav className="debts-chips" aria-label="Trạng thái giao hàng">
      {DELIVERY_TABS.map((item, index) => <Link key={item.id} href={item.id === "cho" ? "/admin/giao-hang" : `/admin/giao-hang?tab=${item.id}`} aria-current={item.id === tab ? "true" : undefined}>
        {item.label}{item.id === "da" ? (counts[index].count ? <>{" · "}<span className="simple-delivery-flag">{counts[index].count} cần kiểm tra</span></> : null)
          : <>{` ${counts[index].count ?? 0}`}{lateCounts[index].count ? <>{" · "}<span className="simple-delivery-flag">{lateCounts[index].count} trễ</span></> : null}</>}</Link>)}
    </nav>
    {!rows.length ? <p className="empty-inline debts-empty">{tab === "cho" ? "Không có phiếu nào chờ giao." : tab === "dang" ? "Không có phiếu nào đang giao." : "Chưa có phiếu nào đã giao."}</p>
      : <ul className="debts-list simple-delivery-list">{rows.map((row) => {
        const status = deliveryStatus(row, names);
        const late = tab === "da" ? null : lateness(row.scheduled_at, now);
        return <li key={row.id} className={`debt-card simple-delivery${status.check ? " needs-check" : ""}${late ? " is-late" : ""}`} data-row-href={`/admin/deliveries/${row.id}`}>
          <div className="debt-card-head"><Link href={`/admin/deliveries/${row.id}`}>{row.customer_name_snapshot}</Link><small className="mono muted">{row.delivery_number}</small></div>
          {late && <p className="simple-delivery-late">{late.text}</p>}
          {row.site_name_snapshot && <p className="simple-delivery-site">{row.site_name_snapshot}</p>}
          {goods.get(row.id) && <p className="simple-delivery-goods">{goods.get(row.id)}</p>}
          <p className={`simple-delivery-status ${status.tone}`}>{status.text}
            {tab !== "da" && row.scheduled_at && <span className="muted"> · hẹn {formatBusinessDateTime(row.scheduled_at)}</span>}</p>
          {row.execution_state === "PLANNED" && canAssign && <div className="debt-card-actions"><Link className="button button-primary" href="/admin/dispatch#dispatch-waiting">Phân người giao</Link></div>}
          {status.check && canVerify && <div className="debt-card-actions"><Link className="button button-primary" href={`/admin/deliveries/${row.id}`}>Kiểm tra</Link></div>}
        </li>;
      })}</ul>}
    {rows.length >= LIMIT && <p className="muted">Đang hiện {LIMIT} phiếu đầu. Xem đủ ở <Link href="/admin/deliveries">danh sách phiếu giao</Link>.</p>}
  </div>;
}
