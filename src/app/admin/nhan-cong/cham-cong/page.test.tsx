import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/modules/attendance/forms", () => ({ AttendanceCellForm: (props: { draft: { day: string } }) => <span data-testid="edit">{props.draft.day}</span> }));
const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "order", "is", "gte", "lte", "limit"]) chain[name] = () => chain;
      chain.then = (resolve: (value: unknown) => void) => resolve(
        table === "workforce_read" ? { data: [{ id: "11111111-1111-4111-8111-111111111111", display_name: "An" }, { id: "22222222-2222-4222-8222-222222222222", display_name: "Bình" }], error: null }
        : table === "attendance_records" ? { data: [{ id: "r1", employee_id: "11111111-1111-4111-8111-111111111111", work_date: day, shift_id: null, status: "WORKED", clock_in_at: `${day}T00:00:00Z`,
          clock_out_at: `${day}T08:00:00Z`, worked_minutes: 480, late_minutes: 10, early_minutes: 0, overtime_minutes: 0, note: null, source: "PORTAL", auto_closed_at: null }], error: null }
        : { data: [], error: null });
      return chain;
    },
  })),
}));
afterEach(cleanup);

it("cả nhóm: mỗi người một thẻ, bấm vào xem từng ngày", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["attendance.read"]) });
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({}) }));
  const [an] = screen.getAllByRole("listitem");
  expect(within(an).getByRole("link")).toHaveAttribute("href", "/admin/nhan-cong/cham-cong?nguoi=11111111-1111-4111-8111-111111111111");
  expect(within(an).getByText("Muộn 1 lần")).toBeInTheDocument();
  expect(an.textContent).toContain("1 ngày · 8 giờ");
});

it("một người: từng ngày tới hôm nay, chấm hộ / sửa khi có quyền", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["attendance.read", "attendance.manage"]) });
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({ nguoi: "11111111-1111-4111-8111-111111111111" }) }));
  expect(screen.getByRole("heading", { name: "An" })).toBeInTheDocument();
  const items = screen.getAllByRole("listitem");
  expect(items).toHaveLength(Number(day.slice(8, 10)));
  expect(within(items[0]).getByText("Sửa")).toBeInTheDocument();
  expect(screen.getAllByTestId("edit")[0].textContent).toBe(day);
});
