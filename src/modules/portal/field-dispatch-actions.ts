"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  fieldDispatchMessage,
  fieldDispatchNeedsReload,
  nextFreeAt,
  type FieldDispatchCommand,
  type FieldDispatchDeclined,
  type FieldDispatchPair,
  type FieldDispatchResult,
} from "@/modules/portal/field-dispatch";
import { authenticatedPortalClient, PortalRpcError, portalRpc } from "@/modules/portal/server";

const command = z.object({
  kind: z.enum(["DELIVERY", "SERVICE_JOB"]),
  mode: z.enum(["ASSIGN", "REASSIGN"]),
  targetId: z.guid(),
  employeeId: z.guid(),
  vehicleId: z.guid().nullish(),
  chosenStart: z.iso.datetime({ offset: true }).nullish(),
  version: z.number().int().positive(),
  operationId: z.guid(),
}).refine((value) => value.kind === "SERVICE_JOB" || Boolean(value.vehicleId));

const UNKNOWN = "Chưa giao được. Kiểm tra kết nối rồi bấm lại; hệ thống không ghi hai lần.";

/**
 * D85 "Điều phối": the lead worker gives a waiting delivery / service job to a worker, or changes the person before loading.
 * The database checks the permission, the pair, the picked time, the version and who declined; the same choice retried after
 * an unclear outcome carries the same operation id, so it is never recorded twice.
 */
export async function fieldDispatchAction(input: FieldDispatchCommand): Promise<FieldDispatchResult> {
  const parsed = command.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Chọn người (và xe với phiếu giao) rồi bấm lại." };
  const context = await authenticatedPortalClient();
  if (!context) return { ok: false, message: "Phiên đăng nhập đã hết hạn. Đăng nhập lại." };
  const { kind, mode, targetId, employeeId, vehicleId, chosenStart, version, operationId } = parsed.data;
  const name = kind === "DELIVERY"
    ? mode === "ASSIGN" ? "field_assign_delivery" : "field_reassign_delivery"
    : mode === "ASSIGN" ? "field_assign_work_item" : "field_reassign_work_item";
  const args = kind === "DELIVERY"
    ? { target_delivery_id: targetId, target_employee_id: employeeId, target_vehicle_id: vehicleId, chosen_start: chosenStart ?? null,
      expected_version: version, operation_id: operationId }
    : { target_work_item_id: targetId, target_employee_id: employeeId, chosen_start: chosenStart ?? null, expected_version: version, operation_id: operationId };
  try {
    const result = await portalRpc<{ work_item_id?: string; start_at?: string }>(context.supabase, name, args);
    revalidatePath("/work", "layout");
    return { ok: true, workItemId: result?.work_item_id, startAt: result?.start_at };
  } catch (error) {
    if (!(error instanceof PortalRpcError)) return { ok: false, unknown: true, message: UNKNOWN };
    const reload = fieldDispatchNeedsReload(error.rawMessage);
    if (reload) revalidatePath("/work", "layout");
    return { ok: false, message: fieldDispatchMessage(error.rawMessage, error.hint, new Date().toISOString()), reload,
      nextFreeAt: nextFreeAt(error.hint) };
  }
}

export type FieldDispatchOptions = { ok: true; pairs?: FieldDispatchPair[]; declined?: FieldDispatchDeclined[]; candidates?: { employee_id: string; start_at: string }[] }
  | { ok: false; message: string };

/** "Đổi người": who could take one of today's jobs instead, and when (loaded when the sheet opens). */
export async function fieldDispatchOptionsAction(kind: "DELIVERY" | "SERVICE_JOB", targetId: string): Promise<FieldDispatchOptions> {
  const parsed = z.object({ kind: z.enum(["DELIVERY", "SERVICE_JOB"]), targetId: z.guid() }).safeParse({ kind, targetId });
  if (!parsed.success) return { ok: false, message: "Không mở được việc này. Tải lại trang." };
  const context = await authenticatedPortalClient();
  if (!context) return { ok: false, message: "Phiên đăng nhập đã hết hạn. Đăng nhập lại." };
  try {
    const options = await portalRpc<{ pairs?: FieldDispatchPair[]; declined?: FieldDispatchDeclined[]; candidates?: { employee_id: string; start_at: string }[] }>(
      context.supabase, "field_dispatch_options", { target_kind: parsed.data.kind, target_id: parsed.data.targetId });
    return { ok: true, ...options };
  } catch (error) {
    return { ok: false, message: error instanceof PortalRpcError && error.code === "42501" ? "Tài khoản này không còn quyền điều phối ở chi nhánh này."
      : "Chưa tải được danh sách thợ. Kiểm tra kết nối rồi mở lại." };
  }
}

const splitInput = z.object({ deliveryId: z.guid(), trips: z.number().int().min(2).max(20), version: z.number().int().positive(), operationId: z.guid() });
export type FieldSplitResult = { ok: true; numbers: string[] } | { ok: false; message: string; unknown?: boolean; reload?: boolean };

