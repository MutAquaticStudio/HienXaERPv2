import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/modules/attendance/today-actions", () => ({ TodayLineActions: (props: { line: { state: string } }) => <span data-testid="act">{props.line.state}</span> }));
const person = (id: string, name: string) => ({ id, display_name: name, active: true });
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: (table: string) => {
      let columns = "";
      const chain: Record<string, unknown> = {};
      const result = () => {
        if (table === "employee_branch_access") return { data: [
          { employees: person("a", "An"), roles: { code: "builtin_worker" } },
          { employees: person("b", "Bình"), roles: { code: "builtin_worker" } },
          { employees: person("t", "Trường"), roles: { code: "builtin_worker" } },
          { employees: person("o", "Chủ cửa hàng"), roles: { code: "owner" } },
        ], error: null };
        if (table === "workforce_read") return { data: [{ id: "a", current_work: "PG-12 · Giao cát" }], error: null };
        if (table === "work_shifts") return { data: [{ id: "s1", code: "S", name: "Ca sáng", start_time: "07:00:00", end_time: "11:30:00", break_minutes: 0, active: true }], error: null };
        if (table === "attendance_records" && columns.includes("employees(")) return { data: [{ work_date: "2026-12-09", employees: { display_name: "Đại" } }, { work_date: "2026-12-10", employees: [{ display_name: "Nhật" }] }], error: null, count: 5 };
        if (table === "attendance_records") return { data: [{ employee_id: "a", shift_id: "s1", status: "WORKED", clock_in_at: "2026-12-16T00:05:00Z", clock_out_at: null, late_minutes: 0, note: null }], error: null };
        if (table === "delivery_read") return { data: [
          { id: "d1", delivery_number: "GH-0101", customer_name_snapshot: "Anh Toản", scheduled_at: "2026-12-16T02:00:00Z", execution_state: "ASSIGNED", employee_id: "t" },
          { id: "d2", delivery_number: "GH-0090", customer_name_snapshot: "Chị Hoa", scheduled_at: "2026-12-14T01:00:00Z", execution_state: "ASSIGNED", employee_id: "t" },
          // Delivered earlier: not on today's list.
          { id: "d3", delivery_number: "GH-0080", customer_name_snapshot: "Chị Lan", scheduled_at: "2026-12-13T01:00:00Z", execution_state: "VERIFIED", employee_id: "t" },
        ], error: null };
        if (table === "service_job_read") return { data: [
          { id: "j1", job_number: "DV-0007", customer_name: "Anh Toản", service_type: "Máy xúc", scheduled_start: "2026-12-16T03:00:00Z", execution_state: "SCHEDULED", employee_id: "t" },
        ], error: null };
        return { data: [{ employee_id: "b", shift_id: "s1" }], error: null };
      };
      chain.select = (value: string) => { columns = value; return chain; };
      for (const name of ["eq", "order", "is", "not", "neq", "gte", "lt", "limit", "or"]) chain[name] = () => chain;
      chain.then = (resolve: (value: unknown) => void) => resolve(result());
      return chain;
    },
  })),
}));
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-16T03:30:00Z")); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

const cards = () => [...document.querySelectorAll<HTMLElement>(".today-person")];
const all = ["attendance.read", "attendance.manage", "workforce.read", "delivery.read", "service.read"];

it("hôm nay ai làm: tổng, mỗi người một thẻ, việc đang làm, nút chấm hộ khi có quyền", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(all) });
  const { default: Page } = await import("./page");
  render(await Page());
  expect(mocks.access).toHaveBeenCalledWith("attendance.read");
  const [an, binh] = cards();
  expect(within(an).getByText("An")).toBeInTheDocument();
  expect(within(an).getByText("Đang làm · vào 07:05")).toBeInTheDocument();
  expect(within(an).getByText("Việc: PG-12 · Giao cát")).toBeInTheDocument();
  expect(within(binh).getByText("Chưa vào ca · Ca sáng 07:00 – 11:30")).toBeInTheDocument();
  expect(screen.getAllByTestId("act").map((node) => node.textContent)).toEqual(["working", "waiting", "waiting"]);
  expect(screen.getByText("Đang làm hôm nay")).toBeInTheDocument();
  expect(screen.getByText("Chưa vào ca hôm nay")).toBeInTheDocument();
});

it("lịch gồm phiếu giao và việc được giao; chỉ người không có gì mới ghi Không có lịch; không có tài khoản chủ", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(all) });
  const { default: Page } = await import("./page");
  render(await Page());
  expect(cards().map((card) => card.querySelector("strong")?.textContent)).toEqual(["An", "Bình", "Trường"]);
  const truong = cards()[2];
  expect(within(truong).getByText("Có việc")).toBeInTheDocument();
  expect(within(truong).getByText("Chưa xếp ca hôm nay.")).toBeInTheDocument();
  expect(within(truong).getByText("2 phiếu giao · 1 việc")).toBeInTheDocument();
  expect(within(truong).getByRole("link", { name: /GH-0101/ })).toHaveAttribute("href", "/admin/deliveries/d1");
  expect(within(truong).getByRole("link", { name: /GH-0090/ })).toHaveTextContent("trễ từ 14/12/2026");
  expect(within(truong).getByRole("link", { name: /DV-0007/ })).toHaveAttribute("href", "/admin/service-jobs/j1");
  expect(within(truong).queryByText(/GH-0080/)).toBeNull();
  // Khách trước, mã phiếu nhỏ phía sau; số ở dòng tóm tắt bằng số dòng bên dưới.
  const items = [...truong.querySelectorAll(".today-agenda li a")];
  expect(items).toHaveLength(3);
  expect(items[0].firstElementChild).toHaveTextContent("Chị Hoa");
  expect(items[0].children[1]).toHaveTextContent("GH-0090");
  expect(items[2].firstElementChild).toHaveTextContent("Anh Toản · Máy xúc");
  expect(screen.queryByText("Không có lịch hôm nay.")).toBeNull();
});

it("cảnh báo ca quên ra ca từ hôm trước, đếm như màn Hôm nay, có nút Sửa chấm công", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(all) });
  const { default: Page } = await import("./page");
  render(await Page());
  const block = screen.getByRole("region", { name: "Ca quên ra ca" });
  expect(within(block).getByText("5 ca quên ra ca từ hôm trước")).toBeInTheDocument();
  expect(within(block).getByText("Đại · vào ca ngày 09/12/2026")).toBeInTheDocument();
  expect(within(block).getByText("Nhật · vào ca ngày 10/12/2026")).toBeInTheDocument();
  expect(within(block).getByText("và 3 ca khác")).toBeInTheDocument();
  expect(within(block).getByRole("link", { name: "Sửa chấm công" })).toHaveAttribute("href", "/admin/attendance");
});

it("chỉ được xem thì không có nút chấm hộ", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["attendance.read"]) });
  const { default: Page } = await import("./page");
  render(await Page());
  expect(screen.queryByTestId("act")).toBeNull();
  expect(screen.queryByText(/^Việc:/)).toBeNull();
  expect(screen.getAllByText("Không có lịch hôm nay.")).toHaveLength(1);
});
