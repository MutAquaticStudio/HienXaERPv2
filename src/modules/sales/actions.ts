"use server";

import { creditBlockOf } from "./credit-block";
import { commandError, pickupNowError } from "./command-messages";
import { assignSellerAfterCreate } from "./seller";
import Decimal from "decimal.js";
import { applySalesDiscounts, readDiscountInputs } from "./discounts";
import { isPositiveSalesQuantity } from "./quantity-input";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { AppError } from "@/lib/core/errors";
import { reasonOrDefault } from "@/lib/core/reason";
import { requireCustomerAccess, requireInternalAccess, requireInternalPermission } from "@/lib/access/context";
import { createServerSupabase } from "@/lib/supabase/server";
import { QUOTATIONS_DISABLED_MESSAGE, QUOTATIONS_ENABLED } from "@/lib/features";
import { createCommercialLines, type OriginalCommercialLine } from "./commercial-lines";
import { autoSourceConfirmedOrder, confirmedNotice, derivedOperationId } from "./auto-sourcing";
import { autoCreateDeliveries } from "./auto-delivery";
import { PREPAYMENT_METHODS, prepaymentReference } from "./prepayment";

const CommercialDecimal = Decimal.clone({ precision: 50 });

export type SalesActionState = { message: string; success?: boolean; outcomeUnknown?: boolean } | undefined;

const positiveDecimal = z.string().trim().refine((value) => {
  try { return isPositiveSalesQuantity(value); } catch { return false; }
}, "Số lượng không hợp lệ.");
const lineSchema = z.object({ materialId: z.guid(), orderedUomId: z.guid(), quantity: positiveDecimal,
  manualPriceVnd: z.string().trim().optional(), manualReason: z.string().trim().optional(),
  sourceLineId: z.union([z.guid(), z.literal("")]).optional() });
const documentSchema = z.object({
  customerId: z.guid(), siteId: z.guid(),
  lines: z.array(lineSchema).min(1).max(50),
});
const createSchema = documentSchema.extend({ effectiveAt: z.string().trim().optional(), terms: z.string().trim().max(1000).optional(), operationId: z.guid() });
const editSchema = z.object({ documentId: z.guid(), expectedVersion: z.coerce.number<number>().int().positive() });
const previewSchema = documentSchema.extend({ kind: z.enum(["order", "quote"]),
  documentId: z.guid().optional(), expectedVersion: z.number().int().positive().optional() });
const previewLineSchema = z.object({ materialId: z.guid(), orderedUomId: z.guid(), quantity: z.string(),
  unitPriceVnd: z.string(), priceSourceType: z.string(), lineTotalVnd: z.string(),
  pricingRuleId: z.guid().nullable(), pricingRuleVersion: z.number().int().nullable(), overrideReason: z.string().nullable() });
export type PricePreviewLine = z.infer<typeof previewLineSchema>;
export type PricePreviewResult = { success: boolean; message: string; lines?: PricePreviewLine[]; totalVnd?: string };
const commandSchema = z.object({ entityId: z.guid(), operationId: z.guid() });
/** D96 (S5): "Xác nhận" confirms the draft version the screen showed. */
const confirmSchema = commandSchema.extend({ expectedVersion: z.coerce.number().int().positive() });

function toIso(value?: string) {
  if (!value) return null;
  const localDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value);
  const date = new Date(localDateTime ? `${value.length === 16 ? `${value}:00` : value}+07:00` : value);
  if (Number.isNaN(date.getTime())) throw new AppError({ code: "VALIDATION_FAILED", message: "Ngày giờ không hợp lệ.", status: 422 });
  return date.toISOString();
}


