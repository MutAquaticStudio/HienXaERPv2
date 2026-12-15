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

export type ProfitNumbers = { revenueVnd: bigint | null; profitVnd: bigint | null; grossVnd: bigint | null; expenseVnd: bigint | null; missingCost: boolean };
/** Lãi trong kỳ từ sổ lãi lỗ (doanh thu − giá vốn − chi phí vận hành). Thiếu giá vốn thì không đưa ra con số. */
export async function loadProfit(db: Rpc, branchId: string, from: string, to: string): Promise<ProfitNumbers> {
  const { data, error } = await db.rpc("finance_dashboard_snapshot", { target_branch_id: branchId, from_inclusive: dayStart(from).toISOString(),
    to_exclusive: nextDay(to).toISOString(), knowledge_cutoff: new Date().toISOString() });
  if (error) throw new Error("Không tải được lãi lỗ.");
  const snapshot = data as Record<string, { value_vnd?: string | number | null; quality?: string }>;
  return {
    revenueVnd: big(snapshot.revenue?.value_vnd), profitVnd: big(snapshot.operating_profit?.value_vnd), grossVnd: big(snapshot.gross_profit?.value_vnd), expenseVnd: big(snapshot.operating_expense?.value_vnd),
    missingCost: snapshot.gross_profit?.quality === "INCOMPLETE",
  };
}

/** Mọi ngày của kỳ, kể cả ngày không bán, để cột ngày không bị hụt. */
export function everyDay(from: string, to: string) {
  const days: string[] = [];
  for (let at = Date.parse(`${from}T00:00:00Z`); at <= Date.parse(`${to}T00:00:00Z`); at += 86_400_000) days.push(new Date(at).toISOString().slice(0, 10));
  return days;
}

async function centerRows(db: Rpc, branchId: string, key: string, from: string, to: string, what: string) {
  const { data, error } = await db.rpc("report_center", { target_branch_id: branchId, report_key: key, from_date: from, to_date: to, target_warehouse_id: null });
  if (error) throw new Error(`Không tải được ${what}.`);
  return ((data as { rows?: Record<string, unknown>[] } | null)?.rows ?? []);
}

export type TopGood = { code: string; name: string; amountVnd: bigint; quantities: { quantity: string; unit: string }[] };
/** Hàng bán chạy theo tiền hàng đã giao trong kỳ; một vật tư bán nhiều đơn vị thì gộp lại một dòng. */
export async function loadTopGoods(db: Rpc, branchId: string, from: string, to: string, limit = 10): Promise<TopGood[]> {
  const byCode = new Map<string, TopGood>();
  for (const row of await centerRows(db, branchId, "GOODS_SALES", from, to, "hàng bán chạy")) {
    const code = String(row.code ?? row.label);
    const item = byCode.get(code) ?? { code, name: String(row.label ?? code), amountVnd: 0n, quantities: [] };
    item.amountVnd += big(row.amount_vnd) ?? 0n;
    if (row.quantity !== undefined && row.quantity !== null) item.quantities.push({ quantity: String(row.quantity), unit: String(row.unit ?? "") });
    byCode.set(code, item);
  }
  return [...byCode.values()].sort((a, b) => a.amountVnd === b.amountVnd ? 0 : a.amountVnd > b.amountVnd ? -1 : 1).slice(0, limit);
}

export type TopCustomer = { name: string; orders: number; amountVnd: bigint };
/** Khách mua nhiều trong kỳ (cùng nguồn "Bán hàng theo khách"). */
export async function loadTopCustomers(db: Rpc, branchId: string, from: string, to: string, limit = 10): Promise<TopCustomer[]> {
  const rows = await centerRows(db, branchId, "SALES_BY_CUSTOMER", from, to, "khách mua nhiều");
  return rows.map((row) => ({ name: String(row.label ?? ""), orders: Number(row.documents ?? 0), amountVnd: big(row.amount_vnd) ?? 0n }))
    .filter((row) => row.amountVnd > 0n).slice(0, limit);
}

