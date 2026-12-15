export type SimpleKind = "hom-nay" | "tuan" | "thang";
export type SimplePeriod = { kind: SimpleKind; from: string; to: string; prevFrom: string; prevTo: string; word: string; compareWord: string };

export const SIMPLE_KINDS: { id: SimpleKind; label: string }[] = [
  { id: "hom-nay", label: "Hôm nay" }, { id: "tuan", label: "Tuần này" }, { id: "thang", label: "Tháng này" },
];

const DAY = 86_400_000;
const shift = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
const lastDayOf = (month: string) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);

export function simpleKind(value: string | undefined): SimpleKind {
  return SIMPLE_KINDS.some((item) => item.id === value) ? value as SimpleKind : "thang";
}

/**
 * Báo cáo gọn (Owner 15/12: Hôm nay · Tuần này · Tháng này): kỳ tính tới hôm nay, so với cùng số ngày của kỳ trước —
 * hôm qua, tuần trước (thứ Hai tới cùng thứ), tháng trước (ngày 1 tới cùng ngày, không quá cuối tháng).
 */
export function simplePeriod(kind: SimpleKind, today: string): SimplePeriod {
  if (kind === "hom-nay") return { kind, from: today, to: today, prevFrom: shift(today, -1), prevTo: shift(today, -1), word: "hôm nay", compareWord: "so với hôm qua" };
  if (kind === "tuan") {
    const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
    const from = shift(today, -weekday);
    return { kind, from, to: today, prevFrom: shift(from, -7), prevTo: shift(today, -7), word: "tuần này", compareWord: "so với cùng kỳ tuần trước" };
  }
  const from = `${today.slice(0, 7)}-01`;
  const prevMonth = shift(from, -1).slice(0, 7);
  const sameDay = `${prevMonth}-${today.slice(8, 10)}`;
  const prevEnd = lastDayOf(prevMonth);
  return { kind, from, to: today, prevFrom: `${prevMonth}-01`, prevTo: sameDay > prevEnd ? prevEnd : sameDay, word: "tháng này", compareWord: "so với cùng kỳ tháng trước" };
}

/** "+12%" / "−5%" so với kỳ trước; không có khi kỳ trước bằng 0 hoặc thiếu số. */
export function changeText(current: bigint | null, previous: bigint | null) {
  if (current === null || previous === null || previous <= 0n) return null;
  const percent = Number(((current - previous) * 1000n) / previous) / 10;
  const rounded = Math.round(Math.abs(percent));
  return { up: current >= previous, text: `${current >= previous ? "+" : "−"}${rounded}%` };
}
