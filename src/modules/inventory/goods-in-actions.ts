"use server";

import Decimal from "decimal.js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireInternalPermission } from "@/lib/access/context";
import { isAuthoritativeRejection } from "@/lib/core/command-outcome";
import { isExactEntryQuantity } from "@/lib/core/quantity";
import { createServerSupabase } from "@/lib/supabase/server";
import { derivedOperationId } from "@/modules/sales/auto-sourcing";
import { inventoryCommandMessage } from "./errors";

export type GoodsInResult = { status: "SUCCESS" | "FAILED" | "UNKNOWN"; message: string };

const UNKNOWN = "Chưa xác định được kết quả. Bấm Lưu lại đúng như cũ để kiểm tra; hệ thống không cộng trùng.";
const schema = z.object({
  operationId: z.guid(),
  cutoffAt: z.iso.datetime(),
  warehouseId: z.guid(),
  note: z.string().trim().max(300),
  lines: z.array(z.object({
    materialId: z.guid(),
    quantity: z.string().refine((value) => isExactEntryQuantity(value)),
    unitCost: z.string().refine((value) => isExactEntryQuantity(value)).nullable(),
  })).min(1).max(100),
});

type CountLine = { material_id: string; expected_base_quantity: string; counted_base_quantity: string };

/**
 * "Hàng về" (Kho gọn, Owner 14/12/2026: chỉ cộng kho, không ghi nợ nhà cung cấp). Uses the existing stock count:
 * open a count at the moment of saving, count each material as book + received, then approve, which posts the increase at
 * the typed cost (or the average cost). Each step has its own operation id derived from the form's, so a retry replays.
 */
export async function receiveGoodsAction(input: unknown): Promise<GoodsInResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { status: "FAILED", message: "Kiểm tra lại số lượng và giá nhập (số lớn hơn 0, tối đa 6 chữ số thập phân)." };
  const data = parsed.data;
  if (new Set(data.lines.map((line) => line.materialId)).size !== data.lines.length) return { status: "FAILED", message: "Một mặt hàng có hai dòng. Gộp lại thành một dòng." };
  if (data.lines.some((line) => new Decimal(line.quantity).lte(0) || (line.unitCost !== null && new Decimal(line.unitCost).lte(0)))) {
    return { status: "FAILED", message: "Số lượng và giá nhập phải lớn hơn 0." };
  }
  const access = await requireInternalPermission("inventory.count");
  if (!access.permissions.has("inventory.adjust")) return { status: "FAILED", message: "Bạn chưa có quyền cân bằng kho nên chưa ghi được hàng về." };
  const supabase = await createServerSupabase();
  const reason = data.note ? `Hàng về: ${data.note}` : "Hàng về";
  const added = new Map(data.lines.map((line) => [line.materialId, line]));
  const step = (purpose: string) => derivedOperationId(data.operationId, purpose);
  const failed = (error: { code?: string; message?: string }): GoodsInResult => isAuthoritativeRejection(error.code)
    ? { status: "FAILED", message: inventoryCommandMessage(error.message) } : { status: "UNKNOWN", message: UNKNOWN };
  try {
    const opened = await supabase.rpc("open_stock_count", { target_branch_id: access.branchId, target_warehouse_id: data.warehouseId, cutoff_at: data.cutoffAt, operation_id: step("open") });
    if (opened.error || !opened.data) return failed(opened.error ?? {});
    const countId = String(opened.data);
    const readCount = () => supabase.from("stock_count_read").select("state, version").eq("id", countId).maybeSingle();
    const readLines = () => supabase.from("stock_count_line_read").select("material_id, expected_base_quantity, counted_base_quantity").eq("stock_count_id", countId).limit(500);
    let count = await readCount();
    if (count.error || !count.data) return { status: "UNKNOWN", message: UNKNOWN };
    if (count.data.state === "APPROVED") return { status: "SUCCESS", message: "Đã cộng hàng về vào kho." };
    if (count.data.state !== "OPEN") return { status: "FAILED", message: "Lần ghi này đã bị hủy. Tải lại trang rồi ghi lại." };

    // Count = book at the cutoff + received. The book is read from the recorded line when there is one (exact), else from
    // stock now (the count was opened a moment ago); a line that missed is corrected once from its recorded book.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const [lineResult, stockResult] = await Promise.all([
        readLines(),
        supabase.from("warehouse_inventory_read").select("material_id, on_hand_base_quantity").eq("branch_id", access.branchId).eq("warehouse_id", data.warehouseId).in("material_id", [...added.keys()]),
      ]);
      if (lineResult.error || stockResult.error) return { status: "UNKNOWN", message: UNKNOWN };
      const recorded = new Map(((lineResult.data ?? []) as CountLine[]).map((row) => [row.material_id, row]));
      const stock = new Map(((stockResult.data ?? []) as { material_id: string; on_hand_base_quantity: string }[]).map((row) => [row.material_id, row.on_hand_base_quantity]));
      const lines = data.lines.flatMap((line) => {
        const saved = recorded.get(line.materialId);
        const book = saved ? saved.expected_base_quantity : stock.get(line.materialId) ?? "0";
        const counted = new Decimal(book).plus(line.quantity);
        if (saved && counted.eq(saved.counted_base_quantity)) return [];
        return [{ material_id: line.materialId, counted_base_quantity: counted.toFixed(), adjustment_unit_cost_vnd: line.unitCost, reason }];
      });
      if (!lines.length) break;
      if (attempt === 1 && lines.length && !lines.every((line) => recorded.has(line.material_id))) return { status: "UNKNOWN", message: UNKNOWN };
      const saved = await supabase.rpc("record_stock_count_lines_batch", {
        target_stock_count_id: countId, count_lines: lines, expected_count_version: count.data.version,
        operation_id: step(`lines:${count.data.version}`),
      });
      if (saved.error) return failed(saved.error);
      count = await readCount();
      if (count.error || !count.data) return { status: "UNKNOWN", message: UNKNOWN };
    }
    const approved = await supabase.rpc("approve_stock_count", { target_stock_count_id: countId, expected_count_version: count.data.version, operation_id: step("approve") });
    if (approved.error) return failed(approved.error);
  } catch {
    return { status: "UNKNOWN", message: UNKNOWN };
  }
  revalidatePath("/admin/kho");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/stock-counts");
  return { status: "SUCCESS", message: `Đã cộng ${data.lines.length} mặt hàng vào kho.` };
}
