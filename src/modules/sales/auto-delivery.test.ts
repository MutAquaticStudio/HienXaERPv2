import { describe, expect, it, vi } from "vitest";
import { autoCreateDeliveries, deliveryPlans } from "./auto-delivery";
import { derivedOperationId } from "./auto-sourcing";

const lines = [
  { id: "l1", conversion_numerator: "1", conversion_denominator: "1" },
  { id: "l2", conversion_numerator: "50", conversion_denominator: "1" },
  { id: "l3", conversion_numerator: "3", conversion_denominator: "1" },
];

describe("deliveryPlans", () => {
  it("groups warehouse allocations per warehouse and converts to the sold unit", () => {
    expect(deliveryPlans([
      { sales_order_line_id: "l1", supply_mode: "WAREHOUSE", warehouse_id: "w2", allocated_base_quantity: "4" },
      { sales_order_line_id: "l2", supply_mode: "WAREHOUSE", warehouse_id: "w1", allocated_base_quantity: "100" },
      { sales_order_line_id: "l1", supply_mode: "WAREHOUSE", warehouse_id: "w2", allocated_base_quantity: 1.5 },
      { sales_order_line_id: "l1", supply_mode: "SUPPLIER_DIRECT", warehouse_id: null, allocated_base_quantity: "9" },
    ], lines)).toEqual([
      { warehouseId: "w1", lines: [{ salesOrderLineId: "l2", quantity: "2" }] },
      { warehouseId: "w2", lines: [{ salesOrderLineId: "l1", quantity: "5.5" }] },
    ]);
  });

  it("leaves lines that do not convert exactly for manual delivery", () => {
    expect(deliveryPlans([
      { sales_order_line_id: "l3", supply_mode: "WAREHOUSE", warehouse_id: "w1", allocated_base_quantity: "1" },
      { sales_order_line_id: "missing", supply_mode: "WAREHOUSE", warehouse_id: "w1", allocated_base_quantity: "1" },
      { sales_order_line_id: "l1", supply_mode: "WAREHOUSE", warehouse_id: "w1", allocated_base_quantity: "0" },
    ], lines)).toEqual([]);
  });
});

function client(tables: Record<string, unknown>, rpcError: unknown = null) {
  const rpc = vi.fn(async () => ({ data: "d1", error: rpcError }));
  const from = (table: string) => {
    const result = { data: tables[table] ?? null, error: null };
    const query: Record<string, unknown> = {};
    for (const name of ["select", "eq", "limit"]) query[name] = () => query;
    query.maybeSingle = async () => result;
    query.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
    return query;
  };
  return { rpc, supabase: { from, rpc } as never };
}

const order = { requested_delivery_at: null, commercial_state: "CONFIRMED" };
const allocations = [{ sales_order_line_id: "l1", supply_mode: "WAREHOUSE", warehouse_id: "w1", allocated_base_quantity: "3" }];

describe("autoCreateDeliveries", () => {
  it("creates one delivery per warehouse with a derived operation id", async () => {
    const { rpc, supabase } = client({ sales_orders: order, deliveries: [], sales_order_lines: lines, supply_allocations: allocations });
    await expect(autoCreateDeliveries(supabase, "o1", "op-1")).resolves.toEqual({ created: 1, failed: false });
    expect(rpc).toHaveBeenCalledWith("create_delivery_for_order", expect.objectContaining({
      target_sales_order_id: "o1", target_warehouse_id: "w1", assignment: null,
      delivery_lines: [{ sales_order_line_id: "l1", quantity: "3" }],
      operation_id: derivedOperationId("op-1", "auto-delivery:w1"),
    }));
  });

  it("skips orders that already have a delivery or are not confirmed", async () => {
    const existing = client({ sales_orders: order, deliveries: [{ id: "d0" }], sales_order_lines: lines, supply_allocations: allocations });
    await expect(autoCreateDeliveries(existing.supabase, "o1", "op-1")).resolves.toEqual({ created: 0, failed: false });
    const draft = client({ sales_orders: { ...order, commercial_state: "DRAFT" }, deliveries: [], sales_order_lines: lines, supply_allocations: allocations });
    await expect(autoCreateDeliveries(draft.supabase, "o1", "op-1")).resolves.toEqual({ created: 0, failed: false });
    expect(existing.rpc).not.toHaveBeenCalled();
    expect(draft.rpc).not.toHaveBeenCalled();
  });

  it("reports a failure without throwing", async () => {
    const { supabase } = client({ sales_orders: order, deliveries: [], sales_order_lines: lines, supply_allocations: allocations }, { message: "denied" });
    await expect(autoCreateDeliveries(supabase, "o1", "op-1")).resolves.toEqual({ created: 0, failed: true });
    await expect(autoCreateDeliveries({ from: () => { throw new Error("x"); } } as never, "o1", "op-1")).resolves.toEqual({ created: 0, failed: true });
  });
});
