import { ShieldCheck } from "lucide-react";
import { MetricNumber } from "@/components/ui/metric-number";
import { StatusBadge } from "@/components/ui/status-badge";
import { FormDialog } from "@/components/ui/form-dialog";
import { formatBusinessDateTime } from "@/lib/core/business-time";
import { randomUUID } from "node:crypto";
import { requireInternalPermission } from "@/lib/access/context";
import { createServerSupabase } from "@/lib/supabase/server";
import { confirmSalesOrderCreditOverride } from "@/modules/sales/credit-override-actions";
import { creditBlockText, type CreditBlock } from "@/modules/sales/credit-block";

type Snapshot = {
  state: string; customer_active: boolean; order_amount_vnd: string;
  approved_limit_vnd: string | null; exposure_vnd: string; overdue_vnd: string; overdue_allowance_vnd?: string; snapshot_hash: string;
};
/** FB8: people named by sales_order_credit_people — never login ids. */
export type CreditPeople = {
  approved: { name?: string; code?: string; roles?: string; at?: string } | null;
  approvers: { name: string; roles: string | null }[];
};
/** The note stored when the approver leaves it empty (credit-override-actions). */
const DEFAULT_OVERRIDE_REASON = "Vượt hạn mức tín dụng";

function money(value: string | number | null) {
  return value === null ? "Chưa được duyệt" : `${BigInt(value).toLocaleString("vi-VN")} ₫`;
}

/** "Nguyễn Văn A (NV01) · Kế toán" — or a plain note when the approver is no longer an employee. */
export function approverText(approved: CreditPeople["approved"]): string {
  if (!approved?.name) return "Người duyệt không còn trong danh sách nhân viên";
  return `${approved.name}${approved.code ? ` (${approved.code})` : ""}${approved.roles ? ` · ${approved.roles}` : ""}`;
}

/** Two letters for an approver's round badge: first and last word of the name ("Nguyễn Kế Toán" → "NT"). */
export function nameInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  return ((words[0][0] ?? "") + (words.length > 1 ? words[words.length - 1][0] ?? "" : "")).toLocaleUpperCase("vi-VN");
}

/** Share of `part` in `whole` as a percentage with one decimal, for the bar widths (never below 0 or above 100). */
function share(part: bigint, whole: bigint): number {
  if (whole <= 0n || part <= 0n) return 0;
  return Math.min(100, Number((part * 1000n) / whole) / 10);
}

async function creditPeople(supabase: Awaited<ReturnType<typeof createServerSupabase>>, orderId: string): Promise<CreditPeople | null> {
  const { data, error } = await supabase.rpc("sales_order_credit_people", { target_order_id: orderId });
  return error || !data ? null : data as CreditPeople;
}

/**
 * FB8: an order over the customer's credit is explained in a popup. It opens by itself when "Xác nhận" was stopped by
 * credit (`blocked`); people who may approve see the figures and approve there, others see who can approve it.
 */
