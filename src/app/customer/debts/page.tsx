import { formatPortalMoney as money } from "@/modules/portal/money";
import { formatBusinessDate } from "@/lib/core/business-time";
import { financeSourceLabel, financeStateLabel } from "@/modules/finance/presentation";
import styles from "@/components/portal/portal.module.css";
import { PaymentNoticeForm } from "@/components/portal/payment-notice-form";
import { PAYMENT_NOTICES_ENABLED } from "@/lib/features";
import { getCustomerPortalSnapshot } from "@/modules/portal/actions";
import { authenticatedPortalClient } from "@/modules/portal/server";
import { CopyButton } from "@/components/portal/copy-button";
import { DebtPayButton, DebtSelectList } from "@/components/portal/debt-payment";
import { ALL_DEBTS, debtPaymentOptionsSchema } from "@/modules/finance/sepay";
import { debtBuckets, debtGoods, debtHeadline, debtOrderLine, dueStatus } from "@/modules/portal/debt";
import { formatQuantity } from "@/lib/core/quantity";
import { CheckCircle2 } from "lucide-react";

const METHOD: Record<string, string> = { CASH: "Tiền mặt", BANK_TRANSFER: "Chuyển khoản", CARD: "Thẻ", OTHER: "Khác" };

/** Cổng khách gọn: the money the shop received lately, or [] when unreadable (the page never waits on it). */
async function recentPayments(customerId: string) {
  try {
    const context = await authenticatedPortalClient();
    if (!context) return [];
    const { data, error } = await context.supabase.rpc("customer_portal_recent_payments", { target_customer_id: customerId });
    if (error || !Array.isArray(data)) return [];
    return data as Array<{ id: string; amount_vnd: string; effective_at: string; method: string }>;
  } catch {
    return [];
  }
}

/** FB18: the bank account the owner marked "Hiện cho khách" in the cash book, or null. */
async function paymentAccount(customerId: string) {
  try {
    const context = await authenticatedPortalClient();
    if (!context) return null;
    const { data, error } = await context.supabase.rpc("portal_payment_account", { target_customer_id: customerId });
    if (error) return null;
    return ((data ?? []) as Array<{ bank_name: string; account_number: string; account_holder: string }>)[0] ?? null;
  } catch {
    // The transfer box is optional; the debt list still shows when it cannot be read.
    return null;
  }
}

