import { expect, it } from "vitest";
import { defaultPrepaymentAccount, prepaymentAccountLabel, prepaymentReference, prepaymentSummary } from "./prepayment";

const accounts = [{ id: "bank", name: "VCB", kind: "BANK" as const }, { id: "cash", name: "Quỹ", kind: "CASH" as const }];

it("receives cash into a cash account and other methods into a bank account", () => {
  expect(defaultPrepaymentAccount(accounts, "CASH")?.id).toBe("cash");
  expect(defaultPrepaymentAccount(accounts, "BANK_TRANSFER")?.id).toBe("bank");
  expect(defaultPrepaymentAccount([accounts[1]], "CARD")?.id).toBe("cash");
  expect(prepaymentReference("SO-000123")).toBe("Trả trước đơn SO-000123");
});

it("counts posted prepayments only and never shows a negative amount left to pay", () => {
  const receipt = { method: "BANK_TRANSFER", posting_state: "POSTED", reversal_of_payment_id: null };
  const summary = prepaymentSummary([
    { ...receipt, id: "a", payment_number: "REC-1", amount_vnd: "300000" },
    { ...receipt, id: "b", payment_number: "REC-2", amount_vnd: "200000", posting_state: "REVERSED" },
  ], "1000000");
  expect(summary).toEqual({ receipts: [{ id: "a", number: "REC-1", method: "Chuyển khoản" }], paidVnd: 300000n, remainingVnd: 700000n });
  expect(prepaymentSummary([{ ...receipt, id: "a", payment_number: "REC-1", amount_vnd: "1500000" }], "1000000").remainingVnd).toBe(0n);
});

it("shows funds as Tiền mặt / Ngân hàng without renaming them, keeping names when two share a kind", () => {
  const cash = { id: "1", name: "Tiền mặt đầu kỳ", kind: "CASH" as const };
  const bank = { id: "2", name: "Ngân hàng đầu kỳ", kind: "BANK" as const };
  const bank2 = { id: "3", name: "Vietcombank", kind: "BANK" as const };
  expect(prepaymentAccountLabel(cash, [cash, bank])).toBe("Tiền mặt");
  expect(prepaymentAccountLabel(bank, [cash, bank])).toBe("Ngân hàng");
  expect(prepaymentAccountLabel(bank, [cash, bank, bank2])).toBe("Ngân hàng đầu kỳ");
  expect(cash.name).toBe("Tiền mặt đầu kỳ");
});
