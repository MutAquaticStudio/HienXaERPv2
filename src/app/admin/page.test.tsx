import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), numbers: vi.fn(), facts: vi.fn(), deliveries: vi.fn(), orders: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabase: vi.fn(async () => ({})) }));
vi.mock("@/modules/dashboard/home", () => ({ loadTodayNumbers: mocks.numbers, loadTodayDeliveries: mocks.deliveries, loadLatestOrders: mocks.orders }));
vi.mock("@/modules/dashboard/today", () => ({
  loadTodayFacts: mocks.facts,
  todayItems: () => [{ key: "deliveries", count: 2, title: "Phiếu giao chờ phân xe, tài xế", detail: "", href: "/admin/dispatch", action: "Phân giao", tone: "info" }],
}));

import AdminHome from "./page";

async function renderAll() {
  const tree = await AdminHome();
  // Resolve the async children wrapped in Suspense so the test sees the finished page.
  const { renderToReadableStream } = await import("react-dom/server.edge");
  const stream = await renderToReadableStream(tree);
  await stream.allReady;
  const html = await new Response(stream).text();
  document.body.innerHTML = html;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.facts.mockResolvedValue({});
  mocks.deliveries.mockResolvedValue(undefined);
  mocks.orders.mockResolvedValue(undefined);
  mocks.numbers.mockResolvedValue({ soldVnd: 27_272_500n, receivedVnd: 5_000_000n, owedVnd: 120_000_000n, overdueVnd: 30_000_000n });
});
afterEach(() => { cleanup(); document.body.innerHTML = ""; });

it("shows the three main actions, the to-do list and today's numbers", async () => {
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["dashboard.read", "orders.create", "orders.read", "finance.ar.read", "finance.payment.post"]) });
  await renderAll();
  const actions = screen.getByRole("navigation", { name: "Việc chính" });
  expect(within(actions).getByRole("link", { name: "Tạo đơn" })).toHaveAttribute("href", "/admin/orders/new");
  expect(within(actions).getByRole("link", { name: "Thu tiền" })).toHaveAttribute("href", "/admin/debts/thu-tien");
  expect(within(actions).getByRole("link", { name: "Nhắc nợ" })).toHaveAttribute("href", "/admin/debts?loc=qua-han");
  expect(screen.getByText("Phiếu giao chờ phân xe, tài xế")).toBeInTheDocument();
  expect(screen.getByText("Bán")).toBeInTheDocument();
  expect(screen.getByText("Quá hạn 30 triệu")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Xem tổng quan chi tiết/ })).toHaveAttribute("href", "/admin/overview");
});

it("hides actions and numbers the person may not use", async () => {
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["dashboard.read"]) });
  mocks.numbers.mockResolvedValue({ soldVnd: undefined, receivedVnd: undefined, owedVnd: undefined, overdueVnd: undefined });
  await renderAll();
  expect(screen.queryByRole("navigation", { name: "Việc chính" })).not.toBeInTheDocument();
  expect(screen.queryByText("Số liệu hôm nay")).not.toBeInTheDocument();
});

it("shows a dash, not zero, when a number could not be read", async () => {
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["dashboard.read", "orders.read"]) });
  mocks.numbers.mockResolvedValue({ soldVnd: null, receivedVnd: undefined, owedVnd: undefined, overdueVnd: undefined });
  await renderAll();
  expect(screen.getByText("—")).toBeInTheDocument();
  expect(screen.getByText("Chưa tải được")).toBeInTheDocument();
});

it("shows today's deliveries with a late flag and the latest orders, on phones too, right under Cần bạn xử lý", async () => {
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["dashboard.read", "orders.read", "delivery.read"]) });
  mocks.deliveries.mockResolvedValue([
    { id: "d1", customer: "Anh Hòa 125", time: "15/12 08:00", carrier: "Đại", late: "Trễ 2 ngày", carrierPhone: "0912 345 678" },
    { id: "d2", customer: "Chị Lan", time: "14:30", carrier: "Chưa phân người", late: null, carrierPhone: null },
    { id: "d3", customer: "Anh Nam", time: "16/12 09:00", carrier: "Trường", late: "Trễ 1 ngày", carrierPhone: null },
  ]);
  mocks.orders.mockResolvedValue([{ id: "o1", order_number: "SO-1", customer_name_snapshot: "Anh Hòa 125", total_vnd: "1670000", created_at: "2026-12-17T02:05:00Z" }]);
  await renderAll();
  const deliveries = screen.getByRole("region", { name: "Giao hàng hôm nay" });
  expect(within(deliveries).getByRole("link", { name: "Xem tất cả" })).toHaveAttribute("href", "/admin/giao-hang");
  expect(within(deliveries).getByText("Trễ 2 ngày")).toBeInTheDocument();
  expect(within(deliveries).getByText("Chưa phân người")).toBeInTheDocument();
  // A late note has a small call button for its driver when the note has the driver's number; none without one.
  expect(within(deliveries).getByRole("link", { name: "Gọi Đại (0912 345 678)" })).toHaveAttribute("href", "tel:0912345678");
  expect(within(deliveries).getAllByRole("link", { name: /^Gọi/ })).toHaveLength(1);
  expect(deliveries.className).not.toContain("home-wide-only");
  const orders = screen.getByRole("region", { name: "Đơn mới nhất" });
  expect(within(orders).getByRole("link", { name: "Mở đơn SO-1 của Anh Hòa 125" })).toHaveAttribute("href", "/admin/orders/o1");
  expect(within(orders).getByText(/1\.670\.000/)).toBeInTheDocument();
  expect(orders.className).not.toContain("home-wide-only");
  // In the page order: to-do, deliveries, latest orders; the numbers are moved below them on narrow screens.
  const titles = [...document.querySelectorAll("h2")].map((heading) => heading.textContent);
  expect(titles.indexOf("Giao hàng hôm nay")).toBe(titles.indexOf("Cần bạn xử lý") + 1);
  expect(document.querySelector(".home-later #home-numbers-title")).not.toBeNull();
});

it("says so in one line when there is nothing today, and hides blocks the person may not see", async () => {
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["dashboard.read", "orders.read", "delivery.read"]) });
  mocks.deliveries.mockResolvedValue([]);
  mocks.orders.mockResolvedValue([]);
  await renderAll();
  expect(screen.getByText("Hôm nay chưa có phiếu giao")).toBeInTheDocument();
  expect(screen.getByText("Hôm nay chưa có đơn")).toBeInTheDocument();
  cleanup(); document.body.innerHTML = "";
  mocks.deliveries.mockResolvedValue(undefined);
  mocks.orders.mockResolvedValue(undefined);
  await renderAll();
  expect(screen.queryByText("Giao hàng hôm nay")).not.toBeInTheDocument();
  expect(screen.queryByText("Đơn mới nhất")).not.toBeInTheDocument();
});
