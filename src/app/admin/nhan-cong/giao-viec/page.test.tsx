import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/modules/workforce/actions", () => ({ assignWorkItemAction: vi.fn(), publishWorkItemAction: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "order", "is", "not", "limit"]) chain[name] = () => chain;
      chain.then = (resolve: (value: unknown) => void) => resolve(
        // Owner 16/12: the owner account is not field staff and is never offered work.
        table === "employee_branch_access" ? { data: ["a", "b", "c"].map((id) => ({ employees: { id, display_name: id, active: true }, roles: { code: "builtin_worker" } }))
          .concat([{ employees: { id: "o", display_name: "Chủ", active: true }, roles: { code: "owner" } }]), error: null }
        : table === "workforce_read" ? { data: [{ id: "a", display_name: "An", active: true, work_item_id: "w9", current_work: "PG-1 · Giao cát" },
          { id: "b", display_name: "Bình", active: true, work_item_id: null, current_work: null }, { id: "c", display_name: "Cường", active: true, work_item_id: null, current_work: null },
          { id: "o", display_name: "Chủ", active: true, work_item_id: null, current_work: null }], error: null }
        : table === "attendance_records" ? { data: [{ employee_id: "c" }], error: null }
        : table === "delivery_read" ? { data: null, error: null, count: 2 }
        : { data: [
          { id: "j1", job_number: "DV-1", customer_name: "Anh Hòa", site_name: "Nhà 125", service_type: "Bơm bê tông", scheduled_start: "2026-12-16T01:00:00Z", execution_state: "SCHEDULED", work_item_id: null, work_state: null, work_version: null },
          { id: "j2", job_number: "DV-2", customer_name: "Vang", site_name: null, service_type: "Cẩu", scheduled_start: "2026-12-16T02:00:00Z", execution_state: "SCHEDULED", work_item_id: "w2", work_state: "AVAILABLE", work_version: 3 },
          { id: "j3", job_number: "DV-3", customer_name: "X", site_name: null, service_type: "Cẩu", scheduled_start: "2026-12-16T02:00:00Z", execution_state: "SCHEDULED", work_item_id: "w3", work_state: "CLAIMED", work_version: 1 },
        ], error: null });
      return chain;
    },
  })),
}));
afterEach(cleanup);

it("việc chưa có người làm: giao nhanh cho người rảnh (trong ca trước), chuyến giao hàng chỉ đường sang Giao hàng", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["workforce.read", "work.manage", "service.read", "delivery.read"]) });
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({}) }));
  expect(mocks.access).toHaveBeenCalledWith("workforce.read");
  expect(screen.getByRole("link", { name: /2 chuyến giao hàng chưa có người chở/ })).toHaveAttribute("href", "/admin/giao-hang");
  const jobs = within(screen.getByRole("region", { name: /Việc chưa có người làm/ })).getAllByRole("listitem").filter((item) => item.classList.contains("bank-waiting-card"));
  expect(jobs).toHaveLength(2);
  const picks = within(jobs[0]).getAllByRole("button", { name: /^Giao cho/ }).map((button) => button.textContent);
  expect(picks).toEqual(["Giao cho Cường · đang trong ca", "Giao cho Bình"]);
  expect(screen.queryByRole("option", { name: /Chủ/ })).toBeNull();
  expect(within(jobs[0]).getByRole("button", { name: "Để thợ tự nhận trên app" })).toBeInTheDocument();
  expect(within(jobs[1]).queryByRole("button", { name: "Để thợ tự nhận trên app" })).toBeNull();
  expect(within(jobs[1]).getByText(/đang chờ thợ tự nhận/)).toBeInTheDocument();
  const people = within(screen.getByRole("region", { name: "Ai đang làm gì" }));
  expect(people.getByText("PG-1 · Giao cát")).toBeInTheDocument();
});

it("không có quyền giao việc thì chỉ xem", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["workforce.read", "service.read"]) });
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({}) }));
  expect(screen.queryByRole("button", { name: /^Giao cho/ })).toBeNull();
  expect(screen.getAllByText("Cần quyền giao việc do quản lý cấp.")).toHaveLength(2);
});
