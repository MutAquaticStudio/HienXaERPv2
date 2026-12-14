import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

type Filter = { states: string[] };
const mocks = vi.hoisted(() => ({ access: vi.fn(), deliveries: [] as Record<string, unknown>[] }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: (table: string) => {
      const filter: Filter = { states: [] };
      let head = false;
      const chain: Record<string, unknown> = {};
      const result = () => {
        if (table === "delivery_line_read") return { data: [{ delivery_id: "d1", material_name_snapshot: "Xi măng", planned_base_quantity: "50", base_uom_symbol: "bao" }], error: null };
        if (table === "employees") return { data: [{ id: "e1", display_name: "anh Tuấn" }], error: null };
        const rows = mocks.deliveries.filter((row) => filter.states.includes(String(row.execution_state)));
        return head ? { count: rows.length, data: null, error: null } : { data: rows, error: null };
      };
      chain.select = (_: string, options?: { head?: boolean }) => { head = !!options?.head; return chain; };
      chain.eq = (column: string, value: string) => { if (column === "execution_state") filter.states = [value]; return chain; };
      chain.in = (column: string, values: string[]) => { if (column === "execution_state") filter.states = values; return chain; };
      chain.order = () => chain;
      chain.limit = async () => result();
      chain.then = (resolve: (value: unknown) => unknown) => resolve(result());
      return chain;
    },
  })),
}));

import SimpleDeliveriesPage from "./page";

const delivery = (id: string, execution_state: string, extra: Record<string, unknown> = {}) => ({ id, delivery_number: `GH-${id}`, execution_state, result_kind: null,
  customer_name_snapshot: `Khách ${id}`, site_name_snapshot: "Tây Mỗ", scheduled_at: null, employee_id: null, external_carrier_name: null, verified_at: null, ...extra });

afterEach(cleanup);
beforeEach(() => {
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["delivery.read", "delivery.assign", "delivery.verify"]) });
  mocks.deliveries = [delivery("d1", "PLANNED"), delivery("d2", "ASSIGNED", { employee_id: "e1" }), delivery("d3", "DISPATCHED", { employee_id: "e1" }),
    delivery("d4", "RESULT_SUBMITTED", { result_kind: "PARTIAL" }), delivery("d5", "VERIFIED", { result_kind: "FULL" })];
});

it("lists what waits to be delivered, with the goods and who has it", async () => {
  render(await SimpleDeliveriesPage({ searchParams: Promise.resolve({}) }));
  expect(screen.getByRole("link", { name: "Chờ giao 2" })).toHaveAttribute("aria-current", "true");
  expect(screen.getByRole("link", { name: "Đang giao 1" })).toHaveAttribute("href", "/admin/giao-hang?tab=dang");
  const cards = screen.getAllByRole("listitem");
  expect(cards).toHaveLength(2);
  expect(within(cards[0]).getByText("Xi măng 50 bao")).toBeInTheDocument();
  expect(within(cards[0]).getByRole("link", { name: "Giao cho tài xế" })).toHaveAttribute("href", "/admin/dispatch#dispatch-waiting");
  expect(within(cards[1]).getByText("Đã giao cho anh Tuấn — chờ lấy hàng lên xe")).toBeInTheDocument();
});

it("puts the short or damaged reports first in Đã giao, for the office to check", async () => {
  render(await SimpleDeliveriesPage({ searchParams: Promise.resolve({ tab: "da" }) }));
  expect(screen.getByRole("link", { name: "Đã giao · 1 cần kiểm tra" })).toHaveAttribute("aria-current", "true");
  const cards = screen.getAllByRole("listitem");
  expect(within(cards[0]).getByText("Tài xế báo thiếu / hỏng — cần kiểm tra")).toBeInTheDocument();
  expect(within(cards[0]).getByRole("link", { name: "Kiểm tra" })).toHaveAttribute("href", "/admin/deliveries/d4");
  expect(within(cards[1]).getByText("Đã giao, nợ đã tự ghi cho khách")).toBeInTheDocument();
  expect(within(cards[1]).queryByRole("link", { name: "Kiểm tra" })).not.toBeInTheDocument();
});
