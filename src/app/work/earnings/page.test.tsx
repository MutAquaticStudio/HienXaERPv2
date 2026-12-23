import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const tables: Record<string, unknown[]> = {};
const rpcCalls: Array<{ name: string; args: unknown }> = [];
let bookWork: unknown[] = [];
vi.mock("@/lib/access/context", () => ({ requireInternalAccess: async () => ({ employeeId: "e1", branchId: "b1" }) }));
vi.mock("@/modules/portal/actions", () => ({
  getWorkerPortalSnapshot: async () => ({ employee: { display_name: "Tuấn" }, earnings: [
    { id: "1", type: "FIXED_MONTHLY", amount_vnd: "6500000", state: "APPROVED", occurred_at: "2026-10-20T03:00:00Z" },
    { id: "2", type: "PER_TRIP", amount_vnd: "100000", state: "APPROVED", occurred_at: "2026-10-21T03:00:00Z" },
    { id: "3", type: "BONUS", amount_vnd: "150000", state: "DRAFT", occurred_at: "2026-10-22T03:00:00Z" },
    { id: "4", type: "PER_TRIP", amount_vnd: "100000", state: "PAID", occurred_at: "2026-09-10T03:00:00Z" },
  ] }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({
    rpc: async (name: string, args: { target_month: string }) => {
      rpcCalls.push({ name, args });
      return { data: bookWork.filter((row) => (row as { date: string }).date.startsWith(args.target_month.slice(0, 7))), error: null };
    },
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "gte", "lte", "is", "in", "limit"]) chain[name] = () => chain;
      chain.then = (resolve: (value: unknown) => void) => resolve({ data: tables[table] ?? [], error: null });
      return chain;
    },
  }),
}));
import WorkEarningsPage from "./page";