async function loadEditableCommercialLines(kind: "order" | "quote", documentId: string, expectedVersion: number,
  input: z.infer<typeof documentSchema>, branchId: string): Promise<Map<string, OriginalCommercialLine>> {
  const supabase = await createServerSupabase();
  let table: "sales_order_lines" | "quotation_lines";
  let parentColumn: "sales_order_id" | "revision_id";
  if (kind === "order") {
    const { data, error } = await supabase.from("sales_orders")
      .select("id, branch_id, customer_id, site_id, commercial_state, draft_version")
      .eq("id", documentId).eq("branch_id", branchId).maybeSingle();
    if (error || !data || data.commercial_state !== "DRAFT" || data.draft_version !== expectedVersion ||
      data.customer_id !== input.customerId || data.site_id !== input.siteId) {
      throw new AppError({ code: "CONFLICT", message: "Bản nháp đơn bán đã thay đổi. Hãy tải lại.", status: 409 });
    }
    table = "sales_order_lines";
    parentColumn = "sales_order_id";
  } else {
    const { data: revision, error: revisionError } = await supabase.from("quotation_revisions")
      .select("id, quotation_id, state, draft_version").eq("id", documentId).maybeSingle();
    if (revisionError || !revision) throw new AppError({ code: "CONFLICT", message: "Bản nháp báo giá không còn hiệu lực.", status: 409 });
    const { data: quote, error: quoteError } = await supabase.from("quotations")
      .select("id, branch_id, customer_id, site_id, current_revision_id")
      .eq("id", revision.quotation_id).eq("branch_id", branchId).maybeSingle();
    if (quoteError || !quote || quote.current_revision_id !== documentId || revision.state !== "DRAFT" ||
      revision.draft_version !== expectedVersion || quote.customer_id !== input.customerId || quote.site_id !== input.siteId) {
      throw new AppError({ code: "CONFLICT", message: "Bản nháp báo giá đã thay đổi. Hãy tải lại.", status: 409 });
    }
    table = "quotation_lines";
    parentColumn = "revision_id";
  }
  const { data: originals, error } = await supabase.from(table)
    .select(`id, material_id, ordered_uom_id, unit_price_vnd::text, conversion_numerator::text, conversion_denominator::text, rounding_mode, price_source_type, override_reason, pricing_rule_id, pricing_rule_version${kind === "order" ? ", list_unit_price_vnd::text" : ""}`)
    .eq(parentColumn, documentId);
  if (error) throw new AppError({ code: "DEPENDENCY_UNAVAILABLE", message: "Không thể đọc dòng bản nháp.", status: 503 });
  // A discounted order line is compared and re-priced on its price before discount; the discount is applied again.
  return new Map((originals ?? []).map((row) => {
    const line = row as unknown as OriginalCommercialLine & { list_unit_price_vnd?: string | null };
    return [line.id, { ...line, unit_price_vnd: line.list_unit_price_vnd ?? line.unit_price_vnd }];
  }));
}

function pricePreview(input: z.infer<typeof documentSchema>, lines: Awaited<ReturnType<typeof createCommercialLines>>) {
  const previewLines: PricePreviewLine[] = lines.map((line, index) => {
    const lineTotal = new CommercialDecimal(line.quantity).mul(line.unit_price_vnd).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
    if (!lineTotal.isFinite() || lineTotal.gt("9223372036854775807")) throw new AppError({ code: "VALIDATION_FAILED", message: `Dòng ${index + 1}: thành tiền vượt giới hạn.`, status: 422 });
    return { materialId: input.lines[index].materialId, orderedUomId: input.lines[index].orderedUomId,
      quantity: input.lines[index].quantity, unitPriceVnd: line.unit_price_vnd,
      priceSourceType: line.price_source_type, lineTotalVnd: lineTotal.toFixed(0),
      pricingRuleId: line.pricing_rule_id, pricingRuleVersion: line.pricing_rule_version,
      overrideReason: line.override_reason };
  });
  const total = previewLines.reduce((sum, line) => sum + BigInt(line.lineTotalVnd), 0n);
  if (total > 9223372036854775807n) throw new AppError({ code: "VALIDATION_FAILED", message: "Tổng chứng từ vượt giới hạn.", status: 422 });
  return { lines: previewLines, totalVnd: total.toString() };
}

export async function previewCommercialDocumentAction(input: unknown): Promise<PricePreviewResult> {
  const parsed = previewSchema.safeParse(input);
  if (!parsed.success) return { success: false, message: "Chọn khách, công trình và nhập các dòng hợp lệ trước khi xem giá." };
  const access = await requireInternalPermission(parsed.data.kind === "order" ? "orders.create" : "quotation.create");
  try {
    if (Boolean(parsed.data.documentId) !== Boolean(parsed.data.expectedVersion)) return { success: false, message: "Thông tin bản nháp chưa hợp lệ." };
    const originals = parsed.data.documentId && parsed.data.expectedVersion
      ? await loadEditableCommercialLines(parsed.data.kind, parsed.data.documentId, parsed.data.expectedVersion, parsed.data, access.branchId)
      : undefined;
    const lines = await createCommercialLines(parsed.data, access.branchId, access.permissions.has("pricing.manage"), originals);
    return { success: true, message: "Giá đã được xem trước. Kiểm tra từng dòng trước khi lưu.", ...pricePreview(parsed.data, lines) };
  } catch (error) {
    return { success: false, message: error instanceof AppError ? error.message : "Không thể xem trước giá. Thử lại sau." };
  }
}

