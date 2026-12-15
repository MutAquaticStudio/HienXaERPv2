import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabase: vi.fn(async () => ({ rpc: mocks.rpc })) }));
afterEach(cleanup);

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
function answer(name: string, args: Record<string, unknown>) {
  const current = args.from_date === today || String(args.from_inclusive ?? "").length > 0 && new Date(String(args.from_inclusive)).getTime() >= new Date(`${today}T00:00:00+07:00`).getTime();
  if (name === "report_center") return { data: { rows: current ? [{ label: today, documents: 3, amount_vnd: "56000000" }] : [{ label: "x", documents: 2, amount_vnd: "50000000" }] }, error: null };
  return { data: current ? { operating_profit: { value_vnd: "9000000", quality: "READY" }, gross_profit: { value_vnd: "12000000", quality: "READY" }, operating_expense: { value_vnd: "3000000", quality: "READY" } }
    : { operating_profit: { value_vnd: "10000000" }, gross_profit: { value_vnd: "13000000" } }, error: null };
}

it("hôm nay: bán được, số đơn, so với hôm qua, lãi sau chi phí", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["dashboard.read", "orders.read", "finance.profit.read", "finance.expense.read"]) });
  mocks.rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => answer(name, args));
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({ ky: "hom-nay" }) }));
  expect(mocks.access).toHaveBeenCalledWith("dashboard.read");
  const figures = within(screen.getByRole("region", { name: "Bán và lãi hôm nay" }));
  expect(figures.getByText("56 triệu")).toBeInTheDocument();
  expect(figures.getByText("+12%")).toBeInTheDocument();
  expect(figures.getByText("9 triệu")).toBeInTheDocument();
  expect(figures.getByText("−10%")).toBeInTheDocument();
  expect(screen.getByText("Đã trừ chi phí vận hành 3 triệu.")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Bán từng ngày" })).toBeNull();
  expect(screen.getByRole("link", { name: "Hôm nay" })).toHaveAttribute("aria-current", "true");
  expect(screen.getByText(/Báo cáo chi tiết, xuất Excel/)).toBeInTheDocument();
});

it("thiếu giá vốn thì không đưa ra số lãi; tháng có cột từng ngày", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["dashboard.read", "orders.read", "finance.profit.read"]) });
  mocks.rpc.mockImplementation(async (name: string) => name === "report_center" ? { data: { rows: [{ label: today, documents: 1, amount_vnd: "1000000" }] }, error: null }
    : { data: { operating_profit: { value_vnd: null, quality: "INCOMPLETE" }, gross_profit: { value_vnd: null, quality: "INCOMPLETE" } }, error: null });
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({}) }));
  expect(screen.getByText("Chưa tính được: có hàng đã giao chưa có giá vốn")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Bán từng ngày" })).toBeInTheDocument();
  expect(screen.getAllByRole("listitem").filter((item) => item.classList.contains("report-day"))).toHaveLength(Number(today.slice(8, 10)));
});