beforeEach(() => {
  bookWork = [];
  rpcCalls.length = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-29T05:00:00Z"));
  tables.attendance_records = [
    { work_date: "2026-10-26", status: "WORKED", clock_in_at: "2026-10-26T01:00:00Z", clock_out_at: "2026-10-26T10:00:00Z", late_minutes: 0, early_minutes: 0, overtime_minutes: 0 },
    { work_date: "2026-10-28", status: "WORKED", clock_in_at: "2026-10-28T01:12:00Z", clock_out_at: "2026-10-28T10:00:00Z", late_minutes: 12, early_minutes: 0, overtime_minutes: 0 },
  ];
  tables.shift_assignments = [{ work_date: "2026-10-26" }, { work_date: "2026-10-28" }, { work_date: "2026-10-29" }, { work_date: "2026-10-30" }];
  tables.payroll_lines = [{ id: "s1", work_days: "26", standard_work_days: "26", base_amount_vnd: "9000000", overtime_amount_vnd: "0", allowance_vnd: "0", bonus_vnd: "0",
    deduction_vnd: "0", manual_bonus_vnd: "0", manual_deduction_vnd: "0", manual_note: null, net_pay_vnd: "10240000", details: [], earning_event_id: "ev1",
    payroll_periods: { name: "Tháng 9/2026", period_start: "2026-09-01", period_end: "2026-09-30" } }];
  tables.earning_event_read = [{ id: "ev1", outstanding_amount_vnd: "0" }];
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

it("shows this month's estimate split like the concept, the week strip and paid payslips", async () => {
  render(await WorkEarningsPage());
  expect(screen.getByRole("heading", { name: "Thu nhập của tôi" })).toBeTruthy();
  expect(screen.getByText("Tháng 10/2026 · tạm tính")).toBeTruthy();
  const card = screen.getByRole("region", { name: "Dự kiến nhận tháng này" });
  expect(within(card).getByText(/6\.750\.000/)).toBeTruthy();
  expect(within(card).getByText("Tiền chuyến · 1")).toBeTruthy();
  expect(within(card).getByText(/150\.000/)).toBeTruthy();
  // App thợ gọn: today and this month, big, first.
  expect(within(card).getByText("Hôm nay").nextElementSibling?.textContent).toMatch(/^0/);
  expect(within(card).getByText("Chưa có chuyến")).toBeTruthy();
  expect(within(card).getByText("Tháng này").nextElementSibling?.textContent).toMatch(/6\.750\.000/);

  expect(screen.getByText("2 / 4 ngày")).toBeTruthy();
  expect(screen.getByText("vào ca trễ 12 phút")).toBeTruthy();
  const days = screen.getAllByRole("listitem").filter((item) => item.hasAttribute("data-tone"));
  expect(days.map((item) => item.getAttribute("data-tone"))).toEqual(["done", "off", "late", "today", "planned", "off", "off"]);

  expect(screen.getByText("Đã chi trả")).toBeTruthy();
  expect(screen.getAllByText(/10\.240\.000/).length).toBeGreaterThan(0);
  // September's trip is not part of this month's day list; today and past week days link to their day.
  expect(within(screen.getByRole("region", { name: "Thu nhập theo ngày" })).getAllByRole("group")).toHaveLength(3);
  expect(screen.getByRole("link", { name: "Xem thu nhập ngày 26/10/2026" }).getAttribute("href")).toBe("?ngay=2026-10-26#day-title");
  expect(screen.queryByRole("link", { name: /30\/10\/2026/ })).toBeNull();
});

it("names the vehicle and the number of trips on a payslip line (D70)", async () => {
  (tables.payroll_lines[0] as { details: unknown[] }).details = [
    { code: "XE-NHO", name: "Tiền chuyến Xe cn nhỏ", kind: "BONUS", method: "PER_TRIP", quantity: 2, amount_vnd: "60000" },
    { code: "XE-OTO", name: "Tiền chuyến Ô tô", kind: "BONUS", method: "PER_TRIP", quantity: 1, amount_vnd: "50000" },
  ];
  render(await WorkEarningsPage());
  expect(screen.getByText("Thưởng: Tiền chuyến Xe cn nhỏ (2 chuyến)")).toBeTruthy();
  expect(screen.getByText("Thưởng: Tiền chuyến Ô tô (1 chuyến)")).toBeTruthy();
});

it("counts today's trips in the big Hôm nay number and names today in the day list", async () => {
  vi.setSystemTime(new Date("2026-10-21T09:00:00Z"));
  render(await WorkEarningsPage());
  const card = screen.getByRole("region", { name: "Dự kiến nhận tháng này" });
  expect(within(card).getByText("Hôm nay").nextElementSibling?.textContent).toMatch(/100\.000/);
  expect(within(card).getByText("1 chuyến")).toBeTruthy();
  expect(within(screen.getByRole("region", { name: "Thu nhập theo ngày" })).getByText("Hôm nay")).toBeTruthy();
});

it("lists earnings day by day and shows a picked day (Owner 03/12)", async () => {
  render(await WorkEarningsPage({ searchParams: Promise.resolve({ ngay: "2026-10-21" }) }));
  const section = screen.getByRole("region", { name: "Thu nhập theo ngày" });
  expect(within(section).getByText(/tạm tính/)).toBeTruthy();
  expect(within(section).getAllByText(/100\.000/).length).toBeGreaterThan(0);
  // three days with earnings this month: 20, 21, 22 Oct (September's is not listed)
  expect(within(section).getAllByRole("group").length).toBe(3);
});

it("shows an empty message for a picked day without earnings and ignores a bad date", async () => {
  const { unmount } = render(await WorkEarningsPage({ searchParams: Promise.resolve({ ngay: "2026-10-25" }) }));
  expect(screen.getByText("Ngày này chưa có khoản thu nhập được ghi nhận.")).toBeTruthy();
  unmount();
  render(await WorkEarningsPage({ searchParams: Promise.resolve({ ngay: "bad" }) }));
  expect(screen.queryByText("Ngày này chưa có khoản thu nhập được ghi nhận.")).toBeNull();
});

it("steps to an earlier month with the previous-month button (Owner 03/12)", async () => {
  render(await WorkEarningsPage());
  expect(screen.getByRole("link", { name: "Tháng trước" }).getAttribute("href")).toBe("?thang=2026-09");
  expect(screen.queryByRole("link", { name: "Tháng sau" })).toBeNull();
  cleanup();
  render(await WorkEarningsPage({ searchParams: Promise.resolve({ thang: "2026-09" }) }));
  expect(screen.getByText("Tháng 9/2026 · tạm tính")).toBeTruthy();
  const card = screen.getByRole("region", { name: "Thu nhập tháng 9/2026" });
  expect(within(card).getAllByText(/100\.000/).length).toBeGreaterThan(0);
  expect(within(card).queryByText("Hôm nay")).toBeNull();
  expect(within(card).getByText("Tháng 9/2026").nextElementSibling?.textContent).toMatch(/100\.000/);
  expect(screen.getByRole("link", { name: "Tháng sau" }).getAttribute("href")).toBe("?");
  expect(within(screen.getByRole("region", { name: "Thu nhập theo ngày" })).getAllByRole("group")).toHaveLength(1);
  cleanup();
  render(await WorkEarningsPage({ searchParams: Promise.resolve({ thang: "2027-01" }) }));
  expect(screen.getByText("Tháng 10/2026 · tạm tính")).toBeTruthy();
});

it("counts công theo bảng công and ghi công day by day before payroll closes (Owner 23/12/2026)", async () => {
  bookWork = [
    { id: "w1", date: "2026-10-27", source: "SO", row: 532, type: "Giao hàng", uom: "Chuyến", quantity: "1", rate_vnd: "30000", amount_vnd: "30000",
      customer: "Yên Con Bà Hiền", item: "Cát đen" },
    { id: "w2", date: "2026-10-27", source: "GHI_CONG", code: "XUC-7", type: "Máy xúc", uom: "Giờ", quantity: "2.5", rate_vnd: "120000", amount_vnd: "300000" },
    { id: "w3", date: "2026-09-30", source: "SO", row: 12, type: "Giao hàng", uom: "Chuyến", quantity: "1", rate_vnd: "0", amount_vnd: "40000" },
  ];
  render(await WorkEarningsPage());
  expect(rpcCalls).toEqual([{ name: "worker_book_work", args: { target_month: "2026-10-01" } }]);
  const card = screen.getByRole("region", { name: "Dự kiến nhận tháng này" });
  expect(within(card).getByText("Công theo bảng công · 2").nextElementSibling?.textContent).toMatch(/330\.000/);
  expect(within(card).getByText("Tháng này").nextElementSibling?.textContent).toMatch(/7\.080\.000/);
  const section = screen.getByRole("region", { name: "Thu nhập theo ngày" });
  expect(within(section).getAllByRole("group")).toHaveLength(4);
  expect(within(section).getByText("2 việc")).toBeTruthy();
  expect(within(section).getByText("Yên Con Bà Hiền")).toBeTruthy();
  expect(within(section).getByText(/Cát đen · 1 Chuyến × 30\.000/)).toBeTruthy();
  expect(within(section).getByText(/2,5 Giờ × 120\.000 ₫ · mã XUC-7/)).toBeTruthy();
});

it("picks any earlier day from a calendar, also in another month (Owner 23/12/2026)", async () => {
  bookWork = [{ id: "w3", date: "2026-09-30", source: "SO", row: 12, type: "Giao hàng", uom: "Chuyến", quantity: "1", rate_vnd: "0", amount_vnd: "40000" }];
  render(await WorkEarningsPage({ searchParams: Promise.resolve({ ngay: "2026-09-30" }) }));
  const picker = screen.getByLabelText("Chọn ngày") as HTMLInputElement;
  expect(picker.type).toBe("date");
  expect(picker.max).toBe("2026-10-29");
  expect(picker.defaultValue).toBe("2026-09-30");
  expect(screen.getByRole("button", { name: "Xem" })).toBeTruthy();
  expect(rpcCalls.map((call) => (call.args as { target_month: string }).target_month)).toEqual(["2026-10-01", "2026-09-01"]);
  expect(screen.getByText("Dòng sổ 12")).toBeTruthy();
  expect(screen.getAllByText(/40\.000/).length).toBeGreaterThan(0);
  cleanup();
  render(await WorkEarningsPage({ searchParams: Promise.resolve({ ngay: "2026-11-02" }) }));
  expect((screen.getByLabelText("Chọn ngày") as HTMLInputElement).defaultValue).toBe("2026-10-29");
});
