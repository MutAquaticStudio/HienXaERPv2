import Decimal from "decimal.js";
import Link from "next/link";
import { PackagePlus } from "lucide-react";
import { ActionNotice } from "@/components/sales/action-notice";
import { QuickStockCountButton } from "@/components/inventory/quick-stock-count-button";
import { InventoryDetail, type InventoryQuery } from "@/components/inventory/inventory-detail";
import { activeTab, DetailTabs, type DetailTab } from "@/components/ui/detail-tabs";
import { requireInternalPermission } from "@/lib/access/context";
import { formatVnd, vnd } from "@/lib/core/money";
import { formatQuantity } from "@/lib/core/quantity";
import { createServerSupabase } from "@/lib/supabase/server";
import { shortVnd } from "@/modules/dashboard/format";
import { STOCK_FILTERS, countedMaterials, filterStock, stockFilter, stockRows, stockValue, type StockMaterial, type StockPosition } from "@/modules/inventory/simple-stock";

type Query = InventoryQuery & { tab?: string; loc?: string };

/** V42 (Owner 17/12/2026): one "Kho" screen; the former "Tồn kho" page is its second tab. */
const TABS: DetailTab[] = [{ id: "kho", label: "Còn bán được" }, { id: "ton-kho", label: "Sổ tồn chi tiết" }];
const tabHref = (id: string) => id === "kho" ? "/admin/kho" : `/admin/kho?tab=${id}`;

/**
 * "Kho" theo giao diện gọn (14/12/2026): tiền hàng tồn (theo giá đang nhập, có thể là giá tạm), số mặt hàng sắp hết / hết,
 * mỗi mặt hàng một dòng với số còn bán được. Nút "Hàng về" chỉ cộng kho (không ghi nợ NCC), "Đếm kho" mở phiếu kiểm.
 * Thẻ kho, ngưỡng, chuyển kho ở tab "Tồn kho".
 * Owner 16/12/2026: chỉ hàng hóa (dịch vụ không hiện ở đây). Mặt hàng chưa có lần đếm thật nào mang nhãn "Chưa đếm" và
 * không cộng vào Tiền hàng tồn (số đang ghi có thể là số mẫu).
 */
