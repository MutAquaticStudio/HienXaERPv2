// M3 (Owner 17/12/2026): the bell counts only work that is still open ("Cần chủ làm"), read live from the documents themselves
// (dashboard/today.ts), so a job that is done leaves the bell by itself. Every stored notification goes to "Nhật ký"; a
// notification never raises the bell's number. This table only says which kinds announce owner work and which are
// "Tin vặt", and which "Loại" the Nhật ký filter puts them under. Changing a line here moves a kind; no data changes.

export type NotificationGroup = "action" | "log";
export type LogCategory = "orders" | "deliveries" | "money" | "stock" | "customers" | "system";

export const LOG_CATEGORIES: { key: LogCategory; label: string }[] = [
  { key: "orders", label: "Đơn hàng" },
  { key: "deliveries", label: "Giao hàng, thợ" },
  { key: "money", label: "Tiền, công nợ" },
  { key: "stock", label: "Kho, mua hàng" },
  { key: "customers", label: "Khách hàng" },
  { key: "system", label: "Hệ thống" },
];

type Rule = { group: NotificationGroup; category: LogCategory; label: string };

/** Every kind the database writes today (private.notify calls in supabase/migrations). */
export const NOTIFICATION_KINDS: Record<string, Rule> = {
  // Cần chủ làm: the bell's live rows cover these.
  "delivery.waiting_dispatch": { group: "action", category: "deliveries", label: "Phiếu giao chờ phân xe, tài xế" },
  "delivery.pool_open": { group: "action", category: "deliveries", label: "Phiếu giao chưa có người nhận" },
  "delivery.dispatch_suggested": { group: "action", category: "deliveries", label: "Gợi ý điều phối phiếu giao" },
  "sales_order.needs_delivery": { group: "action", category: "deliveries", label: "Đơn cần lập phiếu giao" },
  "work.declined": { group: "action", category: "deliveries", label: "Thợ từ chối phiếu giao" },
  "work.field_declined": { group: "action", category: "deliveries", label: "Thợ từ chối việc" },
  "delivery.result_submitted": { group: "action", category: "deliveries", label: "Phiếu giao báo kết quả chờ kiểm tra" },
  "finance.overdue_digest": { group: "action", category: "money", label: "Khách quá hạn nợ" },
  "payment.bank_needs_review": { group: "action", category: "money", label: "Chuyển khoản chưa nhận ra khách" },
  "inventory.low_stock_digest": { group: "action", category: "stock", label: "Hàng dưới ngưỡng tồn" },
  "sales_order.short_source": { group: "action", category: "stock", label: "Đơn thiếu nguồn hàng" },
  "sales_order.needs_purchase": { group: "action", category: "stock", label: "Đơn cần mua thêm hàng" },
  "purchase.draft_ready": { group: "action", category: "stock", label: "Đơn mua nháp chờ duyệt" },
  "purchase.unsent_digest": { group: "action", category: "stock", label: "Đơn mua chưa gửi nhà cung cấp" },
  "zalo.problem": { group: "action", category: "system", label: "Lỗi kết nối Zalo" },
  // Tin vặt.
  "order.portal_submitted": { group: "log", category: "orders", label: "Khách đặt đơn trên cổng (đã tự duyệt)" },
  "order.portal_auto_approved": { group: "log", category: "orders", label: "Đơn khách đã tự duyệt" },
  "order.portal_cancelled": { group: "log", category: "orders", label: "Khách hủy đơn" },
  "service_request.submitted": { group: "log", category: "orders", label: "Khách gửi yêu cầu dịch vụ" },
  "service_request.cancelled": { group: "log", category: "orders", label: "Khách hủy yêu cầu dịch vụ" },
  "work.assigned": { group: "log", category: "deliveries", label: "Giao việc cho thợ" },
  "work.field_assigned": { group: "log", category: "deliveries", label: "Thợ được giao phiếu" },
  "work.pool_open": { group: "log", category: "deliveries", label: "Việc mở cho thợ nhận" },
  "work.delivery_split": { group: "log", category: "deliveries", label: "Phiếu giao được tách" },
  "delivery.claimed": { group: "log", category: "deliveries", label: "Thợ nhận phiếu giao" },
  "delivery.field_assigned": { group: "log", category: "deliveries", label: "Phân phiếu giao cho thợ" },
  "payment.bank_received": { group: "log", category: "money", label: "Đã nhận chuyển khoản" },
  "customer.self_registered": { group: "log", category: "customers", label: "Khách tự đăng ký" },
  "customer.portal_link_requested": { group: "log", category: "customers", label: "Khách xin nối cổng (trùng số điện thoại)" },
};

const PREFIX_CATEGORY: [string, LogCategory][] = [
  ["order.", "orders"], ["sales_order.", "orders"], ["service_request.", "orders"],
  ["delivery.", "deliveries"], ["work.", "deliveries"],
  ["finance.", "money"], ["payment.", "money"],
  ["inventory.", "stock"], ["purchase.", "stock"],
  ["customer.", "customers"],
];

/** A kind not in the table yet is "Tin vặt" (it can never raise the bell), filed by its prefix. */
export function classifyNotification(kind: string): Rule {
  const known = NOTIFICATION_KINDS[kind];
  if (known) return known;
  const category = PREFIX_CATEGORY.find(([prefix]) => kind.startsWith(prefix))?.[1] ?? "system";
  return { group: "log", category, label: "Báo tự động" };
}

/** The kinds the Nhật ký filter "Loại" selects: the known kinds of that category plus any new kind with its prefix
 * (as a PostgREST "or" filter). Null for an unknown key (no filter). */
export function categoryFilter(category: string | undefined): string | null {
  if (!category || !LOG_CATEGORIES.some((item) => item.key === category)) return null;
  // Values hold dots, so each is double-quoted for PostgREST.
  const known = Object.entries(NOTIFICATION_KINDS).filter(([, rule]) => rule.category === category).map(([kind]) => `"${kind}"`);
  const prefixes = PREFIX_CATEGORY.filter(([, value]) => value === category).map(([prefix]) => `kind.like."${prefix}*"`);
  return [`kind.in.(${known.join(",")})`, ...prefixes].join(",");
}