const prepaymentSchema = z.object({
  amount: z.string().regex(/^[1-9]\d{0,18}$/).refine((value) => BigInt(value) <= 9223372036854775807n),
  method: z.enum(PREPAYMENT_METHODS), accountId: z.guid(), at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
});

/**
 * FB5 (Owner 18/10): "Khách trả trước" on a new order becomes a receipt in the cash book, held as the customer's advance
 * (post_payment, no allocation: receivables only exist once goods are delivered) and named after the order. Its operation id
 * comes from the order's, so retrying the same submission never records it twice. A failure keeps the order and says so.
 */
async function recordPrepayment(supabase: Awaited<ReturnType<typeof createServerSupabase>>, permissions: { has(code: string): boolean }, branchId: string,
  formData: FormData, orderId: string, customerId: string, operationId: string): Promise<string | null> {
  const amount = String(formData.get("prepaymentVnd") ?? "").trim();
  if (!amount || amount === "0") return null;
  const parsed = prepaymentSchema.safeParse({ amount, method: formData.get("prepaymentMethod"), accountId: formData.get("prepaymentAccountId"), at: formData.get("prepaymentAt") });
  if (!parsed.success) return "Tiền khách trả trước chưa hợp lệ nên chưa được ghi. Ghi ở Sổ quỹ → Ghi thu.";
  if (!permissions.has("finance.payment.post")) return "Bạn không có quyền ghi thu tiền nên tiền khách trả trước chưa được ghi.";
  const order = await supabase.from("sales_orders").select("order_number").eq("id", orderId).maybeSingle();
  const orderNumber = (order.data as { order_number?: string } | null)?.order_number;
  if (order.error || !orderNumber) return "Chưa ghi được tiền khách trả trước. Ghi ở Sổ quỹ → Ghi thu.";
  const { data, error } = await supabase.rpc("post_payment", {
    target_branch_id: branchId, direction: "RECEIPT", target_customer_id: customerId, target_supplier_id: null,
    target_account_id: parsed.data.accountId, amount_vnd: parsed.data.amount, effective_at: new Date(`${parsed.data.at}:00+07:00`).toISOString(),
    method: parsed.data.method, external_reference: prepaymentReference(orderNumber), allocation_lines: [], advance_amount_vnd: parsed.data.amount,
    operation_id: derivedOperationId(operationId, "prepayment"),
  });
  if (error || !data) return `Đã lưu đơn nhưng chưa ghi được tiền khách trả trước (${commandError(error?.message ?? "unknown")}). Kiểm tra Sổ quỹ trước khi ghi lại để không ghi trùng.`;
  revalidatePath("/admin/cashbook");
  return null;
}

/** "Khách lấy luôn" needs every step a delivery goes through: create, give out, take out of the warehouse, verify. */
const PICKUP_PERMISSIONS = ["delivery.create", "delivery.assign", "delivery.handoff", "delivery.verify"];

