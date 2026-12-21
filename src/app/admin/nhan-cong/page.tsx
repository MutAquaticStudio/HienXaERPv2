import Link from "next/link";
import { requireInternalPermission } from "@/lib/access/context";
import { formatBusinessDate, shiftBusinessDay } from "@/lib/core/business-time";
import { createServerSupabase } from "@/lib/supabase/server";
import { agendaByPerson, agendaSummary, dayStart, dueFilter, OPEN_DELIVERY_STATES, OPEN_JOB_STATES, type AgendaDelivery, type AgendaItem, type AgendaJob } from "@/modules/attendance/agenda";
import type { ShiftOption } from "@/modules/attendance/forms";
import { loadForgottenShifts } from "@/modules/attendance/forgotten-shifts";
import { formatClock, weekdayLabel } from "@/modules/attendance/presentation";
import { todayCounts, todayRows, type TodayRecord, type TodayWork } from "@/modules/attendance/today";
import { TodayLineActions } from "@/modules/attendance/today-actions";
import { listFieldStaff } from "@/modules/workforce/field-staff";

const vietnam = (options: Intl.DateTimeFormatOptions, locale = "en-CA") => new Intl.DateTimeFormat(locale, { timeZone: "Asia/Ho_Chi_Minh", ...options }).format(new Date());
const STATE_WORD = { working: "Đang làm", waiting: "Chưa vào ca", open: "Đang làm", busy: "Có việc", done: "Đã về", leave: "Nghỉ", off: "Không có lịch" } as const;
/** How far back an overdue delivery or job still counts as "trễ mà chưa giao" on today's list. */
const LATE_WINDOW_DAYS = 60;
const FORGOTTEN_SHOWN = 20;
const when = (item: AgendaItem) => item.late ? `trễ từ ${formatBusinessDate(item.at)}` : formatClock(item.at);

/**
 * Nhân công gọn (Owner 15/12: mở ra là thấy hôm nay ai làm, ai nghỉ): dải tổng, rồi mỗi người một thẻ — đang làm từ mấy giờ,
 * chưa vào ca, đã về, nghỉ — kèm việc đang làm, và nút chấm hộ / ghi nghỉ ngay tại dòng cho người có quyền sửa chấm công.
 * Owner 16/12: chỉ thợ, tài xế, nhân viên kho; lịch gồm cả phiếu giao và việc được giao hôm nay (hoặc trễ chưa xong);
 * ca quên ra ca từ hôm trước đếm giống màn Hôm nay.
 */
