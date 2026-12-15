type Rpc = { rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> };

const dayStart = (day: string) => new Date(`${day}T00:00:00+07:00`);
const nextDay = (day: string) => { const end = dayStart(day); end.setUTCDate(end.getUTCDate() + 1); return end; };
const big = (value: unknown) => typeof value === "string" && /^-?\d+$/.test(value) ? BigInt(value) : typeof value === "number" ? BigInt(Math.trunc(value)) : null;

export type SalesNumbers = { revenueVnd: bigint; orders: number; byDay: Map<string, bigint> };
/** Doanh thu đã giao / dịch vụ đã xác minh trong kỳ (cùng nguồn với báo cáo "Bán hàng theo thời gian"). */
export async function loadSales(db: Rpc, branchId: string, from: string, to: string): Promise<SalesNumbers> {
  const { data, error } = await db.rpc("report_center", { target_branch_id: branchId, report_key: "SALES_BY_DAY", from_date: from, to_date: to, target_warehouse_id: null });
  if (error) throw new Error("Không tải được doanh thu.");
  const result = data as { rows?: { label: string; documents: number | string; amount_vnd: string }[] };
  const rows = result.rows ?? [];
  return {
    revenueVnd: rows.reduce((sum, row) => sum + (big(row.amount_vnd) ?? 0n), 0n),
    orders: rows.reduce((sum, row) => sum + Number(row.documents ?? 0), 0),
    byDay: new Map(rows.map((row) => [row.label, big(row.amount_vnd) ?? 0n])),
  };
}

export type ProfitNumbers = { profitVnd: bigint | null; grossVnd: bigint | null; expenseVnd: bigint | null; missingCost: boolean };
/** Lãi trong kỳ từ sổ lãi lỗ (doanh thu − giá vốn − chi phí vận hành). Thiếu giá vốn thì không đưa ra con số. */
export async function loadProfit(db: Rpc, branchId: string, from: string, to: string): Promise<ProfitNumbers> {
  const { data, error } = await db.rpc("finance_dashboard_snapshot", { target_branch_id: branchId, from_inclusive: dayStart(from).toISOString(),
    to_exclusive: nextDay(to).toISOString(), knowledge_cutoff: new Date().toISOString() });
  if (error) throw new Error("Không tải được lãi lỗ.");
  const snapshot = data as Record<string, { value_vnd?: string | number | null; quality?: string }>;
  return {
    profitVnd: big(snapshot.operating_profit?.value_vnd), grossVnd: big(snapshot.gross_profit?.value_vnd), expenseVnd: big(snapshot.operating_expense?.value_vnd),
    missingCost: snapshot.gross_profit?.quality === "INCOMPLETE",
  };
}

/** Mọi ngày của kỳ, kể cả ngày không bán, để cột ngày không bị hụt. */
export function everyDay(from: string, to: string) {
  const days: string[] = [];
  for (let at = Date.parse(`${from}T00:00:00Z`); at <= Date.parse(`${to}T00:00:00Z`); at += 86_400_000) days.push(new Date(at).toISOString().slice(0, 10));
  return days;
}
