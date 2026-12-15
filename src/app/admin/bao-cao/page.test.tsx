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

it("hàng bán chạy gộp đơn vị, khách mua nhiều, khách nợ nhiều có quá hạn", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["dashboard.read", "orders.read", "finance.ar.read"]) });
  mocks.rpc.mockImplementation(async (_name: string, args: Record<string, unknown>) => {
    const rows: Record<string, unknown[]> = {
      SALES_BY_DAY: [],
      GOODS_SALES: [{ label: "Cát vàng", code: "CAT", quantity: "12.5", unit: "m³", amount_vnd: "6000000" }, { label: "Xi măng", code: "XM", quantity: "40", unit: "bao", amount_vnd: "4000000" },
        { label: "Cát vàng", code: "CAT", quantity: "3", unit: "xe", amount_vnd: "1500000" }],
      SALES_BY_CUSTOMER: [{ label: "Anh Hòa", documents: 4, amount_vnd: "9000000" }, { label: "Khách lẻ", documents: 2, amount_vnd: "0" }],
      CUSTOMER_DEBT: [{ label: "Chị Lan", code: "KH01", total_vnd: "20000000", d30_vnd: "2000000", d60_vnd: "0", d90_vnd: "5000000" },
        { label: "Anh Tú", code: "KH02", total_vnd: "3000000", d30_vnd: "0", d60_vnd: "0", d90_vnd: "0" }],
    };
    return { data: { rows: rows[String(args.report_key)] ?? [] }, error: null };
  });
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({ ky: "tuan" }) }));
  const goods = within(screen.getByRole("region", { name: "Hàng bán chạy" })).getAllByRole("listitem");
  expect(goods).toHaveLength(2);
  expect(goods[0]).toHaveTextContent("Cát vàng12,5 m³ · 3 xe7,5 triệu");
  const buyers = within(screen.getByRole("region", { name: "Khách mua nhiều" })).getAllByRole("listitem");
  expect(buyers).toHaveLength(1);
  expect(buyers[0]).toHaveTextContent("Anh Hòa4 đơn9 triệu");
  const debts = within(screen.getByRole("region", { name: "Khách nợ nhiều" }));
  expect(debts.getByText("Tính tới hôm nay: 2 khách còn nợ, tổng 23 triệu.")).toBeInTheDocument();
  expect(debts.getByRole("link", { name: "Chị Lan" })).toHaveAttribute("href", "/admin/debts?q=Ch%E1%BB%8B%20Lan");
  expect(debts.getByText("Quá hạn 7 triệu, trên 60 ngày 5 triệu")).toHaveClass("late");
  expect(debts.getByText("Chưa tới hạn")).toBeInTheDocument();
});

it("không có quyền công nợ thì không hiện khách nợ", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["dashboard.read", "orders.read"]) });
  mocks.rpc.mockResolvedValue({ data: { rows: [] }, error: null });
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({}) }));
  expect(screen.queryByRole("heading", { name: "Khách nợ nhiều" })).toBeNull();
  expect(screen.getByText("Chưa giao hàng nào tháng này.")).toBeInTheDocument();
  expect(mocks.rpc.mock.calls.some(([, args]) => (args as { report_key?: string }).report_key === "CUSTOMER_DEBT")).toBe(false);
});

it("tiền chi vào đâu: gộp nhãn, đổi nhãn có dấu, quá 7 loại gộp Các khoản khác", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["dashboard.read", "finance.expense.read"]) });
  const items = [["Xăng dầu", 5_000_000], ["Hoa hong ban hang", 3_000_000], ["Chi phi khac", 1_000_000], ["Tiền điện", 900_000], ["Ăn uống", 800_000],
    ["Sửa xe", 700_000], ["Thuê bãi", 600_000], ["Văn phòng phẩm", 500_000], ["Xăng dầu", 1_000_000]].map(([label, amount]) => ({ source_kind: "EXPENSE", label, amount_vnd: String(amount) }));
  mocks.rpc.mockImplementation(async (name: string) => name === "finance_dashboard_detail" ? { data: { expense_breakdown: { quality: "READY", items } }, error: null } : { data: null, error: null });
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({}) }));
  const section = within(screen.getByRole("region", { name: "Tiền chi vào đâu" }));
  const rows = section.getAllByRole("listitem");
  expect(rows).toHaveLength(7);
  expect(rows[0]).toHaveTextContent("Xăng dầu44%6 triệu");
  expect(rows[1]).toHaveTextContent("Hoa hồng bán hàng");
  expect(rows[6]).toHaveTextContent("Các khoản khác8%1,1 triệu");
  expect(section.getByText(/Đã chi 13,5 triệu tháng này/)).toBeInTheDocument();
  expect(section.getByRole("link", { name: "Xem từng khoản" })).toHaveAttribute("href", "/admin/expenses");
});

it("không có quyền chi phí thì không hỏi chi phí", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["dashboard.read", "orders.read"]) });
  mocks.rpc.mockResolvedValue({ data: { rows: [] }, error: null });
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({}) }));
  expect(screen.queryByRole("heading", { name: "Tiền chi vào đâu" })).toBeNull();
  expect(mocks.rpc.mock.calls.some(([name]) => name === "finance_dashboard_detail")).toBe(false);
});
