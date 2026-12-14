#!/usr/bin/env node
// Sao lưu dữ liệu Supabase của app: đọc mọi bảng trong schema public qua REST, mỗi bảng ghi thành một file JSON.
// Chỉ ĐỌC, không ghi gì vào cơ sở dữ liệu. Khóa lấy từ .env.local / .env của dự án và không bao giờ in ra màn hình.
//
// Cách chạy (ở thư mục gốc dự án):  node scripts/sao-luu/sao-luu-du-lieu.mjs [tên-thư-mục]
//   mặc định ghi vào sao-luu/<ngày hôm nay>; ví dụ: node scripts/sao-luu/sao-luu-du-lieu.mjs 2026-12-16
// Cần trong .env.local hoặc .env:  NEXT_PUBLIC_SUPABASE_URL  và  SUPABASE_SECRET_KEY (khóa bí mật, sb_secret_… hoặc service_role).
// Thư mục sao-luu/ đã nằm trong .gitignore: dữ liệu khách không bị đẩy lên GitHub.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function readEnv() {
  const env = {};
  for (const file of [".env", ".env.local"]) { // .env.local đọc sau nên được ưu tiên
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      let value = m[2];
      if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
      env[m[1]] = value;
    }
  }
  return { ...env, ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k in env || k.startsWith("SUPABASE") || k.startsWith("NEXT_PUBLIC_SUPABASE"))) };
}

const env = readEnv();
const url = (env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const key = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY ?? "";
if (!url || !key) {
  console.error("Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SECRET_KEY trong .env.local / .env của dự án.");
  process.exit(1);
}
const project = url.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1] ?? url;
const day = process.argv[2] ?? new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
const outDir = join("sao-luu", day);
mkdirSync(outDir, { recursive: true });

const headers = { apikey: key, Authorization: `Bearer ${key}`, Accept: "application/json" };
const safe = (text) => String(text).split(key).join("<khóa>"); // không bao giờ để lộ khóa trong thông báo lỗi

// 167 bảng của schema public trên Production (đọc ngày 14/12/2026). Bảng mới hơn danh sách này vẫn được sao lưu nếu REST thấy nó.
const KNOWN = `advance_allocations advances ai_actions ai_chat_messages ai_proposals ai_usage_log announcement_lines announcement_seen announcements
attendance_periods attendance_records attendance_settings audit_events automation_rule_recipients automation_rules bank_transactions branch_operation_settings
branches cash_opening_balances command_receipts commission_reconciliation_cases commission_review_resolutions company_profile compensation_manual_bases
compensation_recognition_policies compensation_rules conversation_participants conversations credit_commitments customer_credit_funds
customer_credit_settlements customer_credits customer_portal_memberships customer_price_groups customer_sites customers deliveries delivery_assignments
delivery_dispatch_exclusions delivery_dispatch_proposals delivery_expense_sources delivery_handoff_lines delivery_handoff_portal_evidence delivery_handoffs
delivery_lines delivery_result_lines delivery_results delivery_verification_lines delivery_verifications direct_cost_entries earning_events
employee_branch_access employee_permission_grants employees evidence_objects expense_categories expenses finance_accounts gps_positions
gps_tracking_sessions inventory_movements inventory_opening_sources inventory_reservations inventory_stock_thresholds invoice_adjustment_drafts
invoice_coverage invoice_draft_lines invoice_intents machines material_groups material_uom_conversions material_variant_groups materials messages
notification_builtin_settings notification_quiet_hours notification_reads notifications opening_balance_sources outbound_jobs payable_adjustments
payable_obligations payment_allocations payment_notice_match_reversals payment_notice_matches payment_notice_review_events payment_notices
payment_reconciliation_matches payment_request_lines payment_request_payments payment_requests payments payroll_components payroll_holidays payroll_lines
payroll_periods permissions portal_evidence_objects portal_link_requests pricing_rules purchase_invoice_registry purchase_order_dispatches
purchase_order_lines purchase_orders purchase_price_rules purchase_receipt_lines purchase_receipts push_subscriptions quotation_acceptances
quotation_change_requests quotation_lines quotation_pdf_artifacts quotation_revisions quotations receivable_adjustments receivable_obligations
report_export_jobs return_cases revenue_adjustments revenue_entries role_permissions roles route_plan_stops route_plans routing_settings salary_profiles
sales_order_credit_overrides sales_order_lines sales_order_sourcing_runs sales_orders service_jobs service_pay_rates service_requests service_types
service_verifications service_work_logs shift_assignments stock_count_lines stock_count_observations stock_counts supplier_contacts supplier_credit_funds
supplier_credit_settlements supplier_document_lines supplier_documents supplier_fulfillment_lines supplier_fulfillments supplier_materials
supplier_return_cases supplier_return_credits supplier_return_events suppliers supply_allocations transport_pay_rates units_of_measure vehicles
warehouse_transfer_events warehouse_transfers warehouses work_item_assignments work_item_heartbeats work_item_results work_item_verifications work_items
work_result_portal_evidence work_shifts worker_positions`.split(/\s+/).filter(Boolean);

async function exposedNames() {
  try {
    const res = await fetch(`${url}/rest/v1/`, { headers: { ...headers, Accept: "application/openapi+json" } });
    if (!res.ok) return [];
    const spec = await res.json();
    return Object.keys(spec.paths ?? {}).filter((p) => /^\/[a-z0-9_]+$/.test(p)).map((p) => p.slice(1));
  } catch { return []; }
}

async function dumpTable(table) {
  const pageSize = 1000;
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const res = await fetch(`${url}/rest/v1/${table}?select=*&offset=${offset}&limit=${pageSize}`, {
      headers: { ...headers, "Accept-Profile": "public", Prefer: "count=exact" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${safe((await res.text()).slice(0, 200))}`);
    const page = await res.json();
    rows.push(...page);
    const total = Number(res.headers.get("content-range")?.split("/")[1]);
    if (page.length < pageSize || (Number.isFinite(total) && rows.length >= total)) {
      if (Number.isFinite(total) && rows.length !== total) throw new Error(`đọc được ${rows.length} dòng nhưng bảng có ${total} dòng`);
      return rows;
    }
  }
}

const exposed = await exposedNames();
const extra = exposed.filter((name) => !KNOWN.includes(name) && !/_read$|_view$/.test(name));
const tables = [...KNOWN, ...extra];
const summary = [];
let failed = 0;
for (const table of tables) {
  try {
    const rows = await dumpTable(table);
    writeFileSync(join(outDir, `${table}.json`), JSON.stringify(rows, null, 1));
    summary.push({ bang: table, so_dong: rows.length });
  } catch (error) {
    failed += 1;
    summary.push({ bang: table, so_dong: `LỖI – ${safe(error.message)}` });
  }
}
writeFileSync(join(outDir, "_tong-hop.json"), JSON.stringify({ du_an: project, thoi_diem: new Date().toISOString(), bang: summary }, null, 1));

console.log(`Dự án: ${project} · thư mục: ${outDir}`);
console.table(summary);
const ok = summary.filter((row) => typeof row.so_dong === "number");
console.log(`Đã lưu ${ok.length}/${tables.length} bảng, tổng ${ok.reduce((sum, row) => sum + row.so_dong, 0)} dòng.${failed ? ` ${failed} bảng lỗi (xem cột so_dong).` : ""}`);
process.exit(failed ? 2 : 0);
