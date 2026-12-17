import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DebtReminder } from "./debt-reminder";

afterEach(cleanup);

it("shows the message under the buttons without moving them, copies it and opens the customer's Zalo", async () => {
  const writeText = vi.fn(async () => undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  render(<DebtReminder text="Tin ngắn" listText="Tin kèm đơn" zaloUrl="https://zalo.me/0912345678"><a href="/thu">Thu tiền</a></DebtReminder>);
  const nhac = screen.getByRole("button", { name: "Nhắc" });
  expect(nhac).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText("Tin ngắn")).not.toBeInTheDocument();
  fireEvent.click(nhac);
  expect(nhac).toHaveAttribute("aria-expanded", "true");
  expect(nhac.parentElement).toContainElement(screen.getByRole("link", { name: "Thu tiền" }));
  expect(screen.getByText("Tin ngắn")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Mở Zalo khách" })).toHaveAttribute("href", "https://zalo.me/0912345678");
  expect(screen.queryByRole("button", { name: /Mở Zalo, gửi/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Chép tin" }));
  await screen.findByText(/Đã chép tin\./);
  expect(writeText).toHaveBeenCalledWith("Tin ngắn");
  fireEvent.click(screen.getByRole("button", { name: "Chép kèm danh sách đơn" }));
  await screen.findByText("Đã chép tin kèm danh sách đơn.");
  expect(writeText).toHaveBeenLastCalledWith("Tin kèm đơn");
});

it("says how to reach a customer without a Zalo number", () => {
  render(<DebtReminder text="Tin" zaloUrl={null} />);
  fireEvent.click(screen.getByRole("button", { name: "Nhắc" }));
  expect(screen.queryByRole("link", { name: "Mở Zalo khách" })).not.toBeInTheDocument();
  expect(screen.getByText(/chưa có số di động dùng Zalo/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Chép kèm danh sách đơn" })).not.toBeInTheDocument();
});

it("inline (wide Công nợ): the preview is always shown with only Chép tin and Mở Zalo khách, no Nhắc button", async () => {
  const writeText = vi.fn(async () => undefined);
  Object.assign(navigator, { clipboard: { writeText } });
  render(<DebtReminder inline text="Tin xem trước" zaloUrl="https://zalo.me/0912345678" />);
  expect(screen.queryByRole("button", { name: "Nhắc" })).not.toBeInTheDocument();
  expect(screen.getByText("Tin xem trước")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Mở Zalo khách" })).toHaveAttribute("href", "https://zalo.me/0912345678");
  fireEvent.click(screen.getByRole("button", { name: "Chép tin" }));
  await screen.findByText(/Đã chép tin\./);
  expect(writeText).toHaveBeenCalledWith("Tin xem trước");
});
