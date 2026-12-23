import { formatPortalMoney as money } from "@/modules/portal/money";
import { formatBusinessDate } from "@/lib/core/business-time";
import { earningStateLabel, earningKindLabel } from "@/modules/portal/presentation";
import styles from "@/components/portal/portal.module.css";
import { getWorkerPortalSnapshot } from "@/modules/portal/actions";
import { requireInternalAccess } from "@/lib/access/context";
import { createServerSupabase } from "@/lib/supabase/server";
import { componentKindLabel, describeWorkRateItem, workRateCount, type WorkRateItem } from "@/modules/payroll/presentation";
import { addDays, weekStart } from "@/modules/attendance/presentation";
import { attendanceWeek, bookWorkEarnings, dailyEarnings, dayEarning, monthEarnings, WEEK_TONE_LABEL, type BookWork } from "@/modules/portal/earnings";
import type { WorkerEarning } from "@/modules/portal/types";

type Payslip = {
  id: string; work_days: string; standard_work_days: string; base_amount_vnd: string; overtime_amount_vnd: string; allowance_vnd: string;
  bonus_vnd: string; deduction_vnd: string; manual_bonus_vnd: string; manual_deduction_vnd: string; manual_note: string | null; net_pay_vnd: string;
  details: Array<{ code: string; name: string; kind: string; method?: string; quantity?: number; amount_vnd: string; items?: WorkRateItem[]; unpriced?: WorkRateItem[] }>;
  earning_event_id: string | null;
  payroll_periods: { name: string; period_start: string; period_end: string } | null;
};
type DayRecord = { work_date: string; status: string; clock_in_at: string | null; clock_out_at: string | null; late_minutes: number; early_minutes: number; overtime_minutes: number };

/**
 * Concept cổng thợ "Thu nhập & chấm công". App thợ gọn: today and this month in big numbers first, what the month is made
 * of, the week's attendance, every day of the month (tap to open), closed payslips.
 */
