import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DateField, displayDay, parseDisplayDay, parseDisplayTime } from "./date-field";

afterEach(() => { cleanup(); vi.useRealTimers(); });

it("reads day/month/year whatever the browser language", () => {
  expect(parseDisplayDay("16/12/2026")).toBe("2026-12-16");
  expect(parseDisplayDay("1-2-2027")).toBe("2027-02-01");
  expect(parseDisplayDay("16122026")).toBe("2026-12-16");
  expect(parseDisplayDay("5/1", "2026-12-16")).toBe("2026-01-05");
  expect(parseDisplayDay("30/02/2026")).toBeNull();
  expect(parseDisplayDay("12/31/2026")).toBeNull();
  expect(parseDisplayDay("")).toBe("");
  expect(displayDay("2026-12-16T08:30")).toBe("16/12/2026");
});

it("reads a 24-hour time", () => {
  expect(parseDisplayTime("8")).toBe("08:00");
  expect(parseDisplayTime("830")).toBe("08:30");
  expect(parseDisplayTime("14h30")).toBe("14:30");
  expect(parseDisplayTime("25:00")).toBeNull();
});

it("shows dd/mm/yyyy, sends the old value and fills today / tomorrow", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-16T09:00:00+07:00"));
  const onChange = vi.fn();
  const { container } = render(<form><DateField name="effectiveAt" label="Ngày giao dự kiến" withTime defaultValue="2026-12-20T07:30" onChange={onChange} /></form>);
  const day = screen.getByLabelText("Ngày giao dự kiến");
  const hidden = () => container.querySelector<HTMLInputElement>("input[name=effectiveAt]")!.value;
  expect(day).toHaveValue("20/12/2026");
  expect(screen.getByLabelText("Giờ — Ngày giao dự kiến")).toHaveValue("07:30");
  expect(hidden()).toBe("2026-12-20T07:30");
  fireEvent.click(screen.getByRole("button", { name: "Mai" }));
  expect(day).toHaveValue("17/12/2026");
  expect(hidden()).toBe("2026-12-17T07:30");
  expect(onChange).toHaveBeenLastCalledWith("2026-12-17T07:30");
  fireEvent.click(screen.getByRole("button", { name: "Hôm nay" }));
  expect(hidden()).toBe("2026-12-16T07:30");
  fireEvent.change(day, { target: { value: "2/1/2027" } });
  fireEvent.blur(day);
  expect(day).toHaveValue("02/01/2027");
  expect(hidden()).toBe("2027-01-02T07:30");
});

it("says what is wrong instead of sending a bad day or a day without its time", () => {
  const { container } = render(<DateField name="due" label="Ngày giao dự kiến" withTime />);
  const day = screen.getByLabelText("Ngày giao dự kiến");
  fireEvent.change(day, { target: { value: "31/02/2027" } });
  fireEvent.blur(day);
  expect(screen.getByText(/Ngày chưa đúng/)).toBeInTheDocument();
  expect(day).toHaveAttribute("aria-invalid", "true");
  fireEvent.change(day, { target: { value: "28/02/2027" } });
  fireEvent.blur(day);
  expect(container.querySelector<HTMLInputElement>("input[name=due]")!.value).toBe("");
  expect(screen.getByText("Nhập thêm giờ, ví dụ 8:00.")).toBeInTheDocument();
  expect(screen.getByLabelText("Giờ — Ngày giao dự kiến")).toBeRequired();
  const time = screen.getByLabelText("Giờ — Ngày giao dự kiến");
  fireEvent.change(time, { target: { value: "9" } });
  fireEvent.blur(time);
  expect(container.querySelector<HTMLInputElement>("input[name=due]")!.value).toBe("2027-02-28T09:00");
});

it("sends a plain day without a time box", () => {
  const { container } = render(<DateField name="from" label="Từ ngày" defaultValue="2026-12-01" />);
  expect(screen.queryByLabelText(/Giờ/)).not.toBeInTheDocument();
  expect(container.querySelector<HTMLInputElement>("input[name=from]")!.value).toBe("2026-12-01");
});
