import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), columns: "" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/modules/inventory/actions", () => ({ openStockCountAction: vi.fn() }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    rpc: async () => ({ data: [{ warehouse_id: "w1", material_id: "b", promised_base_quantity: "20" }], error: null }),
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      const result = () => {
        if (table === "materials") return { data: [
          { id: "a", code: "CAT", name: "Cát đen", base_uom_id: "u1" },
          { id: "b", code: "XM", name: "Xi măng", base_uom_id: "u2" },
          { id: "c", code: "GD", name: "Gạch đặc", base_uom_id: "u3" },
        ], error: null };
        if (table === "warehouse_inventory_read") return { data: [
          { material_id: "a", on_hand_base_quantity: "0", available_base_quantity: "0", ...(mocks.columns.includes("inventory_value_vnd") ? { inventory_value_vnd: "0" } : {}) },
          { material_id: "b", on_hand_base_quantity: "100", available_base_quantity: "90", ...(mocks.columns.includes("inventory_value_vnd") ? { inventory_value_vnd: "9000000" } : {}) },
          { material_id: "c", on_hand_base_quantity: "300", available_base_quantity: "300", ...(mocks.columns.includes("inventory_value_vnd") ? { inventory_value_vnd: "600000" } : {}) },
        ], error: null };
        if (table === "low_stock_alert_read") return { data: [{ material_id: "c" }], error: null };
        if (table === "units_of_measure") return { data: [{ id: "u1", symbol: "m3" }, { id: "u2", symbol: "bao" }, { id: "u3", symbol: "viên" }], error: null };
        if (table === "warehouses") return { data: [{ id: "w1", name: "Kho chính" }], error: null };
        return { data: [], error: null };
      };
      chain.select = (columns: string) => { if (table === "warehouse_inventory_read") mocks.columns = columns; return chain; };
      chain.eq = () => chain;
      chain.order = () => chain;
      chain.limit = async () => result();
      return chain;
    },
  })),
}));

import SimpleStockPage from "./page";

afterEach(cleanup);
beforeEach(() => {
  mocks.columns = "";
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["inventory.read", "inventory.count", "inventory.adjust", "inventory.cost.read"]) });
});

it("shows what is left to sell, out of stock and running low first, with the value of stock", async () => {
  render(await SimpleStockPage({ searchParams: Promise.resolve({}) }));
  expect(screen.getByText("Tiền hàng tồn")).toBeInTheDocument();
  expect(screen.getByText("9,6 triệu")).toBeInTheDocument();
  expect(screen.getByText("1 hết · 1 sắp hết")).toBeInTheDocument();
  const rows = screen.getAllByRole("listitem");
  expect(rows.map((row) => within(row).getByRole("link").textContent)).toEqual([
    expect.stringContaining("Cát đen"), expect.stringContaining("Gạch đặc"), expect.stringContaining("Xi măng"),
  ]);
  expect(within(rows[0]).getByText("Hết hàng")).toBeInTheDocument();
  expect(within(rows[1]).getByText("Sắp hết")).toBeInTheDocument();
  // 100 in stock, 10 waiting for delivery, 20 promised to orders.
  expect(within(rows[2]).getByText("70")).toBeInTheDocument();
  expect(within(rows[2]).getByText("Trong kho 100 bao · đã giữ cho đơn 30 bao")).toBeInTheDocument();
  expect(within(rows[2]).getByRole("link")).toHaveAttribute("href", "/admin/inventory?card=b&material=b");
  expect(screen.getByRole("link", { name: "Hàng về" })).toHaveAttribute("href", "/admin/kho/hang-ve");
  expect(screen.getByRole("button", { name: "Đếm kho" })).toBeInTheDocument();
});

it("filters running low and hides money and stock changes from a reader", async () => {
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["inventory.read"]) });
  render(await SimpleStockPage({ searchParams: Promise.resolve({ loc: "sap-het" }) }));
  expect(screen.getByRole("link", { name: "Sắp hết 1" })).toHaveAttribute("aria-current", "true");
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.queryByText("Tiền hàng tồn")).not.toBeInTheDocument();
  expect(mocks.columns).not.toContain("inventory_value_vnd");
  expect(screen.queryByRole("link", { name: "Hàng về" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Đếm kho" })).not.toBeInTheDocument();
});
