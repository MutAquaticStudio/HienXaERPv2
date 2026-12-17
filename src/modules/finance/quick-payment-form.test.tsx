import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/modules/finance/actions", () => ({ submitPaymentWithOutcomeAction: vi.fn() }));
vi.mock("@/components/reliable-command-form", () => ({ ReliableCommandForm: ({ children, className }: { children: React.ReactNode; className?: string }) => <form className={className} aria-label="Thu tiền">{children}</form> }));

import { QuickPaymentForm } from "./quick-payment-form";

afterEach(cleanup);
const hidden = (name: string) => (document.querySelector(`input[type=hidden][name=${name}]`) as HTMLInputElement).value;

function renderForm(accounts = [
  { id: "cash", code: "TM01", name: "Quỹ tiền mặt", kind: "CASH" as const, shownToCustomers: false },
  { id: "bank", code: "NH01", name: "Vietcombank", kind: "BANK" as const, shownToCustomers: true },
]) {
  render(<QuickPaymentForm partyId="c1" partyName="Anh Hùng" totalVnd="23800000" overdueVnd="12400000"
    obligations={[
      { id: "o2", sourceLabel: "Phiếu giao 2", dueDate: "2026-11-20", outstandingAmountVnd: "6200000" },
      { id: "o1", sourceLabel: "Phiếu giao 1", dueDate: "2026-11-05", outstandingAmountVnd: "12400000" },
      { id: "o3", sourceLabel: "Phiếu giao 3", dueDate: "2026-11-28", outstandingAmountVnd: "5200000" },
    ]} accounts={accounts} defaultEffectiveAt="2026-12-14T10:00" operationId="00000000-0000-4000-8000-000000000001" actorScope="u:b" />);
}

it("Trả hết pays every debt oldest first into the cash fund", () => {
  renderForm();
  expect(screen.getByText("23.800.000 ₫")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ghi thu" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Trả hết" }));
  expect(hidden("amount")).toBe("23800000");
  expect(JSON.parse(hidden("allocationsJson"))).toEqual([
    { obligation_id: "o1", amount_vnd: "12400000" }, { obligation_id: "o2", amount_vnd: "6200000" }, { obligation_id: "o3", amount_vnd: "5200000" }]);
  expect(hidden("method")).toBe("CASH");
  expect(hidden("accountId")).toBe("cash");
  expect(screen.getByRole("button", { name: "Ghi thu" })).toBeEnabled();
});

it("Chuyển khoản goes to the bank account; a part payment pays the oldest debt", () => {
  renderForm();
  fireEvent.click(screen.getByRole("button", { name: "5 triệu" }));
  fireEvent.click(screen.getByRole("button", { name: "Chuyển khoản" }));
  expect(hidden("method")).toBe("BANK_TRANSFER");
  expect(hidden("accountId")).toBe("bank");
  expect(JSON.parse(hidden("allocationsJson"))).toEqual([{ obligation_id: "o1", amount_vnd: "5000000" }]);
});

it("blocks saving without a fund of that kind", () => {
  renderForm([{ id: "cash", code: "TM01", name: "Quỹ tiền mặt", kind: "CASH", shownToCustomers: false }]);
  fireEvent.click(screen.getByRole("button", { name: "Trả hết" }));
  fireEvent.click(screen.getByRole("button", { name: "Chuyển khoản" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Chưa có tài khoản ngân hàng");
  expect(screen.getByRole("button", { name: "Ghi thu" })).toBeDisabled();
});

it("pays a supplier the same way: Ghi chi from the cash fund, oldest debt first", () => {
  render(<QuickPaymentForm direction="DISBURSEMENT" partyId="s1" partyName="Văn An" totalVnd="68989400" overdueVnd="0"
    obligations={[{ id: "p2", sourceLabel: "PO-2", dueDate: "2026-12-30", outstandingAmountVnd: "40000000" }, { id: "p1", sourceLabel: "PO-1", dueDate: "2026-12-20", outstandingAmountVnd: "28989400" }]}
    accounts={[{ id: "cash", code: "TM01", name: "Quỹ tiền mặt", kind: "CASH", shownToCustomers: false }]}
    defaultEffectiveAt="2026-12-15T10:00" operationId="00000000-0000-4000-8000-000000000001" actorScope="u:b" />);
  expect(screen.getByText("Mình còn nợ Văn An")).toBeInTheDocument();
  expect(screen.getByLabelText("Trả nhà cung cấp bao nhiêu?")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Trả hết" }));
  expect(hidden("direction")).toBe("DISBURSEMENT");
  expect(hidden("partyId")).toBe("s1");
  expect(JSON.parse(hidden("allocationsJson"))).toEqual([{ obligation_id: "p1", amount_vnd: "28989400" }, { obligation_id: "p2", amount_vnd: "40000000" }]);
  expect(screen.getByText(/Tự lấy từ Quỹ tiền mặt/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ghi chi" })).toBeEnabled();
});

it("wide screen extras: a chosen date keeps the clock time, the note is sent as the reference, labels read Thu hết / Lưu phiếu thu", () => {
  render(<QuickPaymentForm partyId="c1" partyName="Anh Hùng" totalVnd="800000" overdueVnd="0"
    obligations={[{ id: "o1", sourceLabel: "Phiếu giao 1", dueDate: "2026-12-20", outstandingAmountVnd: "800000" }]}
    accounts={[{ id: "cash", code: "TM01", name: "Quỹ tiền mặt", kind: "CASH", shownToCustomers: false }]}
    defaultEffectiveAt="2026-12-17T09:45" operationId="00000000-0000-4000-8000-000000000002" actorScope="u:b" wideExtras />);
  expect(hidden("effectiveAt")).toBe("2026-12-17T09:45");
  expect(hidden("reference")).toBe("");
  expect(screen.getByLabelText("Ngày thu")).toHaveValue("2026-12-17");
  fireEvent.change(screen.getByLabelText("Ngày thu"), { target: { value: "2026-12-15" } });
  expect(hidden("effectiveAt")).toBe("2026-12-15T09:45");
  fireEvent.change(screen.getByLabelText("Ghi chú"), { target: { value: "trả qua người nhà" } });
  expect(hidden("reference")).toBe("trả qua người nhà");
  fireEvent.click(screen.getByRole("button", { name: /Thu hết/ }));
  expect(hidden("amount")).toBe("800000");
  expect(screen.getByRole("button", { name: /Lưu phiếu thu/ })).toBeEnabled();
});

it("without the wide extras there is no date, note or reference field (phone and supplier screens unchanged)", () => {
  renderForm();
  expect(screen.queryByLabelText("Ngày thu")).not.toBeInTheDocument();
  expect(document.querySelector("input[name=reference]")).toBeNull();
  expect(hidden("effectiveAt")).toBe("2026-12-14T10:00");
});
