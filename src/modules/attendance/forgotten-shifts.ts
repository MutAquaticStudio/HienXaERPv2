import type { SupabaseClient } from "@supabase/supabase-js";

export type ForgottenShift = { name: string | null; workDate: string };
type Row = { work_date: string; employees: { display_name: string } | { display_name: string }[] | null };

/**
 * Ca quên ra ca từ hôm trước: đã vào ca, chưa ra ca, ngày làm trước hôm nay. Một cách đếm dùng chung cho màn Hôm nay và màn
 * Nhân công (Owner 16/12/2026: hai màn phải khớp số). Oldest first. Null when the records cannot be read.
 */
export async function loadForgottenShifts(client: Pick<SupabaseClient, "from">, branchId: string, today: string, limit: number) {
  const { data, error, count } = await client.from("attendance_records").select("work_date, employees(display_name)", { count: "exact" })
    .eq("branch_id", branchId).not("clock_in_at", "is", null).is("clock_out_at", null).lt("work_date", today).order("work_date").limit(limit);
  if (error) return null;
  const rows: ForgottenShift[] = ((data ?? []) as unknown as Row[]).map((row) => {
    const person = Array.isArray(row.employees) ? row.employees[0] : row.employees;
    return { name: person?.display_name ?? null, workDate: row.work_date };
  });
  return { count: count ?? rows.length, rows };
}
