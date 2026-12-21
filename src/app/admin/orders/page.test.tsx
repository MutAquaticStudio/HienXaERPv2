import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ permissions: new Set<string>(), tables: {} as Record<string, unknown[]>, ranges: [] as unknown[][] }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/admin/orders" }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: async () => ({ branchId: "branch", employeeId: "e1", permissions: m.permissions }) }));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabase: async () => ({
  rpc: async () => ({ data: [{ id: "e1", name: "Chị Lan", assignable: true }], error: null }),
  from(table: string) {
    const filters: Record<string, unknown> = {};
    const query: Record<string, unknown> = {};
    for (const method of ["select", "or", "in", "order", "range", "limit", "neq"]) query[method] = () => query;
    query.eq = (column: string, value: unknown) => { filters[column] = value; return query; };
    for (const method of ["gte", "lt"]) query[method] = (column: string, value: string) => { m.ranges.push([table, method, column, value]); return query; };
    query.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => {
      const rows = (m.tables[table] ?? []).filter((row) => (!filters.commercial_state || (row as { commercial_state?: string }).commercial_state === filters.commercial_state)
        && (!filters.sales_owner_employee_id || (row as { sales_owner_employee_id?: string }).sales_owner_employee_id === filters.sales_owner_employee_id));
      return Promise.resolve({ data: rows, error: null }).then(resolve, reject);
    };
    return query;
  },
}) }));

import Page from "./page";

const order = { id: "o1", order_number: "SO-2026-000123", customer_name_snapshot: "Anh Tuấn", site_name_snapshot: "Công trình Q.7", commercial_state: "DRAFT",
  fulfillment_state: "NOT_STARTED", payment_state: "UNPAID", total_vnd: "7250000", requested_delivery_at: null, created_at: "2026-10-23T01:00:00Z" };
beforeEach(() => {
  m.ranges = [];
  m.permissions = new Set(["orders.read", "orders.create"]);
  m.tables = {
    sales_orders: [{ id: "o1", commercial_state: "DRAFT", sales_owner_employee_id: "e1" }, { id: "o2", commercial_state: "CONFIRMED" }],
    sales_order_read: [{ ...order, sales_owner_employee_id: "e1" }, { ...order, id: "o2", order_number: "SO-2026-000122", customer_name_snapshot: "KH01", commercial_state: "CONFIRMED" }],
    sales_order_lines: [{ sales_order_id: "o1", line_number: 1, material_name_snapshot: "Xi măng PCB40", quantity: "60", line_total_vnd: "5460000", units_of_measure: { symbol: "bao" } }],
  };
});
afterEach(cleanup);

