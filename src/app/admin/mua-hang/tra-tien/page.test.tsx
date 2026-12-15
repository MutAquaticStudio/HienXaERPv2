import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), payment: null as null | Record<string, string> }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/modules/finance/quick-payment-form", () => ({
  QuickPaymentForm: (props: { direction: string; partyName: string; totalVnd: string; doneHref: string; obligations: unknown[] }) =>
    <div data-testid="pay">{props.direction}|{props.partyName}|{props.totalVnd}|{props.doneHref}|{props.obligations.length}</div>,
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      const filters: Record<string, string> = {};
      const result = () => {
        if (table === "payable_read") return { data: [
          { id: "p1", supplier_id: "11111111-1111-4111-8111-111111111111", supplier_name: "Văn An", source_label: "PO-1", due_date: "2000-01-01", outstanding_amount_vnd: "60000000", state: "OVERDUE" },
          { id: "p2", supplier_id: "11111111-1111-4111-8111-111111111111", supplier_name: "Văn An", source_label: "PO-2", due_date: "2099-01-01", outstanding_amount_vnd: "8989400", state: "OPEN" },
          { id: "p3", supplier_id: "22222222-2222-4222-8222-222222222222", supplier_name: "Thép Miền Nam", source_label: "PO-3", due_date: "2099-01-01", outstanding_amount_vnd: "5000000", state: "OPEN" },
        ].filter((row) => !filters.supplier_id || row.supplier_id === filters.supplier_id), error: null };
        if (table === "finance_accounts") return { data: [{ id: "a1", code: "TM01", name: "Quỹ tiền mặt", account_kind: "CASH", shown_to_customers: false }], error: null };
        return { data: null, error: null };
      };
      for (const name of ["select", "gt", "order"]) chain[name] = () => chain;
      chain.eq = (column: string, value: string) => { filters[column] = value; return chain; };
      chain.limit = async () => result();
      chain.maybeSingle = async () => table === "suppliers" ? { data: { id: filters.id, name: filters.id.startsWith("1") ? "Văn An" : "Thép Miền Nam" } }
        : table === "payment_read" ? { data: mocks.payment } : { data: null };
      return chain;
    },
  })),
}));

import SupplierPaymentPage from "./page";

const VAN_AN = "11111111-1111-4111-8111-111111111111";
afterEach(cleanup);
beforeEach(() => { mocks.payment = null; mocks.access.mockResolvedValue({ authUserId: "u", branchId: "b", permissions: new Set(["finance.payment.post", "finance.ap.read"]) }); });

it("lists each supplier owed once, the overdue one first", async () => {
  render(await SupplierPaymentPage({ searchParams: Promise.resolve({}) }));
  const links = screen.getAllByRole("link").filter((link) => link.getAttribute("href")?.includes("supplier="));
  expect(links.map((link) => link.getAttribute("href"))).toEqual([`/admin/mua-hang/tra-tien?supplier=${VAN_AN}`, "/admin/mua-hang/tra-tien?supplier=22222222-2222-4222-8222-222222222222"]);
  expect(screen.getByText("quá hạn 60 triệu")).toBeInTheDocument();
});

it("opens the one-screen payment for a supplier with all its open debts", async () => {
  render(await SupplierPaymentPage({ searchParams: Promise.resolve({ supplier: VAN_AN }) }));
  expect(screen.getByTestId("pay")).toHaveTextContent(`DISBURSEMENT|Văn An|68989400|/admin/mua-hang/tra-tien?supplier=${VAN_AN}|2`);
  expect(screen.getByRole("link", { name: "Ghi chi chi tiết từng khoản" })).toHaveAttribute("href", `/admin/payables?supplier=${VAN_AN}`);
});

it("shows what was paid and the voucher once saved", async () => {
  mocks.payment = { id: "pay1", payment_number: "PC-7", amount_vnd: "8989400", method: "CASH" };
  render(await SupplierPaymentPage({ searchParams: Promise.resolve({ supplier: VAN_AN, payment: "33333333-3333-4333-8333-333333333333" }) }));
  expect(screen.getByRole("heading", { name: "Đã trả 8.989.400 ₫" })).toBeInTheDocument();
  expect(screen.getByText(/Phiếu chi PC-7/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Tải phiếu chi" })).toHaveAttribute("href", "/api/payments/pay1/voucher/pdf");
});
