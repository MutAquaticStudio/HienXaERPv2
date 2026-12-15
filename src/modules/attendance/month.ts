import { formatMinutes, formatWorkDay, weekDayCell, weekdayLabel } from "@/modules/attendance/presentation";
import type { TimesheetPlan, TimesheetRecord } from "@/modules/attendance/timesheet-grid";

export type MonthPerson = { id: string; display_name: string };
export type MonthSummary = {
  person: MonthPerson; workedDays: number; workedMinutes: number; lateTimes: number; leavePaid: number; leaveUnpaid: number; absent: number;
  /** Ngày đã qua có lịch ca mà không có dòng chấm công nào. */
  missing: number;
  /** Ca vào mà không ra (hệ thống tự khép, hoặc ngày đã qua còn mở). */
  forgotOut: number;
};

const distinctDays = (records: TimesheetRecord[], test: (record: TimesheetRecord) => boolean) => new Set(records.filter(test).map((record) => record.work_date)).size;

/**
 * Chấm công tháng gọn (Owner 15/12): mỗi người một dòng — tháng này đi làm mấy ngày, bao nhiêu giờ, muộn mấy lần, nghỉ, vắng,
 * và những chỗ cần văn phòng xem (có lịch mà chưa chấm, quên ra ca). Chỉ đếm từ dữ liệu chấm công; lương vẫn tính ở Bảng lương.
 */
export function monthSummaries(people: MonthPerson[], records: TimesheetRecord[], plans: TimesheetPlan[], today: string): MonthSummary[] {
  return people.map((person) => {
    const own = records.filter((record) => record.employee_id === person.id);
    const recordedDays = new Set(own.map((record) => record.work_date));
    const missing = new Set(plans.filter((plan) => plan.employee_id === person.id && plan.work_date < today && !recordedDays.has(plan.work_date))
      .map((plan) => plan.work_date)).size;
    return {
      person,
      workedDays: distinctDays(own, (record) => record.status === "WORKED" && !!record.clock_in_at),
      workedMinutes: own.reduce((sum, record) => sum + (record.status === "WORKED" ? record.worked_minutes ?? 0 : 0), 0),
      lateTimes: own.filter((record) => record.late_minutes > 0).length,
      leavePaid: distinctDays(own, (record) => record.status === "LEAVE_PAID"),
      leaveUnpaid: distinctDays(own, (record) => record.status === "LEAVE_UNPAID"),
      absent: distinctDays(own, (record) => record.status === "ABSENT"),
      missing,
      forgotOut: own.filter((record) => record.status === "WORKED" && record.clock_in_at && (record.auto_closed_at || (!record.clock_out_at && record.work_date < today))).length,
    };
  });
}

/** Các nhãn ngắn của một người trong tháng, chỉ hiện cái khác 0. Cái cần xử lý có `warn`. */
export function summaryChips(summary: MonthSummary) {
  const chips: { text: string; warn?: boolean }[] = [];
  if (summary.missing) chips.push({ text: `${summary.missing} ngày có lịch chưa chấm`, warn: true });
  if (summary.forgotOut) chips.push({ text: `Quên ra ca ${summary.forgotOut} lần`, warn: true });
  if (summary.lateTimes) chips.push({ text: `Muộn ${summary.lateTimes} lần` });
  if (summary.leavePaid) chips.push({ text: `Nghỉ phép ${summary.leavePaid} ngày` });
  if (summary.leaveUnpaid) chips.push({ text: `Nghỉ không phép ${summary.leaveUnpaid} ngày` });
  if (summary.absent) chips.push({ text: `Vắng ${summary.absent} ngày` });
  return chips;
}

export function workedHours(minutes: number) {
  return minutes ? formatMinutes(minutes) : "0 giờ";
}

export type MonthDay = {
  day: string; label: string; text: string; tone: "ok" | "warn" | "leave" | "none";
  shiftId: string | null; status: string; record: TimesheetRecord | null;
};

/** Từng ngày của một người, mới nhất trên cùng, tới hôm nay. Ngày không lịch, không chấm vẫn hiện để chấm hộ được. */
export function personDays(personId: string, days: string[], records: TimesheetRecord[], plans: TimesheetPlan[], shiftName: (id: string) => string, today: string): MonthDay[] {
  return days.filter((day) => day <= today).reverse().map((day) => {
    const own = records.filter((record) => record.employee_id === personId && record.work_date === day);
    const planned = plans.filter((plan) => plan.employee_id === personId && plan.work_date === day);
    const record = own[0] ?? null;
    const late = own.some((record) => record.late_minutes > 0);
    const forgot = own.some((record) => record.auto_closed_at || (record.status === "WORKED" && record.clock_in_at && !record.clock_out_at && day < today));
    const shiftIds = [...new Set([...planned.map((plan) => plan.shift_id), ...own.flatMap((record) => record.shift_id ? [record.shift_id] : [])])];
    const text = [weekDayCell(shiftIds.map(shiftName), own), late ? "muộn" : "", forgot ? "quên ra ca" : "", !own.length && planned.length && day < today ? "chưa chấm" : ""].filter(Boolean).join(" · ");
    const tone: MonthDay["tone"] = !own.length ? planned.length && day < today ? "warn" : "none"
      : forgot ? "warn" : own.every((record) => record.status !== "WORKED") ? "leave" : late ? "warn" : "ok";
    return { day, label: `${weekdayLabel(day)} ${formatWorkDay(day)}`, text, tone, shiftId: record?.shift_id ?? planned[0]?.shift_id ?? null, status: record?.status ?? "WORKED", record };
  });
}
