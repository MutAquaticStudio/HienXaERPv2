import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { QuickExpenseForm, quickExpenseTypes } from "./quick-expense-form";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(cleanup);

const accounts = [
  { id: "cash", code: "TM", name: "Tiền mặt đầu kỳ", kind: "CASH" as const, shownToCustomers: false },
  { id: "bank", code: "NH", name: "Ngân hàng đầu kỳ", kind: "BANK" as const, shownToCustomers: true },
];

it("ghi chi một màn: số tiền, loại chi, quỹ, rồi màn đã chi", async () => {
  const action = vi.fn(async (form: FormData) => {
    void form;
    return { status: "SUCCESS" as const, message: "ok", resultId: "e1" };
  });
  render(<QuickExpenseForm action={action} types={["Xăng xe", "Ăn uống"]} accounts={accounts} />);
  const submit = screen.getByRole("button", { name: "Ghi chi" });
  expect(submit).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "200k" }));
  fireEvent.click(screen.getByRole("button", { name: "Xăng xe" }));
  expect(screen.getByText("Tự lấy từ Tiền mặt đầu kỳ.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Chuyển khoản" }));
  fireEvent.click(submit);
  await screen.findByText("Đã chi 200.000 ₫");
  const sent = action.mock.calls[0][0];
  expect(Object.fromEntries(sent.entries())).toMatchObject({ categoryName: "Xăng xe", amount: "200000", accountId: "bank", settlement: "PAID_NOW", payeeKind: "OTHER", countsInProfit: "on" });
  expect(String(sent.get("effectiveAt"))).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  expect(screen.getByText("Xăng xe · Ngân hàng đầu kỳ")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Ghi khoản chi khác" }));
  expect(screen.getByRole("button", { name: "Ghi chi" })).toBeDisabled();
});

it("chưa rõ kết quả thì bấm lại gửi đúng lệnh cũ, không ghi hai lần", async () => {
  const action = vi.fn<(form: FormData) => Promise<{ status: "UNKNOWN"; message: string }>>(async () => ({ status: "UNKNOWN", message: "Chưa rõ đã ghi được chưa." }));
  render(<QuickExpenseForm action={action} types={["Ăn uống"]} accounts={accounts} />);
  fireEvent.click(screen.getByRole("button", { name: "Loại khác…" }));
  fireEvent.change(screen.getByLabelText("Gõ loại chi"), { target: { value: "Thuê xe cẩu" } });
  fireEvent.click(screen.getByRole("button", { name: "500k" }));
  fireEvent.click(screen.getByRole("button", { name: "Ghi chi" }));
  await screen.findByText("Chưa rõ đã ghi được chưa.");
  fireEvent.click(screen.getByRole("button", { name: "Ghi chi" }));
  await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
  const [first, second] = action.mock.calls.map(([form]) => form);
  expect(second.get("operationId")).toBe(first.get("operationId"));
  expect(second.get("effectiveAt")).toBe(first.get("effectiveAt"));
  expect(first.get("categoryName")).toBe("Thuê xe cẩu");
});

it("loại chi: loại hay dùng trước, bỏ trùng và bỏ hao hụt kiểm kho", () => {
  expect(quickExpenseTypes(["Lương thưởng", "Hao hụt kiểm kho", "Marketing", "xăng xe"]))
    .toEqual(["Xăng xe", "Ăn uống", "Sửa xe", "Bốc xếp", "Lương thưởng", "Điện nước", "Mua đồ dùng", "Marketing"]);
});
