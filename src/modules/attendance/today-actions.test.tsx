import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const save = vi.hoisted(() => vi.fn(async (_state: unknown, form: FormData) => { void form; return { success: true, message: "Đã lưu chấm công." }; }));
vi.mock("@/modules/attendance/actions", () => ({ saveAttendanceAction: save }));
import { TodayLineActions } from "./today-actions";
afterEach(cleanup);

const line = { shiftId: "s1", shiftName: "Ca sáng", start: "07:00", end: "11:30", text: "", clockIn: "07:05", clockOut: "", status: "WORKED", note: "" };

it("chưa vào ca: Chấm vào với giờ hiện tại (sửa được) đúng ca", async () => {
  render(<TodayLineActions employeeId="e1" name="An" day="2026-12-15" now="07:20" shifts={[]} line={{ ...line, state: "waiting", clockIn: "" }} />);
  fireEvent.change(screen.getByLabelText("Giờ vào của An"), { target: { value: "07:10" } });
  fireEvent.click(screen.getByRole("button", { name: "Chấm vào" }));
  await waitFor(() => expect(save).toHaveBeenCalled());
  expect(Object.fromEntries(save.mock.calls[0][1].entries())).toMatchObject({ employeeId: "e1", day: "2026-12-15", shiftId: "s1", status: "WORKED", clockIn: "07:10" });
  expect(screen.getByText("Ghi nghỉ")).toBeInTheDocument();
});

it("đang làm: Chấm ra giữ giờ vào cũ", async () => {
  save.mockClear();
  render(<TodayLineActions employeeId="e1" name="An" day="2026-12-15" now="17:02" shifts={[]} line={{ ...line, state: "working" }} />);
  fireEvent.click(screen.getByRole("button", { name: "Chấm ra" }));
  await waitFor(() => expect(save).toHaveBeenCalled());
  expect(Object.fromEntries(save.mock.calls[0][1].entries())).toMatchObject({ clockIn: "07:05", clockOut: "17:02", status: "WORKED" });
});
