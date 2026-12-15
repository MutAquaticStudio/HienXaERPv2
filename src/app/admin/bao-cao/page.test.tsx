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
  if (name === "finance_dashboard_detail") return { data: { expense_breakdown: { quality: "READY", items: [] } }, error: null };
  return { data: current ? { revenue: { value_vnd: "56000000" }, operating_profit: { value_vnd: "9000000", quality: "READY" }, gross_profit: { value_vnd: "12000000", quality: "READY" }, operating_expense: { value_vnd: "3000000", quality: "READY" } }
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
  const split = screen.getByRole("img", { name: /Tiền bán hàng đi đâu/ });
  expect(split).toHaveAccessibleName("Tiền bán hàng đi đâu: Giá vốn hàng 44 triệu (79%), Chi phí 3 triệu (5%), Lãi 9 triệu (16%)");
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
  const columns = within(screen.getByRole("region", { name: "Bán từng ngày" })).getAllByRole("listitem");
  expect(columns).toHaveLength(Number(today.slice(8, 10)));
  expect(columns.at(-1)).toHaveAccessibleName(expect.stringContaining("1 triệu"));
  expect(screen.getByText("Chưa vẽ được: có hàng đã giao chưa có giá vốn.")).toBeInTheDocument();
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
  const debts = within(screen.getByRole("region", { name: "Khách còn nợ" }));
  expect(debts.getByRole("img")).toHaveAccessibleName("Khách còn nợ tới hôm nay: Chưa tới hạn 16 triệu (70%), Quá hạn tới 60 ngày 2 triệu (9%), Quá hạn trên 60 ngày 5 triệu (22%)");
  expect(debts.getByText("2 khách")).toBeInTheDocument();
  expect(debts.getByRole("link", { name: "Chị Lan" })).toHaveAttribute("href", "/admin/debts?q=Ch%E1%BB%8B%20Lan");
  expect(debts.getByText("20 triệu")).toHaveClass("late");
  expect(debts.getByText("3 triệu")).not.toHaveClass("late");
});

it("không có quyền công nợ thì không hiện khách nợ", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["dashboard.read", "orders.read"]) });
  mocks.rpc.mockResolvedValue({ data: { rows: [] }, error: null });
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({}) }));
  expect(screen.queryByRole("heading", { name: "Khách còn nợ" })).toBeNull();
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
  expect(section.getByRole("img")).toHaveAccessibleName("Tiền chi vào đâu: Xăng dầu 6 triệu (44%), Hoa hồng bán hàng 3 triệu (22%), Chi phí khác 1 triệu (7%), "
    + "Tiền điện 900.000 ₫ (7%), Ăn uống 800.000 ₫ (6%), Các khoản khác 1,8 triệu (13%)");
  expect(section.getAllByRole("listitem")).toHaveLength(6);
  expect(section.getByText("13,5 triệu")).toBeInTheDocument();
  expect(section.getByRole("link", { name: "Từng khoản" })).toHaveAttribute("href", "/admin/expenses");
});

it("không có quyền chi phí thì không hỏi chi phí", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["dashboard.read", "orders.read"]) });
  mocks.rpc.mockResolvedValue({ data: { rows: [] }, error: null });
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({}) }));
  expect(screen.queryByRole("heading", { name: "Tiền chi vào đâu" })).toBeNull();
  expect(mocks.rpc.mock.calls.some(([name]) => name === "finance_dashboard_detail")).toBe(false);
});