function splitMessage(raw: string | undefined) {
  if (raw?.includes("delivery_split_version_conflict")) return "Phiếu vừa thay đổi (có người nhận hoặc đã tách). Tải lại rồi tách lại.";
  if (raw?.includes("delivery_split_parts_invalid")) return "Số chuyến từ 2 đến 20.";
  if (raw?.includes("delivery_split_part_empty")) return "Có chuyến chưa có hàng (chuyến 1 giữ phần còn lại cũng phải còn hàng). Điền hàng cho chuyến đó hoặc giảm số chuyến.";
  if (raw?.includes("delivery_split_quantity_mismatch")) return "Tổng hàng chia cho các chuyến vượt số lượng của phiếu. Giảm số lượng rồi tách lại.";
  if (raw?.includes("delivery_split_quantity_invalid")) return "Số lượng chỉ gồm chữ số, tối đa 6 chữ số sau dấu phẩy.";
  if (raw?.includes("delivery_split_line_not_on_delivery")) return "Có dòng hàng không còn trên phiếu. Tải lại rồi tách lại.";
  if (raw?.includes("delivery_split_already_loaded") || raw?.includes("delivery_split_after_work_started")) return "Phiếu đã lấy hàng hoặc đã bắt đầu, không tách được nữa.";
  if (raw?.includes("delivery_reservation_state_conflict")) return "Hàng giữ chỗ trong kho không khớp với phiếu. Báo văn phòng kiểm tra kho.";
  return "Chưa tách được phiếu. Tải lại trang rồi thử lại, hoặc báo văn phòng.";
}

/** D104 "Tách chuyến": the lead worker shares a waiting delivery evenly into N trips to give to different people. Same operation id = same result. */
export async function fieldSplitDeliveryAction(input: { deliveryId: string; trips: number; version: number; operationId: string }): Promise<FieldSplitResult> {
  const parsed = splitInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Nhập số chuyến từ 2 đến 20." };
  const context = await authenticatedPortalClient();
  if (!context) return { ok: false, message: "Phiên đăng nhập đã hết hạn. Đăng nhập lại." };
  try {
    const result = await portalRpc<{ deliveries?: { number: string }[] }>(context.supabase, "field_split_delivery", {
      target_delivery_id: parsed.data.deliveryId, trips: parsed.data.trips, expected_version: parsed.data.version, operation_id: parsed.data.operationId });
    revalidatePath("/work", "layout");
    return { ok: true, numbers: (result?.deliveries ?? []).map((item) => item.number) };
  } catch (error) {
    if (!(error instanceof PortalRpcError)) return { ok: false, unknown: true, message: UNKNOWN };
    const reload = Boolean(error.rawMessage?.includes("delivery_split_version_conflict") || error.rawMessage?.includes("delivery_split_already_loaded"));
    if (reload) revalidatePath("/work", "layout");
    return { ok: false, message: splitMessage(error.rawMessage), reload };
  }
}

const takesInput = z.object({
  deliveryId: z.guid(), version: z.number().int().positive(), operationId: z.guid(),
  /** Chuyến 2..n: hàng từng dòng theo đơn vị bán; chuyến 1 giữ phần còn lại. */
  takes: z.array(z.array(z.object({ delivery_line_id: z.guid(), quantity: z.string().regex(/^\d{1,12}(\.\d{1,6})?$/) })).max(50)).min(1).max(19),
});

/** D106 "Tách chuyến" tự điền: thợ chính ghi hàng cho từng chuyến; chuyến 1 giữ phần còn lại. Same operation id = same result. */
export async function fieldSplitDeliveryLinesAction(input: z.input<typeof takesInput>): Promise<FieldSplitResult> {
  const parsed = takesInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Số lượng chưa đúng. Chỉ nhập chữ số, tối đa 6 chữ số sau dấu phẩy; từ 2 đến 20 chuyến." };
  const context = await authenticatedPortalClient();
  if (!context) return { ok: false, message: "Phiên đăng nhập đã hết hạn. Đăng nhập lại." };
  try {
    const result = await portalRpc<{ deliveries?: { number: string }[] }>(context.supabase, "field_split_delivery_lines", {
      target_delivery_id: parsed.data.deliveryId, takes: parsed.data.takes, expected_version: parsed.data.version, operation_id: parsed.data.operationId });
    revalidatePath("/work", "layout");
    return { ok: true, numbers: (result?.deliveries ?? []).map((item) => item.number) };
  } catch (error) {
    if (!(error instanceof PortalRpcError)) return { ok: false, unknown: true, message: UNKNOWN };
    const reload = Boolean(error.rawMessage?.includes("delivery_split_version_conflict") || error.rawMessage?.includes("delivery_split_already_loaded"));
    if (reload) revalidatePath("/work", "layout");
    return { ok: false, message: splitMessage(error.rawMessage), reload };
  }
}
