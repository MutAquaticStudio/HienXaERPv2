import Decimal from "decimal.js";
import Link from "next/link";
import { BanknoteArrowUp, PackagePlus, RotateCcw, ShoppingBag } from "lucide-react";
import { ActionNotice } from "@/components/sales/action-notice";
import { requireInternalPermission } from "@/lib/access/context";
import { formatBusinessDate } from "@/lib/core/business-time";
import { formatVnd, vnd } from "@/lib/core/money";
import { formatQuantity } from "@/lib/core/quantity";
import { createServerSupabase } from "@/lib/supabase/server";
import { shortVnd } from "@/modules/dashboard/format";
import { stockRows, type StockMaterial, type StockPosition } from "@/modules/inventory/simple-stock";
import { arrivalWord, groupPayablesBySupplier, ordersNeedingSupply, sortWaiting, supplierDebtTotals,
  type OpenPayable, type SupplyLine, type WaitingPurchase } from "@/modules/purchasing/buying-home";

type Query = { notice?: string; error?: string };
const LIMIT = 5000;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
const money = (value: bigint) => formatVnd(vnd(value.toString()));

/**
 * "Mua hàng" theo giao diện gọn (15/12/2026, Owner): nợ nhà cung cấp ở trên cùng (mỗi NCC một dòng, Trả tiền / Đặt lại),
 * rồi đơn khách còn thiếu hàng (Đặt NCC giao thẳng), hàng sắp hết theo ngưỡng Kho (Đặt mua) và đơn mua chưa về.
 * Danh sách đơn mua đầy đủ vẫn ở "Đơn mua".
 */
