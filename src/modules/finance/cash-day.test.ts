import { expect, it } from "vitest";
import { accountWord, dayRange, dayTotals, dayWord, pickDay } from "./cash-day";

it("shows today unless a past day is asked for", () => {
  expect(pickDay(undefined, "2026-12-15")).toBe("2026-12-15");
  expect(pickDay("2026-12-14", "2026-12-15")).toBe("2026-12-14");
  expect(pickDay("2026-12-16", "2026-12-15")).toBe("2026-12-15");
  expect(pickDay("15/12", "2026-12-15")).toBe("2026-12-15");
  expect(dayRange("2026-12-15")).toEqual({ fromAt: "2026-12-14T17:00:00.000Z", toAt: "2026-12-15T17:00:00.000Z" });
});

it("names the day and the fund in plain words", () => {
  expect(dayWord("2026-12-15", "2026-12-15")).toBe("Hôm nay");
  expect(dayWord("2026-12-14", "2026-12-15")).toBe("Hôm qua");
  expect(dayWord("2026-12-10", "2026-12-15")).toBe("Thứ Năm 10/12");
  const cash = { id: "c", name: "Tiền mặt đầu kỳ", account_kind: "CASH", active: true };
  const vcb = { id: "v", name: "VCB", account_kind: "BANK", active: true };
  const acb = { id: "a", name: "ACB", account_kind: "BANK", active: true };
  expect(accountWord(cash, [cash, vcb])).toBe("Tiền mặt");
  expect(accountWord(vcb, [cash, vcb, acb])).toBe("Ngân hàng · VCB");
});

it("adds up thu and chi, leaving out what was reversed", () => {
  const row = (direction: string, amount: string, over: object = {}) => ({ id: amount, payment_number: "P", direction, counterparty_name: null, account_id: "c",
    amount_vnd: amount, effective_at: "2026-12-15T01:00:00Z", posting_state: "POSTED", reversal_of_payment_id: null, ...over });
  expect(dayTotals([row("RECEIPT", "500000"), row("RECEIPT", "200000"), row("DISBURSEMENT", "100000"),
    row("RECEIPT", "900000", { posting_state: "REVERSED" }), row("DISBURSEMENT", "900000", { reversal_of_payment_id: "x" })]))
    .toEqual({ inVnd: 700000n, outVnd: 100000n, inCount: 2, outCount: 1 });
});
