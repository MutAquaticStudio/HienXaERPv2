import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ snapshot: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/portal/actions", () => ({ getCustomerPortalSnapshot: m.snapshot }));
vi.mock("@/modules/portal/server", () => ({ authenticatedPortalClient: async () => ({ supabase: { rpc: m.rpc } }) }));
vi.mock("@/components/portal/payment-notice-form", () => ({ PaymentNoticeForm: () => null }));
vi.mock("@/components/portal/debt-payment", () => ({
  DebtPayButton: () => null,
  DebtSelectList: ({ rows }: { rows: Array<{ key: string; label: string; detail?: string; dueLabel: string }> }) =>
    <ul>{rows.map((row) => <li key={row.key}>{row.detail} | {row.label} | {row.dueLabel}</li>)}</ul>,
}));

import Page from "./page";
import { businessDay, shiftBusinessDay } from "@/lib/core/business-time";

const customerId = "11111111-1111-4111-8111-111111111111";
const today = () => businessDay();
beforeEach(() => {
  vi.clearAllMocks();
  m.snapshot.mockResolvedValue({ customer: { id: customerId, code: "KH1", display_name: "Anh Minh" }, membership_role: "OWNER", can_view_debt: true,
    quotation: null, payment_notices: [],
    orders: [{ id: "o1", number: "DH-1", state: "CONFIRMED", ordered_at: "2026-12-12T03:00:00Z", deliveries: [],
      lines: [{ id: "l1", material_name: "Cát vàng", quantity: "2", uom_symbol: "khối" }] }],
    debt: { outstanding_amount_vnd: "3000000", overdue_amount_vnd: "1000000", items: [
      { id: "r1", outstanding_amount_vnd: "1000000", due_date: shiftBusinessDay(today(), -3) },
      { id: "r2", outstanding_amount_vnd: "2000000", due_date: shiftBusinessDay(today(), 20) }] } });
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "portal_debt_payment_options") return { data: { qr_enabled: false, bank_name: null, account_number: null, account_holder: null, customer_code: "KH1", all_note: "KH1",
      outstanding_amount_vnd: "3000000", orders: [{ key: "o1", label: "DH-1", outstanding_amount_vnd: "3000000", due_date: shiftBusinessDay(today(), -3), note: "KH1 DH-1" }] }, error: null };
    if (name === "customer_portal_recent_payments") return { data: [{ id: "p1", amount_vnd: "500000", effective_at: "2026-12-10T03:00:00Z", method: "BANK_TRANSFER" }], error: null };
    return { data: [], error: null };
  });
});
afterEach(cleanup);

it("answers first, says what each debt is for and shows the money already received (công nợ dễ hiểu)", async () => {
  const view = render(await Page());
  expect(screen.getByText("Anh/chị đang nợ")).toBeInTheDocument();
  expect(screen.getByText(/Trong đó 1\.000\.000.* đã quá hạn — anh\/chị trả sớm giúp cửa hàng nhé\./)).toBeInTheDocument();
  expect(screen.getByText(/2 khối Cát vàng \| Đơn DH-1 · đặt 12\/12 \| Quá hạn 3 ngày/)).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Cửa hàng đã nhận" })).toBeInTheDocument();
  expect(view.container.textContent).toMatch(/10\/12Chuyển khoản\+500\.000/);
  expect(m.rpc).toHaveBeenCalledWith("customer_portal_recent_payments", { target_customer_id: customerId });
});

it("still shows the debt when the received money cannot be read", async () => {
  m.rpc.mockImplementation(async (name: string) => name === "customer_portal_recent_payments" ? { data: null, error: { message: "fetch failed" } } : { data: null, error: { message: "x" } });
  render(await Page());
  expect(screen.getByText("Anh/chị đang nợ")).toBeInTheDocument();
  expect(screen.getByText("Chưa có khoản tiền nào gần đây.")).toBeInTheDocument();
});

it("says plainly when nothing is owed", async () => {
  m.snapshot.mockResolvedValue({ customer: { id: customerId, code: "KH1", display_name: "Anh Minh" }, membership_role: "OWNER", can_view_debt: true,
    quotation: null, payment_notices: [], orders: [], debt: { outstanding_amount_vnd: "0", overdue_amount_vnd: "0", items: [] } });
  render(await Page());
  expect(screen.getByText("Anh/chị không còn nợ")).toBeInTheDocument();
  expect(screen.getByText("Cảm ơn anh/chị đã thanh toán đủ.")).toBeInTheDocument();
});
