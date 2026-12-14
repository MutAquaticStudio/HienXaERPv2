import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), numbers: vi.fn(), facts: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabase: vi.fn(async () => ({})) }));
vi.mock("@/modules/dashboard/home", () => ({ loadTodayNumbers: mocks.numbers }));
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
