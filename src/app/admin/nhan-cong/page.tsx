import Link from "next/link";
import { requireInternalPermission } from "@/lib/access/context";
import { formatBusinessDate } from "@/lib/core/business-time";
import { createServerSupabase } from "@/lib/supabase/server";
import type { ShiftOption } from "@/modules/attendance/forms";
import { weekdayLabel } from "@/modules/attendance/presentation";
import { todayCounts, todayRows, type TodayRecord, type TodayWork } from "@/modules/attendance/today";
import { TodayLineActions } from "@/modules/attendance/today-actions";

const vietnam = (options: Intl.DateTimeFormatOptions, locale = "en-CA") => new Intl.DateTimeFormat(locale, { timeZone: "Asia/Ho_Chi_Minh", ...options }).format(new Date());
const STATE_WORD = { working: "Đang làm", waiting: "Chưa vào ca", open: "Đang làm", done: "Đã về", leave: "Nghỉ", off: "Không có lịch" } as const;

/**
 * Nhân công gọn (Owner 15/12: mở ra là thấy hôm nay ai làm, ai nghỉ): dải tổng, rồi mỗi người một thẻ — đang làm từ mấy giờ,
 * chưa vào ca, đã về, nghỉ — kèm việc đang làm, và nút chấm hộ / ghi nghỉ ngay tại dòng cho người có quyền sửa chấm công.
 */
export default async function TodayWorkforcePage() {
  const access = await requireInternalPermission("attendance.read");
  const canManage = access.permissions.has("attendance.manage");
  const canWork = access.permissions.has("workforce.read");
  const day = vietnam({ year: "numeric", month: "2-digit", day: "2-digit" });
  const now = vietnam({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, "vi-VN");
  const supabase = await createServerSupabase();
  const [peopleResult, shiftResult, recordResult, planResult, workResult] = await Promise.all([
    supabase.from("workforce_read").select("id, display_name").eq("branch_id", access.branchId).eq("active", true).order("display_name"),
    supabase.from("work_shifts").select("id, code, name, start_time, end_time, break_minutes, active").eq("branch_id", access.branchId).order("start_time"),
    supabase.from("attendance_records").select("employee_id, shift_id, status, clock_in_at, clock_out_at, late_minutes, note").eq("branch_id", access.branchId).eq("work_date", day),
    supabase.from("shift_assignments").select("employee_id, shift_id").eq("branch_id", access.branchId).eq("work_date", day).is("cancelled_at", null),
    canWork ? supabase.from("workforce_read").select("id, current_work").eq("branch_id", access.branchId).eq("active", true).not("current_work", "is", null)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if ([peopleResult, shiftResult, recordResult, planResult, workResult].some((result) => result.error)) throw new Error("Không tải được nhân công hôm nay.");
  const people = [...new Map(((peopleResult.data ?? []) as { id: string; display_name: string }[]).map((person) => [person.id, person] as const)).values()];
  const shifts = (shiftResult.data ?? []) as ShiftOption[];
  const works: TodayWork[] = ((workResult.data ?? []) as { id: string; current_work: string }[]).map((row) => ({ employee_id: row.id, work: row.current_work }));
  const rows = todayRows(people, (recordResult.data ?? []) as TodayRecord[], (planResult.data ?? []) as { employee_id: string; shift_id: string }[], shifts, works);
  const counts = todayCounts(rows);

  return <div className="page-stack debts today-team">
    <header className="page-heading"><div><h1>Nhân công hôm nay</h1>
      <p className="lede">{weekdayLabel(day)}, {formatBusinessDate(day)} · ai đang làm, ai chưa vào ca, ai nghỉ.</p></div></header>

    <div className="debts-totals today-team-totals">
      <div className="working"><small>Đang làm</small><strong>{counts.working}</strong></div>
      <div className="waiting"><small>Chưa vào ca</small><strong>{counts.waiting}</strong></div>
      <div><small>Đã về</small><strong>{counts.done}</strong></div>
      <div><small>Nghỉ</small><strong>{counts.leave}</strong></div>
    </div>

    {!people.length ? <p className="empty-inline debts-empty">Chi nhánh chưa có nhân viên đang làm việc.</p>
      : <ul className="debts-list today-team-list">{rows.map((row) => <li key={row.person.id} className={`today-person ${row.state}`}>
        <div className="today-person-head"><strong>{row.person.display_name}</strong><span className={`today-badge ${row.state}`}>{STATE_WORD[row.state]}</span></div>
        {row.lines.map((line) => <div key={line.shiftId ?? "none"} className="today-line">
          <p>{line.text}</p>
          {canManage && <TodayLineActions employeeId={row.person.id} name={row.person.display_name} day={day} line={line} now={now} shifts={shifts} />}
        </div>)}
        {!row.lines.length && <div className="today-line"><p className="muted">Không có lịch hôm nay.</p>
          {canManage && <TodayLineActions employeeId={row.person.id} name={row.person.display_name} day={day} now={now} shifts={shifts}
            line={{ shiftId: null, shiftName: null, start: null, end: null, state: "waiting", text: "", clockIn: "", clockOut: "", status: "WORKED", note: "" }} />}</div>}
        {row.works.map((work) => <p key={work} className="today-work">Việc: {work}</p>)}
      </li>)}</ul>}

    {!shifts.length && <p className="muted">Chưa có ca làm việc, nên chưa biết ai có lịch hôm nay. Tạo ca và xếp lịch ở <Link href="/admin/attendance?tab=shifts">Chấm công</Link>.</p>}
    <nav className="simple-stock-actions today-team-links" aria-label="Nhân công">
      <Link className="button button-secondary" href="/admin/nhan-cong/cham-cong">Chấm công tháng</Link>
      <Link className="button button-secondary" href="/admin/attendance?tab=schedule">Xếp lịch tuần</Link>
    </nav>
  </div>;
}
