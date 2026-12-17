import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ tasks: vi.fn() }));
vi.mock("@/modules/notifications/actions", () => ({ getBellTasksAction: m.tasks }));
vi.mock("@/lib/supabase/browser", () => ({ createBrowserSupabase: () => { throw new Error("no realtime in tests"); } }));

import { NotificationBell, NotificationList } from "./notification-bell";

const tasks = { total: 25, items: [
  { key: "portal", count: 2, title: "Đơn khách tự đặt chờ duyệt", detail: "SO-001 · Khách A", href: "/admin/orders?state=PORTAL_WAITING", action: "Duyệt đơn", tone: "info" },
  { key: "overdue", count: 23, title: "Khách quá hạn nợ", detail: "Khách B", href: "/admin/debts?loc=qua-han", action: "Nhắc nợ", tone: "warning" },
] };
beforeEach(() => { vi.clearAllMocks(); m.tasks.mockResolvedValue(tasks); });
afterEach(cleanup);

it("counts work still to do, not unread messages, and each row opens where it is done", async () => {
  render(<NotificationBell branchId="b1" />);
  const button = await screen.findByRole("button", { name: "Việc cần làm, còn 25 việc" });
  expect(button).toHaveTextContent("25");
  fireEvent.click(button);
  const panel = await screen.findByRole("dialog", { name: "Việc cần làm" });
  expect(within(panel).getByRole("link", { name: "Duyệt đơn: Đơn khách tự đặt chờ duyệt" })).toHaveAttribute("href", "/admin/orders?state=PORTAL_WAITING");
  expect(within(panel).getByRole("link", { name: "Nhắc nợ: Khách quá hạn nợ" })).toHaveAttribute("href", "/admin/debts?loc=qua-han");
  expect(within(panel).getByRole("link", { name: "Xem Nhật ký (tin vặt)" })).toHaveAttribute("href", "/admin/notifications");
  // No "mark all read" on the bell: done work leaves by itself.
  expect(within(panel).queryByRole("button", { name: /Đánh dấu/ })).not.toBeInTheDocument();
});

it("shows no number when nothing is left to do, and closes with Escape", async () => {
  m.tasks.mockResolvedValue({ total: 0, items: [] });
  render(<NotificationBell branchId="b1" />);
  fireEvent.click(await screen.findByRole("button", { name: "Việc cần làm" }));
  expect(await screen.findByText(/Không còn việc nào cần làm/)).toBeInTheDocument();
  expect(document.querySelector(".notification-count")).toBeNull();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("caps a large count at 99+", async () => {
  m.tasks.mockResolvedValue({ total: 140, items: tasks.items });
  render(<NotificationBell branchId="b1" />);
  expect(await screen.findByRole("button", { name: "Việc cần làm, còn 140 việc" })).toHaveTextContent("99+");
});

it("Nhật ký marks each line as work or small news", () => {
  render(<NotificationList items={[
    { id: "n1", kind: "delivery.waiting_dispatch", title: "DL-1 chờ điều phối", body: null, link: "/admin/deliveries/d1", created_at: "2026-12-17T03:00:00Z", read: false },
    { id: "n2", kind: "work.assigned", title: "Việc mới: Giao hàng", body: null, link: null, created_at: "2026-12-17T02:00:00Z", read: true },
  ]} />);
  expect(screen.getByRole("link", { name: /DL-1 chờ điều phối/ })).toHaveTextContent("Việc");
  expect(screen.getByText("Việc mới: Giao hàng").closest("li")).toHaveTextContent("Tin vặt");
  expect(screen.getAllByLabelText("Chưa đọc")).toHaveLength(1);
});
