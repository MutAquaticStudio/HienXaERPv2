export type MoneyAccount = { id: string; code: string; name: string; kind: "CASH" | "BANK"; shownToCustomers: boolean };

/**
 * Giao diện gọn (14/12): người thu chỉ chọn Tiền mặt hay Chuyển khoản; tiền vào quỹ tiền mặt hoặc tài khoản ngân hàng
 * tương ứng. Nhiều tài khoản cùng loại thì lấy tài khoản đang in cho khách chuyển khoản, rồi theo mã nhỏ nhất;
 * người thu vẫn đổi được khi có từ hai tài khoản.
 */
export function accountsFor(accounts: MoneyAccount[], method: "CASH" | "BANK_TRANSFER") {
  const kind = method === "CASH" ? "CASH" : "BANK";
  return accounts.filter((account) => account.kind === kind)
    .sort((a, b) => Number(b.shownToCustomers) - Number(a.shownToCustomers) || a.code.localeCompare(b.code));
}

/** Nút số tiền nhanh: "Trả hết" và các mức tròn nhỏ hơn tổng nợ. */
export function quickAmounts(totalVnd: bigint): { label: string; amount: bigint }[] {
  const steps = [1_000_000n, 2_000_000n, 5_000_000n, 10_000_000n, 20_000_000n, 50_000_000n];
  const below = steps.filter((step) => step < totalVnd).slice(-3);
  return [{ label: "Trả hết", amount: totalVnd }, ...below.map((amount) => ({ label: `${(amount / 1_000_000n).toString()} triệu`, amount }))];
}
