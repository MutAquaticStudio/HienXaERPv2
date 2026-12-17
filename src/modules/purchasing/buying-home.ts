import Decimal from "decimal.js";
import { groupDebtsByCustomer } from "@/modules/finance/customer-debts";

/** One open payable (payable_read with outstanding > 0). */
export type OpenPayable = { id: string; supplier_id: string; supplier_name: string; source_label: string; due_date: string;
  outstanding_amount_vnd: string; state: string };

export type SupplierDebt = { supplierId: string; supplierName: string; totalVnd: bigint; overdueVnd: bigint; dueSoonVnd: bigint;
  /** The earliest due date still owed (YYYY-MM-DD). */
  nextDue: string; oldestOverdueDays: number; count: number };

const SOON_DAYS = 7;
const addDays = (day: string, count: number) => new Date(Date.parse(`${day}T00:00:00Z`) + count * 86_400_000).toISOString().slice(0, 10);

/**
 * "Mua hàng" gọn (15/12/2026, Owner: trang đầu là nợ nhà cung cấp): mỗi nhà cung cấp một dòng, đã cộng sẵn — quá hạn lâu
 * nhất ở trên, rồi nợ nhiều nhất (cùng thứ tự với Công nợ khách). "Sắp tới hạn" = chưa quá hạn, hạn trong 7 ngày tới.
 */
export function groupPayablesBySupplier(rows: OpenPayable[], today: string): SupplierDebt[] {
  const soon = addDays(today, SOON_DAYS);
  const grouped = groupDebtsByCustomer(rows.map((row) => ({ id: row.id, customer_id: row.supplier_id, customer_name: row.supplier_name,
    site_name: null, source_label: row.source_label, due_date: row.due_date, outstanding_amount_vnd: row.outstanding_amount_vnd, state: row.state })), today);
  return grouped.map((debt) => ({
    supplierId: debt.customerId, supplierName: debt.customerName, totalVnd: debt.totalVnd, overdueVnd: debt.overdueVnd,
    oldestOverdueDays: debt.oldestOverdueDays, count: debt.lines.length,
    nextDue: debt.lines.reduce((min, line) => line.due_date.slice(0, 10) < min ? line.due_date.slice(0, 10) : min, debt.lines[0].due_date.slice(0, 10)),
    dueSoonVnd: debt.lines.filter((line) => line.state !== "OVERDUE" && line.due_date.slice(0, 10) <= soon)
      .reduce((sum, line) => sum + BigInt(line.outstanding_amount_vnd || "0"), 0n),
  }));
}

export function supplierDebtTotals(debts: SupplierDebt[]) {
  return debts.reduce((sum, debt) => ({ totalVnd: sum.totalVnd + debt.totalVnd, overdueVnd: sum.overdueVnd + debt.overdueVnd,
    dueSoonVnd: sum.dueSoonVnd + debt.dueSoonVnd }), { totalVnd: 0n, overdueVnd: 0n, dueSoonVnd: 0n });
}

/** A line of a confirmed sales order (sales_line_supply_read). */
export type SupplyLine = { sales_order_line_id: string; sales_order_id: string; order_number: string; material_name_snapshot: string;
  ordered_quantity: string; ordered_uom_id: string; required_base_quantity: string; remaining_base_quantity: string };
export type OrderNeed = { orderId: string; orderNumber: string; customerName: string; requestedAt: string | null;
  lines: { lineId: string; name: string; missing: string; symbol: string }[] };

/**
 * Đơn khách còn thiếu nguồn hàng: dòng của đơn đã xác nhận mà phần đã phân nguồn (kho hoặc NCC giao thẳng) chưa đủ.
 * Số thiếu đổi về đơn vị khách đặt theo đúng tỉ lệ của dòng (số lượng đặt / số lượng cơ sở). Đơn cần giao sớm nhất ở trên.
 */
