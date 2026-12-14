import Decimal from "decimal.js";
import { GoodsInForm, type GoodsInMaterial } from "@/components/inventory/goods-in-form";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { requireInternalPermission } from "@/lib/access/context";
import { createServerSupabase } from "@/lib/supabase/server";

/** "Hàng về" (Kho gọn): cộng hàng vào kho ngay, không ghi nợ nhà cung cấp. */
export default async function GoodsInPage() {
  const access = await requireInternalPermission("inventory.count");
  const supabase = await createServerSupabase();
  const [materialResult, positionResult, unitResult, warehouseResult] = await Promise.all([
    supabase.from("materials").select("id, code, name, base_uom_id").eq("active", true).order("name").limit(3000),
    supabase.from("warehouse_inventory_read").select("material_id, on_hand_base_quantity").eq("branch_id", access.branchId).limit(10000),
    supabase.from("units_of_measure").select("id, symbol").limit(1000),
    supabase.from("warehouses").select("id, name").eq("branch_id", access.branchId).eq("active", true).order("name").limit(50),
  ]);
  if (materialResult.error || positionResult.error || warehouseResult.error) throw new Error("Không thể tải danh sách hàng.");
  const symbols = new Map(((unitResult.data ?? []) as { id: string; symbol: string }[]).map((row) => [row.id, row.symbol]));
  const onHand = new Map<string, Decimal>();
  for (const row of (positionResult.data ?? []) as { material_id: string; on_hand_base_quantity: string }[]) {
    onHand.set(row.material_id, (onHand.get(row.material_id) ?? new Decimal(0)).plus(row.on_hand_base_quantity));
  }
  const materials: GoodsInMaterial[] = ((materialResult.data ?? []) as { id: string; code: string; name: string; base_uom_id: string }[])
    .map((row) => ({ id: row.id, code: row.code, name: row.name, symbol: symbols.get(row.base_uom_id) ?? "", onHand: (onHand.get(row.id) ?? new Decimal(0)).toFixed() }));
  const canAdjust = access.permissions.has("inventory.adjust");

  return <div className="page-stack debts simple-stock">
    <header className="page-heading"><div><Breadcrumb parent={{ href: "/admin/kho", label: "Kho" }} /><h1>Hàng về</h1>
      <p className="lede">Chọn hàng, gõ số lượng về và giá nhập (giá tạm cũng được). Bấm Lưu là kho cộng ngay; không ghi nợ nhà cung cấp.</p></div></header>
    {canAdjust ? <GoodsInForm materials={materials} warehouses={(warehouseResult.data ?? []) as { id: string; name: string }[]} />
      : <p className="empty-inline">Bạn chưa có quyền cân bằng kho nên chưa ghi được hàng về. Nhờ chủ cửa hàng cấp quyền.</p>}
  </div>;
}
