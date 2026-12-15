import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/modules/attendance/today-actions", () => ({ TodayLineActions: (props: { line: { state: string } }) => <span data-testid="act">{props.line.state}</span> }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: (table: string) => {
      let columns = "";
      const chain: Record<string, unknown> = {};
      const result = () => {
        if (table === "workforce_read" && columns.includes("current_work")) return { data: [{ id: "a", current_work: "PG-12 · Giao cát" }], error: null };
        if (table === "workforce_read") return { data: [{ id: "a", display_name: "An" }, { id: "b", display_name: "Bình" }], error: null };
        if (table === "work_shifts") return { data: [{ id: "s1", code: "S", name: "Ca sáng", start_time: "07:00:00", end_time: "11:30:00", break_minutes: 0, active: true }], error: null };
        if (table === "attendance_records") return { data: [{ employee_id: "a", shift_id: "s1", status: "WORKED", clock_in_at: "2026-12-15T00:05:00Z", clock_out_at: null, late_minutes: 0, note: null }], error: null };
        return { data: [{ employee_id: "b", shift_id: "s1" }], error: null };
      };
      chain.select = (value: string) => { columns = value; return chain; };
      for (const name of ["eq", "order", "is", "not"]) chain[name] = () => chain;
      chain.then = (resolve: (value: unknown) => void) => resolve(result());
      return chain;
    },
  })),
}));
afterEach(cleanup);

it("hôm nay ai làm: tổng, mỗi người một thẻ, việc đang làm, nút chấm hộ khi có quyền", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["attendance.read", "attendance.manage", "workforce.read"]) });
  const { default: Page } = await import("./page");
  render(await Page());
  expect(mocks.access).toHaveBeenCalledWith("attendance.read");
  const [an, binh] = screen.getAllByRole("listitem");
  expect(within(an).getByText("An")).toBeInTheDocument();
  expect(within(an).getByText("Đang làm · vào 07:05")).toBeInTheDocument();
  expect(within(an).getByText("Việc: PG-12 · Giao cát")).toBeInTheDocument();
  expect(within(binh).getByText("Chưa vào ca · Ca sáng 07:00 – 11:30")).toBeInTheDocument();
  expect(screen.getAllByTestId("act").map((node) => node.textContent)).toEqual(["working", "waiting"]);
});

it("chỉ được xem thì không có nút chấm hộ", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["attendance.read"]) });
  const { default: Page } = await import("./page");
  render(await Page());
  expect(screen.queryByTestId("act")).toBeNull();
  expect(screen.queryByText(/^Việc:/)).toBeNull();
});