export default async function BuyingHomePage({ searchParams }: { searchParams: Promise<Query> }) {
  const access = await requireInternalPermission("purchasing.read");
  const query = await searchParams;
  const can = { payables: access.permissions.has("finance.ap.read"), pay: access.permissions.has("finance.payment.post"),
    create: access.permissions.has("purchasing.create"), orders: access.permissions.has("orders.read"), stock: access.permissions.has("inventory.read"), receive: access.permissions.has("inventory.receive") };
  const day = today();
  const supabase = await createServerSupabase();
  const empty = Promise.resolve({ data: [], error: null });
  const [payableResult, orderResult, waitingResult, unitResult, materialResult, positionResult, alertResult, promisedResult] = await Promise.all([
    can.payables ? supabase.from("payable_read").select("id, supplier_id, supplier_name, source_label, due_date, outstanding_amount_vnd::text, state")
      .eq("branch_id", access.branchId).gt("outstanding_amount_vnd", 0).order("due_date").limit(LIMIT) : empty,
    can.orders ? supabase.from("sales_order_read").select("id, customer_name_snapshot, requested_delivery_at").eq("branch_id", access.branchId)
      .eq("commercial_state", "CONFIRMED").order("requested_delivery_at", { ascending: true, nullsFirst: false }).limit(500) : empty,
    supabase.from("purchase_order_read").select("id, purchase_order_number, supplier_name_snapshot, destination_type, destination_name_snapshot, state, expected_at")
      .eq("branch_id", access.branchId).in("state", ["DRAFT", "CONFIRMED"]).limit(200),
    supabase.from("units_of_measure").select("id, symbol").limit(1000),
    can.stock ? supabase.from("materials").select("id, code, name, base_uom_id").eq("active", true).order("name").limit(3000) : empty,
    can.stock ? supabase.from("warehouse_inventory_read").select("material_id, on_hand_base_quantity, available_base_quantity").eq("branch_id", access.branchId).limit(10000) : empty,
    can.stock ? supabase.from("low_stock_alert_read").select("material_id").eq("branch_id", access.branchId).limit(5000) : empty,
    can.stock ? supabase.rpc("warehouse_stock_promised", { target_branch_id: access.branchId }) : empty,
  ]);
  if (payableResult.error || waitingResult.error) throw new Error("Không thể tải trang Mua hàng.");
  const symbols = new Map(((unitResult.data ?? []) as { id: string; symbol: string }[]).map((row) => [row.id, row.symbol]));

  const debts = groupPayablesBySupplier((payableResult.data ?? []) as OpenPayable[], day);
  const totals = supplierDebtTotals(debts);

  const openOrders = (orderResult.data ?? []) as { id: string; customer_name_snapshot: string; requested_delivery_at: string | null }[];
  const supplyResult = openOrders.length ? await supabase.from("sales_line_supply_read")
    .select("sales_order_line_id, sales_order_id, order_number, material_name_snapshot, ordered_quantity, ordered_uom_id, required_base_quantity, remaining_base_quantity")
    .in("sales_order_id", openOrders.map((order) => order.id)).limit(3000) : { data: [] };
  const needs = ordersNeedingSupply((supplyResult.data ?? []) as SupplyLine[],
    new Map(openOrders.map((order) => [order.id, { customerName: order.customer_name_snapshot, requestedAt: order.requested_delivery_at }])),
    (uomId) => symbols.get(uomId) ?? "");

  const low = new Set(((alertResult.data ?? []) as { material_id: string }[]).map((row) => row.material_id));
  const promised = new Map<string, string>();
  for (const row of (promisedResult.data ?? []) as { material_id: string; promised_base_quantity: string }[]) {
    promised.set(row.material_id, new Decimal(promised.get(row.material_id) ?? 0).plus(row.promised_base_quantity).toFixed());
  }
  const materials: StockMaterial[] = ((materialResult.data ?? []) as { id: string; code: string; name: string; base_uom_id: string }[])
    .filter((row) => low.has(row.id)).map((row) => ({ id: row.id, code: row.code, name: row.name, symbol: symbols.get(row.base_uom_id) ?? "" }));
  const lowStock = stockRows(materials, (positionResult.data ?? []) as StockPosition[], promised, low);

  const waiting = sortWaiting((waitingResult.data ?? []) as WaitingPurchase[]);

  return <div className="page-stack debts buying">
    <header className="page-heading"><div><h1>Mua hàng</h1><p className="lede">Nợ nhà cung cấp, đơn khách còn thiếu hàng và hàng đang chờ về.</p></div>
      <div className="action-cluster"><Link className="button button-secondary" href="/admin/purchase-orders">Tất cả đơn mua</Link></div></header>
    <ActionNotice notice={query.notice} error={query.error} />
    {can.create && <div className="simple-stock-actions buying-actions">
      <Link className="button button-primary" href="/admin/purchase-orders/new"><ShoppingBag aria-hidden size={18} />Tạo đơn mua</Link>
      {can.stock && <Link className="button button-secondary" href="/admin/kho/hang-ve"><PackagePlus aria-hidden size={18} />Hàng về kho</Link>}
    </div>}

    {can.payables && <section className="buying-section" aria-labelledby="buying-debt">
      <h2 id="buying-debt">Nợ nhà cung cấp</h2>
      <div className="debts-totals">
        <div><small>Còn nợ</small><strong title={money(totals.totalVnd)}>{shortVnd(totals.totalVnd)}</strong><span>{debts.length} nhà cung cấp</span></div>
        <div className={totals.overdueVnd > 0n ? "overdue" : undefined}>
          <small>{totals.overdueVnd > 0n ? "Quá hạn" : "Tới hạn trong 7 ngày"}</small>
          <strong title={money(totals.overdueVnd > 0n ? totals.overdueVnd : totals.dueSoonVnd)}>{shortVnd(totals.overdueVnd > 0n ? totals.overdueVnd : totals.dueSoonVnd)}</strong>
          <span>{totals.overdueVnd > 0n && totals.dueSoonVnd > 0n ? `và ${shortVnd(totals.dueSoonVnd)} sắp tới hạn` : totals.overdueVnd > 0n ? "trả sớm cho nhà cung cấp" : totals.dueSoonVnd > 0n ? "cần chuẩn bị tiền" : "chưa có khoản nào tới hạn"}</span>
        </div>
      </div>
      {payableResult.data && payableResult.data.length === LIMIT && <p className="muted">Đang cộng {LIMIT.toLocaleString("vi-VN")} khoản đầu tiên; xem đủ ở “Phải trả nhà cung cấp”.</p>}
      {!debts.length ? <p className="empty-inline debts-empty">Không còn nợ nhà cung cấp nào.</p>
        : <ul className="debts-list">{debts.map((debt) => <li key={debt.supplierId} className="debt-card">
          <div className="debt-card-head">
            <Link href={`/admin/suppliers/${debt.supplierId}`}>{debt.supplierName}</Link>
            <strong>{money(debt.totalVnd)}</strong>
          </div>
          <p className="debt-card-state">{debt.overdueVnd > 0n
            ? <span className="debt-badge late">Quá hạn {money(debt.overdueVnd)} · lâu nhất {debt.oldestOverdueDays} ngày</span>
            : <span className="debt-badge">Hạn gần nhất {formatBusinessDate(debt.nextDue)}</span>}
            <span className="muted"> · {debt.count} khoản</span></p>
          <div className="debt-card-actions">
            {can.create ? <Link className="button button-secondary" href={`/admin/purchase-orders/new?supplier=${debt.supplierId}`}><RotateCcw aria-hidden size={18} />Đặt hàng</Link>
              : <Link className="button button-secondary" href={`/admin/payables?supplier=${debt.supplierId}`}>Xem khoản nợ</Link>}
            {can.pay && <Link className="button button-primary" href={`/admin/mua-hang/tra-tien?supplier=${debt.supplierId}`}><BanknoteArrowUp aria-hidden size={18} />Trả tiền</Link>}
          </div>
        </li>)}</ul>}
    </section>}

    {can.orders && <section className="buying-section" aria-labelledby="buying-needs">
      <h2 id="buying-needs">Đơn khách còn thiếu hàng <span className="muted">{needs.length}</span></h2>
      {!needs.length ? <p className="empty-inline debts-empty">Đơn khách nào cũng đã đủ hàng.</p>
        : <ul className="debts-list">{needs.map((need) => <li key={need.orderId} className="debt-card">
          <div className="debt-card-head">
            <Link href={`/admin/orders/${need.orderId}`}>{need.customerName}</Link>
            <span className="mono muted">{need.orderNumber}</span>
          </div>
          <ul className="buying-lines">{need.lines.map((line) => <li key={line.lineId}>Thiếu <strong>{formatQuantity(line.missing)} {line.symbol}</strong> {line.name}</li>)}</ul>
          <p className="debt-card-state muted">{need.requestedAt ? `Khách cần ${formatBusinessDate(need.requestedAt)}` : "Khách chưa hẹn ngày"}</p>
          <div className="debt-card-actions">
            <Link className="button button-secondary" href={`/admin/orders/${need.orderId}`}>Mở đơn</Link>
            {can.create && <Link className="button button-primary" href={`/admin/purchase-orders/new?salesLineId=${need.lines[0].lineId}`}>Đặt NCC giao thẳng</Link>}
          </div>
        </li>)}</ul>}
    </section>}

    {can.stock && lowStock.length > 0 && <section className="buying-section" aria-labelledby="buying-low">
      <h2 id="buying-low">Hàng sắp hết <span className="muted">{lowStock.length}</span></h2>
      <ul className="simple-stock-list">{lowStock.map((row) => <li key={row.id} className={`simple-stock-row buying-low-row ${row.state}`}>
        <span className="simple-stock-name">{row.name}<small className="muted">{row.state === "het" ? "Hết hàng" : `Còn bán được ${formatQuantity(row.available)} ${row.symbol}`}</small></span>
        {can.create && <Link className="button button-secondary" href={`/admin/purchase-orders/new?material=${row.id}`}>Đặt mua</Link>}
      </li>)}</ul>
    </section>}

    <section className="buying-section" aria-labelledby="buying-waiting">
      <h2 id="buying-waiting">Hàng chờ về <span className="muted">{waiting.length}</span></h2>
      {!waiting.length ? <p className="empty-inline debts-empty">Không có đơn mua nào đang chờ về.</p>
        : <ul className="simple-stock-list">{waiting.map((order) => <li key={order.id} className="simple-stock-row buying-waiting-row">
          <Link href={`/admin/purchase-orders/${order.id}`}>
            <span className="simple-stock-name">{order.supplier_name_snapshot}
              <small className="muted">{order.destination_type === "WAREHOUSE" ? "Về kho" : "Giao thẳng"} · {order.destination_name_snapshot} · <span className="mono">{order.purchase_order_number}</span></small></span>
            <span className="simple-stock-qty"><strong className="buying-when">{arrivalWord(order.expected_at, day)}</strong>
              <small>{order.state === "DRAFT" ? "Chưa chốt với NCC" : "Đã chốt"}</small></span>
          </Link>
          {can.receive && <Link className="button button-primary" href={`/admin/purchase-orders/${order.id}#hang-ve-du`}>{order.destination_type === "WAREHOUSE" ? "Hàng về" : "NCC đã giao"}</Link>}
        </li>)}</ul>}
    </section>
  </div>;
}