export async function SalesOrderCreditOverride({ orderId, blocked = null }: { orderId: string; blocked?: CreditBlock | null }) {
  const context = await requireInternalPermission("orders.read");
  const canApprove = context.permissions.has("orders.confirm") && context.permissions.has("finance.ar.adjust");
  const supabase = await createServerSupabase();
  const { data: order, error: orderError } = await supabase.from("sales_orders")
    .select("commercial_state").eq("id", orderId).eq("branch_id", context.branchId).maybeSingle();
  if (orderError || !order) return null;
  if (order.commercial_state !== "DRAFT") {
    if (!canApprove) return null;
    const [{ data, error }, people] = await Promise.all([
      supabase.from("sales_order_credit_overrides")
        .select("reason, created_at, approved_limit_vnd::text, exposure_before_vnd::text, order_amount_vnd::text, exposure_after_vnd::text, overdue_vnd::text")
        .eq("sales_order_id", orderId).eq("branch_id", context.branchId).maybeSingle(),
      creditPeople(supabase, orderId),
    ]);
    if (error || !data) return null;
    // FB9: a settled exception reads as a short record — figures in a grid, then who approved it and when.
    const approver = people?.approved ?? null;
    const note = data.reason && data.reason !== DEFAULT_OVERRIDE_REASON ? data.reason : null;
    return <section className="card card-pad credit-approved" aria-label="Đã duyệt vượt hạn mức">
      <div className="credit-approved-head"><ShieldCheck size={20} aria-hidden="true" />
        <h2 className="credit-heading">Đã duyệt vượt hạn mức tín dụng</h2><StatusBadge tone="success">Đã duyệt</StatusBadge></div>
      <dl className="credit-summary">
        <div><dt>Hạn mức lúc duyệt</dt><dd>{money(data.approved_limit_vnd)}</dd></div>
        <div><dt>Công nợ quá hạn lúc duyệt</dt><dd>{money(data.overdue_vnd)}</dd></div>
        <div><dt>Đã cam kết trước đơn này</dt><dd>{money(data.exposure_before_vnd)}</dd></div>
        <div><dt>Sau khi xác nhận đơn</dt><dd>{money(data.exposure_after_vnd)}</dd></div>
      </dl>
      <div className="credit-approved-by">
        {approver?.name && <span className="credit-avatar" aria-hidden="true">{nameInitials(approver.name)}</span>}
        <p><span className="muted">Người duyệt</span><strong>{approverText(approver)}</strong><span className="muted">{formatBusinessDateTime(data.created_at)}</span></p>
      </div>
      {note && <p className="credit-approved-note"><span className="muted">Ghi chú:</span> {note}</p>}
    </section>;
  }

  if (!canApprove) {
    if (!blocked) return null;
    const people = await creditPeople(supabase, orderId);
    const approvers = people?.approvers ?? [];
    return <section className="card card-pad credit-override" aria-label="Đơn vượt hạn mức tín dụng">
      <h2 className="credit-heading">Đơn chưa xác nhận được vì tín dụng</h2>
      <p className="muted">{creditBlockText(blocked)} Bản nháp vẫn được giữ.</p>
      <FormDialog label="Xem người duyệt" title="Cần duyệt vượt hạn mức" defaultOpen buttonClassName="button button-secondary"
        description={creditBlockText(blocked)}>
        <div className="command-panel">
          <p>Bản nháp đã được lưu. Nhờ một trong những người sau duyệt vượt hạn mức cho đơn này:</p>
          {approvers.length ? <ul className="credit-approvers">{approvers.map((person) => <li key={person.name + (person.roles ?? "")}>
            <span className="credit-avatar" aria-hidden="true">{nameInitials(person.name)}</span>
            <span><strong>{person.name}</strong>{person.roles && <small className="muted">{person.roles}</small>}</span></li>)}</ul>
            : <p className="muted">Chưa có ai trong chi nhánh có đủ quyền duyệt (xác nhận đơn và điều chỉnh công nợ). Nhờ chủ doanh nghiệp cấp quyền.</p>}
          <p className="muted">Hoặc khách trả bớt công nợ rồi bấm xác nhận lại.</p>
        </div>
      </FormDialog>
    </section>;
  }

  const { data, error } = await supabase.rpc("preview_sales_order_credit_override", { target_order_id: orderId });
  if (error || !data) return <p role="alert" className="quality-callout">Chưa tải được thông tin tín dụng. Không thể duyệt vượt hạn mức lúc này.</p>;
  const snapshot = data as Snapshot;
  if (!snapshot.customer_active || snapshot.state !== "DRAFT") return null;
  const exposure = BigInt(snapshot.exposure_vnd);
  const amount = BigInt(snapshot.order_amount_vnd);
  const after = exposure + amount;
  // Owner 30/12/2026: overdue debt stops an order only above the allowance the database reports.
  const allowance = BigInt(snapshot.overdue_allowance_vnd ?? "0");
  const overdueBlocks = BigInt(snapshot.overdue_vnd) > allowance;
  const needsOverride = snapshot.approved_limit_vnd === null || overdueBlocks
    || after > BigInt(snapshot.approved_limit_vnd);
  if (!needsOverride) return null;
  const limit = snapshot.approved_limit_vnd === null ? null : BigInt(snapshot.approved_limit_vnd);
  // The bar is drawn to the larger of the limit and the total after confirming, so the limit mark always fits.
  const scale = limit !== null && limit > after ? limit : after;
  const reason: CreditBlock = blocked ?? (snapshot.approved_limit_vnd === null ? "no-limit" : overdueBlocks ? "overdue" : "limit");
  return <section className="card card-pad credit-override" aria-label="Đơn vượt hạn mức tín dụng">
    <h2 className="credit-heading">Đơn vượt hạn mức tín dụng</h2>
    <p className="muted">{creditBlockText(reason)} Bạn có quyền duyệt vượt hạn mức cho riêng đơn này.</p>
    <FormDialog label="Duyệt vượt hạn mức" title="Duyệt vượt hạn mức tín dụng" defaultOpen={!!blocked} buttonClassName="button button-primary"
      description={creditBlockText(reason)}>
      <div className="credit-override credit-dialog">
        {limit !== null && <div className="credit-meter">
          <p className="credit-meter-head"><span>Đã cam kết + đơn này</span><span>Hạn mức {money(snapshot.approved_limit_vnd)}</span></p>
          <div className="credit-meter-track" aria-hidden="true">
            <span className="credit-meter-committed" style={{ width: `${share(exposure, scale)}%` }} />
            <span className="credit-meter-order" style={{ width: `${share(amount, scale)}%` }} />
            <span className="credit-meter-limit" style={{ left: `${share(limit, scale)}%` }} />
          </div>
          <ul className="credit-meter-legend">
            <li><i className="credit-key-committed" aria-hidden="true" />Công nợ và đơn đã cam kết {money(snapshot.exposure_vnd)}</li>
            <li><i className="credit-key-order" aria-hidden="true" />Giá trị đơn {money(snapshot.order_amount_vnd)}</li>
          </ul>
        </div>}
        <dl className="credit-summary">
          <div><dt>Hạn mức được duyệt</dt><dd>{snapshot.approved_limit_vnd === null ? money(null) : <MetricNumber value={money(snapshot.approved_limit_vnd)} />}</dd></div>
          <div><dt>Công nợ quá hạn{allowance > 0n && ` (cho phép đến ${money(allowance.toString())})`}</dt><dd><MetricNumber value={money(snapshot.overdue_vnd)} /></dd></div>
          {limit === null && <><div><dt>Công nợ và giá trị đơn đã cam kết</dt><dd><MetricNumber value={money(snapshot.exposure_vnd)} /></dd></div>
            <div><dt>Giá trị đơn</dt><dd><MetricNumber value={money(snapshot.order_amount_vnd)} /></dd></div></>}
          <div className="credit-summary-after"><dt>Tổng sau xác nhận</dt><dd><MetricNumber value={money(after.toString())} /></dd></div>
        </dl>
        <p className="muted">Chỉ áp dụng cho đơn này, không thay đổi hạn mức khách hàng. Tên bạn được ghi là người duyệt.</p>
        <form action={confirmSalesOrderCreditOverride} className="command-panel">
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="operationId" value={randomUUID()} />
          <input type="hidden" name="snapshotHash" value={snapshot.snapshot_hash} />
          <label className="field">Ghi chú (không bắt buộc)
            <textarea name="reason" maxLength={500} rows={3} />
          </label>
          <button type="submit" className="button button-commerce">Duyệt vượt hạn mức và xác nhận đơn</button>
        </form>
      </div>
    </FormDialog>
  </section>;
}
