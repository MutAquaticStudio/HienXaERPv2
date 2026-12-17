/** One open receivable line (receivable_read with outstanding > 0). */
export type OpenReceivable = { id: string; customer_id: string; customer_name: string; site_name: string | null; source_label: string;
  due_date: string; outstanding_amount_vnd: string; state: string;
  source_type?: string | null; sales_order_id?: string | null; recorded_at?: string | null };

export type CustomerDebt = {
  customerId: string; customerName: string; totalVnd: bigint; overdueVnd: bigint;
  /** Days past the oldest overdue due date (0 when nothing is overdue). */
  oldestOverdueDays: number; lines: OpenReceivable[];
};

const DAY = 86_400_000;
const days = (from: string, to: string) => Math.max(0, Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from.slice(0, 10)}T00:00:00Z`)) / DAY));

/**
 * Giao diện gọn (14/12): công nợ gộp mỗi khách một dòng. Khách quá hạn lâu nhất đứng đầu, rồi đến khách nợ nhiều nhất.
 * `today` là ngày làm việc (YYYY-MM-DD, giờ Việt Nam).
 */
export function groupDebtsByCustomer(rows: OpenReceivable[], today: string): CustomerDebt[] {
  const byCustomer = new Map<string, CustomerDebt>();
  for (const row of rows) {
    const amount = BigInt(row.outstanding_amount_vnd || "0");
    if (amount <= 0n) continue;
    const debt = byCustomer.get(row.customer_id) ?? { customerId: row.customer_id, customerName: row.customer_name, totalVnd: 0n, overdueVnd: 0n, oldestOverdueDays: 0, lines: [] };
    debt.totalVnd += amount;
    if (row.state === "OVERDUE") {
      debt.overdueVnd += amount;
      debt.oldestOverdueDays = Math.max(debt.oldestOverdueDays, days(row.due_date, today));
    }
    debt.lines.push(row);
    byCustomer.set(row.customer_id, debt);
  }
  return [...byCustomer.values()].sort((a, b) => b.oldestOverdueDays - a.oldestOverdueDays
    || (b.totalVnd > a.totalVnd ? 1 : b.totalVnd < a.totalVnd ? -1 : 0) || a.customerName.localeCompare(b.customerName, "vi"));
}

export function debtTotals(debts: CustomerDebt[]) {
  return debts.reduce((sum, debt) => ({ totalVnd: sum.totalVnd + debt.totalVnd, overdueVnd: sum.overdueVnd + debt.overdueVnd,
    overdueCustomers: sum.overdueCustomers + (debt.overdueVnd > 0n ? 1 : 0) }), { totalVnd: 0n, overdueVnd: 0n, overdueCustomers: 0 });
}

/** Tìm theo tên khách, không phân biệt dấu và hoa thường. */
export function matchesCustomer(name: string, query: string) {
  const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLocaleLowerCase("vi-VN");
  return !query.trim() || fold(name).includes(fold(query.trim()));
}

/** Bộ lọc màn Thu tiền (màn rộng): tất cả, chỉ khách quá hạn, hoặc xếp nợ nhiều nhất lên trên. */
export type PayFilter = "tat-ca" | "qua-han" | "no-nhieu";
export const payFilter = (value: string | undefined): PayFilter => value === "qua-han" || value === "no-nhieu" ? value : "tat-ca";

/** Giữ cách xếp sẵn (quá hạn lâu nhất trên cùng); "Nợ nhiều nhất" xếp theo tổng nợ giảm dần. */
export function filterDebts(debts: CustomerDebt[], filter: PayFilter, search: string) {
  const shown = debts.filter((debt) => (filter !== "qua-han" || debt.overdueVnd > 0n) && matchesCustomer(debt.customerName, search));
  return filter === "no-nhieu" ? [...shown].sort((a, b) => (b.totalVnd > a.totalVnd ? 1 : b.totalVnd < a.totalVnd ? -1 : 0)) : shown;
}

/** Ngày hẹn trả sớm nhất trong các khoản đã quá hạn (YYYY-MM-DD), null khi không có khoản quá hạn. */
export function overdueSince(debt: CustomerDebt) {
  return debt.lines.filter((line) => line.state === "OVERDUE").map((line) => line.due_date.slice(0, 10)).sort()[0] ?? null;
}

/** Cột xếp của bảng Công nợ (màn rộng). Không chọn cột thì giữ cách xếp sẵn: quá hạn lâu nhất trên cùng. */
export type DebtSortKey = "ten" | "no" | "qua-han" | "lau-nhat" | "khoan";
export type DebtSort = { key: DebtSortKey; dir: "asc" | "desc" } | null;
const SORT_KEYS: DebtSortKey[] = ["ten", "no", "qua-han", "lau-nhat", "khoan"];
export function debtSort(key: string | undefined, dir: string | undefined): DebtSort {
  if (!SORT_KEYS.includes(key as DebtSortKey)) return null;
  return { key: key as DebtSortKey, dir: dir === "asc" ? "asc" : dir === "desc" ? "desc" : key === "ten" ? "asc" : "desc" };
}
const compareBig = (a: bigint, b: bigint) => a > b ? 1 : a < b ? -1 : 0;
export function sortDebts(debts: CustomerDebt[], sort: DebtSort) {
  if (!sort) return debts;
  const sign = sort.dir === "asc" ? 1 : -1;
  const by: Record<DebtSortKey, (a: CustomerDebt, b: CustomerDebt) => number> = {
    ten: (a, b) => a.customerName.localeCompare(b.customerName, "vi"),
    no: (a, b) => compareBig(a.totalVnd, b.totalVnd),
    "qua-han": (a, b) => compareBig(a.overdueVnd, b.overdueVnd),
    "lau-nhat": (a, b) => a.oldestOverdueDays - b.oldestOverdueDays,
    khoan: (a, b) => a.lines.length - b.lines.length,
  };
  return [...debts].sort((a, b) => sign * by[sort.key](a, b) || a.customerName.localeCompare(b.customerName, "vi"));
}
