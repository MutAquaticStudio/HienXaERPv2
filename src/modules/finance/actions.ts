"use server";
import { operationalPostingError, quantityInputError } from "@/lib/core/errors";
import { reasonOrDefault } from "@/lib/core/reason";


import { revalidatePath } from "next/cache";
import { isAuthoritativeRejection, type CommandOutcome } from "@/lib/core/command-outcome";
import { checkSavedCommandFieldsAction } from "@/lib/core/command-outcome-actions";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireInternalPermission } from "@/lib/access/context";
import { createServerSupabase } from "@/lib/supabase/server";

const money = z.string().trim().regex(/^\d+$/).refine((value) => BigInt(value) > 0n);
const signedMoney = z.string().trim().regex(/^-?\d+$/).refine((value) => BigInt(value) !== 0n);
const optionalUuid = z.union([z.guid(), z.literal("")]).optional();
const localDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
const destinationSchema = z.string().startsWith("/admin/").max(300);

function toInstant(value: string) {
  return new Date(`${value}:00+07:00`).toISOString();
}

function destination(value: FormDataEntryValue | null, fallback: string) {
  const parsed = destinationSchema.safeParse(value);
  return parsed.success ? parsed.data : fallback;
}

function withQuery(target: string, values: Record<string, string>) {
  const url = new URL(target, "http://localhost");
  for (const [key, value] of Object.entries(values)) url.searchParams.set(key, value);
  return `${url.pathname}${url.search}${url.hash}`;
}

function message(value?: string) {
  const postingError = operationalPostingError(value);
  if (postingError) return postingError;
  const quantityError = quantityInputError(value);
  if (quantityError) return quantityError;
  if (value?.includes("operation_payload_conflict")) return "Mã thao tác đã được dùng với dữ liệu khác. Hãy tải lại.";
  if (value?.includes("exceeds_payment")) return "Tổng phân bổ và tiền ứng vượt số tiền của phiếu.";
  if (value?.includes("exceeds_outstanding")) return "Phân bổ hoặc điều chỉnh vượt số dư hiện tại.";
  if (value?.includes("scope_mismatch")) return "Khoản được chọn không cùng đối tác hoặc chi nhánh.";
  if (value?.includes("payment_funds_customer_credit_use_source_workflow")) return "Phiếu thu đang cấp nguồn cho khoản có của khách. Dùng hoàn hoặc cấn trừ theo khoản có; không đảo toàn phiếu thu để hoàn một phần.";
  if (value?.includes("invalid_carried_debt_customer")) return "Khách hàng không còn hoạt động hoặc không thuộc chi nhánh này.";
  if (value?.includes("invalid_carried_debt")) return "Nhập số tiền lớn hơn 0, ngày không ở tương lai và ghi chú từ 3 ký tự.";
  if (value?.includes("version")) return "Dữ liệu đã thay đổi. Hãy tải lại trước khi duyệt.";
  if (value?.includes("reversed")) return "Phiếu đã đảo hoặc không còn cho phép thao tác này.";
  return "Không thể hoàn tất thao tác tài chính. Vui lòng thử lại.";
}

export async function createFinanceAccountAction(formData: FormData) {
  const parsed = z.object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,24}$/),
    name: z.string().trim().min(2).max(120),
    kind: z.enum(["CASH", "BANK"]),
    operationId: z.guid(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/cashbook?error=invalid-account");
  const access = await requireInternalPermission("finance.account.manage");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("create_finance_account", {
    target_branch_id: access.branchId,
    account_code: parsed.data.code,
    account_name: parsed.data.name,
    account_kind: parsed.data.kind,
    operation_id: parsed.data.operationId,
  });
  if (error) redirect(`/admin/cashbook?error=${encodeURIComponent(message(error.message))}`);
  revalidatePath("/admin/cashbook");
  redirect("/admin/cashbook?notice=account-created");
}

