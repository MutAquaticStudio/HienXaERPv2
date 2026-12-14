import Decimal from "decimal.js";
import Link from "next/link";
import { PackagePlus } from "lucide-react";
import { ActionNotice } from "@/components/sales/action-notice";
import { QuickStockCountButton } from "@/components/inventory/quick-stock-count-button";
import { requireInternalPermission } from "@/lib/access/context";
import { formatVnd, vnd } from "@/lib/core/money";
import { formatQuantity } from "@/lib/core/quantity";
import { createServerSupabase } from "@/lib/supabase/server";
import { shortVnd } from "@/modules/dashboard/format";
import { STOCK_FILTERS, filterStock, stockFilter, stockRows, stockValue, type StockMaterial, type StockPosition } from "@/modules/inventory/simple-stock";

type Query = { loc?: string; q?: string; notice?: string; error?: string };

/**
 * "Kho" theo giao diện gọn (14/12/2026): tiền hàng tồn (theo giá đang nhập, có thể là giá tạm), số mặt hàng sắp hết / hết,
 * mỗi mặt hàng một dòng với số còn bán được. Nút "Hàng về" chỉ cộng kho (không ghi nợ NCC), "Đếm kho" mở phiếu kiểm.
 * Thẻ kho, ngưỡng, chuyển kho ở "Xem chi tiết".
 */
export default async function SimpleStockPage({ searchParams }: { searchParams: Promise<Query> }) {
  const access = await requireInternalPermission("inventory.read");
  const query = await searchParams;
  const filter = stockFilter(query.loc);
  const search = (query.q ?? "").slice(0, 80);
  const can = { cost: access.permissions.has("inventory.cost.read"), count: access.permissions.has("inventory.count"), adjust: access.permissions.has("inventory.adjust") };
  const supabase = await createServerSupabase();
  const [materialResult, positionResult, alertResult, promisedResult, unitResult, warehouseResult] = await Promise.all([
    supabase.from("materials").select("id, code, name, base_uom_id").eq("active", true).order("name").limit(3000),
    supabase.from("warehouse_inventory_read").select(`material_id, on_hand_base_quantity, available_base_quantity${can.cost ? ", inventory_value_vnd" : ""}`).eq("branch_id", access.branchId).limit(10000),
    supabase.from("low_stock_alert_read").select("material_id").eq("branch_id", access.branchId).limit(5000),
    supabase.rpc("warehouse_stock_promised", { target_branch_id: access.branchId }),
    supabase.from("units_of_measure").select("id, symbol").limit(1000),
    supabase.from("warehouses").select("id, name").eq("branch_id", access.branchId).eq("active", true).order("name").limit(50),
  ]);
  if (materialResult.error || positionResult.error) throw new Error("Không thể tải tồn kho.");
  const symbols = new Map(((unitResult.data ?? []) as { id: string; symbol: string }[]).map((row) => [row.id, row.symbol]));
  const materials: StockMaterial[] = ((materialResult.data ?? []) as { id: string; code: string; name: string; base_uom_id: string }[])
    .map((row) => ({ id: row.id, code: row.code, name: row.name, symbol: symbols.get(row.base_uom_id) ?? "" }));
  const positions = (positionResult.data ?? []) as unknown as StockPosition[];
  const promised = new Map<string, string>();
  for (const row of (promisedResult.data ?? []) as { material_id: string; promised_base_quantity: string }[]) {
    promised.set(row.material_id, new Decimal(promised.get(row.material_id) ?? 0).plus(row.promised_base_quantity).toFixed());
  }
  const rows = stockRows(materials, positions, promised, new Set(((alertResult.data ?? []) as { material_id: string }[]).map((row) => row.material_id)));
  const visible = filterStock(rows, filter, search);
  const counts = { "tat-ca": rows.length, "sap-het": rows.filter((row) => row.state === "sap-het").length, het: rows.filter((row) => row.state === "het").length };
  const value = can.cost ? stockValue(positions) : null;
  const warehouses = (warehouseResult.data ?? []) as { id: string; name: string }[];
  const href = (patch: { loc?: string; q?: string }) => {
    const params = new URLSearchParams(Object.entries({ loc: filter === "tat-ca" ? undefined : filter, q: search || undefined, ...patch }).filter((entry): entry is [string, string] => !!entry[1]));
    return params.size ? `/admin/kho?${params}` : "/admin/kho";
  };

  return <div className="page-stack debts simple-stock">
    <header className="page-heading"><div><h1>Kho</h1><p className="lede">Mỗi mặt hàng một dòng: còn bán được bao nhiêu. Hết hàng và sắp hết ở trên cùng.</p></div>
      <div className="action-cluster"><Link className="button button-secondary" href="/admin/inventory">Xem chi tiết</Link></div></header>
    <ActionNotice notice={query.notice} error={query.error} />
    <div className="debts-totals">
      {value !== null && <div><small>Tiền hàng tồn</small><strong title={formatVnd(vnd(value.toString()))}>{shortVnd(value)}</strong><span>theo giá nhập đang ghi</span></div>}
      <div className="overdue"><small>Cần nhập thêm</small><strong>{counts.het + counts["sap-het"]}</strong><span>{counts.het} hết · {counts["sap-het"]} sắp hết</span></div>
    </div>
    {can.count && can.adjust && <div className="simple-stock-actions">
      <Link className="button button-primary" href="/admin/kho/hang-ve"><PackagePlus aria-hidden size={18} />Hàng về</Link>
      {warehouses.length > 0 && <QuickStockCountButton warehouses={warehouses} />}
    </div>}
    <form className="debts-search" action="/admin/kho" role="search">
      {filter !== "tat-ca" && <input type="hidden" name="loc" value={filter} />}
      <label className="sr-only" htmlFor="stock-q">Tìm mặt hàng</label>
      <input id="stock-q" name="q" type="search" defaultValue={search} placeholder="Gõ tên hàng" autoComplete="off" />
      <button type="submit" className="button button-secondary">Tìm</button>
    </form>
    <nav className="debts-chips" aria-label="Lọc mặt hàng">
      {STOCK_FILTERS.map((item) => <Link key={item.id} href={href({ loc: item.id === "tat-ca" ? "" : item.id })} aria-current={item.id === filter ? "true" : undefined}>{item.label} {counts[item.id]}</Link>)}
    </nav>
    {!visible.length ? <p className="empty-inline debts-empty">{rows.length ? "Không có mặt hàng nào khớp bộ lọc." : "Chưa có mặt hàng nào đang bán."}</p>
      : <ul className="simple-stock-list">{visible.map((row) => <li key={row.id} className={`simple-stock-row ${row.state}`}>
        <Link href={`/admin/inventory?card=${row.id}&material=${row.id}`}>
          <span className="simple-stock-name">{row.name}<small className="mono muted">{row.code}</small></span>
          <span className="simple-stock-qty"><strong>{formatQuantity(row.available)}</strong> {row.symbol}
            <small>{row.state === "het" ? "Hết hàng" : row.state === "sap-het" ? "Sắp hết" : "còn bán được"}</small></span>
        </Link>
        {!new Decimal(row.held).isZero() && <p className="simple-stock-note muted">Trong kho {formatQuantity(row.onHand)} {row.symbol} · đã giữ cho đơn {formatQuantity(row.held)} {row.symbol}</p>}
      </li>)}</ul>}
  </div>;
}