export default async function WorkEarningsPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> } = {}) {
  const access = await requireInternalAccess("/work/login");
  const snapshot = await getWorkerPortalSnapshot();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  // Owner 03/12: ‹ › step through earlier months (?thang=YYYY-MM); never later than this month.
  const params = await searchParams;
  const askedMonth = params?.thang;
  const thisMonth = today.slice(0, 7);
  const viewMonth = typeof askedMonth === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(askedMonth) && askedMonth <= thisMonth ? askedMonth : thisMonth;
  const shiftMonth = (value: string, delta: number) => { const [y, m] = value.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + delta, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  const prevMonth = shiftMonth(viewMonth, -1), nextMonth = shiftMonth(viewMonth, 1);
  // Owner 03/12: pick any day to see what was earned that day, and a day-by-day list for this month (both tạm tính).
  const asked = params?.ngay;
  const picked = typeof asked === "string" && /^\d{4}-\d{2}-\d{2}$/.test(asked) && !Number.isNaN(Date.parse(asked)) && asked <= today ? asked : null;
  const supabase = await createServerSupabase();
  // Owner 23/12/2026: công theo bảng công and ghi công bổ sung count day by day before payroll closes (the database returns only the
  // signed-in worker's own shares, and nothing of a closed payroll period, which is already in a payslip).
  const workMonths = [...new Set([viewMonth, thisMonth, ...(picked ? [picked.slice(0, 7)] : [])])];
  const bookWork = (await Promise.all(workMonths.map(async (value) => {
    try {
      const { data, error } = await supabase.rpc("worker_book_work", { target_month: `${value}-01` });
      return error || !Array.isArray(data) ? [] : (data as BookWork[]);
    } catch { return []; }
  }))).flat();
  const earnings: WorkerEarning[] = [...snapshot.earnings, ...bookWorkEarnings(bookWork)];
  const month = monthEarnings(earnings, viewMonth);
  const pickedDay = picked ? dayEarning(earnings, picked) : null;
  const days = dailyEarnings(earnings, viewMonth);
  const current = viewMonth === thisMonth;
  const todayEarning = dayEarning(earnings, today);
  const monday = weekStart(today);
  // FB12 (D34b): the person's closed payslips (the database shows nothing else).
  const [slipsResult, recordsResult, plannedResult] = await Promise.all([
    supabase.from("payroll_lines")
      .select("id, work_days::text, standard_work_days::text, base_amount_vnd::text, overtime_amount_vnd::text, allowance_vnd::text, bonus_vnd::text, deduction_vnd::text, manual_bonus_vnd::text, manual_deduction_vnd::text, manual_note, net_pay_vnd::text, details, earning_event_id, payroll_periods(name, period_start, period_end)")
      .eq("employee_id", access.employeeId).eq("included", true).limit(12),
    supabase.from("attendance_records").select("work_date, status, clock_in_at, clock_out_at, late_minutes, early_minutes, overtime_minutes")
      .eq("employee_id", access.employeeId).gte("work_date", monday).lte("work_date", addDays(monday, 6)),
    supabase.from("shift_assignments").select("work_date").eq("employee_id", access.employeeId).is("cancelled_at", null)
      .gte("work_date", monday).lte("work_date", addDays(monday, 6)),
  ]);
  const payslips = ((slipsResult.data ?? []) as unknown as Payslip[]).sort((a, b) => (b.payroll_periods?.period_start ?? "").localeCompare(a.payroll_periods?.period_start ?? ""));
  // A payslip is paid when the salary payable behind it has nothing left to pay.
  const slipEvents = payslips.map((slip) => slip.earning_event_id).filter((id): id is string => Boolean(id));
  const outstanding = new Map<string, string>();
  if (slipEvents.length) {
    const { data } = await supabase.from("earning_event_read").select("id, outstanding_amount_vnd::text").in("id", slipEvents);
    for (const row of (data ?? []) as Array<{ id: string; outstanding_amount_vnd: string }>) outstanding.set(row.id, row.outstanding_amount_vnd);
  }
  const week = attendanceWeek(monday, today, (recordsResult.data ?? []) as DayRecord[], ((plannedResult.data ?? []) as Array<{ work_date: string }>).map((row) => row.work_date));
  const lateNotes = week.days.filter((day) => day.note);
  const [year, mon] = viewMonth.split("-");
  return (
    <div className={styles.page}>
      <header className={styles.earningHead}>
        <nav className={styles.monthNav} aria-label="Chọn tháng">
          <a href={`?thang=${prevMonth}`} aria-label="Tháng trước">‹</a>
          <p>Tháng {Number(mon)}/{year} · tạm tính</p>
          {viewMonth < thisMonth ? <a href={nextMonth === thisMonth ? "?" : `?thang=${nextMonth}`} aria-label="Tháng sau">›</a> : <span aria-hidden="true" />}
        </nav>
        <h1>Thu nhập của tôi</h1>
      </header>
      {/* App thợ gọn: the two numbers a worker looks for, big — today and this month — then what the month is made of. */}
      <section className={styles.earningCard} aria-label={current ? "Dự kiến nhận tháng này" : `Thu nhập tháng ${Number(mon)}/${year}`}>
        {current && <div className={styles.earningTotal}>
          <p>Hôm nay</p><strong>{money(todayEarning.total)}</strong>
          <small>{todayEarning.tripCount ? `${todayEarning.tripCount} chuyến` : todayEarning.workCount ? `${todayEarning.workCount} việc` : "Chưa có chuyến"}</small>
        </div>}
        <div className={styles.earningTotal}>
          <p>{current ? "Tháng này" : `Tháng ${Number(mon)}/${year}`}</p><strong>{money(month.total)}</strong>
        </div>
        <div className={styles.earningTiles}>
          <span><small>Công theo bảng công · {month.workCount}</small><b>{money(month.work)}</b></span>
          <span><small>Tiền chuyến · {month.tripCount}</small><b>{money(month.trips)}</b></span>
          <span><small>Lương ngày công</small><b>{money(month.time)}</b></span>
          <span><small>Thưởng / khác</small><b>{money(month.other)}</b></span>
        </div>
        <p className={styles.earningNote}>Số tạm tính. Số chính xác ở phiếu lương khi chốt lương.</p>
      </section>
      <section className={styles.card} aria-labelledby="week-title">
        <div className={styles.sectionHead}><h2 id="week-title">Chấm công tuần này</h2><span className={styles.hint}>{week.worked} / {week.scheduled} ngày</span></div>
        <ol className={styles.weekStrip}>{week.days.map((day) => <li key={day.date} data-tone={day.tone} aria-current={day.date === today ? "date" : undefined}>
          {day.weekday}<span title={day.note}>{day.date <= today ? <a href={`?ngay=${day.date}#day-title`} className={styles.dayLink} aria-label={`Xem thu nhập ngày ${formatBusinessDate(day.date)}`}>{day.day}</a> : day.day}</span><small className="sr-only">, {WEEK_TONE_LABEL[day.tone]}</small>
        </li>)}</ol>
        {lateNotes.map((day) => <p key={day.date} className={styles.weekNote}><b>{day.weekday}:</b> {day.note}</p>)}
      </section>
      <section className={styles.card} aria-labelledby="day-title">
        <h2 id="day-title">Thu nhập theo ngày</h2>
        {/* Owner 23/12/2026: pick any day up to today from a calendar (plain GET, works without JavaScript). */}
        <form method="get" className={styles.dayPicker} action="#day-title">
          {viewMonth !== thisMonth && <input type="hidden" name="thang" value={viewMonth} />}
          <label htmlFor="ngay">Chọn ngày</label>
          <input id="ngay" name="ngay" type="date" max={today} defaultValue={picked ?? today} required />
          <button type="submit">Xem</button>
        </form>
        <p className={styles.hint}>Hoặc bấm một ngày bên dưới để xem từng khoản.</p>
        {pickedDay && <div className={styles.dayResult}>
          <p><b>{formatBusinessDate(pickedDay.date)}</b> · tạm tính</p>
          {pickedDay.items.length ? <>
            <strong>{money(pickedDay.total)}</strong>
            <small>Công {money(pickedDay.work)} ({pickedDay.workCount}) · Chuyến {money(pickedDay.trips)} ({pickedDay.tripCount}) · Ngày công {money(pickedDay.time)} · Thưởng/khác {money(pickedDay.other)}</small>
            <ul className={styles.timeline}>{pickedDay.items.map((item) => <li key={item.id} className={styles.earningRow}>
              <span><strong>{item.title ?? earningKindLabel(item.type)}</strong><small>{item.detail ?? earningStateLabel(item.state)}</small></span><strong>{money(item.amount_vnd)}</strong></li>)}</ul>
          </> : <p className={styles.empty}>Ngày này chưa có khoản thu nhập được ghi nhận.</p>}
        </div>}
        {days.length === 0 && <p className={styles.empty}>Tháng này chưa có khoản thu nhập được ghi nhận.</p>}
        {days.length > 0 && <ul className={styles.slipList}>{days.map((day) => <li key={day.date}>
          <details className={styles.payslip}>
            <summary><span><span className={styles.attendanceDay}>{day.date === today ? "Hôm nay" : formatBusinessDate(day.date)}</span>
              <small>{[day.workCount ? `${day.workCount} việc` : "", day.tripCount ? `${day.tripCount} chuyến` : ""].filter(Boolean).join(" · ") || "Không có chuyến"}</small></span> <strong>{money(day.total)}</strong></summary>
            <ul className={styles.timeline}>{day.items.map((item) => <li key={item.id} className={styles.earningRow}>
              <span><strong>{item.title ?? earningKindLabel(item.type)}</strong><small>{item.detail ?? earningStateLabel(item.state)}</small></span><strong>{money(item.amount_vnd)}</strong></li>)}</ul>
          </details>
        </li>)}</ul>}
      </section>
      {payslips.length > 0 && <section className={styles.card}>
        <h2>Phiếu lương đã chốt</h2>
        <ul className={styles.slipList}>{payslips.map((slip) => {
          const left = slip.earning_event_id ? outstanding.get(slip.earning_event_id) : undefined;
          const paid = left === "0";
          return <li key={slip.id}>
          <details className={styles.payslip}>
            <summary><span><span className={styles.attendanceDay}>{slip.payroll_periods?.name ?? "Kỳ lương"}</span>
              <small data-paid={paid ? "true" : undefined}>{paid ? "Đã chi trả" : left ? `Chờ chi trả ${money(left)}` : "Đã chốt"}</small></span> <strong>{money(slip.net_pay_vnd)}</strong></summary>
            <p className={styles.hint}>{slip.payroll_periods ? `${formatBusinessDate(slip.payroll_periods.period_start)} – ${formatBusinessDate(slip.payroll_periods.period_end)}` : ""} · ngày công {slip.work_days}/{slip.standard_work_days}</p>
            <dl>
              <dt>Lương chính</dt><dd>{money(slip.base_amount_vnd)}</dd>
              <dt>Làm thêm giờ</dt><dd>{money(slip.overtime_amount_vnd)}</dd>
              {slip.details.map((item) => <div key={item.code}><dt>{componentKindLabel(item.kind)}: {item.name}{item.method === "PER_TRIP" ? ` (${item.quantity ?? 0} chuyến)` : item.method === "WORK_RATE" ? workRateCount(item.items) : ""}</dt><dd>{item.kind === "DEDUCTION" ? "−" : ""}{money(item.amount_vnd)}</dd>
                {item.items?.map((row, index) => <dd key={`paid-${index}`} className={styles.hint}>{describeWorkRateItem(row)}</dd>)}
                {item.unpriced?.map((row, index) => <dd key={`open-${index}`} className={styles.hint}>Chưa có đơn giá, chưa tính tiền: {describeWorkRateItem(row)}</dd>)}
              </div>)}
              {slip.manual_bonus_vnd !== "0" && <div><dt>Cộng thêm</dt><dd>{money(slip.manual_bonus_vnd)}</dd></div>}
              {slip.manual_deduction_vnd !== "0" && <div><dt>Trừ{slip.manual_note ? ` (${slip.manual_note})` : ""}</dt><dd>−{money(slip.manual_deduction_vnd)}</dd></div>}
              <dt>Thực lĩnh</dt><dd><strong>{money(slip.net_pay_vnd)}</strong></dd>
            </dl>
          </details>
        </li>;
        })}</ul>
      </section>}
    </div>
  );
}
