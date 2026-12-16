"use server";

import { z } from "zod";
import { requireInternalAccess } from "@/lib/access/context";
import { createServerSupabase } from "@/lib/supabase/server";

export type LastOrder = { orderNumber: string; orderedAt: string | null; siteId: string; lines: { materialId: string; uomId: string; quantity: string }[] };

function trimQuantity(value: string) {
  return value.includes(".") ? value.replace(/0+$/, "").replace(/\.$/, "") : value;
}

/**
 * "Lặp đơn trước" (giao diện gọn): the customer's latest confirmed order in the active branch, for prefilling a new order.
 * Only what was bought and how much — prices are worked out again for today. `null` when there is none or it cannot be read.
 */
export async function loadLastOrderAction(customerId: string): Promise<LastOrder | null> {
  const access = await requireInternalAccess();
  if (!access.permissions.has("orders.create") || !z.guid().safeParse(customerId).success) return null;
  const supabase = await createServerSupabase();
  const { data: order, error } = await supabase.from("sales_orders").select("id, order_number, site_id, confirmed_at, created_at")
    .eq("branch_id", access.branchId).eq("customer_id", customerId).in("commercial_state", ["CONFIRMED", "CLOSED"])
    .order("confirmed_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
  if (error || !order) return null;
  const { data: lines, error: linesError } = await supabase.from("sales_order_lines").select("material_id, ordered_uom_id, quantity::text")
    .eq("sales_order_id", order.id).order("line_number").limit(50);
  if (linesError || !lines?.length) return null;
  const rows = lines as unknown as { material_id: string; ordered_uom_id: string; quantity: string }[];
  return { orderNumber: order.order_number, orderedAt: order.confirmed_at ?? order.created_at ?? null, siteId: order.site_id,
    lines: rows.map((line) => ({ materialId: line.material_id, uomId: line.ordered_uom_id, quantity: trimQuantity(line.quantity) })) };
}

/**
 * The site of the customer's most recent order in the active branch (any order not cancelled), so a new order starts on
 * the site used last time. `null` when there is none or it cannot be read.
 */
export async function loadLastOrderSiteAction(customerId: string): Promise<string | null> {
  const access = await requireInternalAccess();
  if (!access.permissions.has("orders.create") || !z.guid().safeParse(customerId).success) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("sales_orders").select("site_id")
    .eq("branch_id", access.branchId).eq("customer_id", customerId).neq("commercial_state", "CANCELLED")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  return error || !data ? null : data.site_id;
}
