import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { listAssignmentEmployees } from "./assignment-options";

function fixture(data: unknown[], error: unknown = null) {
  const builder = { select: vi.fn(), eq: vi.fn(), then: (resolve: (value: unknown) => unknown) => resolve({ data, error }) };
  builder.select.mockReturnValue(builder);
  builder.eq.mockReturnValue(builder);
  const from = vi.fn(() => builder);
  return { client: { from } as unknown as Pick<SupabaseClient, "from">, from, builder };
}
const worker = { id: "worker-id", display_name: "Trường", active: true };
const owner = { id: "owner-id", display_name: "Chủ", active: true };

describe("delivery assignment employee options", () => {
  it("reads memberships with their role codes, filtered to the trusted branch and active people and roles", async () => {
    const f = fixture([{ employees: worker, roles: { code: "builtin_worker" } }]);
    expect((await listAssignmentEmployees(f.client, "trusted-branch")).data).toEqual([{ id: "worker-id", display_name: "Trường" }]);
    expect(f.from).toHaveBeenCalledWith("employee_branch_access");
    expect(f.builder.select).toHaveBeenCalledWith("employees!inner(id, display_name, active), roles!inner(code, active)");
    expect(f.builder.eq.mock.calls).toEqual([["branch_id", "trusted-branch"], ["active", true], ["employees.active", true], ["roles.active", true]]);
  });
  it("keeps workers, drivers and warehouse staff, and leaves out the owner, accountant and manager", async () => {
    const f = fixture([
      { employees: worker, roles: { code: "builtin_worker" } },
      { employees: { id: "kho", display_name: "An", active: true }, roles: { code: "builtin_warehouse" } },
      { employees: owner, roles: { code: "owner" } },
      { employees: { id: "kt", display_name: "Kế toán", active: true }, roles: { code: "builtin_accountant" } },
      { employees: { id: "sales", display_name: "Bán hàng", active: true }, roles: { code: "builtin_sales" } },
      // A worker who is also a manager is office staff.
      { employees: { id: "both", display_name: "Lâm", active: true }, roles: { code: "builtin_worker" } },
      { employees: { id: "both", display_name: "Lâm", active: true }, roles: { code: "builtin_manager" } },
    ]);
    expect((await listAssignmentEmployees(f.client, "branch")).data).toEqual([{ id: "kho", display_name: "An" }, { id: "worker-id", display_name: "Trường" }]);
  });
  it("deduplicates memberships by employee", async () => {
    const f = fixture([{ employees: worker, roles: { code: "builtin_worker" } }, { employees: [worker], roles: [{ code: "builtin_driver" }] }]);
    expect((await listAssignmentEmployees(f.client, "branch")).data).toHaveLength(1);
  });
  it("does not hide a reader error behind an empty roster", async () => {
    await expect(listAssignmentEmployees(fixture([], { code: "42501" }).client, "branch")).rejects.toMatchObject({ code: "DEPENDENCY_UNAVAILABLE", status: 503 });
  });
  it("fails closed for an unexpected relation payload", async () => {
    await expect(listAssignmentEmployees(fixture([{ employees: null, roles: { code: "builtin_worker" } }]).client, "branch")).rejects.toMatchObject({ code: "DEPENDENCY_UNAVAILABLE", status: 503 });
  });
});
