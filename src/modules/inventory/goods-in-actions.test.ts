import { beforeEach, expect, it, vi } from "vitest";

type Count = { state: string; version: number };
type Line = { material_id: string; expected_base_quantity: string; counted_base_quantity: string };
const m = vi.hoisted(() => ({
  rpc: vi.fn(), access: vi.fn(),
  count: { state: "OPEN", version: 1 } as Count, lines: [] as Line[], stock: [] as { material_id: string; on_hand_base_quantity: string }[],
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    rpc: m.rpc,
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      const result = () => table === "stock_count_read" ? { data: { ...m.count }, error: null }
        : table === "stock_count_line_read" ? { data: m.lines.map((row) => ({ ...row })), error: null } : { data: m.stock, error: null };
      chain.select = () => chain;
      chain.eq = () => chain;
      chain.in = () => chain;
      chain.limit = async () => result();
      chain.maybeSingle = async () => result();
      chain.then = (resolve: (value: unknown) => unknown) => resolve(result());
      return chain;
    },
  })),
}));

import { receiveGoodsAction } from "./goods-in-actions";

const ids = { op: "11111111-1111-4111-8111-111111111111", warehouse: "22222222-2222-4222-8222-222222222222", sand: "33333333-3333-4333-8333-333333333333", count: "44444444-4444-4444-8444-444444444444" };
const input = { operationId: ids.op, cutoffAt: "2026-12-14T03:00:00.000Z", warehouseId: ids.warehouse, note: "xe anh Hùng", lines: [{ materialId: ids.sand, quantity: "5", unitCost: "300000" }] };

beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({ branchId: "b", permissions: new Set(["inventory.count", "inventory.adjust"]) });
  m.count = { state: "OPEN", version: 1 };
  m.lines = [];
  m.stock = [{ material_id: ids.sand, on_hand_base_quantity: "12" }];
  m.rpc.mockImplementation(async (name: string, args: { count_lines?: { material_id: string; counted_base_quantity: string }[] }) => {
    if (name === "open_stock_count") return { data: ids.count, error: null };
    if (name === "record_stock_count_lines_batch") {
      m.lines = args.count_lines!.map((line) => ({ material_id: line.material_id, expected_base_quantity: "12", counted_base_quantity: line.counted_base_quantity }));
      m.count = { state: "OPEN", version: m.count.version + args.count_lines!.length };
      return { data: { version: m.count.version }, error: null };
    }
    if (name === "approve_stock_count") { m.count = { state: "APPROVED", version: m.count.version + 1 }; return { data: ids.count, error: null }; }
    return { data: null, error: null };
  });
});

it("adds what came in on top of the book and approves at once, with no supplier debt", async () => {
  expect(await receiveGoodsAction(input)).toMatchObject({ status: "SUCCESS" });
  const names = m.rpc.mock.calls.map((call) => call[0]);
  expect(names).toEqual(["open_stock_count", "record_stock_count_lines_batch", "approve_stock_count"]);
  expect(m.rpc.mock.calls[1][1]).toMatchObject({ target_stock_count_id: ids.count, expected_count_version: 1,
    count_lines: [{ material_id: ids.sand, counted_base_quantity: "17", adjustment_unit_cost_vnd: "300000", reason: "Hàng về: xe anh Hùng" }] });
  expect(m.rpc.mock.calls[2][1]).toMatchObject({ expected_count_version: 2 });
  expect(names).not.toContain("receive_purchase_order");
});

it("corrects the count from the recorded book when stock moved in between", async () => {
  m.rpc.mockImplementation(async (name: string, args: { count_lines?: { material_id: string; counted_base_quantity: string }[] }) => {
    if (name === "open_stock_count") return { data: ids.count, error: null };
    if (name === "record_stock_count_lines_batch") {
      // The book at the cutoff was 10, not the 12 read a moment later.
      m.lines = args.count_lines!.map((line) => ({ material_id: line.material_id, expected_base_quantity: "10", counted_base_quantity: line.counted_base_quantity }));
      m.count = { state: "OPEN", version: m.count.version + 1 };
      return { data: { version: m.count.version }, error: null };
    }
    return { data: ids.count, error: null };
  });
  expect(await receiveGoodsAction(input)).toMatchObject({ status: "SUCCESS" });
  const batches = m.rpc.mock.calls.filter((call) => call[0] === "record_stock_count_lines_batch");
  expect(batches.map((call) => call[1].count_lines[0].counted_base_quantity)).toEqual(["17", "15"]);
  expect(batches[0][1].operation_id).not.toBe(batches[1][1].operation_id);
});

it("reports success on a retry after the count was already approved", async () => {
  m.count = { state: "APPROVED", version: 3 };
  expect(await receiveGoodsAction(input)).toMatchObject({ status: "SUCCESS" });
  expect(m.rpc).toHaveBeenCalledTimes(1);
});

it("refuses without the right to balance stock, bad quantities and a material twice", async () => {
  m.access.mockResolvedValue({ branchId: "b", permissions: new Set(["inventory.count"]) });
  expect(await receiveGoodsAction(input)).toMatchObject({ status: "FAILED" });
  m.access.mockResolvedValue({ branchId: "b", permissions: new Set(["inventory.count", "inventory.adjust"]) });
  expect(await receiveGoodsAction({ ...input, lines: [{ ...input.lines[0], quantity: "0" }] })).toMatchObject({ status: "FAILED" });
  expect(await receiveGoodsAction({ ...input, lines: [input.lines[0], input.lines[0]] })).toMatchObject({ status: "FAILED" });
  expect(m.rpc).not.toHaveBeenCalled();
});

it("shows a database refusal in Vietnamese and an unclear transport error as unknown", async () => {
  m.rpc.mockImplementation(async (name: string) => name === "open_stock_count" ? { data: ids.count, error: null }
    : { data: null, error: { code: "P0001", message: "adjustment_cost_required" } });
  expect(await receiveGoodsAction({ ...input, lines: [{ ...input.lines[0], unitCost: null }] })).toEqual({ status: "FAILED", message: "Vật tư chưa có giá vốn: nhập giá vốn cho dòng tăng tồn." });
  m.rpc.mockImplementation(async () => ({ data: null, error: { message: "fetch failed" } }));
  expect(await receiveGoodsAction(input)).toMatchObject({ status: "UNKNOWN" });
});
