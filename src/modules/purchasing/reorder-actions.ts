"use server";

import { z } from "zod";
import { requireInternalPermission } from "@/lib/access/context";
import { createServerSupabase } from "@/lib/supabase/server";
import { lastPurchaseLines, type SupplierReorder } from "./reorder";

/**
 * Mua hàng gọn — tạo đơn mua nhanh (15/12/2026): what the chosen supplier was last asked for (the newest purchase order
 * not cancelled, its lines in order) and the goods in that supplier's purchase price book (D61 supplier_materials), so the
 * form can fill "Đặt lại như lần trước" or add a supplier's item in one tap. Only reads; prices still come from the
 * price preview when the order is saved.
 */
export async function supplierReorderAction(supplierId: string): Promise<SupplierReorder> {
  const empty: SupplierReorder = { last: null, items: [] };
  const access = await requireInternalPermission("purchasing.create");
  if (!z.guid().safeParse(supplierId).success) return empty;
  const supabase = await createServerSupabase();
  const [orderResult, itemResult] = await Promise.all([
    supabase.from("purchase_order_read").select("id, purchase_order_number, created_at").eq("branch_id", access.branchId).eq("supplier_id", supplierId)
      .neq("state", "CANCELLED").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1),
    supabase.from("supplier_materials").select("material_id, purchase_uom_id").eq("branch_id", access.branchId).eq("supplier_id", supplierId).eq("active", true).limit(200),
  ]);
  if (orderResult.error || itemResult.error) return empty;
  const order = (orderResult.data ?? [])[0] as { id: string; purchase_order_number: string; created_at: string } | undefined;
  const items = ((itemResult.data ?? []) as { material_id: string; purchase_uom_id: string }[]).map((row) => ({ materialId: row.material_id, uomId: row.purchase_uom_id }));
  if (!order) return { last: null, items };
  const lineResult = await supabase.from("purchase_order_line_read").select("material_id, ordered_uom_id, quantity, line_number").eq("purchase_order_id", order.id).order("line_number").limit(100);
  if (lineResult.error) return { last: null, items };
  return { last: { number: order.purchase_order_number, createdAt: order.created_at,
    lines: lastPurchaseLines((lineResult.data ?? []) as { material_id: string; ordered_uom_id: string; quantity: string }[]) }, items };
}
