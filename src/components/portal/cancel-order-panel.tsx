"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { XCircle } from "lucide-react";
import { cancelPortalOrderAction } from "@/modules/portal/order-actions";
import styles from "./portal.module.css";

/** Quick reasons (Owner: chọn nhanh, không bắt buộc). */
export const CANCEL_REASONS = ["Đặt nhầm", "Đổi ý", "Sẽ đặt lại"] as const;

function ConfirmButton() {
  const { pending } = useFormStatus();
  return <button className={`${styles.buttonDanger} ${styles.cancelConfirm}`} type="submit" disabled={pending}>
    {pending ? "Đang hủy…" : "Hủy đơn này"}
  </button>;
}

/** "Hủy đơn" on the customer's order: one clear button, then a short confirm with optional quick reasons. */
export function CancelOrderPanel({ orderId, orderNumber, operationId, approved }: {
  orderId: string; orderNumber?: string | null; operationId: string; approved: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!open) {
    return <div className={styles.cancelEntry}>
      <button className={styles.cancelOpen} type="button" onClick={() => setOpen(true)}><XCircle aria-hidden size={20} />Hủy đơn</button>
      <p className={styles.hint}>Đặt nhầm? Hủy được cho tới khi xe lên hàng.</p>
    </div>;
  }
  return <form action={cancelPortalOrderAction} className={styles.cancelPanel} aria-labelledby="cancel-title">
    <input type="hidden" name="orderId" value={orderId} />
    <input type="hidden" name="operationId" value={operationId} />
    <input type="hidden" name="reason" value={reason} />
    <h2 id="cancel-title">Hủy đơn {orderNumber ?? "này"}?</h2>
    <p>{approved
      ? "Xe chưa lên hàng nên vẫn hủy được. Cửa hàng sẽ nhận báo ngay và bỏ lượt giao."
      : "Đơn đang chờ cửa hàng duyệt. Hủy xong cửa hàng sẽ nhận báo ngay."}</p>
    <fieldset className={styles.cancelReasons}>
      <legend>Lý do (không bắt buộc)</legend>
      <div>{CANCEL_REASONS.map((item) => <button key={item} type="button" aria-pressed={reason === item}
        onClick={() => setReason(reason === item ? "" : item)}>{item}</button>)}</div>
    </fieldset>
    <div className={styles.cancelActions}>
      <button className={styles.buttonSecondary} type="button" onClick={() => { setOpen(false); setReason(""); }}>Không hủy</button>
      <ConfirmButton />
    </div>
  </form>;
}
