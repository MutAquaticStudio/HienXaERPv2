import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), columns: "", filters: [] as string[], lines: [] as { stock_count_id: string; material_id: string; reason: string | null }[] }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/modules/inventory/actions", () => ({ openStockCountAction: vi.fn() }));
vi.mock("@/components/inventory/inventory-detail", () => ({ InventoryDetail: () => <div data-testid="inventory-detail" /> }));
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
          // A service left with a stock row: not goods, so neither listed nor counted in money.
          { material_id: "s", on_hand_base_quantity: "1000", available_base_quantity: "1000", ...(mocks.columns.includes("inventory_value_vnd") ? { inventory_value_vnd: "500000000" } : {}) },
        ], error: null };
        if (table === "stock_count_read") return { data: [{ id: "sc1" }], error: null };
        if (table === "stock_count_line_read") return { data: mocks.lines, error: null };
        if (table === "low_stock_alert_read") return { data: [{ material_id: "c" }], error: null };
        if (table === "units_of_measure") return { data: [{ id: "u1", symbol: "m3" }, { id: "u2", symbol: "bao" }, { id: "u3", symbol: "viên" }], error: null };
        if (table === "warehouses") return { data: [{ id: "w1", name: "Kho chính" }], error: null };
        return { data: [], error: null };
      };
      chain.select = (columns: string) => { if (table === "warehouse_inventory_read") mocks.columns = columns; return chain; };
      chain.eq = (column: string, value: unknown) => { mocks.filters.push(`${table}.${column}=${String(value)}`); return chain; };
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
  mocks.filters = [];
  mocks.lines = [
    { stock_count_id: "sc1", material_id: "a", reason: null },
    { stock_count_id: "sc1", material_id: "b", reason: null },
    { stock_count_id: "sc1", material_id: "c", reason: null },
  ];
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
  expect(within(rows[2]).getByRole("link")).toHaveAttribute("href", "/admin/kho?tab=ton-kho&card=b&material=b");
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

it("lists goods only and leaves materials never really counted out of the money", async () => {
  // Xi măng was only topped up and Gạch đặc only had its sample quantity set: neither is a count.
  mocks.lines = [
    { stock_count_id: "sc1", material_id: "a", reason: null },
    { stock_count_id: "sc1", material_id: "b", reason: "Bù tồn trước khi giao theo sổ bán hàng" },
    { stock_count_id: "sc1", material_id: "c", reason: "Kiểm kho theo lệnh Owner 15/11/2026: đặt tồn 1000 đơn vị gốc" },
  ];
  render(await SimpleStockPage({ searchParams: Promise.resolve({}) }));
  expect(mocks.filters).toContain("materials.item_kind=GOODS");
  // Only Cát đen (counted, 0 đ in stock) adds to the money; the 500 triệu of the service is not there.
  expect(screen.getByText("Tiền hàng tồn").parentElement!.querySelector("strong")!.textContent).toMatch(/^0\D/);
  expect(screen.getByText("chỉ tính hàng đã đếm · 2 mặt hàng chưa đếm")).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "Đếm kho" })).toHaveLength(1);
  expect(screen.getByRole("link", { name: "Chưa đếm 2" })).toHaveAttribute("href", "/admin/kho?loc=chua-dem");
  expect(within(document.querySelector(".simple-stock-list") as HTMLElement).getAllByText("Chưa đếm", { selector: ".simple-stock-uncounted" })).toHaveLength(2);
  // Màn rộng (Owner 20/12): the same goods as a compact table, the whole row opens the stock card.
  const table = within(document.querySelector(".stock-table") as HTMLElement);
  expect(table.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Tên hàng", "Còn bán được", "Đơn vị", "Trạng thái"]);
  expect(table.getAllByRole("row").slice(1).every((row) => row.getAttribute("data-row-href")?.startsWith("/admin/kho?tab=ton-kho&card="))).toBe(true);
});

it("filters the materials never counted", async () => {
  mocks.lines = [{ stock_count_id: "sc1", material_id: "b", reason: null }];
  render(await SimpleStockPage({ searchParams: Promise.resolve({ loc: "chua-dem" }) }));
  expect(screen.getByRole("link", { name: "Chưa đếm 2" })).toHaveAttribute("aria-current", "true");
  expect(screen.getAllByRole("listitem").map((row) => within(row).getByRole("link").textContent)).toEqual([
    expect.stringContaining("Cát đen"), expect.stringContaining("Gạch đặc"),
  ]);
});

// V42 (Owner 17/12/2026): one "Kho" screen with two tabs; the detailed "Tồn kho" is the second.
it("shows the Kho and Tồn kho tabs and opens the detailed stock in the second", async () => {
  render(await SimpleStockPage({ searchParams: Promise.resolve({}) }));
  const tabs = screen.getByRole("navigation", { name: "Màn kho" });
  expect(within(tabs).getByRole("link", { name: "Còn bán được" })).toHaveAttribute("aria-current", "page");
  expect(within(tabs).getByRole("link", { name: "Sổ tồn chi tiết" })).toHaveAttribute("href", "/admin/kho?tab=ton-kho");
  expect(screen.queryByRole("link", { name: "Xem chi tiết" })).not.toBeInTheDocument();
  cleanup();
  render(await SimpleStockPage({ searchParams: Promise.resolve({ tab: "ton-kho" }) }));
  expect(within(screen.getByRole("navigation", { name: "Màn kho" })).getByRole("link", { name: "Sổ tồn chi tiết" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByTestId("inventory-detail")).toBeInTheDocument();
});
