import "server-only";

import type { createServerSupabase } from "@/lib/supabase/server";
import { loadDebtAging } from "@/modules/dashboard/overview";
import { sumTodayOrders, sumTodayReceipts, type TodayNumbers } from "@/modules/dashboard/home-numbers";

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
export async function loadTodayNumbers(supabase: Supabase, branchId: string, permissions: ReadonlySet<string>, now = new Date()): Promise<TodayNumbers> {
  const { start, end } = businessDayRange(now);
  const [sold, received, aging] = await Promise.all([
    permissions.has("orders.read")
      ? supabase.from("sales_order_read").select("total_vnd::text, commercial_state").eq("branch_id", branchId)
        .gte("confirmed_at", start).lt("confirmed_at", end).limit(2000)
        .then(({ data, error }) => error ? null : sumTodayOrders((data ?? []) as { total_vnd: string; commercial_state: string }[]))
      : Promise.resolve(undefined),
    permissions.has("finance.ar.read")
      ? supabase.from("payments").select("id, amount_vnd::text, reversal_of_payment_id, customer_id").eq("branch_id", branchId)
        .eq("direction", "RECEIPT").not("customer_id", "is", null).gte("effective_at", start).lt("effective_at", end).limit(2000)
        .then(({ data, error }) => error ? null : sumTodayReceipts((data ?? []) as { id: string; amount_vnd: string; reversal_of_payment_id: string | null }[]))
      : Promise.resolve(undefined),
    permissions.has("finance.ar.read") ? loadDebtAging(supabase, branchId, now).catch(() => null) : Promise.resolve(undefined),
  ]);
  return {
    soldVnd: sold,
    receivedVnd: received,
    owedVnd: aging === undefined ? undefined : aging === null ? null : aging.totalVnd,
    overdueVnd: aging ? aging.late30Vnd + aging.late60Vnd + aging.late90Vnd : aging,
  };
}