async function saveDocument(kind: "order" | "quote", mode: "create" | "edit", formData: FormData): Promise<SalesActionState> {
  const materialIds = formData.getAll("materialId");
  const orderedUomIds = formData.getAll("orderedUomId");
  const quantities = formData.getAll("quantity");
  const manualPrices = formData.getAll("manualPriceVnd");
  const manualReasons = formData.getAll("manualReason");
  const sourceLineIds = formData.getAll("sourceLineId");
  if (!materialIds.length || materialIds.length > 50 || materialIds.length !== orderedUomIds.length || materialIds.length !== quantities.length) return { message: "Chứng từ cần từ 1 đến 50 dòng hàng hợp lệ." };
  if ((manualPrices.length && manualPrices.length !== materialIds.length) || (manualReasons.length && manualReasons.length !== materialIds.length) ||
    (sourceLineIds.length && sourceLineIds.length !== materialIds.length)) return { message: "Thông tin giá từng dòng không khớp." };
  const parsed = createSchema.safeParse({
    customerId: formData.get("customerId"), siteId: formData.get("siteId"),
    lines: materialIds.map((materialId, index) => ({ materialId, orderedUomId: orderedUomIds[index], quantity: quantities[index],
      manualPriceVnd: manualPrices[index] ?? "", manualReason: manualReasons[index] ?? "", sourceLineId: sourceLineIds[index] ?? "" })),
    effectiveAt: formData.get("effectiveAt"), terms: formData.get("terms"), operationId: formData.get("operationId"),
  });
  if (!parsed.success) return { message: parsed.error.issues.some((issue) => issue.path[0] === "terms")
    ? "Điều khoản / ghi chú tối đa 1.000 ký tự." : "Thông tin chứng từ chưa hợp lệ." };
  const edit = mode === "edit" ? editSchema.safeParse({ documentId: formData.get("documentId"), expectedVersion: formData.get("expectedVersion") }) : null;
  if (edit && !edit.success) return { message: "Thông tin bản nháp cần sửa không hợp lệ." };
  let expected: PricePreviewLine[];
  try {
    const snapshot = z.array(previewLineSchema).length(parsed.data.lines.length).parse(JSON.parse(String(formData.get("pricePreview") ?? "")));
    expected = snapshot;
  } catch { return { message: "Cần xem trước giá của mọi dòng trước khi lưu." }; }
  const access = await requireInternalPermission(kind === "order" ? "orders.create" : "quotation.create");
  // "Tạo đơn" = save the draft, then confirm it, each with its own retry-safe operation ID.
  let confirmOperationId: string | null = null;
  if (kind === "order" && mode === "create" && formData.get("intent") === "confirm") {
    if (!access.permissions.has("orders.confirm")) return { message: "Bạn không có quyền xác nhận đơn bán. Hãy chọn Lưu nháp." };
    const confirmId = z.guid().safeParse(formData.get("confirmOperationId"));
    if (!confirmId.success || confirmId.data === parsed.data.operationId) return { message: "Thông tin xác nhận đơn chưa hợp lệ. Hãy tải lại màn hình." };
    confirmOperationId = confirmId.data;
  }
  const supabase = await createServerSupabase();
  let quoteId: string | null = null;
  if (edit?.success) {
    if (kind === "order") {
      const { data, error } = await supabase.from("sales_orders")
        .select("id, branch_id, customer_id, site_id, commercial_state, draft_version")
        .eq("id", edit.data.documentId).eq("branch_id", access.branchId).maybeSingle();
      if (error || !data || data.commercial_state !== "DRAFT" || data.customer_id !== parsed.data.customerId || data.site_id !== parsed.data.siteId) {
        return { message: "Đơn bán không còn là bản nháp hợp lệ. Hãy tải lại màn hình." };
      }
      if (data.draft_version !== edit.data.expectedVersion) return { message: commandError("draft_version_conflict") };
    } else {
      const { data: revision, error: revisionError } = await supabase.from("quotation_revisions")
        .select("id, quotation_id, state, draft_version").eq("id", edit.data.documentId).maybeSingle();
      if (revisionError || !revision) return { message: "Không tìm thấy bản nháp báo giá." };
      const { data: quote, error: quoteError } = await supabase.from("quotations")
        .select("id, branch_id, customer_id, site_id, current_revision_id")
        .eq("id", revision.quotation_id).eq("branch_id", access.branchId).maybeSingle();
      if (quoteError || !quote || quote.current_revision_id !== revision.id || revision.state !== "DRAFT" || quote.customer_id !== parsed.data.customerId || quote.site_id !== parsed.data.siteId) {
        return { message: "Báo giá không còn là bản nháp hợp lệ. Hãy tải lại màn hình." };
      }
      if (revision.draft_version !== edit.data.expectedVersion) return { message: commandError("draft_version_conflict") };
      quoteId = quote.id;
    }
  }
  let lines;
  let effectiveAt;
  let orderDiscount: { mode: string; value: string } | null = null;
  try {
    const originals = edit?.success
      ? await loadEditableCommercialLines(kind, edit.data.documentId, edit.data.expectedVersion, parsed.data, access.branchId)
      : undefined;
    lines = await createCommercialLines(parsed.data, access.branchId, access.permissions.has("pricing.manage"), originals);
    const actual = pricePreview(parsed.data, lines).lines;
    if (!actual.every((line, index) => Object.keys(line).every((key) => line[key as keyof PricePreviewLine] === expected[index][key as keyof PricePreviewLine]))) {
      return { message: "Giá hoặc dòng hàng đã thay đổi. Vui lòng xem trước lại trước khi lưu." };
    }
    if (kind === "order") {
      // Discounts lower the unit price after the price list check; a payload without them stays exactly as before.
      const inputs = readDiscountInputs(formData, lines.length);
      if (!inputs.ok) return { message: inputs.message };
      if (inputs.order || inputs.lines.some(Boolean)) {
        if (!access.permissions.has("pricing.manage")) return { message: "Bạn không có quyền giảm giá. Bỏ giảm giá hoặc nhờ người quản lý giá." };
        const discounted = applySalesDiscounts(lines.map((line, index) => ({ quantity: line.quantity, listUnitVnd: line.unit_price_vnd, discount: inputs.lines[index] })), inputs.order);
        if (!discounted.ok) return { message: discounted.message };
        lines = lines.map((line, index) => {
          const own = inputs.lines[index];
          const unitDiscountVnd = discounted.lines[index].discountUnitVnd;
          return { ...line, ...(unitDiscountVnd !== "0" ? { discount_unit_vnd: unitDiscountVnd } : {}), ...(own ? { discount_mode: own.mode, discount_value: own.value } : {}) };
        });
        orderDiscount = inputs.order;
      }
    }
    effectiveAt = toIso(parsed.data.effectiveAt);
  } catch (error) {
    return { message: error instanceof AppError ? error.message : "Không thể chuẩn bị các dòng hàng." };
  }
  const result = edit?.success
    ? kind === "order"
      ? await supabase.rpc("update_sales_order_draft", { target_order_id: edit.data.documentId, expected_version: edit.data.expectedVersion, requested_delivery_at: effectiveAt, commercial_terms: parsed.data.terms || null, order_lines: lines, operation_id: parsed.data.operationId, ...(orderDiscount ? { order_discount: orderDiscount } : {}) })
      : await supabase.rpc("update_quote_draft", { target_revision_id: edit.data.documentId, expected_version: edit.data.expectedVersion, expires_at: effectiveAt, commercial_terms: parsed.data.terms || null, quote_lines: lines, operation_id: parsed.data.operationId })
    : kind === "order"
      ? await supabase.rpc("create_sales_order_draft", { target_branch_id: access.branchId, target_customer_id: parsed.data.customerId, target_site_id: parsed.data.siteId, requested_delivery_at: effectiveAt, commercial_terms: parsed.data.terms || null, order_lines: lines, operation_id: parsed.data.operationId, ...(orderDiscount ? { order_discount: orderDiscount } : {}) })
      : await supabase.rpc("create_quote_draft", { target_branch_id: access.branchId, target_customer_id: parsed.data.customerId, target_site_id: parsed.data.siteId, expires_at: effectiveAt, commercial_terms: parsed.data.terms || null, quote_lines: lines, operation_id: parsed.data.operationId });
  if (result.error || !result.data) return { message: commandError(result.error?.message ?? "unknown") };
  revalidatePath(kind === "order" ? "/admin/orders" : "/admin/quotations");
  // FB16 (D38): the owner names the seller (default: the site's / customer's salesperson); anyone else's order is theirs.
  const sellerProblem = kind === "order" && mode === "create"
    ? await assignSellerAfterCreate(supabase, { permissions: access.permissions, employeeId: access.employeeId, orderId: result.data,
      customerId: parsed.data.customerId, siteId: parsed.data.siteId, chosen: z.guid().safeParse(formData.get("sellerEmployeeId")).data, operationId: parsed.data.operationId }) : null;
  const paymentProblem = kind === "order" && mode === "create"
    ? await recordPrepayment(supabase, access.permissions, access.branchId, formData, result.data, parsed.data.customerId, parsed.data.operationId) : null;
  const prepaymentProblem = [sellerProblem, paymentProblem].filter(Boolean).join(" ") || null;
  const prepaymentQuery = prepaymentProblem ? `&error=${encodeURIComponent(prepaymentProblem)}` : "";
  if (confirmOperationId) {
    // D96 (S5): the draft just written is version 1, or the edited version + 1.
    const confirmed = await supabase.rpc("confirm_sales_order", { target_order_id: result.data,
      expected_draft_version: edit?.success ? edit.data.expectedVersion + 1 : 1, operation_id: confirmOperationId });
    revalidatePath(`/admin/orders/${result.data}`);
    // FB8: stopped by credit → the draft is saved and the order page opens the credit popup.
    const block = creditBlockOf(confirmed.error?.message);
    if (block) redirect(`/admin/orders/${result.data}?notice=created&credit=${block}${prepaymentQuery}`);
    if (confirmed.error) redirect(`/admin/orders/${result.data}?error=${encodeURIComponent(`Đã lưu bản nháp nhưng chưa xác nhận được: ${commandError(confirmed.error.message, true)}${prepaymentProblem ? ` ${prepaymentProblem}` : ""}`)}`);
    // D19: confirmed orders are sourced by the system; a failure leaves the order confirmed with "Tự phân nguồn" to retry.
    const sourced = await autoSourceConfirmedOrder(supabase, access.branchId, result.data, derivedOperationId(confirmOperationId, "auto-source"), { onlyIfEnabled: true });
    // Giao diện gọn (14/12): xác nhận đơn là có phiếu giao cho phần lấy từ kho.
    if (access.permissions.has("delivery.create")) await autoCreateDeliveries(supabase, result.data, confirmOperationId);
    // "Khách lấy luôn": hàng ra khỏi kho và ghi nợ ngay; lỗi thì đơn vẫn đã xác nhận, phiếu giao chờ làm tay.
    if (kind === "order" && formData.get("pickupNow") === "on" && PICKUP_PERMISSIONS.every((code) => access.permissions.has(code))) {
      const picked = await supabase.rpc("hand_over_order_now", { target_sales_order_id: result.data, operation_id: derivedOperationId(confirmOperationId, "pickup-now") });
      if (picked.error) redirect(`/admin/orders/${result.data}?notice=${confirmedNotice(sourced)}&error=${encodeURIComponent(`Đơn đã xác nhận nhưng chưa ghi được khách lấy luôn: ${pickupNowError(picked.error.message)}${prepaymentProblem ? ` ${prepaymentProblem}` : ""}`)}`);
      revalidatePath("/admin/deliveries");
      redirect(`/admin/orders/${result.data}?notice=picked-up${prepaymentQuery}`);
    }
    redirect(`/admin/orders/${result.data}?notice=${confirmedNotice(sourced)}${prepaymentQuery}`);
  }
  const destinationId = edit?.success && kind === "quote" ? quoteId : result.data;
  revalidatePath(`${kind === "order" ? "/admin/orders" : "/admin/quotations"}/${destinationId}`);
  redirect(`${kind === "order" ? "/admin/orders" : "/admin/quotations"}/${destinationId}?notice=${mode === "edit" ? "updated" : "created"}${prepaymentQuery}`);
}

