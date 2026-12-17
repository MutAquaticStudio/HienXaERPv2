import "server-only";

import type { createServerSupabase } from "@/lib/supabase/server";
import { loadDebtAging } from "@/modules/dashboard/overview";
import { sumTodayOrders, sumTodayReceipts, type TodayNumbers } from "@/modules/dashboard/home-numbers";
import { HOME_LIST_SIZE, OPEN_DELIVERY_STATES, homeDeliveries, type HomeDeliveryRow, type HomeOrderRow } from "@/modules/dashboard/home-lists";

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;

const businessDay = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(date);

/** The business day [start, end) in Asia/Ho_Chi_Minh as instants. */
export function businessDayRange(now = new Date()) {
  const day = businessDay(now);
  const start = `${day}T00:00:00+07:00`;
  return { day, start, end: new Date(Date.parse(start) + 86_400_000).toISOString() };
}

/**
 * Màn "Hôm nay": bán (đơn đã xác nhận trong ngày), đã thu (phiếu thu của khách trong ngày, trừ phiếu đã hủy)
 * và tổng khách đang nợ. Mỗi số chỉ đọc khi người dùng có quyền; đọc lỗi thì để null (hiện "—"), không hiện 0.
 */
/** "Đã thu hôm nay": phiếu thu của khách trong ngày làm việc (dùng chung cho Hôm nay và Thu tiền). Đọc lỗi thì null. */
export async function loadTodayReceived(supabase: Supabase, branchId: string, now = new Date()): Promise<bigint | null> {
  const { start, end } = businessDayRange(now);
  const { data, error } = await supabase.from("payments").select("id, amount_vnd::text, reversal_of_payment_id, customer_id").eq("branch_id", branchId)
    .eq("direction", "RECEIPT").not("customer_id", "is", null).gte("effective_at", start).lt("effective_at", end).limit(2000);
  return error ? null : sumTodayReceipts((data ?? []) as { id: string; amount_vnd: string; reversal_of_payment_id: string | null }[]);
}

export async function loadTodayNumbers(supabase: Supabase, branchId: string, permissions: ReadonlySet<string>, now = new Date()): Promise<TodayNumbers> {
  const { start, end } = businessDayRange(now);
  const [sold, received, aging] = await Promise.all([
    permissions.has("orders.read")
      ? supabase.from("sales_order_read").select("total_vnd::text, commercial_state").eq("branch_id", branchId)
        .gte("confirmed_at", start).lt("confirmed_at", end).limit(2000)
        .then(({ data, error }) => error ? null : sumTodayOrders((data ?? []) as { total_vnd: string; commercial_state: string }[]))
      : Promise.resolve(undefined),
    permissions.has("finance.ar.read") ? loadTodayReceived(supabase, branchId, now) : Promise.resolve(undefined),
    permissions.has("finance.ar.read") ? loadDebtAging(supabase, branchId, now).catch(() => null) : Promise.resolve(undefined),
  ]);
  return {
    soldVnd: sold,
    receivedVnd: received,
    owedVnd: aging === undefined ? undefined : aging === null ? null : aging.totalVnd,
    overdueVnd: aging ? aging.late30Vnd + aging.late60Vnd + aging.late90Vnd : aging,
  };
}

/**
 * Khối "Giao hàng hôm nay" (màn rộng): phiếu chưa giao xong hẹn trước hết hôm nay — gồm phiếu hẹn hôm nay và phiếu trễ —
 * sớm nhất trước, tối đa 5 dòng. Không có quyền xem giao hàng thì undefined; đọc lỗi thì null.
 */
export async function loadTodayDeliveries(supabase: Supabase, branchId: string, permissions: ReadonlySet<string>, now = new Date()) {
  if (!permissions.has("delivery.read")) return undefined;
  const { end } = businessDayRange(now);
  const { data, error } = await supabase.from("delivery_read").select("id, customer_name_snapshot, scheduled_at, employee_id, external_carrier_name")
    .eq("branch_id", branchId).in("execution_state", [...OPEN_DELIVERY_STATES]).lt("scheduled_at", end)
    .order("scheduled_at", { ascending: true }).limit(HOME_LIST_SIZE);
  if (error) return null;
  const rows = (data ?? []) as HomeDeliveryRow[];
  const ids = [...new Set(rows.map((row) => row.employee_id).filter((id): id is string => !!id))];
  const names = ids.length ? await supabase.from("employees").select("id, display_name").in("id", ids)
    .then(({ data: people }) => new Map(((people ?? []) as { id: string; display_name: string }[]).map((person) => [person.id, person.display_name])))
    : new Map<string, string>();
  return homeDeliveries(rows, names, now);
}

/** Khối "Đơn mới nhất" (màn rộng): 5 đơn tạo gần nhất. Không có quyền xem đơn thì undefined; đọc lỗi thì null. */
export async function loadLatestOrders(supabase: Supabase, branchId: string, permissions: ReadonlySet<string>) {
  if (!permissions.has("orders.read")) return undefined;
  const { data, error } = await supabase.from("sales_order_read").select("id, order_number, customer_name_snapshot, total_vnd::text, created_at")
    .eq("branch_id", branchId).order("created_at", { ascending: false }).limit(HOME_LIST_SIZE);
  return error ? null : (data ?? []) as HomeOrderRow[];
}
