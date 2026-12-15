"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireInternalPermission } from "@/lib/access/context";
import { reasonOrDefault } from "@/lib/core/reason";
import { createServerSupabase } from "@/lib/supabase/server";

export type PriceGroupResult = { success: boolean; message: string; outcomeUnknown?: boolean };

const inputSchema = z.object({
  operationId: z.guid(),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,40}$/),
  name: z.string().trim().min(1).max(80),
  active: z.boolean(),
  reason: z.string().trim().max(500).optional(),
});

/** Creates a customer price group, or renames / stops an existing one (save_customer_price_group). */
export async function savePriceGroupAction(input: unknown): Promise<PriceGroupResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return { success: false, message: field === "code" ? "Mã nhóm gồm 2–40 ký tự: chữ không dấu, số, gạch ngang hoặc gạch dưới (vd SI, DAI_LY)."
      : field === "name" ? "Cần tên nhóm (tối đa 80 ký tự)." : "Thông tin nhóm giá chưa hợp lệ." };
  }
  const access = await requireInternalPermission("pricing.manage");
  const supabase = await createServerSupabase();
  try {
    const { error } = await supabase.rpc("save_customer_price_group", {
      target_branch_id: access.branchId, group_code: parsed.data.code, group_name: parsed.data.name, group_active: parsed.data.active,
      change_reason: reasonOrDefault(parsed.data.reason, "Cập nhật nhóm giá"), operation_id: parsed.data.operationId,
    });
    if (error) return { success: false, message: error.code === "42501" ? "Bạn không có quyền quản lý nhóm giá ở chi nhánh này."
      : error.message.includes("operation_payload_conflict") ? "Lần lưu trước chưa rõ kết quả và nội dung đã đổi. Đóng rồi mở lại biểu mẫu."
      : "Không thể lưu nhóm giá. Kiểm tra mã và tên nhóm." };
  } catch {
    return { success: false, outcomeUnknown: true, message: "Chưa xác định được kết quả. Bấm lưu lại đúng thao tác này để kiểm tra; hệ thống không lưu trùng." };
  }
  for (const path of ["/admin/settings/pricing", "/admin/customers", "/admin/customers/manage", "/admin/products/pricing"]) revalidatePath(path);
  return { success: true, message: `Đã lưu nhóm giá ${parsed.data.name}.` };
}

const assignSchema = z.object({
  operationId: z.guid(),
  customerId: z.guid(),
  /** Nhóm mới; null = bỏ khách ra khỏi nhóm (về giá chung). */
  code: z.string().trim().regex(/^[A-Z0-9_-]{2,40}$/).nullable(),
  /** Nhóm khách đang ở lúc người dùng nhìn thấy, để không ghi đè thay đổi của người khác. */
  expectedCode: z.string().trim().max(40).nullable(),
});

/**
 * Gán / bỏ một khách vào nhóm giá ngay trên trang Giá bán (Owner 15/12): khách trong nhóm được tính và thấy giá của
 * nhóm khi đặt trên app khách. Dùng lại save_customer_site_profile (cần customers.manage + pricing.manage); gửi kèm
 * `active` không đổi vì lệnh lưu khách cần ít nhất một trường cơ bản.
 */
export async function assignPriceGroupCustomerAction(input: unknown): Promise<PriceGroupResult> {
  const parsed = assignSchema.safeParse(input);
  if (!parsed.success) return { success: false, message: "Chọn khách cần gán." };
  const access = await requireInternalPermission("pricing.manage");
  if (!access.permissions.has("customers.manage")) return { success: false, message: "Bạn cần quyền sửa khách hàng để gán khách vào bảng giá." };
  const supabase = await createServerSupabase();
  const { customerId, code, expectedCode, operationId } = parsed.data;
  try {
    const { error } = await supabase.rpc("save_customer_site_profile", {
      kind: "customers", target_id: customerId, target_branch_id: access.branchId,
      values_json: { active: true, tier_code: code ?? "" }, expected_json: { active: true, tier_code: expectedCode },
      change_reason: code ? "Gán khách vào bảng giá" : "Bỏ khách khỏi bảng giá", operation_id: operationId,
    });
    if (error) return { success: false, message: error.code === "42501" ? "Bạn không có quyền đổi bảng giá của khách ở chi nhánh này."
      : error.message.includes("stale_record_reload") || error.code === "PT409" ? "Khách này vừa được sửa ở nơi khác. Tải lại trang rồi gán lại."
      : error.message.includes("operation_payload_conflict") ? "Lần lưu trước chưa rõ kết quả và nội dung đã đổi. Tải lại trang rồi thử lại."
      : "Không gán được khách. Khách có thể đã ngừng dùng." };
  } catch {
    return { success: false, outcomeUnknown: true, message: "Chưa rõ đã lưu được chưa. Bấm lại đúng thao tác này để kiểm tra; hệ thống không lưu trùng." };
  }
  for (const path of ["/admin/products/pricing", "/admin/customers", "/admin/settings/pricing", `/admin/customers/${customerId}`]) revalidatePath(path);
  return { success: true, message: code ? "Đã gán khách vào bảng giá." : "Đã bỏ khách khỏi bảng giá." };
}
