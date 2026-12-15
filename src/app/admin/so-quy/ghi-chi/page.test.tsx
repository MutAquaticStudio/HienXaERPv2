import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("@/lib/access/context", () => ({ requireInternalPermission: mocks.access }));
vi.mock("@/modules/finance/operating-expense-actions", () => ({ recordOperatingExpenseAction: vi.fn() }));
vi.mock("@/modules/finance/quick-expense-form", async (load) => ({
  ...(await load<typeof import("@/modules/finance/quick-expense-form")>()),
  QuickExpenseForm: (props: { types: string[]; accounts: { id: string; kind: string }[] }) =>
    <div data-testid="form">{props.types.join(",")}|{props.accounts.map((account) => `${account.id}:${account.kind}`).join(",")}</div>,
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "order"]) chain[name] = () => chain;
      chain.limit = async () => table === "expense_categories" ? { data: [{ name: "Marketing" }], error: null }
        : { data: [{ id: "a1", code: "TM", name: "Tiền mặt", account_kind: "CASH", shown_to_customers: false }], error: null };
      return chain;
    },
  })),
}));
afterEach(cleanup);

it("mở màn ghi chi với loại chi và quỹ của chi nhánh", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["finance.expense.manage", "finance.payment.post"]) });
  const { default: Page } = await import("./page");
  render(await Page());
  expect(mocks.access).toHaveBeenCalledWith("finance.expense.manage");
  expect(screen.getByRole("heading", { name: "Ghi chi" })).toBeInTheDocument();
  expect(screen.getByTestId("form").textContent).toBe("Xăng xe,Ăn uống,Sửa xe,Bốc xếp,Lương thưởng,Điện nước,Mua đồ dùng,Marketing|a1:CASH");
});

it("không có quyền chi từ quỹ thì chỉ đường sang màn Chi phí", async () => {
  mocks.access.mockResolvedValue({ branchId: "b1", permissions: new Set(["finance.expense.manage"]) });
  const { default: Page } = await import("./page");
  render(await Page());
  expect(screen.queryByTestId("form")).toBeNull();
  expect(screen.getByText(/chưa được ghi phiếu chi từ quỹ/)).toBeInTheDocument();
});
