import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/core/errors";
import { listFieldStaff } from "@/modules/workforce/field-staff";

/**
 * Who a delivery can be given to: field staff only — thợ, tài xế, nhân viên kho (Owner 16/12/2026). The business owner,
 * the accountant and managers are left out even though their roles can do everything.
 */
export async function listAssignmentEmployees(client: Pick<SupabaseClient, "from">, branchId: string) {
  const { data, error } = await listFieldStaff(client, branchId);
  if (error || !data) throw new AppError({ code: "DEPENDENCY_UNAVAILABLE", message: "Không tải được nhân viên có thể phân giao.", status: 503 });
  return { data, error: null };
}
