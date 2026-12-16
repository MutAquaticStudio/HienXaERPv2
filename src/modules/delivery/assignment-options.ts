import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/lib/core/errors";

type EmployeeOption = { id: string; display_name: string };
type Membership = { employees: EmployeeOption | EmployeeOption[] | null };

const membersWith = (client: Pick<SupabaseClient, "from">, branchId: string, permission: string) => client.from("employee_branch_access")
  .select("employees!inner(id, display_name), roles!inner(active, role_permissions!inner(permission_code))")
  .eq("branch_id", branchId)
  .eq("active", true)
  .eq("employees.active", true)
  .eq("roles.active", true)
  .eq("roles.role_permissions.permission_code", permission);

/**
 * Who a delivery can be given to: people whose role takes work on the worker portal ("Thợ & tài xế"). The business
 * owner (the only one who manages roles) is left out even though the owner's role can do everything (Owner 16/12).
 */
export async function listAssignmentEmployees(client: Pick<SupabaseClient, "from">, branchId: string) {
  const [{ data, error }, owners] = await Promise.all([membersWith(client, branchId, "work.claim"), membersWith(client, branchId, "roles.manage")]);
  if (error || owners.error) throw new AppError({ code: "DEPENDENCY_UNAVAILABLE", message: "Không tải được nhân viên có thể phân giao.", status: 503 });
  const employees = new Map<string, EmployeeOption>();
  for (const row of (data ?? []) as unknown as Membership[]) {
    const related = Array.isArray(row.employees) ? row.employees : [row.employees];
    for (const employee of related) {
      if (!employee || typeof employee.id !== "string" || typeof employee.display_name !== "string") {
        throw new AppError({ code: "DEPENDENCY_UNAVAILABLE", message: "Thông tin nhân viên phân giao không hợp lệ. Vui lòng tải lại.", status: 503 });
      }
      employees.set(employee.id, { id: employee.id, display_name: employee.display_name });
    }
  }
  for (const row of (owners.data ?? []) as unknown as Membership[]) {
    for (const employee of Array.isArray(row.employees) ? row.employees : [row.employees]) if (employee?.id) employees.delete(employee.id);
  }
  return { data: [...employees.values()].sort((a, b) => a.display_name.localeCompare(b.display_name)), error: null };
}
