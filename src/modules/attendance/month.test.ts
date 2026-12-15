import { expect, it } from "vitest";
import { monthSummaries, personDays, summaryChips } from "./month";
import type { TimesheetRecord } from "./timesheet-grid";

const rec = (work_date: string, extra: Partial<TimesheetRecord> = {}): TimesheetRecord => ({ id: work_date, employee_id: "a", work_date, shift_id: "s1", status: "WORKED",
  clock_in_at: `${work_date}T00:00:00Z`, clock_out_at: `${work_date}T09:00:00Z`, worked_minutes: 480, late_minutes: 0, early_minutes: 0, overtime_minutes: 0, note: null, source: "PORTAL", auto_closed_at: null, ...extra });
const plan = (work_date: string) => ({ employee_id: "a", work_date, shift_id: "s1" });

it("tóm tắt tháng: ngày đi làm, giờ, muộn, nghỉ, vắng, có lịch chưa chấm, quên ra ca", () => {
  const records = [rec("2026-12-01"), rec("2026-12-02", { late_minutes: 12 }), rec("2026-12-03", { clock_out_at: null }), rec("2026-12-04", { status: "LEAVE_PAID", clock_in_at: null, clock_out_at: null, worked_minutes: 0 }),
    rec("2026-12-05", { status: "ABSENT", clock_in_at: null, clock_out_at: null, worked_minutes: 0 })];
  const [summary] = monthSummaries([{ id: "a", display_name: "An" }], records, [plan("2026-12-06"), plan("2026-12-07"), plan("2026-12-15")], "2026-12-15");
  expect(summary).toMatchObject({ workedDays: 3, workedMinutes: 1440, lateTimes: 1, leavePaid: 1, absent: 1, missing: 2, forgotOut: 1 });
  expect(summaryChips(summary).map((chip) => chip.text)).toEqual(["2 ngày có lịch chưa chấm", "Quên ra ca 1 lần", "Muộn 1 lần", "Nghỉ phép 1 ngày", "Vắng 1 ngày"]);
  expect(summaryChips(summary).filter((chip) => chip.warn)).toHaveLength(2);
});

it("từng ngày của một người: mới nhất trên cùng, tới hôm nay, ngày có lịch chưa chấm báo vàng", () => {
  const days = ["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16"];
  const list = personDays("a", days, [rec("2026-12-14", { late_minutes: 5 })], [plan("2026-12-13"), plan("2026-12-15")], () => "Ca sáng", "2026-12-15");
  expect(list.map((item) => [item.day, item.tone])).toEqual([["2026-12-15", "none"], ["2026-12-14", "warn"], ["2026-12-13", "warn"]]);
  expect(list[1].text).toBe("Ca sáng · 07:00 – 16:00 · muộn");
  expect(list[2]).toMatchObject({ label: "CN 13/12", text: "Ca sáng · chưa chấm", shiftId: "s1", record: null });
});