it("filters on the left with counts and opens a summary of the lines under a row (D29)", async () => {
  render(await Page({ searchParams: Promise.resolve({}) }));
  const filters = screen.getByRole("form", { name: "Bộ lọc đơn bán" });
  expect(within(filters).getByRole("radio", { name: /Đang làm việc/ })).toBeChecked();
  expect(within(filters).getByRole("radio", { name: /Nháp/ }).closest("label")).toHaveTextContent("1");
  expect(screen.getByRole("link", { name: "+ Tạo đơn" })).toHaveClass("button-commerce");
  expect(screen.getByRole("link", { name: "Anh Tuấn" })).toHaveAttribute("href", "/admin/orders/o1");
  fireEvent.click(screen.getByRole("button", { name: "Xem nhanh SO-2026-000123" }));
  expect(screen.getByText(/Xi măng PCB40 · 60 bao/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Tải PDF" })).toHaveAttribute("href", "/api/orders/o1/pdf");
});

it("hides the create button from readers and shows an empty state with a reset", async () => {
  m.permissions = new Set(["orders.read"]);
  m.tables.sales_orders = [];
  render(await Page({ searchParams: Promise.resolve({ q: "zzz" }) }));
  expect(screen.queryByRole("link", { name: "+ Tạo đơn" })).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Không có đơn bán phù hợp");
  expect(screen.getAllByRole("link", { name: /Xóa/ }).length).toBeGreaterThan(0);
});

it("shows each order's seller and filters \"Đơn của tôi\" (D38)", async () => {
  render(await Page({ searchParams: Promise.resolve({ seller: "me", state: "ALL" }) }));
  const filters = screen.getByRole("form", { name: "Bộ lọc đơn bán" });
  expect(within(filters).getByRole("combobox", { name: "NV bán hàng" })).toHaveValue("me");
  expect(screen.getByText("NV: Chị Lan")).toBeInTheDocument();
  expect(screen.queryByText("SO-2026-000122")).not.toBeInTheDocument();
});

it("labels a partly delivered order as delivery, not payment, in one two-line \"Tình trạng\" column", async () => {
  m.tables.sales_order_read = [{ ...order, sales_owner_employee_id: "e1", fulfillment_state: "PARTIAL", payment_state: "PARTIAL" }];
  m.tables.sales_orders = [{ id: "o1", commercial_state: "DRAFT" }];
  render(await Page({ searchParams: Promise.resolve({}) }));
  const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
  expect(headers).toContain("Tình trạng");
  expect(headers).not.toContain("Giao hàng");
  expect(headers).not.toContain("Thanh toán");
  const progress = screen.getByRole("link", { name: "Anh Tuấn" }).closest("tr")!.querySelector('td[data-label="Tình trạng"]')!;
  expect(progress).toHaveTextContent("Giao: đã giao một phần");
  expect(progress.querySelector(".table-subline")).toHaveTextContent("Thanh toán một phần");
});

it("shows the delivery day beside the creation day, short within this year, \"Chưa hẹn\" when no day was set", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-16T03:00:00Z"));
  m.tables.sales_order_read = [
    { ...order, sales_owner_employee_id: "e1", requested_delivery_at: "2026-11-14T01:00:00Z" },
    { ...order, id: "o2", order_number: "SO-2026-000122", customer_name_snapshot: "KH01", commercial_state: "CONFIRMED", requested_delivery_at: null, created_at: "2025-12-30T01:00:00Z" },
  ];
  render(await Page({ searchParams: Promise.resolve({ state: "ALL" }) }));
  vi.useRealTimers();
  const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
  expect(headers.indexOf("Ngày giao")).toBe(headers.indexOf("Ngày tạo") + 1);
  const first = screen.getByRole("link", { name: "Anh Tuấn" }).closest("tr")!;
  expect(within(first).getByText("23/10")).toHaveAttribute("title", "23/10/2026");
  expect(within(first).getByText("14/11")).toHaveAttribute("dateTime", "2026-11-14T01:00:00Z");
  const second = screen.getByRole("link", { name: "KH01" }).closest("tr")!;
  expect(within(second).getByText("30/12/2025")).toBeInTheDocument();
  expect(within(second).getByText("Chưa hẹn")).toBeInTheDocument();
  // Trạng thái stays empty for a confirmed order; only Nháp / Chờ duyệt / Đã hủy are written.
  expect(within(second).queryByText("Đã xác nhận")).not.toBeInTheDocument();
});

it("filters by the creation day and by the delivery day, each from a day to a day, and keeps them in the pager and the form", async () => {
  render(await Page({ searchParams: Promise.resolve({ createdFrom: "2026-11-01", createdTo: "2026-11-13", deliveryFrom: "2026-11-14", deliveryTo: "not-a-date" }) }));
  const filters = screen.getByRole("form", { name: "Bộ lọc đơn bán" });
  // dd/mm/yyyy boxes as on Tạo đơn; the form still sends YYYY-MM-DD.
  expect(within(filters).getByLabelText("Ngày tạo từ")).toHaveValue("01/11/2026");
  expect(within(filters).getByLabelText("Ngày tạo đến")).toHaveValue("13/11/2026");
  expect(within(filters).getByLabelText("Ngày giao từ")).toHaveValue("14/11/2026");
  expect(within(filters).getByLabelText("Ngày giao đến")).toHaveValue("");
  expect(filters.querySelector('input[name="createdFrom"]')).toHaveValue("2026-11-01");
  expect(filters.querySelector('input[type="date"][name]')).toBeNull();
  const orders = m.ranges.filter((range) => range[0] === "sales_orders");
  expect(orders).toContainEqual(["sales_orders", "gte", "created_at", "2026-10-31T17:00:00.000Z"]);
  expect(orders).toContainEqual(["sales_orders", "lt", "created_at", "2026-11-13T17:00:00.000Z"]);
  expect(orders).toContainEqual(["sales_orders", "gte", "requested_delivery_at", "2026-11-13T17:00:00.000Z"]);
  expect(orders.some((range) => range[1] === "lt" && range[2] === "requested_delivery_at")).toBe(false);
  expect(screen.getAllByRole("link", { name: /Xóa/ }).length).toBeGreaterThan(0);
});

it("applies no date condition when no day is chosen", async () => {
  render(await Page({ searchParams: Promise.resolve({}) }));
  expect(m.ranges).toEqual([]);
});

it("lists each order as a card for phones that opens the order and shows money, delivery, payment and delivery day", async () => {
  m.tables.sales_order_read = [{ ...order, sales_owner_employee_id: "e1", requested_delivery_at: "2026-11-14T01:00:00Z" }];
  m.tables.sales_orders = [{ id: "o1", commercial_state: "DRAFT" }];
  render(await Page({ searchParams: Promise.resolve({}) }));
  const card = within(screen.getByRole("list", { name: "Danh sách đơn bán" })).getByRole("link");
  expect(card).toHaveAttribute("href", "/admin/orders/o1");
  expect(card.querySelector(".order-card-name")).toHaveTextContent("Anh Tuấn");
  expect(card).toHaveTextContent("7.250.000");
  expect(card).toHaveTextContent("Giao: chưa thực hiện");
  expect(card).toHaveTextContent("Chưa thanh toán");
  expect(card).toHaveTextContent("Ngày giao: 14/11/2026");
});

it("folds the seller and the four days behind a \"Lọc\" button that counts the filters on and opens a sheet", async () => {
  render(await Page({ searchParams: Promise.resolve({ seller: "me", createdFrom: "2026-11-01", state: "PORTAL_WAITING" }) }));
  const filters = screen.getByRole("form", { name: "Bộ lọc đơn bán" });
  const toggle = within(filters).getByRole("button", { name: /Lọc/ });
  expect(toggle).toHaveTextContent("2");
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(within(filters).getByRole("radio", { name: /chờ duyệt/i })).toBeChecked();
  fireEvent.click(toggle);
  const sheet = screen.getByRole("dialog", { name: "Lọc đơn bán" });
  expect(within(sheet).getByRole("combobox", { name: "NV bán hàng" })).toHaveValue("me");
  expect(within(sheet).getByLabelText("Ngày tạo từ")).toHaveValue("01/11/2026");
  expect(within(sheet).getByRole("link", { name: "Xóa bộ lọc" })).toHaveAttribute("href", "/admin/orders");
  fireEvent.click(within(sheet).getByRole("button", { name: "Xong" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(toggle).toHaveAttribute("aria-expanded", "false");
});
