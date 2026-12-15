import { parseBusinessDateTime } from "@/lib/core/business-time";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Today in business time (Asia/Ho_Chi_Minh), YYYY-MM-DD. */
export const businessToday = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);

export const shiftDay = (day: string, delta: number) => new Date(Date.parse(`${day}T00:00:00Z`) + delta * 86_400_000).toISOString().slice(0, 10);

/** The day shown: the one asked for when it is a real day not in the future, else today. */
export function pickDay(asked: string | undefined, today: string) {
  return asked && DAY.test(asked) && asked <= today && parseBusinessDateTime(`${asked}T00:00`) ? asked : today;
}

/** Start and end (exclusive) instants of a business day. */
export function dayRange(day: string) {
  const fromAt = parseBusinessDateTime(`${day}T00:00`)!;
  return { fromAt, toAt: new Date(Date.parse(fromAt) + 86_400_000).toISOString() };
}

/** "Hôm nay", "Hôm qua" or "Thứ Hai 14/12". */
export function dayWord(day: string, today: string) {
  if (day === today) return "Hôm nay";
  if (day === shiftDay(today, -1)) return "Hôm qua";
  const weekday = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"][new Date(`${day}T00:00:00Z`).getUTCDay()];
  return `${weekday} ${day.slice(8, 10)}/${day.slice(5, 7)}`;
}

export type MoneyAccountRow = { id: string; name: string; account_kind: string; active: boolean };

/** "Tiền mặt" / "Ngân hàng"; with two accounts of a kind, the account name tells them apart. */
export function accountWord(account: MoneyAccountRow, all: readonly MoneyAccountRow[]) {
  const kind = account.account_kind === "CASH" ? "Tiền mặt" : "Ngân hàng";
  return all.filter((row) => row.active && row.account_kind === account.account_kind).length > 1 ? `${kind} · ${account.name}` : kind;
}

export type DayPayment = { id: string; payment_number: string; direction: string; counterparty_name: string | null; account_id: string;
  amount_vnd: string; effective_at: string; posting_state: string; reversal_of_payment_id: string | null };

/**
 * Thu and chi of the day. A reversed receipt or payment and the entry that reverses it cancel out, so both are left out of
 * the totals (they are still listed, marked "Đã đảo").
 */
export function dayTotals(rows: readonly DayPayment[]) {
  let inVnd = 0n, outVnd = 0n, inCount = 0, outCount = 0;
  for (const row of rows) {
    if (row.posting_state === "REVERSED" || row.reversal_of_payment_id) continue;
    if (row.direction === "RECEIPT") { inVnd += BigInt(row.amount_vnd); inCount += 1; } else { outVnd += BigInt(row.amount_vnd); outCount += 1; }
  }
  return { inVnd, outVnd, inCount, outCount };
}
