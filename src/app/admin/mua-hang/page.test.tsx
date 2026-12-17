import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), tables: [] as string[], recent: false, payables: null as unknown[] | null }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    rpc: async () => ({ data: [], error: null }),
    from: (table: string) => {
      mocks.tables.push(table);
      const chain: Record<string, unknown> = {};
      const result = () => {
        if (table === "payable_read" && mocks.payables) return { data: mocks.payables, error: null };
        if (table === "purchase_order_read" && mocks.recent) { mocks.recent = false; return { data: [
          { id: "po2", purchase_order_number: "PO-10", supplier_name_snapshot: "Văn An (sắt, giao thẳng cho khách)", state: "CLOSED", created_at: "2026-12-16T03:00:00Z", total_cost_vnd: "12500000" },
          { id: "po1", purchase_order_number: "PO-9", supplier_name_snapshot: "Văn An", state: "CONFIRMED", created_at: "2026-12-15T03:00:00Z", total_cost_vnd: "8000000" },
        ], error: null }; }
        if (table === "payable_read") return { data: [
          { id: "p1", supplier_id: "s1", supplier_name: "Văn An", source_label: "PO-1", due_date: "2099-01-01", outstanding_amount_vnd: "68989400", state: "OPEN" },
        ], error: null };
        if (table === "sales_order_read") return { data: [{ id: "o1", customer_name_snapshot: "Anh Hòa 125", requested_delivery_at: "2099-01-02T01:00:00Z" }], error: null };
        if (table === "sales_line_supply_read") return { data: [{ sales_order_line_id: "l1", sales_order_id: "o1", order_number: "SO-1", material_name_snapshot: "Sắt 10",
          ordered_quantity: "10", ordered_uom_id: "u1", required_base_quantity: "10", remaining_base_quantity: "4" }], error: null };
        if (table === "purchase_order_read") return { data: [{ id: "po1", purchase_order_number: "PO-9", supplier_name_snapshot: "Văn An", destination_type: "CUSTOMER_SITE",
          destination_name_snapshot: "Công trình Anh Hòa", state: "CONFIRMED", expected_at: null }], error: null };
        if (table === "units_of_measure") return { data: [{ id: "u1", symbol: "Cây" }], error: null };
        if (table === "materials") return { data: [{ id: "m1", code: "XM", name: "Xi măng PC30", base_uom_id: "u1" }], error: null };
        if (table === "warehouse_inventory_read") return { data: [{ material_id: "m1", on_hand_base_quantity: "5", available_base_quantity: "5" }], error: null };
        if (table === "low_stock_alert_read") return { data: [{ material_id: "m1" }], error: null };
        return { data: [], error: null };
      };
      for (const name of ["select", "eq", "gt", "in", "order"]) chain[name] = (...args: unknown[]) => { if (name === "order" && args[0] === "created_at") mocks.recent = true; return chain; };
      chain.limit = async () => result();
      return chain;
    },
  })),
}));

import BuyingHomePage from "./page";

afterEach(cleanup);
beforeEach(() => {
  mocks.tables = [];
  mocks.recent = false;
  mocks.payables = null;
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["purchasing.read", "purchasing.create", "finance.ap.read", "finance.payment.post", "orders.read", "inventory.read", "inventory.receive"]) });
});

