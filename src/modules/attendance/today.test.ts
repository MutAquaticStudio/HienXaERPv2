import { expect, it } from "vitest";
import { todayCounts, todayRows } from "./today";

const people = [{ id: "a", display_name: "An" }, { id: "b", display_name: "Bình" }, { id: "c", display_name: "Cường" }, { id: "d", display_name: "Dũng" }, { id: "e", display_name: "Em" }];
const shifts = [{ id: "s1", name: "Ca sáng", start_time: "07:00:00", end_time: "11:30:00" }, { id: "s2", name: "Ca chiều", start_time: "13:00:00", end_time: "17:00:00" }];
const rec = (employee_id: string, shift_id: string | null, extra: Partial<{ status: string; clock_in_at: string | null; clock_out_at: string | null; late_minutes: number; note: string | null }>) =>
  ({ employee_id, shift_id, status: "WORKED", clock_in_at: null, clock_out_at: null, late_minutes: 0, note: null, ...extra });

it("mỗi người một trạng thái: đang làm, chưa vào ca, đã về, nghỉ, không có lịch", () => {
  const rows = todayRows(people, [
    rec("b", "s1", { clock_in_at: "2026-12-15T00:15:00Z", late_minutes: 15 }),
    rec("c", "s1", { clock_in_at: "2026-12-15T00:00:00Z", clock_out_at: "2026-12-15T04:30:00Z" }),
    rec("d", "s1", { status: "LEAVE_PAID", note: "Ốm" }),
  ], [{ employee_id: "a", shift_id: "s1" }, { employee_id: "b", shift_id: "s1" }, { employee_id: "c", shift_id: "s1" }], shifts, [{ employee_id: "b", work: "PG-12 · Giao cát" }]);
  expect(rows.map((row) => [row.person.display_name, row.state])).toEqual([["Bình", "working"], ["An", "waiting"], ["Cường", "done"], ["Dũng", "leave"], ["Em", "off"]]);
  expect(rows[0].lines[0].text).toBe("Đang làm · vào 07:15 · muộn 15 phút");
  expect(rows[0].works).toEqual(["PG-12 · Giao cát"]);
  expect(rows[1].lines[0].text).toBe("Chưa vào ca · Ca sáng 07:00 – 11:30");
  expect(rows[2].lines[0].text).toBe("Đã về · 07:00 – 11:30");
  expect(rows[3].lines[0].text).toBe("Nghỉ có phép · Ốm");
  expect(todayCounts(rows)).toEqual({ working: 1, waiting: 1, done: 1, leave: 1, off: 1 });
});

it("hai ca trong ngày: ca sáng đã về, ca chiều chưa vào thì người đó đang chờ vào ca", () => {
  const rows = todayRows([people[0]], [rec("a", "s1", { clock_in_at: "2026-12-15T00:00:00Z", clock_out_at: "2026-12-15T04:30:00Z" })],
    [{ employee_id: "a", shift_id: "s1" }, { employee_id: "a", shift_id: "s2" }], shifts, []);
  expect(rows[0].state).toBe("waiting");
  expect(rows[0].lines.map((line) => line.shiftId)).toEqual(["s1", "s2"]);
});
