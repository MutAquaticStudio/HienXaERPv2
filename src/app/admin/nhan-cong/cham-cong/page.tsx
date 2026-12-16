import Link from "next/link";
import { requireInternalPermission } from "@/lib/access/context";
import { createServerSupabase } from "@/lib/supabase/server";
import { listFieldStaff, onlyFieldStaff } from "@/modules/workforce/field-staff";
import { AttendanceCellForm, type ShiftOption } from "@/modules/attendance/forms";
import { monthSummaries, personDays, summaryChips, workedHours } from "@/modules/attendance/month";
import { formatClock, monthDays, shiftMonth } from "@/modules/attendance/presentation";
import type { TimesheetPlan, TimesheetRecord } from "@/modules/attendance/timesheet-grid";

type Query = { thang?: string; nguoi?: string };
type Period = { period_start: string; period_end: string; reopened_at: string | null };
const HOME = "/admin/nhan-cong/cham-cong";
const UUID = /^[0-9a-f-]{36}$/i;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());

/**
 * Chấm công tháng gọn (Nhân công gọn phần 2): mỗi người một thẻ — đi làm mấy ngày, bao nhiêu giờ, muộn, nghỉ, vắng, ngày có lịch
 * chưa chấm, quên ra ca. Bấm tên là xem từng ngày của người đó và chấm hộ / sửa ngay tại ngày (trừ ngày đã chốt công).
 */
