"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ReliableCommandForm } from "@/components/reliable-command-form";
import { MoneyInput } from "@/components/ui/money-input";
import { formatBusinessDate } from "@/lib/core/business-time";
import { formatVnd, vnd } from "@/lib/core/money";
import { submitPaymentWithOutcomeAction } from "@/modules/finance/actions";
import { autoAllocate, type PaymentTarget } from "@/modules/finance/payment-form";
import { accountsFor, quickAmounts, type MoneyAccount } from "@/modules/finance/quick-payment";

type Props = {
  /** Thu tiền của khách (RECEIPT, mặc định) hoặc trả tiền nhà cung cấp (DISBURSEMENT, Mua hàng gọn phần 4). */
  direction?: "RECEIPT" | "DISBURSEMENT";
  partyId: string; partyName: string; totalVnd: string; overdueVnd: string;
  obligations: PaymentTarget[]; accounts: MoneyAccount[];
  defaultEffectiveAt: string; operationId: string; actorScope: string;
  /** Page (with its query) to open once saved, "&payment=<id>" is added; defaults to the "Đã thu" screen of Thu tiền. */
  doneHref?: string;
  /**
   * Màn rộng Thu tiền (Owner 17/12): thêm ô ngày thu (mặc định hôm nay) và ghi chú, nhãn "Thu hết" / "Lưu phiếu thu".
   * Các phần này chỉ hiện từ 1024px; điện thoại giữ nguyên. Vẫn lưu bằng đúng lệnh post_payment.
   */
  wideExtras?: boolean;
};

const integer = (value: string) => /^\d+$/.test(value) ? BigInt(value) : 0n;

/**
 * Thu tiền một màn (giao diện gọn 14/12): thấy tổng nợ, gõ số hoặc bấm "Trả hết", chọn Tiền mặt / Chuyển khoản, Ghi thu.
 * Tiền tự trừ vào khoản đến hạn sớm nhất trước, mọi công trình (Owner chọn 14/12); phần dư phải chọn ghi là tiền ứng trước.
 */