export type TopDebt = { name: string; code: string; totalVnd: bigint; over60Vnd: bigint; lateVnd: bigint };
/** Khách nợ nhiều tính tới hôm nay (không theo kỳ): tổng nợ, phần quá hạn, phần quá hạn trên 60 ngày. */
export type DebtBuckets = { notDueVnd: bigint; lateVnd: bigint; over60Vnd: bigint };
export async function loadTopDebts(db: Rpc, branchId: string, today: string, limit = 10): Promise<{ rows: TopDebt[]; totalVnd: bigint; customers: number; buckets: DebtBuckets }> {
  const rows = (await centerRows(db, branchId, "CUSTOMER_DEBT", today, today, "công nợ khách")).map((row) => {
    const d30 = big(row.d30_vnd) ?? 0n, d60 = big(row.d60_vnd) ?? 0n, d90 = big(row.d90_vnd) ?? 0n;
    return { name: String(row.label ?? ""), code: String(row.code ?? ""), totalVnd: big(row.total_vnd) ?? 0n, over60Vnd: d90, lateVnd: d30 + d60 + d90 };
  }).filter((row) => row.totalVnd > 0n);
  const totalVnd = rows.reduce((sum, row) => sum + row.totalVnd, 0n);
  const late = rows.reduce((sum, row) => sum + row.lateVnd, 0n);
  const over60 = rows.reduce((sum, row) => sum + row.over60Vnd, 0n);
  return { rows: rows.slice(0, limit), totalVnd, customers: rows.length,
    buckets: { notDueVnd: totalVnd - late, lateVnd: late - over60, over60Vnd: over60 } };
}

const FIXED_SPEND_LABELS: Record<string, string> = { "Chi phi khac": "Chi phí khác", "Hoa hong ban hang": "Hoa hồng bán hàng", "Chi phi nhan su van hanh": "Chi phí nhân sự vận hành" };
export type SpendItem = { label: string; amountVnd: bigint };
/**
 * Tiền chi vào đâu trong kỳ: chi phí đã duyệt theo loại chi + thu nhập nhân sự vận hành / hoa hồng đã duyệt
 * (cùng nguồn báo cáo "Chi phí vận hành"). Quá 7 loại thì gộp phần còn lại vào "Các khoản khác".
 */
export async function loadSpending(db: Rpc, branchId: string, from: string, to: string, limit = 7): Promise<{ ready: boolean; totalVnd: bigint; items: SpendItem[] }> {
  const { data, error } = await db.rpc("finance_dashboard_detail", { target_branch_id: branchId, from_inclusive: dayStart(from).toISOString(),
    to_exclusive: nextDay(to).toISOString(), knowledge_cutoff: new Date().toISOString(), target_customer_id: null, target_site_id: null,
    target_sales_employee_id: null, target_activity_kind: null });
  if (error) throw new Error("Không tải được chi phí.");
  const breakdown = (data as { expense_breakdown?: { quality?: string; items?: { label: string; amount_vnd: string | number }[] } } | null)?.expense_breakdown;
  if (breakdown?.quality !== "READY") return { ready: false, totalVnd: 0n, items: [] };
  const byLabel = new Map<string, bigint>();
  for (const item of breakdown.items ?? []) {
    const label = FIXED_SPEND_LABELS[item.label] ?? item.label;
    byLabel.set(label, (byLabel.get(label) ?? 0n) + (big(item.amount_vnd) ?? 0n));
  }
  const all = [...byLabel].map(([label, amountVnd]) => ({ label, amountVnd })).filter((item) => item.amountVnd > 0n)
    .sort((a, b) => a.amountVnd === b.amountVnd ? a.label.localeCompare(b.label, "vi") : a.amountVnd > b.amountVnd ? -1 : 1);
  const totalVnd = all.reduce((sum, item) => sum + item.amountVnd, 0n);
  if (all.length <= limit) return { ready: true, totalVnd, items: all };
  const rest = all.slice(limit - 1).reduce((sum, item) => sum + item.amountVnd, 0n);
  return { ready: true, totalVnd, items: [...all.slice(0, limit - 1), { label: "Các khoản khác", amountVnd: rest }] };
}