it("puts the supplier debt first, then orders short of goods, low stock and purchases still to arrive", async () => {
  render(await BuyingHomePage({ searchParams: Promise.resolve({}) }));
  const headings = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
  expect(headings).toEqual(["Nợ nhà cung cấp", "Đơn khách còn thiếu hàng 1", "Hàng sắp hết 1", "Hàng chờ về 1", "Đơn mua gần đây"]);

  const debt = screen.getByRole("region", { name: "Nợ nhà cung cấp" });
  expect(within(debt).getByText("68.989.400 ₫")).toBeInTheDocument();
  // Thẻ (điện thoại) và bảng gọn (màn rộng) cùng dẫn tới một chỗ.
  for (const link of within(debt).getAllByRole("link", { name: "Trả tiền" })) expect(link).toHaveAttribute("href", "/admin/mua-hang/tra-tien?supplier=s1");
  for (const link of within(debt).getAllByRole("link", { name: "Đặt hàng" })) expect(link).toHaveAttribute("href", "/admin/purchase-orders/new?supplier=s1");

  const needs = screen.getByRole("region", { name: /Đơn khách còn thiếu hàng/ });
  expect(within(needs).getByText("4 Cây")).toBeInTheDocument();
  expect(within(needs).getByRole("link", { name: "Đặt NCC giao thẳng" })).toHaveAttribute("href", "/admin/purchase-orders/new?salesLineId=l1");

  const low = screen.getByRole("region", { name: /Hàng sắp hết/ });
  expect(within(low).getByText("Còn bán được 5 Cây")).toBeInTheDocument();
  expect(within(low).getByRole("link", { name: "Đặt mua" })).toHaveAttribute("href", "/admin/purchase-orders/new?material=m1");

  const waiting = screen.getByRole("region", { name: /Hàng chờ về/ });
  expect(within(waiting).getByText("Chưa hẹn ngày")).toBeInTheDocument();
  expect(within(waiting).getAllByRole("link")[0]).toHaveAttribute("href", "/admin/purchase-orders/po1");
  expect(within(waiting).getByRole("link", { name: "NCC đã giao" })).toHaveAttribute("href", "/admin/purchase-orders/po1#hang-ve-du");
});

it("leaves out the debt and pay buttons for someone who only reads purchases", async () => {
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["purchasing.read"]) });
  render(await BuyingHomePage({ searchParams: Promise.resolve({}) }));
  expect(screen.queryByText("Nợ nhà cung cấp")).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Tạo đơn mua" })).not.toBeInTheDocument();
  expect(mocks.tables).not.toContain("payable_read");
  expect(mocks.tables).not.toContain("sales_order_read");
  expect(screen.getByRole("heading", { name: "Hàng chờ về 1" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "NCC đã giao" })).not.toBeInTheDocument();
});

it("wide screen: compact supplier table with the note under the name, overdue summary and the latest purchases", async () => {
  mocks.payables = [
    { id: "p1", supplier_id: "s1", supplier_name: "Văn An (sắt, giao thẳng cho khách)", source_label: "PO-1", due_date: "2026-11-01", outstanding_amount_vnd: "50000000", state: "OVERDUE" },
    { id: "p2", supplier_id: "s1", supplier_name: "Văn An (sắt, giao thẳng cho khách)", source_label: "PO-2", due_date: "2099-01-01", outstanding_amount_vnd: "10000000", state: "OPEN" },
    { id: "p3", supplier_id: "s2", supplier_name: "Hải", source_label: "PO-3", due_date: "2026-12-10", outstanding_amount_vnd: "5000000", state: "OVERDUE" },
  ];
  render(await BuyingHomePage({ searchParams: Promise.resolve({}) }));
  expect(screen.getByText(/^2 nhà cung cấp, lâu nhất \d+ ngày$/)).toBeInTheDocument();
  const rows = screen.getAllByRole("row");
  expect(rows).toHaveLength(3);
  const first = within(rows[1]).getByRole("link", { name: /Văn An/ });
  expect(first).toHaveAttribute("href", "/admin/suppliers/s1");
  expect(within(first).getByText("sắt, giao thẳng cho khách")).toHaveClass("buying-name-note");
  expect(rows[1]).toHaveTextContent("60 triệu");
  expect(rows[1]).toHaveTextContent("50 triệu");
  expect(within(rows[1]).getByRole("link", { name: "Trả tiền" })).toHaveAttribute("href", "/admin/mua-hang/tra-tien?supplier=s1");
  expect(within(rows[1]).getByRole("cell", { name: "2" })).toBeInTheDocument();

  const recent = screen.getByRole("region", { name: "Đơn mua gần đây" });
  expect(within(recent).getByRole("link", { name: "Xem tất cả" })).toHaveAttribute("href", "/admin/purchase-orders");
  const opened = within(recent).getByRole("link", { name: "Mở đơn mua PO-10 của Văn An (sắt, giao thẳng cho khách)" });
  expect(opened).toHaveAttribute("href", "/admin/purchase-orders/po2");
  expect(opened).toHaveTextContent("12.500.000");
  expect(opened).toHaveTextContent("Đã về");
  expect(within(recent).getByRole("link", { name: /PO-9/ })).toHaveTextContent("Chờ về");
});