export function QuickPaymentForm(props: Props) {
  const router = useRouter();
  const direction = props.direction ?? "RECEIPT";
  const pay = direction === "DISBURSEMENT";
  const verb = pay ? "Ghi chi" : "Ghi thu";
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"CASH" | "BANK_TRANSFER">("CASH");
  const choices = accountsFor(props.accounts, method);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const accountId = picked[method] && choices.some((account) => account.id === picked[method]) ? picked[method] : choices[0]?.id ?? "";
  const [asAdvance, setAsAdvance] = useState(false);
  const defaultDay = props.defaultEffectiveAt.slice(0, 10);
  const [day, setDay] = useState(defaultDay);
  // Ngày thu khác hôm nay: giữ giờ hiện tại, chỉ đổi ngày. Ô ngày trống thì coi như hôm nay.
  const effectiveAt = /^\d{4}-\d{2}-\d{2}$/.test(day) && day !== defaultDay ? `${day}${props.defaultEffectiveAt.slice(10)}` : props.defaultEffectiveAt;
  const [note, setNote] = useState("");
  const total = integer(props.totalVnd);
  const received = integer(amount);
  const allocations = useMemo(() => autoAllocate(received, props.obligations), [received, props.obligations]);
  const allocated = Object.values(allocations).reduce((sum, value) => sum + integer(value), 0n);
  const extra = received - allocated;
  const payload = Object.entries(allocations).map(([id, value]) => ({ obligation_id: id, amount_vnd: value }));
  const ready = received > 0n && !!accountId && (extra === 0n || asAdvance);

  return <ReliableCommandForm className="quick-pay" action={submitPaymentWithOutcomeAction} command="post_payment"
    scope={`${props.actorScope}:${direction}:${props.partyId}`} operationId={props.operationId}
    onRestore={(entries) => {
      const fields = Object.fromEntries(entries);
      setAmount(fields.amount ?? "");
      if (fields.method === "CASH" || fields.method === "BANK_TRANSFER") setMethod(fields.method);
      setAsAdvance(integer(fields.advanceAmount ?? "0") > 0n);
      if (props.wideExtras) { setDay((fields.effectiveAt ?? props.defaultEffectiveAt).slice(0, 10)); setNote(fields.reference ?? ""); }
    }}
    onNew={() => { setAmount(""); setAsAdvance(false); setNote(""); setDay(defaultDay); }}
    onSuccess={(outcome) => router.replace(`${props.doneHref ?? `/admin/debts/thu-tien?customer=${props.partyId}`}&payment=${outcome.resultId}`)}>
    <input type="hidden" name="direction" value={direction} />
    <input type="hidden" name="partyId" value={props.partyId} />
    <input type="hidden" name="allocationsJson" value={JSON.stringify(payload)} />
    <input type="hidden" name="advanceAmount" value={asAdvance && extra > 0n ? extra.toString() : "0"} />
    <input type="hidden" name="effectiveAt" value={effectiveAt} />
    {props.wideExtras && <input type="hidden" name="reference" value={note} />}
    <input type="hidden" name="method" value={method} />
    <input type="hidden" name="accountId" value={accountId} />

    <div className="quick-pay-debt">
      <small>{pay ? `Mình còn nợ ${props.partyName}` : `${props.partyName} đang nợ`}</small>
      <strong>{formatVnd(vnd(props.totalVnd))}</strong>
      {integer(props.overdueVnd) > 0n && <span>Quá hạn {formatVnd(vnd(props.overdueVnd))}</span>}
    </div>

    <label className="quick-pay-label" htmlFor="quick-pay-amount">{pay ? "Trả nhà cung cấp bao nhiêu?" : "Khách trả bao nhiêu?"}</label>
    <MoneyInput id="quick-pay-amount" name="amount" value={amount} onValue={setAmount} placeholder="Gõ số tiền" required />
    <div className="quick-pay-chips">{quickAmounts(total).map((item) => <button key={item.label} type="button" className={received === item.amount ? "on" : undefined}
      aria-pressed={received === item.amount} onClick={() => setAmount(item.amount.toString())}>{props.wideExtras && item.amount === total && item.label === "Trả hết"
        ? <><span className="phone-only">Trả hết</span><span className="wide-only">Thu hết</span></> : item.label}</button>)}</div>

    <p className="quick-pay-label" id="quick-pay-method">Trả bằng gì?</p>
    <div className="quick-pay-seg" role="group" aria-labelledby="quick-pay-method">
      <button type="button" aria-pressed={method === "CASH"} onClick={() => setMethod("CASH")}>Tiền mặt</button>
      <button type="button" aria-pressed={method === "BANK_TRANSFER"} onClick={() => setMethod("BANK_TRANSFER")}>Chuyển khoản</button>
    </div>
    {choices.length > 1 ? <label className="quick-pay-account">{pay ? "Lấy từ" : "Vào"} {method === "CASH" ? "quỹ" : "tài khoản"}
      <select value={accountId} onChange={(event) => setPicked((current) => ({ ...current, [method]: event.target.value }))}>
        {choices.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
      : choices.length === 1 ? <p className="muted quick-pay-note">{pay ? "Tự lấy từ" : "Tự vào"} {choices[0].name}. Tiền trừ vào khoản đến hạn sớm nhất trước.</p>
      : <p className="form-message" role="alert">Chưa có {method === "CASH" ? "quỹ tiền mặt" : "tài khoản ngân hàng"} đang dùng. Tạo ở Sổ quỹ trước khi {verb.toLowerCase()}.</p>}

    {received > 0n && allocated > 0n && <details className="quick-pay-alloc"><summary>Trừ vào {payload.length} khoản, cũ nhất trước</summary>
      <ul>{props.obligations.filter((item) => allocations[item.id]).map((item) => <li key={item.id}><span>{item.sourceLabel}<small>hạn {formatBusinessDate(item.dueDate)}</small></span>
        <b>{formatVnd(vnd(allocations[item.id]))}</b></li>)}</ul></details>}
    {extra > 0n && <label className="check-inline quick-pay-extra"><input type="checkbox" checked={asAdvance} onChange={(event) => setAsAdvance(event.target.checked)} />
      {pay ? "Trả dư" : "Khách trả dư"} {formatVnd(vnd(extra.toString()))}: {pay ? "ghi là tiền ứng trước cho nhà cung cấp" : "ghi là tiền khách ứng trước"}</label>}

    {props.wideExtras && <div className="quick-pay-more wide-only">
      <label className="quick-pay-field">Ngày thu<input type="date" value={day} max={defaultDay} onChange={(event) => setDay(event.target.value)} /></label>
      <label className="quick-pay-field">Ghi chú<input value={note} maxLength={160} onChange={(event) => setNote(event.target.value)} placeholder="Ví dụ: trả qua người nhà" /></label>
    </div>}

    <div className="quick-pay-foot">
      <span><small>{verb}</small><b>{formatVnd(vnd(received.toString()))}</b></span>
      <button className="button button-primary" type="submit" disabled={!ready}>{props.wideExtras && !pay
        ? <><span className="phone-only">{verb}</span><span className="wide-only">Lưu phiếu thu</span></> : verb}</button>
    </div>
  </ReliableCommandForm>;
}
