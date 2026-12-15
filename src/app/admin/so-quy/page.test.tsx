import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn(), gte: [] as string[] }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/lib/access/policy", () => ({ CASHBOOK_PERMISSIONS: ["finance.ar.read"], requireAnyPermission: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    rpc: mocks.rpc,
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      const result = () => {
        if (table === "finance_accounts") return { data: [
          { id: "cash", name: "Tiền mặt đầu kỳ", account_kind: "CASH", active: true },
          { id: "bank", name: "Ngân hàng đầu kỳ", account_kind: "BANK", active: true },
        ], error: null };
        if (table === "payment_read") return { data: [
          { id: "p2", payment_number: "PC-2", direction: "DISBURSEMENT", counterparty_name: "Văn An", account_id: "bank", amount_vnd: "8989400", effective_at: "2026-12-15T04:30:00Z", posting_state: "POSTED", reversal_of_payment_id: null },
          { id: "p1", payment_number: "PT-1", direction: "RECEIPT", counterparty_name: "Anh Hòa 125", account_id: "cash", amount_vnd: "5000000", effective_at: "2026-12-15T01:15:00Z", posting_state: "POSTED", reversal_of_payment_id: null },
        ], error: null };
        return { data: [], error: null, count: 2 };
      };
      for (const name of ["select", "eq", "lt", "order"]) chain[name] = () => chain;
      chain.gte = (_column: string, value: string) => { mocks.gte.push(value); return chain; };
      chain.limit = async () => result();
      chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result()).then(resolve);
      return chain;
    },
  })),
}));

import CashDayPage from "./page";

afterEach(cleanup);
beforeEach(() => {
  mocks.gte = [];
  mocks.access.mockResolvedValue({ branchId: "b", permissions: new Set(["finance.ar.read", "finance.payment.post", "finance.expense.manage"]) });
  mocks.rpc.mockImplementation(async (_name: string, args: { target_account_id: string | null }) => ({ error: null,
    data: args.target_account_id === "cash" ? { opening_vnd: "1000000", closing_vnd: "6000000" }
      : args.target_account_id === "bank" ? { opening_vnd: "20000000", closing_vnd: "11010600" }
      : { opening_vnd: "21000000", closing_vnd: "17010600" } }));
});

it("opens on today's thu and chi, what each fund has left, then each entry", async () => {
  render(await CashDayPage({ searchParams: Promise.resolve({}) }));
  expect(screen.getByText("+5 triệu")).toBeInTheDocument();
  expect(screen.getByText("−9 triệu")).toBeInTheDocument();
  const funds = screen.getByRole("region", { name: "Quỹ còn" });
  expect(within(funds).getByText("Tiền mặt")).toBeInTheDocument();
  expect(within(funds).getByText("6.000.000 ₫")).toBeInTheDocument();
  expect(within(funds).getByText("17.010.600 ₫")).toBeInTheDocument();
  const list = screen.getByRole("region", { name: /Từng khoản/ });
  const names = within(list).getAllByRole("link").map((link) => link.textContent ?? "");
  expect(names[0]).toContain("Văn An");
  expect(names[0]).toContain("−8.989.400 ₫");
  expect(names[1]).toContain("Anh Hòa 125");
  expect(screen.getByRole("link", { name: /2 khoản chuyển khoản chờ xử lý/ })).toHaveAttribute("href", "/admin/so-quy/chuyen-khoan");
  expect(screen.getByRole("link", { name: /Thu tiền/ })).toHaveAttribute("href", "/admin/debts/thu-tien");
});

it("shows an earlier day when asked", async () => {
  render(await CashDayPage({ searchParams: Promise.resolve({ ngay: "2026-12-10" }) }));
  expect(mocks.gte).toContain("2026-12-09T17:00:00.000Z");
  expect(screen.getByRole("heading", { name: "Quỹ cuối ngày thứ năm 10/12" })).toBeInTheDocument();
});
