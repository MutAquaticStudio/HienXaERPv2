import { formatBusinessDate } from "@/lib/core/business-time";

/** "Sắp tới hạn" on the customer's Công nợ: due within this many days. */
export const DUE_SOON_DAYS = 7;

const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
const toBig = (value?: string | null) => (value && /^\d+$/.test(value) ? BigInt(value) : 0n);

export type DueTone = "overdue" | "soon" | "later";

/** How a debt's due date reads on the portal (concept "Khách · Công nợ"): overdue in red, soon in amber, else the date. */
export function dueStatus(dueDate: string | null | undefined, today: string): { tone: DueTone; label: string } {
  if (!dueDate) return { tone: "later", label: "Hạn chưa chốt" };
  const days = dayNumber(dueDate) - dayNumber(today);
  const date = formatBusinessDate(dueDate).slice(0, 5);
  if (days < 0) return { tone: "overdue", label: `Quá hạn ${-days} ngày · hạn ${date}` };
  if (days === 0) return { tone: "soon", label: `Đến hạn hôm nay · hạn ${date}` };
  if (days <= DUE_SOON_DAYS) return { tone: "soon", label: `Còn ${days} ngày · hạn ${date}` };
  return { tone: "later", label: `Hạn ${date}` };
}

/** Outstanding split into Trong hạn / Sắp tới hạn / Quá hạn (whole đồng as strings) for the summary bar. */
export function debtBuckets(items: ReadonlyArray<{ due_date?: string | null; outstanding_amount_vnd?: string | null }>, today: string) {
  const sums: Record<DueTone, bigint> = { later: 0n, soon: 0n, overdue: 0n };
  for (const item of items) sums[dueStatus(item.due_date, today).tone] += toBig(item.outstanding_amount_vnd);
  const total = sums.later + sums.soon + sums.overdue;
  const share = (value: bigint) => (total > 0n ? Number((value * 1000n) / total) / 10 : 0);
  return {
    total: String(total),
    later: { amount: String(sums.later), percent: share(sums.later) },
    soon: { amount: String(sums.soon), percent: share(sums.soon) },
    overdue: { amount: String(sums.overdue), percent: share(sums.overdue) },
  };
}

export type DebtHeadline = { tone: "clear" | DueTone; title: string; detail: string };

/**
 * Cổng khách gọn — công nợ dễ hiểu: the answer first, in one sentence — how much is owed and what to pay next (or that
 * part is overdue). `money` formats whole đồng.
 */
export function debtHeadline(items: ReadonlyArray<{ due_date?: string | null; outstanding_amount_vnd?: string | null }>,
  total: string, today: string, money: (value: string) => string): DebtHeadline {
  if (toBig(total) <= 0n) return { tone: "clear", title: "Anh/chị không còn nợ", detail: "Cảm ơn anh/chị đã thanh toán đủ." };
  const title = `Anh/chị đang nợ ${money(total)}`;
  const owed = items.filter((item) => toBig(item.outstanding_amount_vnd) > 0n);
  const overdue = owed.filter((item) => dueStatus(item.due_date, today).tone === "overdue")
    .reduce((sum, item) => sum + toBig(item.outstanding_amount_vnd), 0n);
  if (overdue > 0n) return { tone: "overdue", title, detail: `Trong đó ${money(String(overdue))} đã quá hạn — anh/chị trả sớm giúp cửa hàng nhé.` };
  const dated = owed.filter((item) => item.due_date).map((item) => item.due_date as string).sort();
  if (!dated.length) return { tone: "later", title, detail: "Cửa hàng chưa chốt hạn trả." };
  const next = dated[0];
  const amount = owed.filter((item) => item.due_date === next).reduce((sum, item) => sum + toBig(item.outstanding_amount_vnd), 0n);
  const status = dueStatus(next, today);
  const when = dayNumber(next) === dayNumber(today) ? "hôm nay" : `trước ngày ${formatBusinessDate(next).slice(0, 5)}`;
  return { tone: status.tone, title, detail: `Cần trả ${money(String(amount))} ${when}.` };
}

type OrderLike = { number?: string; ordered_at?: string; lines?: ReadonlyArray<{ material_name: string; quantity: string; uom_symbol: string }> };

/** What a debt is for, from the order it came from: "2 khối Cát vàng · 20 bao Xi măng · và 1 món khác". */
export function debtGoods(label: string, orders: ReadonlyArray<OrderLike>, quantity: (value: string) => string) {
  const order = orders.find((item) => item.number === label);
  const lines = order?.lines ?? [];
  if (!lines.length) return undefined;
  const shown = lines.slice(0, 2).map((line) => `${quantity(line.quantity)} ${line.uom_symbol} ${line.material_name}`).join(" · ");
  return lines.length > 2 ? `${shown} · và ${lines.length - 2} món khác` : shown;
}

/** "Đơn DH-0012 · đặt 12/12" under the goods. */
export function debtOrderLine(label: string, orders: ReadonlyArray<OrderLike>) {
  const order = orders.find((item) => item.number === label);
  if (!order) return label;
  return order.ordered_at ? `Đơn ${label} · đặt ${formatBusinessDate(order.ordered_at).slice(0, 5)}` : `Đơn ${label}`;
}
