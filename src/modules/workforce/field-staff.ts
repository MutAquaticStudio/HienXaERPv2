import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Người làm việc ngoài hiện trường (Owner 16/12/2026): chỉ người có vai trò thợ, tài xế hoặc nhân viên kho. Tài khoản chủ,
 * kế toán, quản lý không nằm trong danh sách dù vai trò của họ làm được mọi việc. Dùng chung cho Nhân công, Giao việc,
 * Chấm công và Phân giao.
 */
export const FIELD_ROLE_CODES = ["builtin_worker", "builtin_driver", "builtin_warehouse"] as const;
export const OFFICE_ROLE_CODES = ["owner", "builtin_accountant", "builtin_manager"] as const;

export type StaffOption = { id: string; display_name: string };
type Person = { id: string; display_name: string; active?: boolean };
type Membership = { employees: Person | Person[] | null; roles: { code: string } | { code: string }[] | null };

const list = <T,>(value: T | T[] | null): T[] => (Array.isArray(value) ? value : value ? [value] : []);

/** Who among the branch's memberships is field staff: a field role and no office role. */
export function fieldStaff(memberships: Membership[]): StaffOption[] {
  const people = new Map<string, { person: Person; field: boolean; office: boolean }>();
  for (const row of memberships) {
    const codes = list(row.roles).map((role) => role.code);
    for (const person of list(row.employees)) {
      if (!person || typeof person.id !== "string" || typeof person.display_name !== "string" || person.active === false) continue;
      const current = people.get(person.id) ?? { person, field: false, office: false };
      current.field ||= codes.some((code) => (FIELD_ROLE_CODES as readonly string[]).includes(code));
      current.office ||= codes.some((code) => (OFFICE_ROLE_CODES as readonly string[]).includes(code));
      people.set(person.id, current);
    }
  }
  return [...people.values()].filter((entry) => entry.field && !entry.office)
    .map((entry) => ({ id: entry.person.id, display_name: entry.person.display_name }))
    .sort((a, b) => a.display_name.localeCompare(b.display_name, "vi"));
}

/** Field staff of a branch (active people, active roles). */
export async function listFieldStaff(client: Pick<SupabaseClient, "from">, branchId: string) {
  const { data, error } = await client.from("employee_branch_access")
    .select("employees!inner(id, display_name, active), roles!inner(code, active)")
    .eq("branch_id", branchId)
    .eq("active", true)
    .eq("employees.active", true)
    .eq("roles.active", true);
  if (error) return { data: null, error };
  const rows = (data ?? []) as unknown as Membership[];
  // Fail closed on a payload that does not look like people (never show a partial roster as if complete).
  if (rows.some((row) => !list(row.employees).length || list(row.employees).some((person) => typeof person?.id !== "string" || typeof person?.display_name !== "string"))) {
    return { data: null, error: { code: "invalid_payload", message: "invalid employee payload" } };
  }
  return { data: fieldStaff(rows), error: null };
}

/**
 * Keeps only field staff, plus anyone in `keep` (e.g. a person who already has attendance records in the range), so a
 * record is never hidden from the timesheet because of the role filter.
 */
export function onlyFieldStaff<T extends { id: string }>(people: T[], staff: StaffOption[], keep: Iterable<string> = []) {
  const allowed = new Set([...staff.map((person) => person.id), ...keep]);
  return people.filter((person) => allowed.has(person.id));
}
