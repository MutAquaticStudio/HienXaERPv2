import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const C1 = "11111111-1111-4111-8111-111111111111";
const C2 = "22222222-2222-4222-8222-222222222222";
const mocks = vi.hoisted(() => ({ rows: [] as unknown[], received: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: vi.fn(async () => ({ branchId: "b", authUserId: "u", permissions: new Set(["finance.payment.post", "finance.ar.read"]) })) }));
vi.mock("@/lib/company/profile", () => ({ loadCompanyProfile: vi.fn(async () => null) }));
vi.mock("@/modules/dashboard/home", () => ({ loadTodayReceived: mocks.received }));
vi.mock("@/modules/finance/quick-payment-form", () => ({ QuickPaymentForm: (props: { partyName: string; totalVnd: string; doneHref?: string; wideExtras?: boolean }) =>
  <div data-testid="form" data-total={props.totalVnd} data-done={props.doneHref} data-wide={String(!!props.wideExtras)}>Ô thu tiền {props.partyName}</div> }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      const result = table === "receivable_read" ? { data: mocks.rows, error: null }
        : table === "customers" ? { data: { id: C1, display_name: "Anh Hùng", phone: "0912345678" }, error: null }
        : table === "finance_accounts" ? { data: [], error: null } : { data: null, error: null };
      for (const name of ["select", "eq", "gt", "order", "in"]) chain[name] = () => chain;
      chain.limit = async () => result;
      chain.maybeSingle = async () => result;
      return chain;
    },
  })),
}));

import QuickPaymentPage from "./page";

afterEach(cleanup);
beforeEach(() => {
  mocks.received.mockResolvedValue(5_000_000n);
  mocks.rows = [
    { id: "r1", customer_id: C1, customer_name: "Anh Hùng", site_name: "Tây Mỗ", source_label: "DELIVERY", due_date: "2020-01-01", outstanding_amount_vnd: "54100000", state: "OVERDUE" },
    { id: "r2", customer_id: C1, customer_name: "Anh Hùng", site_name: null, source_label: "DELIVERY", due_date: "2099-01-01", outstanding_amount_vnd: "28700000", state: "OPEN" },
    { id: "r3", customer_id: C2, customer_name: "Chị Lan", site_name: null, source_label: "DELIVERY", due_date: "2099-01-01", outstanding_amount_vnd: "90000000", state: "OPEN" },
  ];
});

it("shows the three totals, the filters, and rows that say Nợ … · quá hạn … with the days late", async () => {
  render(await QuickPaymentPage({ searchParams: Promise.resolve({}) }));
  const stats = screen.getByLabelText("Số liệu công nợ");
  expect(within(stats).getByText("Tổng khách đang nợ").nextSibling).toHaveTextContent("172,8 triệu");
  expect(within(stats).getByText("Tổng quá hạn").nextSibling).toHaveTextContent("54,1 triệu");
  expect(within(stats).getByText("Đã thu hôm nay").nextSibling).toHaveTextContent("5 triệu");
  const filters = screen.getByRole("navigation", { name: "Lọc khách nợ" });
  expect(within(filters).getByRole("link", { name: "Quá hạn" })).toHaveAttribute("href", "/admin/debts/thu-tien?loc=qua-han");
  expect(within(filters).getByRole("link", { name: "Tất cả" })).toHaveAttribute("aria-current", "true");
  const rows = within(screen.getByRole("region", { name: "Khách đang nợ" })).getAllByRole("listitem");
  expect(rows[0]).toHaveTextContent("Anh Hùng");
  expect(rows[0]).toHaveTextContent("Nợ 82,8 triệu · quá hạn 54,1 triệu");
  expect(within(rows[0]).getByText(/^quá hạn \d+ ngày$/)).toBeInTheDocument();
  expect(screen.getByText("Chọn một khách bên trái để thu tiền")).toBeInTheDocument();
});

it("Nợ nhiều nhất puts the biggest debt first", async () => {
  render(await QuickPaymentPage({ searchParams: Promise.resolve({ loc: "no-nhieu" }) }));
  const rows = within(screen.getByRole("region", { name: "Khách đang nợ" })).getAllByRole("listitem");
  expect(rows[0]).toHaveTextContent("Chị Lan");
  expect(within(rows[0]).getByRole("link")).toHaveAttribute("href", `/admin/debts/thu-tien?customer=${C2}&loc=no-nhieu`);
});

it("a picked customer stays highlighted in the list and opens on the right with the open lines and the payment form", async () => {
  render(await QuickPaymentPage({ searchParams: Promise.resolve({ customer: C1 }) }));
  const list = screen.getByRole("region", { name: "Khách đang nợ" });
  expect(within(list).getByRole("link", { name: /Anh Hùng/ })).toHaveAttribute("aria-current", "true");
  const detail = screen.getByRole("region", { name: "Thu tiền của khách" });
  expect(within(detail).getByRole("heading", { name: "Anh Hùng" })).toBeInTheDocument();
  expect(within(detail).getByRole("link", { name: "0912345678" })).toHaveAttribute("href", "tel:0912345678");
  expect(within(detail).getByText(/Quá hạn 54\.100\.000.* từ 01\/01\/2020/)).toBeInTheDocument();
  expect(within(detail).getByRole("link", { name: "Xem tất cả (2)" })).toHaveAttribute("href", `/admin/receivables?customer=${C1}`);
  const form = within(detail).getByTestId("form");
  expect(form).toHaveAttribute("data-total", "82800000");
  expect(form).toHaveAttribute("data-done", `/admin/debts/thu-tien?customer=${C1}`);
  expect(form).toHaveAttribute("data-wide", "true");
});
