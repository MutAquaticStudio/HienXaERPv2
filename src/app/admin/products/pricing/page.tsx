import { randomUUID } from "node:crypto";
import Link from "next/link";
import { NewPriceBook } from "@/components/pricing/new-price-book";
import { PriceBookCustomers, type BookCustomer } from "@/components/pricing/price-book-customers";
import { PriceBookEditor, type PriceBookRow } from "@/components/pricing/price-book-editor";
import { AutoFilterForm } from "@/components/ui/auto-filter-form";
import { requireInternalPermission } from "@/lib/access/context";
import { ilikePattern, parseCoreListQuery } from "@/lib/core-list";
import { createServerSupabase } from "@/lib/supabase/server";
import { currentBookPrice, latestBookRule, stockSummary, type ListPosition, type ListPriceRule } from "@/modules/catalog/material-list";
import { loadPriceGroups } from "@/modules/pricing/price-groups";
import { readPricingClock } from "@/modules/pricing/request-clock";

const PRICE_BOOK_LIMIT = 500;
type MaterialRow = { id: string; code: string; name: string; group_id: string; base_uom_id: string };

function businessToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

type BookRule = ListPriceRule & { customer_tier_code: string | null };

/**
 * Price book: selling prices per material in its base unit (owner decision D4), for the general (retail) book or a
 * customer price group such as Sỉ / Đại lý (D11). Prices of the other selling units are shown for reference; they are
 * set in the material's "Đơn vị tính & giá".
 */
