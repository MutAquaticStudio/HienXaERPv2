import Decimal from "decimal.js";
import type { createServerSupabase } from "@/lib/supabase/server";
import { derivedOperationId } from "./auto-sourcing";

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;

export type AllocationRow = { sales_order_line_id: string; supply_mode: string; warehouse_id: string | null; allocated_base_quantity: string | number };
export type OrderLineRow = { id: string; conversion_numerator: string | number; conversion_denominator: string | number };
export type DeliveryPlan = { warehouseId: string; lines: { salesOrderLineId: string; quantity: string }[] };

/**
 * Giao diện gọn (Owner duyệt 14/12): xác nhận đơn là có phiếu giao. Sau khi tự phân nguồn, phần lấy từ kho của mỗi kho thành
 * một phiếu giao (số lượng theo đơn vị bán). Dòng không đổi được chính xác sang đơn vị bán thì để lập tay, không làm tròn.
 */
export function deliveryPlans(allocations: AllocationRow[], lines: OrderLineRow[]): DeliveryPlan[] {
  const lineById = new Map(lines.map((line) => [line.id, line]));
  const byWarehouse = new Map<string, Map<string, Decimal>>();
  for (const allocation of allocations) {
    if (allocation.supply_mode !== "WAREHOUSE" || !allocation.warehouse_id) continue;
    const line = lineById.get(allocation.sales_order_line_id);
    const base = new Decimal(String(allocation.allocated_base_quantity));
    if (!line || base.lte(0)) continue;
    const sold = base.mul(String(line.conversion_denominator)).div(String(line.conversion_numerator));
    const rounded = sold.toDecimalPlaces(6, Decimal.ROUND_DOWN);
    if (!rounded.eq(sold) || rounded.lte(0)) continue;
    const perLine = byWarehouse.get(allocation.warehouse_id) ?? new Map<string, Decimal>();
    perLine.set(line.id, (perLine.get(line.id) ?? new Decimal(0)).plus(rounded));
    byWarehouse.set(allocation.warehouse_id, perLine);
  }
  return [...byWarehouse.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([warehouseId, perLine]) => ({ warehouseId,
    lines: [...perLine.entries()].slice(0, 50).map(([salesOrderLineId, quantity]) => ({ salesOrderLineId, quantity: quantity.toFixed() })) }));
}

/**
 * Lập phiếu giao cho phần lấy từ kho của một đơn vừa xác nhận. Chỉ chạy khi đơn chưa có phiếu giao; lỗi không hủy việc xác nhận
 * (khung "Hành động tiếp theo" vẫn có "Lập phiếu giao"). Trả về số phiếu đã lập.
 */
export async function autoCreateDeliveries(supabase: Supabase, orderId: string, confirmOperationId: string): Promise<{ created: number; failed: boolean }> {
  try {
    const [{ data: order }, { data: existing }, { data: lines }, { data: allocations }] = await Promise.all([
      supabase.from("sales_orders").select("requested_delivery_at, commercial_state").eq("id", orderId).maybeSingle(),
      supabase.from("deliveries").select("id").eq("sales_order_id", orderId).limit(1),
      supabase.from("sales_order_lines").select("id, conversion_numerator, conversion_denominator").eq("sales_order_id", orderId),
      supabase.from("supply_allocations").select("sales_order_line_id, supply_mode, warehouse_id, allocated_base_quantity, sales_order_lines!inner(sales_order_id)").eq("sales_order_lines.sales_order_id", orderId),
    ]);
    if (!order || order.commercial_state !== "CONFIRMED" || (existing ?? []).length) return { created: 0, failed: false };
    const plans = deliveryPlans((allocations ?? []) as AllocationRow[], (lines ?? []) as OrderLineRow[]);
    const requested = order.requested_delivery_at && Date.parse(order.requested_delivery_at) > Date.now() ? order.requested_delivery_at : null;
    let created = 0, failed = false;
    for (const plan of plans) {
      const { error } = await supabase.rpc("create_delivery_for_order", {
        target_sales_order_id: orderId, target_warehouse_id: plan.warehouseId,
        delivery_lines: plan.lines.map((line) => ({ sales_order_line_id: line.salesOrderLineId, quantity: line.quantity })),
        // A retry of the same confirmation sends the same time, so the command replays instead of making a second delivery.
        scheduled_at: requested ?? new Date(Math.floor(Date.now() / 60_000) * 60_000).toISOString(), assignment: null,
        operation_id: derivedOperationId(confirmOperationId, `auto-delivery:${plan.warehouseId}`),
      });
      if (error) failed = true; else created += 1;
    }
    return { created, failed };
  } catch {
    return { created: 0, failed: true };
  }
}