export default async function TodayWorkforcePage() {
  const access = await requireInternalPermission("attendance.read");
  const canManage = access.permissions.has("attendance.manage");
  const canWork = access.permissions.has("workforce.read");
  const canDelivery = access.permissions.has("delivery.read");
  const canService = access.permissions.has("service.read");
  const day = vietnam({ year: "numeric", month: "2-digit", day: "2-digit" });
  const now = vietnam({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, "vi-VN");
  const supabase = await createServerSupabase();
  const tomorrow = new Date(dayStart(shiftBusinessDay(day, 1))).toISOString();
  const since = new Date(dayStart(shiftBusinessDay(day, -LATE_WINDOW_DAYS))).toISOString();
  const todayStart = new Date(dayStart(day)).toISOString();
  const none = Promise.resolve({ data: [], error: null });
  const [peopleResult, shiftResult, recordResult, planResult, workResult, deliveryResult, jobResult, forgotten] = await Promise.all([
    listFieldStaff(supabase, access.branchId),
    supabase.from("work_shifts").select("id, code, name, start_time, end_time, break_minutes, active").eq("branch_id", access.branchId).order("start_time"),
    supabase.from("attendance_records").select("employee_id, shift_id, status, clock_in_at, clock_out_at, late_minutes, note").eq("branch_id", access.branchId).eq("work_date", day),
    supabase.from("shift_assignments").select("employee_id, shift_id").eq("branch_id", access.branchId).eq("work_date", day).is("cancelled_at", null),
    canWork ? supabase.from("workforce_read").select("id, current_work").eq("branch_id", access.branchId).eq("active", true).not("current_work", "is", null)
      : Promise.resolve({ data: [], error: null }),
    canDelivery ? supabase.from("delivery_read").select("id, delivery_number, customer_name_snapshot, scheduled_at, execution_state, employee_id")
      .eq("branch_id", access.branchId).not("employee_id", "is", null).neq("execution_state", "CANCELLED").gte("scheduled_at", since).lt("scheduled_at", tomorrow)
      .or(dueFilter(OPEN_DELIVERY_STATES, "scheduled_at", todayStart)).order("scheduled_at").limit(1000) : none,
    canService ? supabase.from("service_job_read").select("id, job_number, customer_name, service_type, scheduled_start, execution_state, employee_id")
      .eq("branch_id", access.branchId).not("employee_id", "is", null).neq("execution_state", "CANCELLED").gte("scheduled_start", since).lt("scheduled_start", tomorrow)
      .or(dueFilter(OPEN_JOB_STATES, "scheduled_start", todayStart)).order("scheduled_start").limit(1000) : none,
    loadForgottenShifts(supabase, access.branchId, day, FORGOTTEN_SHOWN),
  ]);
  if ([peopleResult, shiftResult, recordResult, planResult, workResult, deliveryResult, jobResult].some((result) => result.error)) throw new Error("Không tải được nhân công hôm nay.");
  const people = peopleResult.data ?? [];
  const agenda = agendaByPerson((deliveryResult.data ?? []) as AgendaDelivery[], (jobResult.data ?? []) as AgendaJob[], day);
  const shifts = (shiftResult.data ?? []) as ShiftOption[];
  const works: TodayWork[] = ((workResult.data ?? []) as { id: string; current_work: string }[]).map((row) => ({ employee_id: row.id, work: row.current_work }));
  const rows = todayRows(people, (recordResult.data ?? []) as TodayRecord[], (planResult.data ?? []) as { employee_id: string; shift_id: string }[], shifts, works,
    (id) => !!agendaSummary(agenda.get(id)));
  const counts = todayCounts(rows);

  return <div className="page-stack debts today-team desk-page">
    <header className="page-heading"><div><h1>Nhân công hôm nay</h1>
      <p className="lede">{weekdayLabel(day)}, {formatBusinessDate(day)} · ai đang làm, ai chưa vào ca, ai nghỉ.</p></div></header>

    {/* Màn rộng (Owner 20/12): ca quên ra ca, 4 ô số và lối tắt bên trái; người làm thành lưới 2 cột bên phải. Điện thoại như cũ. */}
    <div className="today-team-body">
    {forgotten && forgotten.count > 0 && <section className="today-forgotten" aria-label="Ca quên ra ca">
      <div><h2>{forgotten.count} ca quên ra ca từ hôm trước</h2>
        <ul>{forgotten.rows.map((row, index) => <li key={`${row.workDate}-${index}`}>{row.name ?? "Nhân viên"} · vào ca ngày {formatBusinessDate(row.workDate)}</li>)}</ul>
        {forgotten.count > forgotten.rows.length && <p className="muted">và {forgotten.count - forgotten.rows.length} ca khác</p>}</div>
      <Link className="button button-primary" href="/admin/attendance">Sửa chấm công</Link>
    </section>}

    <div className="debts-totals today-team-totals">
      <div className="working"><small>Đang làm hôm nay</small><strong>{counts.working}</strong></div>
      <div className="waiting"><small>Chưa vào ca hôm nay</small><strong>{counts.waiting}</strong></div>
      <div><small>Đã về hôm nay</small><strong>{counts.done}</strong></div>
      <div><small>Nghỉ hôm nay</small><strong>{counts.leave}</strong></div>
    </div>

    {!people.length ? <p className="empty-inline debts-empty">Chi nhánh chưa có thợ, tài xế hay nhân viên kho đang làm việc.</p>
      : <ul className="debts-list today-team-list">{rows.map((row) => <li key={row.person.id} className={`today-person ${row.state}`}>
        <div className="today-person-head"><strong>{row.person.display_name}</strong><span className={`today-badge ${row.state}`}>{STATE_WORD[row.state]}</span></div>
        {row.lines.map((line) => <div key={line.shiftId ?? "none"} className="today-line">
          <p>{line.text}</p>
          {canManage && <TodayLineActions employeeId={row.person.id} name={row.person.display_name} day={day} line={line} now={now} shifts={shifts} />}
        </div>)}
        {!row.lines.length && <div className="today-line"><p className="muted">{row.state === "busy" ? "Chưa xếp ca hôm nay." : "Không có lịch hôm nay."}</p>
          {canManage && <TodayLineActions employeeId={row.person.id} name={row.person.display_name} day={day} now={now} shifts={shifts}
            line={{ shiftId: null, shiftName: null, start: null, end: null, state: "waiting", text: "", clockIn: "", clockOut: "", status: "WORKED", note: "" }} />}</div>}
        {row.works.map((work) => <p key={work} className="today-work">Việc: {work}</p>)}
        {agendaSummary(agenda.get(row.person.id)) && <details className="today-agenda">
          <summary>{agendaSummary(agenda.get(row.person.id))}</summary>
          <ul>{[...agenda.get(row.person.id)!.deliveries, ...agenda.get(row.person.id)!.jobs].map((item) => <li key={item.id}>
            <Link href={item.href}><span className="today-agenda-who">{item.customer || "Khách lẻ"}{item.title && ` · ${item.title}`}</span>
              <small className="mono today-agenda-number">{item.number}</small>
              <small className={item.late ? "late" : undefined}>{when(item)}</small></Link></li>)}</ul>
        </details>}
      </li>)}</ul>}

    {!shifts.length && <p className="muted today-team-note">Chưa có ca làm việc, nên chưa biết ai có lịch hôm nay. Tạo ca và xếp lịch ở <Link href="/admin/attendance?tab=shifts">Chấm công</Link>.</p>}
    <nav className="simple-stock-actions today-team-links" aria-label="Nhân công">
      <Link className="button button-secondary" href="/admin/nhan-cong/cham-cong">Chấm công tháng</Link>
      <Link className="button button-secondary" href="/admin/attendance?tab=schedule">Xếp lịch tuần</Link>
    </nav>
    </div>
  </div>;
}
