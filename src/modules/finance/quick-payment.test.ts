import { describe, expect, it } from "vitest";
import { accountsFor, quickAmounts, type MoneyAccount } from "./quick-payment";

const accounts: MoneyAccount[] = [
  { id: "bank-2", code: "NH02", name: "Techcombank", kind: "BANK", shownToCustomers: false },
  { id: "cash", code: "TM01", name: "Quỹ tiền mặt", kind: "CASH", shownToCustomers: false },
  { id: "bank-1", code: "NH03", name: "Vietcombank", kind: "BANK", shownToCustomers: true },
];

describe("thu tiền một màn", () => {
  it("chọn quỹ theo cách trả, ưu tiên tài khoản in cho khách", () => {
    expect(accountsFor(accounts, "CASH").map((account) => account.id)).toEqual(["cash"]);
    expect(accountsFor(accounts, "BANK_TRANSFER").map((account) => account.id)).toEqual(["bank-1", "bank-2"]);
  });

  it("có nút Trả hết và tối đa ba mức tròn nhỏ hơn tổng nợ", () => {
    expect(quickAmounts(23_800_000n).map((item) => item.label)).toEqual(["Trả hết", "5 triệu", "10 triệu", "20 triệu"]);
    expect(quickAmounts(800_000n)).toEqual([{ label: "Trả hết", amount: 800_000n }]);
  });
});