export default async function PriceBookPage({ searchParams }: { searchParams: Promise<{ q?: string; group?: string; book?: string }> }) {
  const access = await requireInternalPermission("pricing.read");
  const query = await searchParams;
  const q = parseCoreListQuery({ q: query.q }).q;
  const group = /^[0-9a-f-]{36}$/i.test(query.group ?? "") ? query.group! : "";
  const canManage = access.permissions.has("pricing.manage");
  const showCost = access.permissions.has("inventory.read") && access.permissions.has("inventory.cost.read");
  const supabase = await createServerSupabase();
  let request = supabase.from("materials").select("id, code, name, group_id, base_uom_id", { count: "exact" }).eq("active", true).eq("sale_enabled", true);
  if (q) request = request.or(`code.ilike.${ilikePattern(q)},name.ilike.${ilikePattern(q)}`);
  if (group) request = request.eq("group_id", group);
  const [materialResult, groupResult, unitResult, now, priceGroups] = await Promise.all([
    request.order("name").order("id").limit(PRICE_BOOK_LIMIT),
    supabase.from("material_groups").select("id, name").order("name").limit(500),
    supabase.from("units_of_measure").select("id, symbol").limit(1000),
    readPricingClock(),
    loadPriceGroups(supabase, access.branchId),
  ]);
  const book = priceGroups.find((item) => item.code === query.book && item.active) ?? null;
  if (materialResult.error || groupResult.error || unitResult.error) throw new Error("Không thể tải bảng giá.");
  const materials = (materialResult.data ?? []) as MaterialRow[];
  const ids = materials.map((row) => row.id);
  const none = Promise.resolve({ data: [] as never[], error: null });
  const [ruleResult, stockResult, customerResult, conversionResult] = await Promise.all([
    ids.length ? supabase.from("pricing_rule_read").select("id, material_id, scope_type, customer_tier_code, price_uom_id, unit_price_vnd::text, version, active, effective_from, effective_to").eq("branch_id", access.branchId).in("scope_type", book ? ["DEFAULT", "CUSTOMER_TIER"] : ["DEFAULT"]).eq("active", true).in("material_id", ids).limit(5000) : none,
    showCost && ids.length ? supabase.from("warehouse_inventory_read").select("material_id, warehouse_id, on_hand_base_quantity::text, available_base_quantity::text, inventory_value_vnd::text").eq("branch_id", access.branchId).in("material_id", ids).limit(5000) : none,
    book && canManage ? supabase.from("customers").select("id, code, display_name, tier_code").eq("branch_id", access.branchId).eq("active", true).order("display_name").limit(2000) : none,
    // Các đơn vị bán khác của vật tư (xe cn nhỏ, ô tô, tấn…): cùng danh sách đơn vị mà đơn bán và app khách dùng.
    ids.length ? supabase.from("material_uom_conversions").select("material_id, from_uom_id, to_uom_id, numerator::text, denominator::text").in("material_id", ids).eq("active", true).eq("settlement_allowed", true).limit(5000) : none,
  ]);
  const groupNames = new Map(priceGroups.map((item) => [item.code, item.name]));
  const bookCustomers: BookCustomer[] = ((customerResult.data ?? []) as { id: string; code: string; display_name: string; tier_code: string | null }[])
    .map((row) => ({ id: row.id, code: row.code, name: row.display_name, tierCode: row.tier_code, tierName: row.tier_code ? groupNames.get(row.tier_code) ?? row.tier_code : null }));
  if (ruleResult.error || stockResult.error || conversionResult.error) throw new Error("Không thể tải giá hiện tại.");
  const allRules = (ruleResult.data ?? []) as unknown as BookRule[];
  const generalRules = allRules.filter((rule) => rule.scope_type === "DEFAULT");
  const rules = book ? allRules.filter((rule) => rule.scope_type === "CUSTOMER_TIER" && rule.customer_tier_code === book.code) : generalRules;
  const positions = (stockResult.data ?? []) as unknown as ListPosition[];
  const groups = new Map((groupResult.data ?? []).map((row) => [row.id, row.name]));
  const units = new Map((unitResult.data ?? []).map((row) => [row.id, row.symbol]));
  const conversions = (conversionResult.data ?? []) as unknown as { material_id: string; from_uom_id: string; to_uom_id: string; numerator: string; denominator: string }[];
  const rows: PriceBookRow[] = materials.map((material) => {
    const target = latestBookRule(rules, material.id, material.base_uom_id);
    const unitRows = [...new Map(conversions.filter((row) => row.material_id === material.id && row.to_uom_id === material.base_uom_id && row.from_uom_id !== material.base_uom_id)
      .map((row) => [row.from_uom_id, row])).values()].map((row) => {
        const unitTarget = latestBookRule(rules, material.id, row.from_uom_id);
        return { uomId: row.from_uom_id, uom: units.get(row.from_uom_id) ?? "Đơn vị", numerator: row.numerator, denominator: row.denominator,
          currentVnd: currentBookPrice(rules, material.id, row.from_uom_id, now),
          generalVnd: book ? currentBookPrice(generalRules, material.id, row.from_uom_id, now) : undefined,
          target: unitTarget?.id ? { ruleId: unitTarget.id, version: unitTarget.version } : null };
      }).sort((a, b) => Number(a.numerator) / Number(a.denominator) - Number(b.numerator) / Number(b.denominator));
    const otherUnits = [...new Set(rules.filter((rule) => rule.material_id === material.id && rule.price_uom_id !== material.base_uom_id).map((rule) => rule.price_uom_id))]
      .flatMap((uomId) => { const price = currentBookPrice(rules, material.id, uomId, now); return price ? [`${units.get(uomId) ?? "Đơn vị"} ${new Intl.NumberFormat("vi-VN").format(BigInt(price))} ₫`] : []; });
    return {
      materialId: material.id, code: material.code, name: material.name, group: groups.get(material.group_id) ?? "Chưa phân nhóm",
      uomId: material.base_uom_id, uom: units.get(material.base_uom_id) ?? "Đơn vị",
      currentVnd: currentBookPrice(rules, material.id, material.base_uom_id, now),
      generalVnd: book ? currentBookPrice(generalRules, material.id, material.base_uom_id, now) : undefined, otherUnits, units: unitRows,
      costVnd: showCost ? stockSummary(positions, material.id)?.averageCostVnd ?? null : null,
      target: target?.id ? { ruleId: target.id, version: target.version } : null,
    };
  });
  const total = materialResult.count ?? rows.length;

  return <div className="page-stack">
    <header className="page-heading"><div><h1>Giá bán</h1><p className="lede">{book ? `Giá cho nhóm khách “${book.name}”: khách trong nhóm được giá này thay cho giá chung.` : "Giá bán chung (giá lẻ) theo đơn vị gốc."} Sửa trực tiếp hoặc tăng/giảm hàng loạt, rồi lưu một lần.</p></div>
      <div className="action-cluster"><Link className="button button-secondary" href="/admin/settings/pricing">Giá theo khách & lịch sử</Link>
        {canManage && <NewPriceBook takenCodes={priceGroups.map((item) => item.code)} takenNames={priceGroups.filter((item) => item.active).map((item) => item.name)} />}</div>
    </header>
    <AutoFilterForm className="card card-pad price-book-filters" aria-label="Bộ lọc bảng giá">
      <label>Bảng giá<select name="book" defaultValue={book?.code ?? ""}><option value="">Giá chung (giá lẻ)</option>{priceGroups.filter((item) => item.active).map((item) => <option key={item.code} value={item.code}>{/^nhóm\s/i.test(item.name) ? item.name : `Nhóm ${item.name}`}</option>)}</select></label>
      <label>Tìm vật tư<input type="search" name="q" defaultValue={q} placeholder="Mã hoặc tên" /></label>
      <label>Nhóm vật tư<select name="group" defaultValue={group}><option value="">Tất cả</option>{[...groups].map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      {(q || group || book) && <Link className="code-link" href="/admin/products/pricing">Xóa lọc</Link>}
    </AutoFilterForm>
    {total > rows.length && <p className="quality-callout">Đang hiện {rows.length}/{total} vật tư. Lọc theo nhóm hoặc tên để sửa phần còn lại (mỗi lần lưu tối đa {PRICE_BOOK_LIMIT} dòng).</p>}
    {book && canManage && !customerResult.error && <PriceBookCustomers code={book.code} name={book.name} customers={bookCustomers} canAssign={canManage && access.permissions.has("customers.manage")} />}
    <PriceBookEditor key={book?.code ?? "general"} rows={rows} operationId={randomUUID()} today={businessToday()} canManage={canManage} showCost={showCost} tierCode={book?.code} />
  </div>;
}