export default async function MonthAttendancePage({ searchParams }: { searchParams: Promise<Query> }) {
  const access = await requireInternalPermission("attendance.read");
  const query = await searchParams;
  const canManage = access.permissions.has("attendance.manage");
  const day = today();
  const thisMonth = day.slice(0, 7);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(query.thang ?? "") && query.thang! <= thisMonth ? query.thang! : thisMonth;
  const days = monthDays(month);
  const supabase = await createServerSupabase();
  const [peopleResult, shiftResult, recordResult, planResult, periodResult, staffResult] = await Promise.all([
    supabase.from("workforce_read").select("id, display_name").eq("branch_id", access.branchId).eq("active", true).order("display_name"),
    supabase.from("work_shifts").select("id, code, name, start_time, end_time, break_minutes, active").eq("branch_id", access.branchId).order("start_time"),
    supabase.from("attendance_records").select("id, employee_id, work_date, shift_id, status, clock_in_at, clock_out_at, worked_minutes, late_minutes, early_minutes, overtime_minutes, note, source, auto_closed_at")
      .eq("branch_id", access.branchId).gte("work_date", days[0]).lte("work_date", days[days.length - 1]),
    supabase.from("shift_assignments").select("employee_id, work_date, shift_id").eq("branch_id", access.branchId).is("cancelled_at", null)
      .gte("work_date", days[0]).lte("work_date", days[days.length - 1]),
    supabase.from("attendance_periods").select("period_start, period_end, reopened_at").eq("branch_id", access.branchId).order("period_start", { ascending: false }).limit(24),
    listFieldStaff(supabase, access.branchId),
  ]);
  if ([peopleResult, shiftResult, recordResult, planResult, periodResult, staffResult].some((result) => result.error)) throw new Error("Không tải được chấm công tháng.");
  const shifts = (shiftResult.data ?? []) as ShiftOption[];
  const records = (recordResult.data ?? []) as TimesheetRecord[];
  const plans = (planResult.data ?? []) as TimesheetPlan[];
  // Owner 16/12: field staff only; anyone who already has a record or a planned shift this month stays, so no timesheet entry is hidden.
  const people = onlyFieldStaff([...new Map(((peopleResult.data ?? []) as { id: string; display_name: string }[]).map((person) => [person.id, person] as const)).values()],
    staffResult.data ?? [], [...records.map((record) => record.employee_id), ...plans.map((plan) => plan.employee_id)]);
  const periods = ((periodResult.data ?? []) as Period[]).filter((period) => !period.reopened_at);
  const isLocked = (date: string) => periods.some((period) => date >= period.period_start && date <= period.period_end);
  const monthLocked = days.every(isLocked);
  const monthWord = `tháng ${Number(month.slice(5, 7))}/${month.slice(0, 4)}`;
  const href = (next: Query) => {
    const params = new URLSearchParams();
    const merged = { thang: month === thisMonth ? undefined : month, ...next };
    for (const [key, value] of Object.entries(merged)) if (value) params.set(key, value);
    const text = params.toString();
    return text ? `${HOME}?${text}` : HOME;
  };
  const person = query.nguoi && UUID.test(query.nguoi) ? people.find((item) => item.id === query.nguoi) : undefined;
  const summaries = monthSummaries(person ? [person] : people, records, plans, day);
  const shiftName = (id: string) => shifts.find((shift) => shift.id === id)?.name ?? "Ca";

  const monthNav = <nav className="debts-chips" aria-label="Chọn tháng">
    <Link href={href({ thang: shiftMonth(month, -1), nguoi: person?.id })}>‹ Tháng trước</Link>
    <Link href={href({ thang: thisMonth, nguoi: person?.id })} aria-current={month === thisMonth ? "true" : undefined}>Tháng này</Link>
    {month < thisMonth && <Link href={href({ thang: shiftMonth(month, 1), nguoi: person?.id })}>Tháng sau ›</Link>}
  </nav>;

  if (person) {
    const summary = summaries[0];
    const list = personDays(person.id, days, records, plans, shiftName, day);
    return <div className="page-stack debts month-team">
      <header className="page-heading"><div><h1>{person.display_name}</h1>
        <p className="lede">Chấm công {monthWord} · <Link href={href({})}>Cả nhóm</Link></p></div></header>
      {monthNav}
      <div className="debts-totals month-team-totals">
        <div><small>Đi làm</small><strong>{summary.workedDays} ngày</strong><span>{workedHours(summary.workedMinutes)}</span></div>
        <div><small>Nghỉ / vắng</small><strong>{summary.leavePaid + summary.leaveUnpaid + summary.absent} ngày</strong><span>Muộn {summary.lateTimes} lần</span></div>
      </div>
      {monthLocked && <p className="muted">Tháng này đã chốt công, chỉ xem. Muốn sửa thì mở lại kỳ ở Bảng chấm công.</p>}
      <ul className="debts-list month-days">{list.map((item) => <li key={item.day} className={`month-day ${item.tone}`}>
        <div className="month-day-head"><strong>{item.label}</strong><span>{item.text || "Không có lịch, không chấm"}</span></div>
        {canManage && !isLocked(item.day) && <details className="att-more"><summary>{item.record ? "Sửa" : "Chấm hộ"}</summary>
          <AttendanceCellForm shifts={shifts} draft={{ employeeId: person.id, day: item.day, shiftId: item.shiftId, status: item.status,
            clockIn: item.record?.clock_in_at ? formatClock(item.record.clock_in_at) : "", clockOut: item.record?.clock_out_at ? formatClock(item.record.clock_out_at) : "", note: item.record?.note ?? "" }} />
        </details>}
      </li>)}</ul>
    </div>;
  }

  return <div className="page-stack debts month-team">
    <header className="page-heading"><div><h1>Chấm công {monthWord}</h1>
      <p className="lede">Mỗi người đi làm mấy ngày, nghỉ, muộn. Bấm tên để xem từng ngày và chấm hộ · <Link href="/admin/nhan-cong">Hôm nay ai làm</Link></p></div></header>
    {monthNav}
    {monthLocked && <p className="muted">Tháng này đã chốt công.</p>}
    {!people.length ? <p className="empty-inline debts-empty">Chi nhánh chưa có nhân viên đang làm việc.</p>
      : <ul className="debts-list month-team-list">{summaries.map((summary) => {
        const chips = summaryChips(summary);
        return <li key={summary.person.id}><Link className="debt-card month-person" href={href({ nguoi: summary.person.id })}>
          <div className="month-person-head"><strong>{summary.person.display_name}</strong><span><b>{summary.workedDays}</b> ngày · {workedHours(summary.workedMinutes)}</span></div>
          {chips.length > 0 && <div className="month-chips">{chips.map((chip) => <span key={chip.text} className={chip.warn ? "warn" : undefined}>{chip.text}</span>)}</div>}
        </Link></li>;
      })}</ul>}
    <nav className="simple-stock-actions" aria-label="Chấm công đầy đủ">
      <Link className="button button-secondary" href={`/admin/attendance?month=${month}`}>Bảng chấm công đầy đủ</Link>
      {canManage && <Link className="button button-secondary" href={`/admin/attendance?tab=periods&month=${month}`}>Chốt công tháng</Link>}
    </nav>
  </div>;
}
