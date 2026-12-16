import { attendanceStatusLabel, formatClock, formatMinutes, formatShiftTime } from "@/modules/attendance/presentation";

export type TodayRecord = { employee_id: string; shift_id: string | null; status: string; clock_in_at: string | null; clock_out_at: string | null; late_minutes: number; note: string | null };
export type TodayShift = { id: string; name: string; start_time: string; end_time: string };
export type TodayPerson = { id: string; display_name: string };
export type TodayWork = { employee_id: string; work: string };

/** One shift line of a person today: planned and/or recorded. */
export type TodayLine = {
  shiftId: string | null; shiftName: string | null; start: string | null; end: string | null;
  state: "working" | "done" | "leave" | "waiting" | "open";
  /** "Vào 07:05 · muộn 10 phút", "07:05 – 17:10", "Nghỉ có phép", "Ca sáng 07:00 – 11:30". */
  text: string; clockIn: string; clockOut: string; status: string; note: string;
};
/** "busy": no shift today but deliveries or jobs to do (Owner 16/12: only someone with nothing at all has "Không có lịch"). */
export type TodayRow = { person: TodayPerson; state: TodayLine["state"] | "busy" | "off"; lines: TodayLine[]; works: string[] };

const RANK: Record<TodayRow["state"], number> = { working: 0, waiting: 1, open: 2, busy: 3, done: 4, leave: 5, off: 6 };

/**
 * Nhân công gọn (Owner 15/12: mở ra là thấy hôm nay ai làm, ai nghỉ): mỗi người một dòng, mỗi ca có lịch hoặc đã chấm một dòng con.
 * Người đang làm lên đầu, rồi người có lịch mà chưa vào ca, người đã về, người nghỉ, cuối cùng người không có lịch hôm nay.
 */
export function todayRows(people: TodayPerson[], records: TodayRecord[], plans: { employee_id: string; shift_id: string }[], shifts: TodayShift[], works: TodayWork[],
  hasAgenda: (employeeId: string) => boolean = () => false) {
  const shiftOf = new Map(shifts.map((shift) => [shift.id, shift]));
  const rows = people.map((person): TodayRow => {
    const own = records.filter((record) => record.employee_id === person.id);
    const planned = plans.filter((plan) => plan.employee_id === person.id && !own.some((record) => record.shift_id === plan.shift_id));
    const lines: TodayLine[] = [
      ...own.map((record) => line(record.shift_id ? shiftOf.get(record.shift_id) : undefined, record)),
      ...planned.map((plan) => line(shiftOf.get(plan.shift_id), undefined, plan.shift_id)),
    ].sort((a, b) => (a.start ?? "99").localeCompare(b.start ?? "99"));
    const state = lines.length ? lines.map((item) => item.state).sort((a, b) => RANK[a] - RANK[b])[0] : hasAgenda(person.id) ? "busy" : "off";
    return { person, state, lines, works: works.filter((work) => work.employee_id === person.id).map((work) => work.work) };
  });
  return rows.sort((a, b) => RANK[a.state] - RANK[b.state] || a.person.display_name.localeCompare(b.person.display_name, "vi"));
}

function line(shift: TodayShift | undefined, record: TodayRecord | undefined, plannedId?: string): TodayLine {
  const base = { shiftId: shift?.id ?? record?.shift_id ?? plannedId ?? null, shiftName: shift?.name ?? null,
    start: shift ? formatShiftTime(shift.start_time) : null, end: shift ? formatShiftTime(shift.end_time) : null,
    clockIn: record?.clock_in_at ? formatClock(record.clock_in_at) : "", clockOut: record?.clock_out_at ? formatClock(record.clock_out_at) : "",
    status: record?.status ?? "WORKED", note: record?.note ?? "" };
  if (!record) return { ...base, state: "waiting", text: shift ? `Chưa vào ca · ${shift.name} ${base.start} – ${base.end}` : "Chưa vào ca" };
  if (record.status !== "WORKED") return { ...base, state: "leave", text: attendanceStatusLabel(record.status) + (record.note ? ` · ${record.note}` : "") };
  if (!record.clock_in_at) return { ...base, state: "open", text: "Đi làm, chưa có giờ vào" };
  const late = record.late_minutes > 0 ? ` · muộn ${formatMinutes(record.late_minutes)}` : "";
  if (!record.clock_out_at) return { ...base, state: "working", text: `Đang làm · vào ${base.clockIn}${late}` };
  return { ...base, state: "done", text: `Đã về · ${base.clockIn} – ${base.clockOut}${late}` };
}

/** Số người theo từng trạng thái, cho dải tổng ở đầu màn. */
export function todayCounts(rows: TodayRow[]) {
  const count = (state: TodayRow["state"]) => rows.filter((row) => row.state === state).length;
  return { working: count("working") + count("open"), waiting: count("waiting"), done: count("done"), leave: count("leave"), off: count("off") };
}
