import { addDays, attendanceMark, formatMinutes, weekdayLabel, type AttendanceCell } from "@/modules/attendance/presentation";
import { formatQuantity } from "@/lib/core/quantity";
import { formatPortalMoney } from "./money";
import type { WorkerEarning } from "./types";

/** Pay that depends on time worked (salary, per day / shift / hour). */
const TIME_PAY = new Set(["SALARY", "FIXED_MONTHLY", "PER_DAY", "PER_SHIFT", "PER_HOUR"]);
/** Pay per delivery trip. */
const TRIP_PAY = new Set(["PER_TRIP", "DELIVERY_PIECEWORK"]);
/** Công theo bảng công / ghi công bổ sung, not yet in a payslip (Owner 23/12/2026). */
export const BOOK_WORK = "BOOK_WORK";

const toBig = (value?: string) => (value && /^-?\d+$/.test(value) ? BigInt(value) : 0n);

/**
 * "Thu nhập của tôi" card (concept cổng thợ): this month's earnings split into time pay, trips (with their count) and
 * the rest (bonus, commission, other jobs). Amounts are whole đồng as strings; nothing is rounded.
 */
export function monthEarnings(earnings: readonly WorkerEarning[], month: string) {
  let time = 0n, trips = 0n, work = 0n, other = 0n, tripCount = 0, workCount = 0;
  const items = earnings.filter((item) => businessMonth(item.occurred_at) === month);
  for (const item of items) {
    const amount = toBig(item.amount_vnd);
    if (item.type === BOOK_WORK) { work += amount; workCount += 1; }
    else if (TIME_PAY.has(item.type ?? "")) time += amount;
    else if (TRIP_PAY.has(item.type ?? "")) { trips += amount; tripCount += 1; }
    else other += amount;
  }
  return { items, total: String(time + trips + work + other), time: String(time), trips: String(trips), tripCount, work: String(work), workCount, other: String(other) };
}

/** One share of công theo bảng công (source SO, a sales book row) or ghi công bổ sung (GHI_CONG) — `worker_book_work`. */
export type BookWork = {
  id: string; date: string; source: "SO" | "GHI_CONG"; row?: number; code?: string; type: string;
  uom: string; quantity: string; rate_vnd: string; amount_vnd: string; customer?: string; item?: string;
};

/**
 * Công tạm tính as day earnings (Owner 23/12/2026: "vào app thợ mà chưa thấy nẩy tiền công hàng ngày"): each share becomes one line
 * of its work day, named by customer and goods (sales book) or by the job (ghi công), with quantity × rate.
 */
export function bookWorkEarnings(rows: readonly BookWork[]): WorkerEarning[] {
  return rows.filter((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.date)).map((row) => {
    const measure = `${formatQuantity(row.quantity)} ${row.uom}${toBig(row.rate_vnd) > 0n ? ` × ${formatPortalMoney(row.rate_vnd)}` : ""}`;
    const sales = row.source === "SO";
    return {
      id: `cong-${row.id}`, type: BOOK_WORK, amount_vnd: row.amount_vnd,
      // Noon in Hà Nội, so the work day never slips to another business day.
      occurred_at: `${row.date}T05:00:00Z`,
      title: sales ? (row.customer ?? `Dòng sổ ${row.row ?? ""}`.trim()) : row.type,
      detail: [sales ? (row.item ?? row.type) : null, measure, sales ? null : row.code ? `mã ${row.code}` : null].filter(Boolean).join(" · "),
    };
  });
}

/** "YYYY-MM" of an instant in business time (Asia/Ho_Chi_Minh). */
export function businessMonth(at?: string) {
  if (!at) return "";
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit" }).format(date);
}

export type WeekDay = {
  date: string;
  weekday: string;
  day: string;
  /** done: worked in full · late: late or left early · open: on shift now · leave · absent · today · planned (future shift) · off */
  tone: "done" | "late" | "open" | "leave" | "absent" | "today" | "planned" | "off";
  note?: string;
};

/** D84: what each day's colour means, in words for screen readers (the strip also marks late and absent days by shape). */
export const WEEK_TONE_LABEL: Record<WeekDay["tone"], string> = {
  done: "đã chấm công", late: "vào trễ hoặc về sớm", open: "đang trong ca", leave: "nghỉ phép", absent: "vắng",
  today: "hôm nay", planned: "có lịch làm", off: "không có lịch",
};

/** "Chấm công tuần này": Monday → Sunday with what happened (or is planned) each day, and worked / scheduled days. */
export function attendanceWeek(monday: string, today: string, records: ReadonlyArray<AttendanceCell & { work_date: string }>, plannedDates: readonly string[]) {
  const planned = new Set(plannedDates);
  const days: WeekDay[] = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(monday, index);
    const record = records.find((item) => item.work_date === date);
    const base = { date, weekday: weekdayLabel(date), day: String(Number(date.slice(8, 10))) };
    if (record) {
      const { tone } = attendanceMark(record);
      if (tone === "warn") {
        const parts = [record.late_minutes ? `vào ca trễ ${formatMinutes(record.late_minutes)}` : "", record.early_minutes ? `về sớm ${formatMinutes(record.early_minutes)}` : ""].filter(Boolean);
        return { ...base, tone: "late", note: parts.join(", ") };
      }
      return { ...base, tone: tone === "ok" ? "done" : tone === "open" ? "open" : tone === "leave" ? "leave" : "absent" };
    }
    if (date === today) return { ...base, tone: "today" };
    return { ...base, tone: date > today && planned.has(date) ? "planned" : "off" };
  });
  const worked = days.filter((day) => day.tone === "done" || day.tone === "late" || day.tone === "open").length;
  const scheduled = new Set([...plannedDates.filter((date) => date >= monday && date <= addDays(monday, 6)),
    ...records.filter((item) => item.work_date >= monday && item.work_date <= addDays(monday, 6) && item.status === "WORKED").map((item) => item.work_date)]).size;
  return { days, worked, scheduled };
}

/** "YYYY-MM-DD" of an instant in business time (Asia/Ho_Chi_Minh). */
export function businessDay(at?: string) {
  if (!at) return "";
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(date);
}

export type DayEarning = { date: string; total: string; time: string; trips: string; tripCount: number; work: string; workCount: number; other: string; items: WorkerEarning[] };

/** Earnings of one business day, split like the month card (whole đồng, nothing rounded). */
export function dayEarning(earnings: readonly WorkerEarning[], date: string): DayEarning {
  const month = monthEarnings(earnings.filter((item) => businessDay(item.occurred_at) === date), date.slice(0, 7));
  return { date, total: month.total, time: month.time, trips: month.trips, tripCount: month.tripCount, work: month.work, workCount: month.workCount, other: month.other, items: month.items };
}

/** Day-by-day list for a month, newest day first; days without earnings are left out. */
export function dailyEarnings(earnings: readonly WorkerEarning[], month: string): DayEarning[] {
  const days = [...new Set(earnings.map((item) => businessDay(item.occurred_at)).filter((day) => day.startsWith(`${month}-`)))].sort().reverse();
  return days.map((day) => dayEarning(earnings, day));
}