export async function createSalesOrderAction(_: SalesActionState, formData: FormData) { return saveDocument("order", "create", formData); }
export async function createQuotationAction(_: SalesActionState, formData: FormData) { return QUOTATIONS_ENABLED ? saveDocument("quote", "create", formData) : { message: QUOTATIONS_DISABLED_MESSAGE }; }
export async function updateSalesOrderDraftAction(_: SalesActionState, formData: FormData) { return saveDocument("order", "edit", formData); }
export async function updateQuotationDraftAction(_: SalesActionState, formData: FormData) { return QUOTATIONS_ENABLED ? saveDocument("quote", "edit", formData) : { message: QUOTATIONS_DISABLED_MESSAGE }; }

async function internalCommand(permission: string, rpc: string, args: Record<string, unknown>, destination: string, notice: string) {
  await requireInternalPermission(permission);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc(rpc, args);
  if (error) redirect(`${destination}?error=${encodeURIComponent(commandError(error.message, rpc === "confirm_sales_order"))}`);
  revalidatePath(destination);
  if (rpc === "cancel_sales_order") revalidatePath("/admin/orders");
  redirect(`${destination}?notice=${notice}`);
}

export async function confirmSalesOrderAction(formData: FormData) {
  const parsed = confirmSchema.safeParse({ entityId: formData.get("entityId"), operationId: formData.get("operationId"), expectedVersion: formData.get("expectedVersion") });
  if (!parsed.success) redirect("/admin/orders?error=invalid-command");
  const access = await requireInternalPermission("orders.confirm");
  const supabase = await createServerSupabase();
  const destination = `/admin/orders/${parsed.data.entityId}`;
  const { error } = await supabase.rpc("confirm_sales_order", { target_order_id: parsed.data.entityId,
    expected_draft_version: parsed.data.expectedVersion, operation_id: parsed.data.operationId });
  const block = creditBlockOf(error?.message);
  if (block) redirect(`${destination}?credit=${block}`);
  if (error) redirect(`${destination}?error=${encodeURIComponent(commandError(error.message, true))}`);
  const sourced = await autoSourceConfirmedOrder(supabase, access.branchId, parsed.data.entityId, derivedOperationId(parsed.data.operationId, "auto-source"), { onlyIfEnabled: true });
  if (access.permissions.has("delivery.create")) await autoCreateDeliveries(supabase, parsed.data.entityId, parsed.data.operationId);
  revalidatePath(destination);
  redirect(`${destination}?notice=${confirmedNotice(sourced)}`);
}