/** D42/D45: the debts the customer can pay (QR only when the shop switched on bank-confirmed payment), or null when unreadable. */
async function paymentOptions(customerId: string) {
  try {
    const context = await authenticatedPortalClient();
    if (!context) return null;
    const { data, error } = await context.supabase.rpc("portal_debt_payment_options", { target_customer_id: customerId });
    if (error || data === null) return null;
    const parsed = debtPaymentOptionsSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export default async function CustomerDebtsPage() {
  const snapshot = await getCustomerPortalSnapshot();
  if (!snapshot.can_view_debt || !snapshot.debt) {
    return (
      <div className={styles.page}>
        <section className={styles.card}>
          <h1>Công nợ</h1>
          <p>Vai trò Người nhận chỉ được xem ngữ cảnh giao hàng, không được xem công nợ hoặc chứng từ thanh toán.</p>
        </section>
      </div>
    );
  }
  const [bank, pay, received] = await Promise.all([paymentAccount(snapshot.customer.id), paymentOptions(snapshot.customer.id), recentPayments(snapshot.customer.id)]);
  const transferNote = `${snapshot.customer.code} thanh toan`;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  const buckets = debtBuckets(snapshot.debt.items, today);
  const headline = debtHeadline(snapshot.debt.items, String(snapshot.debt.outstanding_amount_vnd), today, money);
  const goods = (label: string) => debtGoods(label, snapshot.orders, formatQuantity);
  const rows = pay ? pay.orders.map((order) => ({ key: order.key, label: order.label, due: order.due_date, amount: order.outstanding_amount_vnd, payKey: order.key }))
    : snapshot.debt.items.map((item) => ({ key: item.id, label: item.source_number ?? financeSourceLabel(item.source_type), due: item.due_date, amount: item.outstanding_amount_vnd ?? "0", payKey: null }));
  // Concept "Khách · Công nợ": the total with an in-time / soon / overdue bar, the bank box, then each debt with its due status.
  return (
    <div className={styles.page}>
      <header className={styles.earningHead}><p>{snapshot.customer.display_name}</p><h1>Công nợ</h1></header>
      <section className={styles.debtSummary} aria-label="Còn phải trả">
        <div><p>{headline.tone === "clear" ? headline.title : "Anh/chị đang nợ"}</p><strong>{money(snapshot.debt.outstanding_amount_vnd)}</strong></div>
        <p className={styles.debtHeadline} data-tone={headline.tone}>{headline.detail}</p>
        {buckets.total !== "0" && <div className={styles.debtBar} aria-hidden="true">
          {buckets.later.percent > 0 && <span data-tone="later" style={{ flex: buckets.later.percent }} />}
          {buckets.soon.percent > 0 && <span data-tone="soon" style={{ flex: buckets.soon.percent }} />}
          {buckets.overdue.percent > 0 && <span data-tone="overdue" style={{ flex: buckets.overdue.percent }} />}
        </div>}
        {buckets.total !== "0" && <dl className={styles.debtLegend}>
          {buckets.later.amount !== "0" && <div><dt data-tone="later">Chưa tới hạn</dt><dd>{money(buckets.later.amount)}</dd></div>}
          {buckets.soon.amount !== "0" && <div><dt data-tone="soon">Sắp tới hạn</dt><dd>{money(buckets.soon.amount)}</dd></div>}
          {buckets.overdue.amount !== "0" && <div><dt data-tone="overdue">Quá hạn</dt><dd data-tone="overdue">{money(buckets.overdue.amount)}</dd></div>}
        </dl>}
        {pay?.qr_enabled && pay.outstanding_amount_vnd !== "0" && <DebtPayButton customerId={snapshot.customer.id} targetKey={ALL_DEBTS} label="Thanh toán tất cả" primary />}
      </section>
      {bank && !pay?.qr_enabled && <section className={styles.bankCard} aria-labelledby="bank-title">
        <h2 id="bank-title">Chuyển khoản cho cửa hàng</h2>
        <div className={styles.bankRow}><span><small>{bank.bank_name}</small><strong>{bank.account_number}</strong><small>{bank.account_holder}</small></span><CopyButton value={bank.account_number} label="Sao chép số TK" /></div>
        <div className={styles.bankRow}><span><small>Nội dung chuyển khoản</small><strong>{transferNote}</strong></span><CopyButton value={transferNote} /></div>
      </section>}
      <div className={styles.split}>
        <section className={styles.card}>
          <h2>Các khoản cần trả</h2>
          {pay && rows.length > 0 && <DebtSelectList customerId={snapshot.customer.id} qrEnabled={pay.qr_enabled} rows={rows.map((row) => { const due = dueStatus(row.due, today);
            return { key: row.key, label: debtOrderLine(row.label, snapshot.orders), detail: goods(row.label), dueLabel: due.label, dueTone: due.tone, amountVnd: row.amount }; })} />}
          {!pay && (rows.length ? rows.map((row) => { const due = dueStatus(row.due, today); return (
            <article className={styles.billRow} key={row.key}>
              <span>{goods(row.label) ? <>{goods(row.label)}<small>{debtOrderLine(row.label, snapshot.orders)}</small></> : row.label}<small data-tone={due.tone}>{due.label}</small></span>
              <span className={styles.billActions}><strong>{money(row.amount)}</strong>
                {row.payKey && <DebtPayButton customerId={snapshot.customer.id} targetKey={row.payKey} label="Thanh toán" />}</span>
            </article>
          ); }) : <p className={styles.empty}>Không có dư nợ.</p>)}
          {pay && rows.length === 0 && <p className={styles.empty}>Không có dư nợ.</p>}
          <h2 id="received-title">Cửa hàng đã nhận</h2>
          {received.length ? <ul className={styles.receivedList} aria-labelledby="received-title">{received.map((payment) => <li key={payment.id}>
            <CheckCircle2 aria-hidden size={18} />
            <span>{formatBusinessDate(payment.effective_at).slice(0, 5)}<small>{METHOD[payment.method] ?? "Khác"}</small></span>
            <strong>+{money(payment.amount_vnd)}</strong>
          </li>)}</ul> : <p className={styles.empty}>Chưa có khoản tiền nào gần đây.</p>}
          {PAYMENT_NOTICES_ENABLED && <h2>Thông báo đã gửi</h2>}
          {PAYMENT_NOTICES_ENABLED && snapshot.payment_notices.map((notice) => (
            <article className={styles.card} key={notice.id}>
              <span className={styles.badge}>{financeStateLabel(notice.state)}</span>
              <strong>{money(notice.amount_vnd)}</strong>
              <span className={styles.hint}>{formatBusinessDate(notice.paid_on)} · {notice.reference ?? "Không có mã giao dịch"}</span>
              <a className={styles.link} href={"/api/evidence/" + notice.evidence_id + "/download"} rel="noreferrer" target="_blank">Mở chứng từ riêng tư</a>
              {notice.review_note ? <p>{notice.review_note}</p> : null}
            </article>
          ))}
        </section>
        {PAYMENT_NOTICES_ENABLED && <section className={styles.card}>
          <h2>Thông báo đã chuyển tiền</h2>
          <PaymentNoticeForm customerId={snapshot.customer.id} />
        </section>}
      </div>
    </div>
  );
}