export default async function SimpleStockPage({ searchParams }: { searchParams: Promise<Query> }) {
  const access = await requireInternalPermission("inventory.read");
  const query = await searchParams;
  const tab = activeTab(TABS, query.tab);
  if (tab === "ton-kho") return <div className="page-stack">
    <header className="page-heading"><div><h1>Kho</h1></div></header>
    <DetailTabs tabs={TABS} active={tab} href={tabHref} label="Màn kho" />
    <InventoryDetail access={access} query={query} />
  </div>;
  const filter = stockFilter(query.loc);
  const search = (query.q ?? "").slice(0, 80);
  const can = { cost: access.permissions.has("inventory.cost.read"), count: access.permissions.has("inventory.count"), adjust: access.permissions.has("inventory.adjust") };
  const supabase = await createServerSupabase();
  const [materialResult, positionResult, alertResult, promisedResult, unitResult, warehouseResult, countResult, countLineResult] = await Promise.all([
    supabase.from("materials").select("id, code, name, base_uom_id").eq("active", true).eq("item_kind", "GOODS").order("name").limit(3000),
    supabase.from("warehouse_inventory_read").select(`material_id, on_hand_base_quantity, available_base_quantity${can.cost ? ", inventory_value_vnd" : ""}`).eq("branch_id", access.branchId).limit(10000),
    supabase.from("low_stock_alert_read").select("material_id").eq("branch_id", access.branchId).limit(5000),
    supabase.rpc("warehouse_stock_promised", { target_branch_id: access.branchId }),
    supabase.from("units_of_measure").select("id, symbol").limit(1000),
    supabase.from("warehouses").select("id, name").eq("branch_id", access.branchId).eq("active", true).order("name").limit(50),
    supabase.from("stock_count_read").select("id").eq("branch_id", access.branchId).eq("state", "APPROVED").limit(5000),
    supabase.from("stock_count_line_read").select("stock_count_id, material_id, reason").eq("branch_id", access.branchId).limit(20000),
  ]);
  if (materialResult.error || positionResult.error || countResult.error || countLineResult.error) throw new Error("Không thể tải tồn kho.");
  const counted = countedMaterials(new Set(((countResult.data ?? []) as { id: string }[]).map((row) => row.id)),
    (countLineResult.data ?? []) as { stock_count_id: string; material_id: string; reason: string | null }[]);
  const symbols = new Map(((unitResult.data ?? []) as { id: string; symbol: string }[]).map((row) => [row.id, row.symbol]));
  const materials: StockMaterial[] = ((materialResult.data ?? []) as { id: string; code: string; name: string; base_uom_id: string }[])
    .map((row) => ({ id: row.id, code: row.code, name: row.name, symbol: symbols.get(row.base_uom_id) ?? "", counted: counted.has(row.id) }));
  const goods = new Set(materials.map((row) => row.id));
  // Only goods: a service (or an inactive material) left with a stock position is not shown and not counted in money.
  const positions = ((positionResult.data ?? []) as unknown as StockPosition[]).filter((row) => goods.has(row.material_id));
  const promised = new Map<string, string>();
  for (const row of (promisedResult.data ?? []) as { material_id: string; promised_base_quantity: string }[]) {
    promised.set(row.material_id, new Decimal(promised.get(row.material_id) ?? 0).plus(row.promised_base_quantity).toFixed());
  }
  const warehouses = (warehouseResult.data ?? []) as { id: string; name: string }[];
  const rows = stockRows(materials, positions, promised, new Set(((alertResult.data ?? []) as { material_id: string }[]).map((row) => row.material_id)));
  const visible = filterStock(rows, filter, search);
  const counts = { "tat-ca": rows.length, "sap-het": rows.filter((row) => row.state === "sap-het").length, het: rows.filter((row) => row.state === "het").length, "chua-dem": rows.filter((row) => !row.counted).length };
  const value = can.cost ? stockValue(positions, new Set(materials.filter((row) => row.counted).map((row) => row.id))) : null;
  const countButtonInTotals = value !== null && counts["chua-dem"] > 0 && can.count && can.adjust && warehouses.length > 0;
  const stockHref = (id: string) => `/admin/kho?tab=ton-kho&card=${id}&material=${id}`;
  const href = (patch: { loc?: string; q?: string }) => {
    const params = new URLSearchParams(Object.entries({ loc: filter === "tat-ca" ? undefined : filter, q: search || undefined, ...patch }).filter((entry): entry is [string, string] => !!entry[1]));
    return params.size ? `/admin/kho?${params}` : "/admin/kho";
  };

  return <div className="page-stack debts simple-stock desk-page">
    <header className="page-heading"><div><h1>Kho</h1><p className="lede">Mỗi mặt hàng một dòng: còn bán được bao nhiêu. Hết hàng và sắp hết ở trên cùng.</p></div></header>
    <DetailTabs tabs={TABS} active={tab} href={tabHref} label="Màn kho" />
    <ActionNotice notice={query.notice} error={query.error} />
    {/* Màn rộng (Owner 20/12): hai ô số liệu và nút Hàng về nằm một hàng ngang; điện thoại như cũ. */}
    <div className="simple-stock-top">
    <div className="debts-totals">
      {value !== null && <div className="simple-stock-value"><small>Tiền hàng tồn</small><strong title={formatVnd(vnd(value.toString()))}>{shortVnd(value)}</strong>
        <span>{counts["chua-dem"] > 0 ? `chỉ tính hàng đã đếm · ${counts["chua-dem"]} mặt hàng chưa đếm` : "theo giá nhập đang ghi"}</span>
        {countButtonInTotals && <QuickStockCountButton warehouses={warehouses} />}</div>}
      <div className="overdue"><small>Cần nhập thêm</small><strong>{counts.het + counts["sap-het"]}</strong><span>{counts.het} hết · {counts["sap-het"]} sắp hết</span></div>
    </div>
    {can.count && can.adjust && <div className={`simple-stock-actions${countButtonInTotals || !warehouses.length ? " single" : ""}`}>
      <Link className="button button-primary" href="/admin/kho/hang-ve"><PackagePlus aria-hidden size={18} />Hàng về</Link>
      {warehouses.length > 0 && !countButtonInTotals && <QuickStockCountButton warehouses={warehouses} />}
    </div>}
    </div>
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
      : <>
      <ul className="simple-stock-list phone-only">{visible.map((row) => <li key={row.id} className={`simple-stock-row ${row.state}`} data-row-href={stockHref(row.id)}>
        <Link href={stockHref(row.id)}>
          <span className="simple-stock-name">{row.name}<small className="mono muted">{row.code}{!row.counted && <span className="simple-stock-uncounted">Chưa đếm</span>}</small></span>
          <span className="simple-stock-qty"><strong>{formatQuantity(row.available)}</strong> {row.symbol}
            <small>{row.state === "het" ? "Hết hàng" : row.state === "sap-het" ? "Sắp hết" : "còn bán được"}</small></span>
        </Link>
        {!new Decimal(row.held).isZero() && <p className="simple-stock-note muted">Trong kho {formatQuantity(row.onHand)} {row.symbol} · đã giữ cho đơn {formatQuantity(row.held)} {row.symbol}</p>}
      </li>)}</ul>
      {/* Màn rộng (Owner 20/12): bảng gọn, mỗi mặt hàng một dòng thấp, bấm cả dòng mở thẻ kho. */}
      <div className="stock-table-wrap wide-only"><table className="ledger-table stock-table">
        <thead><tr><th scope="col"><span>Tên hàng</span></th><th scope="col" className="num"><span>Còn bán được</span></th><th scope="col"><span>Đơn vị</span></th><th scope="col"><span>Trạng thái</span></th></tr></thead>
        <tbody>{visible.map((row) => <tr key={row.id} className={`stock-row ${row.state}`} data-row-href={stockHref(row.id)}>
          <td><Link className="ledger-row-link" href={stockHref(row.id)}>{row.name}</Link><small className="mono muted stock-code">{row.code}</small>
            {!new Decimal(row.held).isZero() && <small className="muted stock-held">Trong kho {formatQuantity(row.onHand)} · đã giữ cho đơn {formatQuantity(row.held)}</small>}</td>
          <td className="num stock-qty">{formatQuantity(row.available)}</td>
          <td>{row.symbol}</td>
          <td className="stock-state">{row.state === "het" ? "Hết hàng" : row.state === "sap-het" ? "Sắp hết" : "Còn hàng"}{!row.counted && <span className="simple-stock-uncounted">Chưa đếm</span>}</td>
        </tr>)}</tbody>
      </table></div>
      </>}
  </div>;
}
