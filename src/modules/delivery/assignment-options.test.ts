import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { listAssignmentEmployees } from "./assignment-options";

function fixture(data: unknown[], error: unknown = null, owners: unknown[] = []) {
  const calls: unknown[][] = [];
  const make = () => {
    let permission = "";
    const builder = { select: vi.fn(), eq: vi.fn((...args: unknown[]) => { calls.push(args); if (args[0] === "roles.role_permissions.permission_code") permission = String(args[1]); return builder; }),
      then: (resolve: (value: unknown) => unknown) => resolve(permission === "roles.manage" ? { data: owners, error: null } : { data, error }) };
    builder.select.mockReturnValue(builder);
    return builder;
  };
  const builders: ReturnType<typeof make>[] = [];
  const from = vi.fn(() => { const builder = make(); builders.push(builder); return builder; });
  return { client: { from } as unknown as Pick<SupabaseClient, "from">, from, builders, calls };
}

describe("delivery assignment employee options", () => {
  it("uses employee membership FKs and explicit trusted branch/active filters", async () => {
    const f = fixture([{ employees: { id: "worker-id", display_name: "Worker" } }]);
    expect((await listAssignmentEmployees(f.client, "trusted-branch")).data).toEqual([{ id: "worker-id", display_name: "Worker" }]);
    expect(f.from).toHaveBeenCalledWith("employee_branch_access");
    expect(f.builders[0].select).toHaveBeenCalledWith("employees!inner(id, display_name), roles!inner(active, role_permissions!inner(permission_code))");
    expect(f.builders[0].eq.mock.calls).toEqual([["branch_id", "trusted-branch"], ["active", true], ["employees.active", true], ["roles.active", true], ["roles.role_permissions.permission_code", "work.claim"]]);
  });
  it("leaves the business owner out of the drivers and workers", async () => {
    const f = fixture([{ employees: { id: "worker-id", display_name: "Trường" } }, { employees: { id: "owner-id", display_name: "Chủ" } }], null,
      [{ employees: { id: "owner-id", display_name: "Chủ" } }]);
    expect((await listAssignmentEmployees(f.client, "branch")).data).toEqual([{ id: "worker-id", display_name: "Trường" }]);
    expect(f.calls).toContainEqual(["roles.role_permissions.permission_code", "roles.manage"]);
  });
  it("deduplicates active role memberships by actual employee identity", async () => {
    const f = fixture([{ employees: { id: "worker-id", display_name: "Worker" } }, { employees: [{ id: "worker-id", display_name: "Worker" }] }]);
    expect((await listAssignmentEmployees(f.client, "branch")).data).toHaveLength(1);
  });
  it("does not hide a reader error behind an empty roster", async () => {
    await expect(listAssignmentEmployees(fixture([], { code: "42501" }).client, "branch")).rejects.toMatchObject({ code: "DEPENDENCY_UNAVAILABLE", status: 503 });
  });
  it("fails closed for an unexpected relation payload", async () => {
    await expect(listAssignmentEmployees(fixture([{ employees: null }]).client, "branch")).rejects.toMatchObject({ code: "DEPENDENCY_UNAVAILABLE", status: 503 });
  });
});
