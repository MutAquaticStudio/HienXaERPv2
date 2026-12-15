"use server";

import { z } from "zod";
import { requireInternalAccess } from "@/lib/access/context";
import { createServerSupabase } from "@/lib/supabase/server";
import type { PriceRule } from "@/modules/pricing/resolve-price";
import { bookPrices, type OrderPriceBook } from "./order-price-book";

const input = z.object({ customerId: z.guid(), book: z.string().max(64).nullable() });

/**
 * The prices a new order or quote is worked out from, for the "Bảng giá" picker and for starting a picked material in a unit
 * that has a price. `book` null = the customer's own prices (as the server prices the order); a group code = that group's
 * list then the common list; "" = the common list. Reads only what the order form may already read; nothing is written.
 */
export async function loadOrderPriceBookAction(customerId: string, book: string | null): Promise<OrderPriceBook | null> {
  const access = await requireInternalAccess();
  if (!access.permissions.has("orders.create") && !access.permissions.has("quotation.create")) return null;
  const parsed = input.safeParse({ customerId, book });
  if (!parsed.success) return null;
  const supabase = await createServerSupabase();
  const now = new Date();
  const timestamp = now.toISOString();
  const [customerResult, groupResult, ruleResult, materialResult] = await Promise.all([
    supabase.from("customers").select("tier_code").eq("id", parsed.data.customerId).eq("branch_id", access.branchId).maybeSingle(),
    supabase.from("customer_price_groups").select("code, name").eq("branch_id", access.branchId).eq("active", true).order("name").limit(200),
    supabase.from("pricing_rules").select("id, branch_id, scope_type, customer_id, material_id, material_group_id, customer_tier_code, price_uom_id, unit_price_vnd::text, version, source_type, effective_from, effective_to, active")
      .eq("branch_id", access.branchId).eq("active", true).lte("effective_from", timestamp).or(`effective_to.is.null,effective_to.gt.${timestamp}`).limit(5000),
    supabase.from("materials").select("id, group_id").eq("active", true).eq("sale_enabled", true).limit(5000),
  ]);
  if (customerResult.error || groupResult.error || ruleResult.error || materialResult.error || !customerResult.data) return null;
  const groups = (groupResult.data ?? []) as { code: string; name: string }[];
  const tierCode = (customerResult.data as { tier_code: string | null }).tier_code;
  const customerGroup = tierCode ? groups.find((group) => group.code === tierCode) ?? { code: tierCode, name: tierCode } : null;
  const chosen = parsed.data.book;
  if (chosen && !groups.some((group) => group.code === chosen)) return null;
  const rules: PriceRule[] = ((ruleResult.data ?? []) as Record<string, string | number | boolean | null>[]).map((row) => ({
    id: String(row.id), branchId: String(row.branch_id), scope: row.scope_type as PriceRule["scope"],
    customerId: (row.customer_id as string | null) ?? undefined, materialId: (row.material_id as string | null) ?? undefined,
    materialGroupId: (row.material_group_id as string | null) ?? undefined, customerTierCode: (row.customer_tier_code as string | null) ?? undefined,
    priceUomId: String(row.price_uom_id), unitPriceVnd: String(row.unit_price_vnd), version: Number(row.version),
    sourceType: row.source_type as PriceRule["sourceType"], effectiveFrom: String(row.effective_from),
    effectiveTo: (row.effective_to as string | null) ?? undefined, active: Boolean(row.active),
  }));
  const own = chosen === null;
  const prices = bookPrices({ branchId: access.branchId, customerId: own ? parsed.data.customerId : "", tierCode: own ? tierCode ?? undefined : chosen || undefined,
    at: now, rules, materials: ((materialResult.data ?? []) as { id: string; group_id: string }[]).map((row) => ({ id: row.id, groupId: row.group_id })) });
  return { customerGroup, groups, book: chosen, prices };
}
