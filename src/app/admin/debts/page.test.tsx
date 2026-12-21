import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), redirect: vi.fn((path: string) => { throw new Error(`REDIRECT ${path}`); }), rows: [] as unknown[] }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/dashboard/home", () => ({ loadMonthReceived: vi.fn(async () => 42_500_000n) }));
vi.mock("@/modules/finance/quick-payment-form", () => ({ QuickPaymentForm: (props: { partyName: string; doneHref?: string }) => <div data-testid="pay-form" data-done={props.doneHref}>Ô thu tiền {props.partyName}</div> }));
vi.mock("@/lib/access/context", () => ({ requireInternalAccess: mocks.access, requireInternalPermission: vi.fn(async () => { throw new Error("FORBIDDEN"); }) }));
vi.mock("@/lib/company/profile", () => ({ loadCompanyProfile: vi.fn(async () => ({ legal_name: "VLXD Hiền Xa" })) }));
vi.mock("@/components/zalo/debt-reminder", () => ({ DebtReminder: ({ text, listText, zaloUrl, children }: { text: string; listText: string | null; zaloUrl: string | null; children: React.ReactNode }) =>
  <div><a href={zaloUrl ?? "#"}>Mở Zalo khách</a><pre data-testid="tin">{text}</pre>{listText && <pre data-testid="tin-don">{listText}</pre>}{children}</div> }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      const result = table === "receivable_read" ? { data: mocks.rows, error: null }
        : table === "customers" ? { data: [{ id: "c1", code: "KH001", phone: "0912345678" }, { id: "c2", code: "KH002", phone: null }], error: null }
        : { data: null, error: null };
      for (const name of ["select", "eq", "gt", "order", "in"]) chain[name] = () => chain;
      chain.limit = async () => result;
      chain.maybeSingle = async () => result;
      chain.then = (resolve: (value: unknown) => unknown) => resolve(result);
      return chain;
    },
  })),
}));

import DebtsPage from "./page";

afterEach(cleanup);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["finance.ar.read", "finance.payment.post"]) });
  mocks.rows = [
    { id: "r0", customer_id: "c1", customer_name: "Anh Hùng", site_name: null, source_label: "Số dư đầu kỳ", source_type: "OPENING_BALANCE", sales_order_id: null, recorded_at: "2026-12-08T01:00:00Z", due_date: "2026-11-01", outstanding_amount_vnd: "2000000", state: "OVERDUE" },
    { id: "r1", customer_id: "c1", customer_name: "Anh Hùng", site_name: "Tây Mỗ", source_label: "DELIVERY", source_type: "DELIVERY_VERIFICATION", sales_order_id: "so1", recorded_at: "2019-12-20T03:00:00Z", due_date: "2020-01-01", outstanding_amount_vnd: "10400000", state: "OVERDUE" },
    { id: "r2", customer_id: "c2", customer_name: "Chị Lan", site_name: null, source_label: "DELIVERY", due_date: "2099-01-01", outstanding_amount_vnd: "8600000", state: "OPEN" },
  ];
});

it("lists one card per customer, overdue first, with Nhắc and Thu tiền", async () => {
  render(await DebtsPage({ searchParams: Promise.resolve({}) }));
  const cards = within(document.querySelector(".debts-list") as HTMLElement).getAllByRole("listitem");
  expect(cards).toHaveLength(2);
  expect(cards[0]).toHaveAttribute("data-row-href", "/admin/customers/c1");
  expect(within(cards[0]).getByRole("link", { name: "Anh Hùng" })).toHaveAttribute("href", "/admin/customers/c1");
  expect(within(cards[0]).getByText(/Quá hạn 12\.400\.000/)).toBeInTheDocument();
  expect(within(cards[0]).getByRole("link", { name: "Mở Zalo khách" })).toHaveAttribute("href", "https://zalo.me/0912345678");
  const tin = within(cards[0]).getByTestId("tin").textContent ?? "";
  expect(tin).toContain("- Nợ cũ đến hết tháng 10/2026: 2.000.000 đ");
  expect(tin).toContain("(1 đơn)");
  expect(tin).toContain("Tổng cộng: 12.400.000 đ");
  expect(within(cards[0]).getByTestId("tin-don").textContent).toContain("20/12/2019 · Tây Mỗ: 10.400.000 đ");
  expect(within(cards[0]).getByRole("link", { name: "Thu tiền" })).toHaveAttribute("href", "/admin/debts/thu-tien?customer=c1");
  expect(within(cards[1]).getByText("Trong hạn")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Quá hạn 1" })).toHaveAttribute("href", "/admin/debts?loc=qua-han");
});

it("filters to overdue customers and by name", async () => {
  render(await DebtsPage({ searchParams: Promise.resolve({ loc: "qua-han" }) }));
  expect(within(document.querySelector(".debts-list") as HTMLElement).getAllByRole("listitem")).toHaveLength(1);
  cleanup();
  render(await DebtsPage({ searchParams: Promise.resolve({ q: "lan" }) }));
  expect(within(document.querySelector(".debts-list") as HTMLElement).getAllByRole("link", { name: "Chị Lan" })).toHaveLength(1);
  expect(screen.getAllByRole("row")).toHaveLength(2);
});

it("hides Thu tiền without the right to record payments, and sends payable-only staff to payables", async () => {
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["finance.ar.read"]) });
  render(await DebtsPage({ searchParams: Promise.resolve({}) }));
  expect(screen.queryByRole("link", { name: "Thu tiền" })).not.toBeInTheDocument();
  cleanup();
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["finance.ap.read"]) });
  await expect(DebtsPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT /admin/payables");
});

