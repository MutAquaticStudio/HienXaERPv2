"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Camera, Truck } from "lucide-react";
import styles from "@/components/portal/portal.module.css";
import type { WorkerJob } from "@/modules/portal/types";
import { JobPhotoGrid, useJobPhotos } from "./job-photos";

type Delivery = NonNullable<WorkerJob["delivery"]>;
type Message = { error: boolean; text: string } | null;

/** Posts one portal command; an unclear outcome keeps the operation so pressing again only checks. */
async function post(url: string, body: object): Promise<{ ok: true } | { ok: false; text: string; unknown: boolean }> {
  try {
    const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json() as { error?: string; unknown?: boolean };
    if (response.ok) return { ok: true };
    return { ok: false, text: result.error ?? "Không gửi được.", unknown: Boolean(result.unknown) };
  } catch {
    return { ok: false, text: "Mất kết nối. Kết nối lại rồi bấm lần nữa; hệ thống không ghi hai lần.", unknown: true };
  }
}

/** App thợ gọn: "Đã lấy hàng lên xe" in one tap — everything on the slip, no photo needed. */
function LoadNow({ workItemId, version, delivery }: { workItemId: string; version: number; delivery: Delivery }) {
  const router = useRouter();
  const [operationId, setOperationId] = useState(() => crypto.randomUUID());
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  async function send() {
    if (sending) return;
    setSending(true);
    setMessage({ error: false, text: "Đang gửi..." });
    const result = await post("/api/portal/delivery-loaded", { workItemId, operationId, lines: null, evidenceIds: [],
      expectedVersion: version, expectedDeliveryVersion: delivery.version, expectedAssignmentVersion: delivery.assignment_version });
    setSending(false);
    if (!result.ok) {
      if (!result.unknown) setOperationId(crypto.randomUUID());
      setMessage({ error: true, text: result.text });
      return;
    }
    setMessage({ error: false, text: "Đã lấy hàng lên xe. Giao xong thì bấm Đã giao." });
    router.refresh();
  }

  return <div className={styles.homeAction}>
    <button type="button" className={styles.homeActionButton} disabled={sending} onClick={() => { void send(); }}>
      <Truck aria-hidden size={22} />{sending ? "Đang gửi..." : "Đã lấy hàng lên xe"}</button>
    {message && <p className={message.error ? styles.homeActionError : styles.homeActionStatus} role={message.error ? "alert" : "status"}>{message.text}</p>}
    <Link className={styles.homeActionLink} href={`/work/jobs/${workItemId}`}>Lấy thiếu hàng?</Link>
  </div>;
}

/** App thợ gọn: "Chụp ảnh & Đã giao" — the camera opens, and the first photo uploaded reports everything delivered. */
function DeliveredNow({ workItemId, version, delivery }: { workItemId: string; version: number; delivery: Delivery }) {
  const router = useRouter();
  const [operationId, setOperationId] = useState(() => crypto.randomUUID());
  const [armed, setArmed] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const photos = useJobPhotos(workItemId, [],
    () => setMessage({ error: true, text: "Ảnh chưa tải lên được. Kiểm tra kết nối, xóa ảnh lỗi rồi chụp lại." }));
  const { ready, uploading } = photos;
  const busy = useRef(false);

  async function send() {
    if (busy.current || uploading) return;
    if (!ready.length) { setArmed(true); photos.openCamera(); return; }
    busy.current = true;
    setSending(true);
    setArmed(false);
    setMessage({ error: false, text: "Đang gửi..." });
    const result = await post("/api/portal/delivery-done", { workItemId, operationId, lines: null, receiverName: "", note: "", evidenceIds: ready,
      expectedVersion: version, expectedDeliveryVersion: delivery.version, expectedAssignmentVersion: delivery.assignment_version });
    busy.current = false;
    setSending(false);
    if (!result.ok) {
      if (!result.unknown) setOperationId(crypto.randomUUID());
      setMessage({ error: true, text: result.text });
      return;
    }
    setMessage({ error: false, text: "Đã báo giao hàng." });
    router.push("/work?notice=delivery-reported");
  }

  // The photo was taken after pressing the button: send as soon as it is uploaded.
  useEffect(() => {
    if (!armed || !ready.length || uploading) return;
    const timer = setTimeout(() => { void send(); }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fires on the upload finishing, send reads the latest state
  }, [armed, ready.length, uploading]);

  return <div className={styles.homeAction}>
    <button type="button" className={`${styles.homeActionButton} ${styles.homeActionCommerce}`} disabled={sending || uploading} onClick={() => { void send(); }}>
      <Camera aria-hidden size={22} />{sending ? "Đang gửi..." : uploading ? "Đang tải ảnh..." : ready.length ? `Đã giao (${ready.length} ảnh)` : "Chụp ảnh & Đã giao"}</button>
    <JobPhotoGrid photos={photos} label="Ảnh giao hàng" disabled={sending} alwaysShow={false} />
    {message && <p className={message.error ? styles.homeActionError : styles.homeActionStatus} role={message.error ? "alert" : "status"}>{message.text}</p>}
    <Link className={styles.homeActionLink} href={`/work/jobs/${workItemId}`}>Thiếu / hỏng hàng?</Link>
  </div>;
}

/** The big button on the "Hôm nay" card for the delivery in hand, when the next step is a tap. */
export function HomeJobAction({ job }: { job: WorkerJob }) {
  const delivery = job.delivery;
  if (!delivery || delivery.assignment_version === null) return null;
  if (delivery.can_load) return <LoadNow workItemId={job.id} version={job.version} delivery={delivery} />;
  if (delivery.can_submit_result) return <DeliveredNow workItemId={job.id} version={job.version} delivery={delivery} />;
  return null;
}