/** FB18: the bank details of a bank fund, and whether customers see them on the portal (one fund per branch). */
export async function setBankDetailsAction(formData: FormData) {
  const parsed = z.object({
    accountId: z.guid(), bank: z.string().trim().max(120), number: z.string().trim().max(40), holder: z.string().trim().max(120),
    show: z.literal("on").optional(), operationId: z.guid(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/cashbook?error=invalid-account");
  await requireInternalPermission("finance.account.manage");
  const { error } = await (await createServerSupabase()).rpc("set_finance_account_bank_details", {
    target_account_id: parsed.data.accountId, bank: parsed.data.bank, account_number: parsed.data.number, account_holder: parsed.data.holder,
    show_to_customers: parsed.data.show === "on", operation_id: parsed.data.operationId,
  });
  const back = `/admin/cashbook?account=${parsed.data.accountId}`;
  if (error) redirect(`${back}&error=${encodeURIComponent(error.message.includes("bank_details_incomplete")
    ? "Hiện cho khách cần đủ ngân hàng, số tài khoản và chủ tài khoản."
    : error.message.includes("check constraint") ? "Số tài khoản chỉ gồm chữ số (4–32 ký tự)." : message(error.message))}`);
  revalidatePath("/admin/cashbook");
  redirect(`${back}&notice=bank-details-saved`);
}

/** D42: switch automatic posting of SePay bank movements on/off for a bank fund (optional note prefix for SEVQR / TKP banks). */
export async function setBankFeedAction(formData: FormData) {
  const parsed = z.object({
    accountId: z.guid(), enabled: z.literal("on").optional(), prefix: z.string().trim().max(20).regex(/^[A-Za-z0-9 ]*$/), operationId: z.guid(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/cashbook?error=" + encodeURIComponent("Tiền tố nội dung chỉ gồm chữ và số (tối đa 20 ký tự)."));
  await requireInternalPermission("finance.account.manage");
  const { error } = await (await createServerSupabase()).rpc("set_finance_account_bank_feed", {
    target_account_id: parsed.data.accountId, enabled: parsed.data.enabled === "on", note_prefix: parsed.data.prefix || null, operation_id: parsed.data.operationId,
  });
  const back = `/admin/cashbook?account=${parsed.data.accountId}`;
  if (error) redirect(`${back}&error=${encodeURIComponent(error.message.includes("bank_feed_needs_account_number")
    ? "Nhập số tài khoản ngân hàng trước khi bật tự ghi tiền về."
    : error.message.includes("forbidden") ? "Cần quyền quản lý tài khoản tiền và lập phiếu thu chi để bật tự ghi tiền về." : message(error.message))}`);
  revalidatePath("/admin/cashbook");
  redirect(`${back}&notice=bank-feed-saved`);
}

/** Where a bank-movement command returns: the compact "Chuyển khoản chờ xử lý" screen when sent from it, else the full cashbook. Ends with "?" or "&". */
function bankBack(formData: FormData) {
  return formData.get("back") === "so-quy" ? "/admin/so-quy/chuyen-khoan?" : "/admin/cashbook?view=bank&";
}

/** D42: post a bank movement that waits in "Giao dịch chờ xử lý" to the customer the accountant chose (oldest debts first). */
export async function resolveBankTransactionAction(formData: FormData) {
  const parsed = z.object({ transactionId: z.guid(), customerId: z.guid(), operationId: z.guid() }).safeParse(Object.fromEntries(formData));
  const back = bankBack(formData);
  if (!parsed.success) redirect(`${back}error=` + encodeURIComponent("Chọn khách hàng cho khoản tiền về."));
  await requireInternalPermission("finance.payment.post");
  const { data, error } = await (await createServerSupabase()).rpc("resolve_bank_transaction", {
    target_transaction_id: parsed.data.transactionId, target_customer_id: parsed.data.customerId, target_sales_order_id: null, operation_id: parsed.data.operationId,
  });
  if (error) redirect(`${back}error=${encodeURIComponent(error.message.includes("bank_transaction_not_waiting")
    ? "Khoản tiền này đã được xử lý." : error.message.includes("bank_receipt_party_invalid") ? "Khách hàng không thuộc chi nhánh của tài khoản hoặc đã ngừng." : message(error.message))}`);
  revalidatePath("/admin/cashbook");
  revalidatePath("/admin/so-quy");
  redirect(`${back}notice=bank-transaction-posted${typeof data === "string" ? `&payment=${data}` : ""}`);
}

/** D42: leave a waiting bank movement out of the books (not a customer payment). */
export async function dismissBankTransactionAction(formData: FormData) {
  const parsed = z.object({ transactionId: z.guid(), operationId: z.guid() }).safeParse(Object.fromEntries(formData));
  const back = bankBack(formData);
  if (!parsed.success) redirect(back.slice(0, -1));
  await requireInternalPermission("finance.payment.post");
  const { error } = await (await createServerSupabase()).rpc("dismiss_bank_transaction", {
    target_transaction_id: parsed.data.transactionId, operation_id: parsed.data.operationId,
  });
  if (error) redirect(`${back}error=${encodeURIComponent(error.message.includes("bank_transaction_not_waiting") ? "Khoản tiền này đã được xử lý." : message(error.message))}`);
  revalidatePath("/admin/cashbook");
  revalidatePath("/admin/so-quy");
  redirect(`${back}notice=bank-transaction-dismissed`);
}

export async function submitPaymentWithOutcomeAction(formData: FormData): Promise<CommandOutcome> {
  const parsed = z.object({
    direction: z.enum(["RECEIPT", "DISBURSEMENT"]),
    partyId: z.guid(),
    accountId: z.guid(),
    amount: money,
    effectiveAt: localDateTime,
    method: z.enum(["CASH", "BANK_TRANSFER", "CARD", "OTHER"]),
    reference: z.string().trim().max(160).optional(),
    advanceAmount: z.string().trim().regex(/^\d+$/).optional(),
    allocationsJson: z.string(),
    operationId: z.guid(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "FAILED", message: "Vui lòng nhập đầy đủ thông tin phiếu thu/chi hợp lệ." };

  let allocations: Array<{ obligation_id: string; amount_vnd: string }>;
  try {
    allocations = z.array(z.object({ obligation_id: z.guid(), amount_vnd: money })).parse(JSON.parse(parsed.data.allocationsJson));
  } catch {
    return { status: "FAILED", message: "Vui lòng kiểm tra các khoản được phân bổ." };
  }

  const access = await requireInternalPermission("finance.payment.post");
  const changedIntent = await checkSavedCommandFieldsAction(formData, "post_payment");
  if (changedIntent) return changedIntent;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("post_payment", {
    target_branch_id: access.branchId,
    direction: parsed.data.direction,
    target_customer_id: parsed.data.direction === "RECEIPT" ? parsed.data.partyId : null,
    target_supplier_id: parsed.data.direction === "DISBURSEMENT" ? parsed.data.partyId : null,
    target_account_id: parsed.data.accountId,
    amount_vnd: parsed.data.amount,
    effective_at: toInstant(parsed.data.effectiveAt),
    method: parsed.data.method,
    external_reference: parsed.data.reference || "",
    allocation_lines: allocations,
    advance_amount_vnd: parsed.data.advanceAmount || "0",
    operation_id: parsed.data.operationId,
  });
  if (error || !data) return {
    status: isAuthoritativeRejection(error?.code) ? "FAILED" : "UNKNOWN",
    message: isAuthoritativeRejection(error?.code) ? message(error?.message) : "Chưa xác định được kết quả lưu phiếu. Hãy tra cứu và thử lại cùng thao tác, không ghi một phiếu mới.",
  };
  revalidatePath("/admin");
  revalidatePath("/admin/receivables");
  revalidatePath("/admin/payables");
  revalidatePath("/admin/cashbook");
  return { status: "SUCCESS", resultId: String(data), message: "Đã ghi nhận thu/chi và các phân bổ đúng nguồn." };
}

export async function postPaymentAction(formData: FormData) {
  const result = await submitPaymentWithOutcomeAction(formData);
  const target = destination(formData.get("redirectTo"), "/admin/cashbook");
  if (result.status !== "SUCCESS") redirect(withQuery(target, { error: result.message }));
  redirect(withQuery(target, { notice: "payment-posted", payment: result.resultId }));
}

export async function reversePaymentAction(formData: FormData) {
  const parsed = z.object({ paymentId: z.guid(), reason: z.string().trim().max(500).optional(), operationId: z.guid() }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/cashbook?error=invalid-reversal");
  await requireInternalPermission("finance.payment.reverse");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("reverse_payment", {
    target_payment_id: parsed.data.paymentId,
    reversal_reason: reasonOrDefault(parsed.data.reason, "Đảo phiếu"),
    operation_id: parsed.data.operationId,
  });
  if (error) redirect(`/admin/cashbook?error=${encodeURIComponent(message(error.message))}`);
  revalidatePath("/admin");
  revalidatePath("/admin/receivables");
  revalidatePath("/admin/payables");
  revalidatePath("/admin/cashbook");
  redirect("/admin/cashbook?notice=payment-reversed");
}

export async function reconcilePaymentAction(formData: FormData) {
  const parsed = z.object({
    paymentId: z.guid(),
    amount: money,
    effectiveAt: localDateTime,
    reference: z.string().trim().min(2).max(160),
    operationId: z.guid(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/cashbook?error=invalid-reconciliation");
  await requireInternalPermission("finance.reconcile");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("record_payment_reconciliation", {
    target_payment_id: parsed.data.paymentId,
    matched_amount_vnd: parsed.data.amount,
    statement_effective_at: toInstant(parsed.data.effectiveAt),
    statement_reference: parsed.data.reference,
    operation_id: parsed.data.operationId,
  });
  if (error) redirect(`/admin/cashbook?error=${encodeURIComponent(message(error.message))}`);
  revalidatePath("/admin/cashbook");
  redirect("/admin/cashbook?notice=reconciled");
}

export async function createExpenseCategoryAction(formData: FormData) {
  const parsed = z.object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,24}$/),
    name: z.string().trim().min(2).max(120),
    operationId: z.guid(),
  }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/expenses?error=invalid-category");
  const access = await requireInternalPermission("finance.expense.manage");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("create_expense_category", {
    target_branch_id: access.branchId,
    category_code: parsed.data.code,
    category_name: parsed.data.name,
    operation_id: parsed.data.operationId,
  });
  if (error) redirect(`/admin/expenses?error=${encodeURIComponent(message(error.message))}`);
  revalidatePath("/admin/expenses");
  redirect("/admin/expenses?notice=category-created");
}

export async function approveExpenseAction(formData: FormData) {
  const parsed = z.object({ expenseId: z.guid(), version: z.coerce.number().int().positive(), operationId: z.guid() }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/expenses?error=invalid-approval");
  await requireInternalPermission("finance.expense.manage");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("approve_expense", {
    target_expense_id: parsed.data.expenseId,
    expected_version: parsed.data.version,
    operation_id: parsed.data.operationId,
  });
  if (error) redirect(`/admin/expenses?error=${encodeURIComponent(message(error.message))}`);
  revalidatePath("/admin");
  revalidatePath("/admin/expenses");
  revalidatePath("/admin/payables");
  redirect("/admin/expenses?notice=expense-approved");
}

async function adjustmentAction(formData: FormData, side: "AR" | "AP") {
  const parsed = z.object({
    obligationId: z.guid(),
    amount: signedMoney,
    reason: z.string().trim().max(500).optional(),
    evidenceId: optionalUuid,
    operationId: z.guid(),
  }).safeParse(Object.fromEntries(formData));
  const base = side === "AR" ? "/admin/receivables" : "/admin/payables";
  const target = parsed.success ? `${base}/${parsed.data.obligationId}` : base;
  if (!parsed.success) redirect(`${target}?error=invalid-adjustment`);
  const kind = side === "AR" ? z.enum(["PRICE", "WRITE_OFF", "OTHER"]).safeParse(formData.get("adjustmentKind") ?? "OTHER") : null;
  if (kind && !kind.success) redirect(`${target}?error=invalid-adjustment`);
  await requireInternalPermission(side === "AR" ? "finance.ar.adjust" : "finance.ap.adjust");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc(side === "AR" ? "record_receivable_adjustment_typed" : "record_payable_adjustment", {
    target_obligation_id: parsed.data.obligationId,
    amount_delta_vnd: parsed.data.amount,
    reason: reasonOrDefault(parsed.data.reason, "Điều chỉnh công nợ"),
    target_evidence_id: parsed.data.evidenceId || null,
    operation_id: parsed.data.operationId,
    ...(kind?.success ? { adjustment_kind: kind.data } : {}),
  });
  if (error) redirect(`${target}?error=${encodeURIComponent(message(error.message))}`);
  revalidatePath("/admin");
  revalidatePath(base);
  revalidatePath(target);
  redirect(`${target}?notice=adjusted`);
}

/** Nợ cũ chuyển sang: ghi công nợ của khách từ các kỳ trước khi dùng phần mềm (một khoản phải thu "Số dư đầu kỳ"). */
export async function recordCarriedDebtAction(formData: FormData) {
  const parsed = z.object({
    customerId: z.guid(),
    amount: money,
    asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    note: z.string().trim().min(3).max(500),
    operationId: z.guid(),
  }).safeParse(Object.fromEntries(formData));
  const customerId = typeof formData.get("customerId") === "string" ? String(formData.get("customerId")) : "";
  const target = /^[0-9a-f-]{36}$/i.test(customerId) ? `/admin/receivables?customer=${customerId}` : "/admin/receivables";
  if (!parsed.success) redirect(withQuery(target, { error: "Nhập số tiền lớn hơn 0, ngày nợ và ghi chú từ 3 ký tự." }));
  const access = await requireInternalPermission("finance.ar.adjust");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("record_carried_customer_debt", {
    target_branch_id: access.branchId,
    target_customer_id: parsed.data.customerId,
    debt_amount_vnd: parsed.data.amount,
    as_of_date: parsed.data.asOf,
    debt_note: parsed.data.note,
    operation_id: parsed.data.operationId,
  });
  if (error) redirect(withQuery(target, { error: message(error.message) }));
  revalidatePath("/admin");
  revalidatePath("/admin/receivables");
  redirect(withQuery(target, { notice: "carried-debt" }));
}

export async function recordReceivableAdjustmentAction(formData: FormData) {
  return adjustmentAction(formData, "AR");
}

export async function recordPayableAdjustmentAction(formData: FormData) {
  return adjustmentAction(formData, "AP");
}

export async function allocateExistingPaymentAction(form: FormData): Promise<CommandOutcome> {
  const parsed = z.object({ paymentId: z.guid(), direction: z.enum(["RECEIPT", "DISBURSEMENT"]), partyId: z.guid(),
    allocationsJson: z.string(), operationId: z.guid() }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { status: "FAILED", message: "Chọn phiếu tiền và các khoản công nợ hợp lệ." };
  let raw: unknown;
  try { raw = JSON.parse(parsed.data.allocationsJson); } catch { return { status: "FAILED", message: "Các khoản phân bổ chưa hợp lệ." }; }
  const lines = z.array(z.object({ obligation_id: z.guid(), amount_vnd: money })).min(1).max(50).safeParse(raw);
  if (!lines.success) return { status: "FAILED", message: "Chọn từ 1 đến 50 khoản và nhập số tiền VND nguyên hợp lệ." };
  const access = await requireInternalPermission("finance.payment.post");
  const changed = await checkSavedCommandFieldsAction(form, "allocate_payment");
  if (changed) return changed;
  const supabase = await createServerSupabase();
  const { data: source, error: sourceError } = await supabase.from("payments").select("branch_id, direction, customer_id, supplier_id")
    .eq("id", parsed.data.paymentId).eq("branch_id", access.branchId).maybeSingle();
  if (sourceError || !source || source.direction !== parsed.data.direction
    || (parsed.data.direction === "RECEIPT" ? source.customer_id : source.supplier_id) !== parsed.data.partyId) {
    return { status: "FAILED", message: "Phiếu được chọn không thuộc đối tác hoặc chi nhánh này." };
  }
  const { data, error } = await supabase.rpc("allocate_payment", { target_payment_id: parsed.data.paymentId,
    allocation_lines: lines.data, operation_id: parsed.data.operationId });
  if (error || !data) return { status: isAuthoritativeRejection(error?.code) ? "FAILED" : "UNKNOWN",
    message: error && isAuthoritativeRejection(error.code) ? message(error.message) : "Chưa xác định được kết quả phân bổ. Giữ thao tác để tra cứu hoặc thử lại." };
  for (const path of ["/admin/receivables", "/admin/payables", "/admin/cashbook", "/admin"]) revalidatePath(path);
  return { status: "SUCCESS", resultId: String(data), message: "Đã phân bổ tiền đã có; không ghi thu/chi lần nữa." };
}