it("keeps the payable tab and refuses staff with neither right", async () => {
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["finance.ar.read", "finance.ap.read"]) });
  await expect(DebtsPage({ searchParams: Promise.resolve({ tab: "phai-tra" }) })).rejects.toThrow("REDIRECT /admin/payables");
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["orders.read"]) });
  await expect(DebtsPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("FORBIDDEN");
});

it("wide screen: month total, a sortable compact table, and the picked customer with the reminder preview", async () => {
  render(await DebtsPage({ searchParams: Promise.resolve({ customer: "11111111-1111-4111-8111-111111111111" }) }));
  expect(screen.getByText("Đã thu tháng này").nextSibling).toHaveTextContent("42,5 triệu");
  const rows = screen.getAllByRole("row");
  expect(within(rows[0]).getByRole("link", { name: "Đang nợ" })).toHaveAttribute("href", "/admin/debts?customer=11111111-1111-4111-8111-111111111111&sort=no&dir=desc");
  expect(rows[1]).toHaveTextContent("Anh Hùng");
  expect(rows[1]).toHaveTextContent("12,4 triệu");
  expect(within(rows[2]).getByRole("link", { name: "Chị Lan" })).toHaveAttribute("href", "/admin/debts?customer=c2");
  expect(screen.getByText("Khách này không còn nợ.")).toBeInTheDocument();
});

it("sorting by Đang nợ puts the biggest debt first; a picked customer shows lines, the reminder and the Thu tiền button", async () => {
  mocks.rows = mocks.rows.map((row) => ({ ...(row as object), customer_id: (row as { customer_id: string }).customer_id === "c1" ? "11111111-1111-4111-8111-111111111111" : (row as { customer_id: string }).customer_id }));
  render(await DebtsPage({ searchParams: Promise.resolve({ customer: "11111111-1111-4111-8111-111111111111", sort: "no", dir: "desc" }) }));
  const rows = screen.getAllByRole("row");
  expect(rows[1]).toHaveTextContent("Anh Hùng");
  expect(rows[1]).toHaveAttribute("aria-current", "true");
  expect(within(rows[0]).getByRole("columnheader", { name: /Đang nợ/ })).toHaveAttribute("aria-sort", "descending");
  const detail = screen.getByRole("region", { name: "Khách đang chọn" });
  expect(within(detail).getByRole("link", { name: "Xem tất cả (2)" })).toHaveAttribute("href", "/admin/receivables?customer=11111111-1111-4111-8111-111111111111");
  expect(within(detail).getByTestId("tin")).toHaveTextContent("Tổng cộng: 12.400.000 đ");
  expect(within(detail).getByRole("link", { name: "Thu tiền" })).toHaveAttribute("href", "/admin/debts?customer=11111111-1111-4111-8111-111111111111&sort=no&dir=desc&thu=1");
  cleanup();
  render(await DebtsPage({ searchParams: Promise.resolve({ customer: "11111111-1111-4111-8111-111111111111", thu: "1" }) }));
  const form = within(screen.getByRole("region", { name: "Khách đang chọn" })).getByTestId("pay-form");
  expect(form).toHaveAttribute("data-done", "/admin/debts/thu-tien?customer=11111111-1111-4111-8111-111111111111");
});

it("with nobody picked the right column shows the first customer of the list (Owner 20/12)", async () => {
  render(await DebtsPage({ searchParams: Promise.resolve({}) }));
  const detail = screen.getByRole("region", { name: "Khách đang chọn" });
  expect(within(detail).getByRole("heading", { name: "Anh Hùng" })).toBeInTheDocument();
  expect(within(detail).getByRole("link", { name: "Thu tiền" }).getAttribute("href")).toContain("customer=c1");
  const firstRow = screen.getAllByRole("row")[1];
  expect(firstRow).toHaveAttribute("aria-current", "true");
  expect(firstRow.getAttribute("data-row-href")).toContain("customer=c1");
});

it("the picked customer has one-tap Gọi and Zalo beside the reminder; a customer without a phone gets neither", async () => {
  render(await DebtsPage({ searchParams: Promise.resolve({}) }));
  let detail = screen.getByRole("region", { name: "Khách đang chọn" });
  expect(within(detail).getByRole("link", { name: "Gọi Anh Hùng (0912345678)" })).toHaveAttribute("href", "tel:0912345678");
  expect(within(detail).getByRole("link", { name: "Zalo Anh Hùng (0912345678)" })).toHaveAttribute("href", "https://zalo.me/0912345678");
  cleanup();
  const lan = "22222222-2222-4222-8222-222222222222";
  mocks.rows = mocks.rows.map((row) => (row as { customer_id: string }).customer_id === "c2" ? { ...(row as object), customer_id: lan } : row);
  render(await DebtsPage({ searchParams: Promise.resolve({ customer: lan }) }));
  detail = screen.getByRole("region", { name: "Khách đang chọn" });
  expect(within(detail).getByRole("heading", { name: "Chị Lan" })).toBeInTheDocument();
  expect(within(detail).queryByRole("link", { name: /^Gọi/ })).toBeNull();
  expect(within(detail).queryByRole("link", { name: /^Zalo/ })).toBeNull();
  expect(within(detail).getByText("Chưa có số điện thoại")).toBeInTheDocument();
});