/** "Tự phân nguồn" on a confirmed order (older orders, or a retry after confirmation). */
export async function autoSourceOrderAction(formData: FormData) {
  const parsed = commandSchema.safeParse({ entityId: formData.get("entityId"), operationId: formData.get("operationId") });
  if (!parsed.success) redirect("/admin/orders?error=invalid-command");
  const access = await requireInternalAccess();
  const destination = `/admin/orders/${parsed.data.entityId}`;
  if (!["orders.confirm", "purchasing.create", "delivery.create"].some((permission) => access.permissions.has(permission))) {
    redirect(`${destination}?error=${encodeURIComponent("Bạn không có quyền phân nguồn đơn này.")}`);
  }
  const supabase = await createServerSupabase();
  const sourced = await autoSourceConfirmedOrder(supabase, access.branchId, parsed.data.entityId, parsed.data.operationId, { onlyIfEnabled: false });
  revalidatePath(destination);
  if (sourced.status !== "SOURCED") redirect(`${destination}?error=${encodeURIComponent("Chưa tự phân nguồn được. Kiểm tra đơn đã xác nhận, tải lại trang rồi thử lại.")}`);
  redirect(`${destination}?notice=sourced`);
}

export async function cancelSalesOrderAction(formData: FormData) {
  const parsed = commandSchema.extend({ reason: z.string().trim().max(500).nullish() }).safeParse({ entityId: formData.get("entityId"), operationId: formData.get("operationId"), reason: formData.get("reason") });
  if (!parsed.success) redirect("/admin/orders?error=invalid-command");
  return internalCommand("orders.cancel", "cancel_sales_order", { target_order_id: parsed.data.entityId, cancel_reason: reasonOrDefault(parsed.data.reason, "Hủy đơn"), operation_id: parsed.data.operationId }, `/admin/orders/${parsed.data.entityId}`, "cancelled");
}

