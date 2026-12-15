import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), lines: [] as unknown[] }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/modules/finance/actions", () => ({ resolveBankTransactionAction: vi.fn(), dismissBankTransactionAction: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "order"]) chain[name] = () => chain;
      chain.limit = async () => table === "bank_transactions" ? { data: mocks.lines, error: null }
        : { data: [{ id: "c1", code: "KH009", display_name: "Anh Hòa 125", phone: null }, { id: "c2", code: "KH063", display_name: "Vang 132", phone: null }], error: null };
      return chain;
    },
  })),
}));
afterEach(cleanup);

const line = (id: string, content: string | null, customerId: string | null = null) => ({ id, amount_vnd: "1500000", content, gateway: "VCB", reference_code: null,
  transaction_at: "2026-12-15T03:00:00Z", reason: "no_match", customer_id: customerId, payment_request: null });

it("mỗi khoản một thẻ: số tiền, nội dung, lý do, nút ghi cho khách gợi ý và bỏ qua", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["finance.payment.post"]) });
  mocks.lines = [line("t1", "ANH HOA 125 CK"), line("t2", "chuyen tien")];
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({ notice: "bank-transaction-posted", payment: "11111111-1111-4111-8111-111111111111" }) }));
  expect(mocks.access).toHaveBeenCalledWith("finance.payment.post");
  expect(screen.getByText(/Đã ghi phiếu thu/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Tải phiếu thu" })).toHaveAttribute("href", "/api/payments/11111111-1111-4111-8111-111111111111/voucher/pdf");
  expect(screen.getByText("2 khoản")).toBeInTheDocument();
  const [first, second] = screen.getAllByRole("listitem");
  expect(within(first).getByRole("button", { name: "Ghi cho Anh Hòa 125" })).toBeInTheDocument();
  expect(within(first).getByText("Nội dung không có mã đơn hoặc mã khách")).toBeInTheDocument();
  expect(within(second).queryByRole("button", { name: /^Ghi cho/ })).toBeNull();
  expect(within(second).getByText("Chọn khách đã chuyển")).toBeInTheDocument();
  expect(within(second).getByRole("button", { name: /Không phải tiền khách trả/ })).toBeInTheDocument();
  expect(document.querySelectorAll('input[name="back"][value="so-quy"]').length).toBe(5);
});

it("không còn khoản nào thì nói rõ", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["finance.payment.post"]) });
  mocks.lines = [];
  const { default: Page } = await import("./page");
  render(await Page({ searchParams: Promise.resolve({}) }));
  expect(screen.getByText(/Không còn khoản nào chờ/)).toBeInTheDocument();
});
