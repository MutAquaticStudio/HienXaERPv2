import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), tables: [] as string[] }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    rpc: async () => ({ data: [], error: null }),
    from: (table: string) => {
      mocks.tables.push(table);
      const chain: Record<string, unknown> = {};
      const result = () => {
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
      for (const name of ["select", "eq", "gt", "in", "order"]) chain[name] = () => chain;
      chain.limit = async () => result();
      return chain;
    },
  })),
}));

import BuyingHomePage from "./page";

afterEach(cleanup);
beforeEach(() => {
  mocks.tables = [];
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["purchasing.read", "purchasing.create", "finance.ap.read", "finance.payment.post", "orders.read", "inventory.read", "inventory.receive"]) });
});

it("puts the supplier debt first, then orders short of goods, low stock and purchases still to arrive", async () => {
  render(await BuyingHomePage({ searchParams: Promise.resolve({}) }));
  const headings = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
  expect(headings).toEqual(["Nợ nhà cung cấp", "Đơn khách còn thiếu hàng 1", "Hàng sắp hết 1", "Hàng chờ về 1"]);

  const debt = screen.getByRole("region", { name: "Nợ nhà cung cấp" });
  expect(within(debt).getByText("68.989.400 ₫")).toBeInTheDocument();
  expect(within(debt).getByRole("link", { name: "Trả tiền" })).toHaveAttribute("href", "/admin/mua-hang/tra-tien?supplier=s1");
  expect(within(debt).getByRole("link", { name: "Đặt hàng" })).toHaveAttribute("href", "/admin/purchase-orders/new?supplier=s1");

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