/**
 * D72 (Owner 13/11/2026): "Xóa đơn bán" removes an order that has produced nothing yet (no money, purchase or credit override);
 * D90 (16/11/2026): its deliveries that never ran are deleted with it, a delivery that ran refuses. The person types the order number as a second confirmation; the database re-checks every condition and audits the delete.
 */
export async function deleteSalesOrderAction(formData: FormData) {
  const ids = commandSchema.safeParse({ entityId: formData.get("entityId"), operationId: formData.get("operationId") });
  if (!ids.success) redirect("/admin/orders?error=invalid-command");
  const page = `/admin/orders/${ids.data.entityId}`;
  const reason = z.string().trim().min(3).max(300).safeParse(formData.get("reason"));
  if (!reason.success) redirect(`${page}?error=${encodeURIComponent("Vui lòng nhập lý do xóa đơn (từ 3 đến 300 ký tự).")}`);
  const access = await requireInternalPermission("orders.cancel");
  const supabase = await createServerSupabase();
  const { data: order } = await supabase.from("sales_order_read").select("order_number").eq("id", ids.data.entityId).eq("branch_id", access.branchId).maybeSingle();
  if (!order) redirect("/admin/orders?error=invalid-command");
  if (String(formData.get("confirmNumber") ?? "").trim().toUpperCase() !== String((order as { order_number: string }).order_number).toUpperCase()) {
    redirect(`${page}?error=${encodeURIComponent("Mã đơn gõ chưa khớp. Gõ đúng mã đơn để xác nhận xóa.")}`);
  }
  const { error } = await supabase.rpc("delete_sales_order", { target_order_id: ids.data.entityId, delete_reason: reason.data, operation_id: ids.data.operationId });
  if (error) redirect(`${page}?error=${encodeURIComponent(commandError(error.message))}`);
  revalidatePath("/admin/orders");
  redirect("/admin/orders?notice=order-deleted");
}

export async function closeSalesOrderRemainingAction(formData: FormData) {
  const parsed = commandSchema.extend({ reason: z.string().trim().max(500).nullish() }).safeParse({ entityId: formData.get("entityId"), operationId: formData.get("operationId"), reason: formData.get("reason") });
  if (!parsed.success) redirect("/admin/orders?error=invalid-command");
  return internalCommand("orders.cancel", "close_sales_order_remaining", { target_order_id: parsed.data.entityId, close_reason: reasonOrDefault(parsed.data.reason, "Đóng phần còn lại"), operation_id: parsed.data.operationId }, `/admin/orders/${parsed.data.entityId}`, "remaining-closed");
}

export async function sendQuotationAction(formData: FormData) {
  if (!QUOTATIONS_ENABLED) redirect(`/admin/orders?error=${encodeURIComponent(QUOTATIONS_DISABLED_MESSAGE)}`);
  const parsed = commandSchema.extend({ quoteId: z.guid() }).safeParse({ entityId: formData.get("entityId"), operationId: formData.get("operationId"), quoteId: formData.get("quoteId") });
  if (!parsed.success) redirect("/admin/quotations?error=invalid-command");
  return internalCommand("quotation.send", "send_quote_revision", { target_revision_id: parsed.data.entityId, operation_id: parsed.data.operationId }, `/admin/quotations/${parsed.data.quoteId}`, "sent");
}