export function ordersNeedingSupply(lines: SupplyLine[], orders: Map<string, { customerName: string; requestedAt: string | null }>,
  symbolOf: (uomId: string) => string): OrderNeed[] {
  const byOrder = new Map<string, OrderNeed>();
  for (const line of lines) {
    const order = orders.get(line.sales_order_id);
    const remaining = new Decimal(line.remaining_base_quantity || "0");
    const required = new Decimal(line.required_base_quantity || "0");
    if (!order || remaining.lte(0) || required.lte(0)) continue;
    const missing = remaining.times(line.ordered_quantity).dividedBy(required).toDecimalPlaces(6);
    const need = byOrder.get(line.sales_order_id) ?? { orderId: line.sales_order_id, orderNumber: line.order_number, customerName: order.customerName, requestedAt: order.requestedAt, lines: [] };
    need.lines.push({ lineId: line.sales_order_line_id, name: line.material_name_snapshot, missing: missing.toFixed(), symbol: symbolOf(line.ordered_uom_id) });
    byOrder.set(line.sales_order_id, need);
  }
  return [...byOrder.values()].sort((a, b) => (a.requestedAt ?? "9999").localeCompare(b.requestedAt ?? "9999") || a.orderNumber.localeCompare(b.orderNumber));
}

/** A purchase order still to arrive (DRAFT or CONFIRMED). */
export type WaitingPurchase = { id: string; purchase_order_number: string; supplier_name_snapshot: string; destination_type: string;
  destination_name_snapshot: string; state: string; expected_at: string | null };

/** "dd/mm" or "hôm nay" / "ngày mai" / "hôm qua" for an expected day; "Chưa hẹn" when none. */
export function arrivalWord(expectedAt: string | null, today: string) {
  if (!expectedAt) return "Chưa hẹn ngày";
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(expectedAt));
  if (day === today) return "Về hôm nay";
  if (day === addDays(today, 1)) return "Về ngày mai";
  const [, month, date] = day.split("-");
  return day < today ? `Trễ, hẹn ${date}/${month}` : `Hẹn ${date}/${month}`;
}

/** Đơn chưa về, đơn trễ hẹn và đơn về sớm nhất ở trên; đơn chưa hẹn ngày cuối cùng. */
export function sortWaiting(rows: WaitingPurchase[]) {
  return [...rows].sort((a, b) => (a.expected_at ?? "9999").localeCompare(b.expected_at ?? "9999") || a.purchase_order_number.localeCompare(b.purchase_order_number));
}

/**
 * Tên nhà cung cấp có ghi chú trong ngoặc ở cuối ("Văn An (sắt, giao thẳng cho khách)"): tách để hiện tên chính to, ghi chú
 * nhỏ bên dưới. Chỉ đổi cách hiện, tên trong dữ liệu giữ nguyên.
 */
export function splitSupplierName(name: string): { main: string; note: string | null } {
  const match = /^(.+?)\s*\(([^()]+)\)\s*$/.exec(name.trim());
  return match && match[1].trim() ? { main: match[1].trim(), note: match[2].trim() } : { main: name.trim(), note: null };
}

/** Nhà cung cấp đang quá hạn và số ngày quá hạn lâu nhất (dòng nhỏ dưới thẻ Quá hạn). */
export function overdueSuppliers(debts: SupplierDebt[]) {
  const late = debts.filter((debt) => debt.overdueVnd > 0n);
  return { count: late.length, oldestDays: late.reduce((max, debt) => Math.max(max, debt.oldestOverdueDays), 0) };
}

/** Khối "Đơn mua gần đây": đơn đã về / chờ về / đã hủy theo trạng thái đơn mua. */
export function purchaseArrival(state: string) {
  return state === "CLOSED" ? { label: "Đã về", tone: "done" } : state === "CANCELLED" ? { label: "Đã hủy", tone: "muted" } : { label: "Chờ về", tone: "waiting" };
}
