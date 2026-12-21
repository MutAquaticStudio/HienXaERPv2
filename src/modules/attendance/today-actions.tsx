"use client";

import { CommandForm } from "@/components/ui/command-form";
import { ClockInput } from "@/components/ui/date-field";
import { saveAttendanceAction } from "@/modules/attendance/actions";
import { AttendanceCellForm, type ShiftOption } from "@/modules/attendance/forms";
import type { TodayLine } from "@/modules/attendance/today";

const LEAVES = [["LEAVE_PAID", "Nghỉ có phép"], ["LEAVE_UNPAID", "Nghỉ không phép"], ["ABSENT", "Vắng"]] as const;

/**
 * Nút chấm hộ ngay tại dòng của một người (Nhân công gọn): chưa vào ca → "Chấm vào" (giờ sửa được) hoặc "Ghi nghỉ";
 * đang làm → "Chấm ra"; đã chấm → "Sửa". Tất cả dùng lệnh "Lưu chấm công" của bảng chấm công (mỗi người, mỗi ngày, mỗi ca một dòng).
 */
export function TodayLineActions({ employeeId, name, day, line, now, shifts }: {
  employeeId: string; name: string; day: string; line: TodayLine; now: string; shifts: ShiftOption[];
}) {
  const key = `${employeeId}-${line.shiftId ?? "none"}`;
  const hidden = <>
    <input type="hidden" name="employeeId" value={employeeId} />
    <input type="hidden" name="day" value={day} />
    <input type="hidden" name="shiftId" value={line.shiftId ?? ""} />
  </>;
  if (line.state === "waiting") return <div className="today-actions">
    <CommandForm action={saveAttendanceAction} submit="Chấm vào" className="today-quick">
      {hidden}<input type="hidden" name="status" value="WORKED" />
      <label className="sr-only" htmlFor={`in-${key}`}>Giờ vào của {name}</label>
      <ClockInput id={`in-${key}`} name="clockIn" defaultValue={now} required />
    </CommandForm>
    <details className="att-more"><summary>Ghi nghỉ</summary>
      <CommandForm action={saveAttendanceAction} submit="Lưu nghỉ" className="today-quick today-leave">
        {hidden}
        <label className="sr-only" htmlFor={`leave-${key}`}>Loại nghỉ của {name}</label>
        <select id={`leave-${key}`} name="status" defaultValue="LEAVE_PAID">{LEAVES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        <label className="sr-only" htmlFor={`note-${key}`}>Lý do</label>
        <input id={`note-${key}`} name="note" maxLength={300} placeholder="Lý do (không bắt buộc)" />
      </CommandForm>
    </details>
  </div>;
  if (line.state === "working") return <div className="today-actions">
    <CommandForm action={saveAttendanceAction} submit="Chấm ra" className="today-quick">
      {hidden}<input type="hidden" name="status" value="WORKED" /><input type="hidden" name="clockIn" value={line.clockIn} />
      <input type="hidden" name="note" value={line.note} />
      <label className="sr-only" htmlFor={`out-${key}`}>Giờ ra của {name}</label>
      <ClockInput id={`out-${key}`} name="clockOut" defaultValue={now} required />
    </CommandForm>
  </div>;
  return <details className="att-more today-edit"><summary>Sửa</summary>
    <AttendanceCellForm shifts={shifts} draft={{ employeeId, day, shiftId: line.shiftId, status: line.status, clockIn: line.clockIn, clockOut: line.clockOut, note: line.note }} />
  </details>;
}