export async function acceptQuotationAction(formData: FormData) {
  if (!QUOTATIONS_ENABLED) redirect(`/admin/orders?error=${encodeURIComponent(QUOTATIONS_DISABLED_MESSAGE)}`);
  const parsed = commandSchema.extend({ quoteId: z.guid(), channel: z.enum(["PHONE", "ZALO", "EMAIL", "OTHER"]), confirmedBy: z.string().trim().min(2).max(160) }).safeParse({ entityId: formData.get("entityId"), operationId: formData.get("operationId"), quoteId: formData.get("quoteId"), channel: formData.get("channel"), confirmedBy: formData.get("confirmedBy") });
  if (!parsed.success) redirect("/admin/quotations?error=invalid-command");
  return internalCommand("quotation.accept", "accept_quote_revision", { target_revision_id: parsed.data.entityId, acceptance_channel: parsed.data.channel, confirmed_by_name: parsed.data.confirmedBy, evidence_object_path: null, operation_id: parsed.data.operationId }, `/admin/quotations/${parsed.data.quoteId}`, "accepted");
}

export async function acceptCustomerQuotationAction(formData: FormData) {
  if (!QUOTATIONS_ENABLED) redirect(`/customer?error=${encodeURIComponent(QUOTATIONS_DISABLED_MESSAGE)}`);
  const parsed = commandSchema.extend({ quoteId: z.guid() }).safeParse({ entityId: formData.get("entityId"), operationId: formData.get("operationId"), quoteId: formData.get("quoteId") });
  if (!parsed.success) redirect("/customer/quotations?error=invalid-command");
  const membership = await requireCustomerAccess(["OWNER", "FINANCE_CONTACT"]);
  const supabase = await createServerSupabase();
  const { data: quote } = await supabase.from("quotations").select("id, customer_id, current_revision_id").eq("id", parsed.data.quoteId).eq("customer_id", membership.customerId).maybeSingle();
  if (!quote || quote.current_revision_id !== parsed.data.entityId) redirect(`/customer/quotations/${parsed.data.quoteId}?error=Phiên+bản+không+còn+hiệu+lực`);
  const { error } = await supabase.rpc("accept_quote_revision", { target_revision_id: parsed.data.entityId, acceptance_channel: "PORTAL", confirmed_by_name: membership.customerName, evidence_object_path: null, operation_id: parsed.data.operationId });
  if (error) redirect(`/customer/quotations/${parsed.data.quoteId}?error=${encodeURIComponent(commandError(error.message))}`);
  revalidatePath(`/customer/quotations/${parsed.data.quoteId}`);
  redirect(`/customer/quotations/${parsed.data.quoteId}?notice=accepted`);
}

export async function createQuotationRevisionAction(formData: FormData) {
  if (!QUOTATIONS_ENABLED) redirect(`/admin/orders?error=${encodeURIComponent(QUOTATIONS_DISABLED_MESSAGE)}`);
  const parsed = commandSchema.extend({ quoteId: z.guid() }).safeParse({ entityId: formData.get("entityId"), operationId: formData.get("operationId"), quoteId: formData.get("quoteId") });
  if (!parsed.success) redirect("/admin/quotations?error=invalid-command");
  return internalCommand("quotation.create", "create_quote_revision", { source_revision_id: parsed.data.entityId, operation_id: parsed.data.operationId }, `/admin/quotations/${parsed.data.quoteId}`, "revised");
}

export async function createOrderFromQuotationAction(formData: FormData) {
  if (!QUOTATIONS_ENABLED) redirect(`/admin/orders?error=${encodeURIComponent(QUOTATIONS_DISABLED_MESSAGE)}`);
  const parsed = commandSchema.extend({ quoteId: z.guid(), deliveryAt: z.string().trim().optional() }).safeParse({ entityId: formData.get("entityId"), operationId: formData.get("operationId"), quoteId: formData.get("quoteId"), deliveryAt: formData.get("deliveryAt") });
  if (!parsed.success) redirect("/admin/quotations?error=invalid-command");
  let deliveryAt;
  try { deliveryAt = toIso(parsed.data.deliveryAt); } catch { redirect(`/admin/quotations/${parsed.data.quoteId}?error=Ngày+giao+không+hợp+lệ`); }
  await requireInternalPermission("orders.create");
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("create_sales_order_from_quote", { source_revision_id: parsed.data.entityId, requested_delivery_at: deliveryAt, operation_id: parsed.data.operationId });
  if (error || !data) redirect(`/admin/quotations/${parsed.data.quoteId}?error=${encodeURIComponent(commandError(error?.message ?? "unknown"))}`);
  revalidatePath("/admin/orders");
  redirect(`/admin/orders/${data}?notice=from-quote`);
}
