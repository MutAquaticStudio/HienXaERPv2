"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { MoneyInput } from "@/components/ui/money-input";
import type { CommandOutcome } from "@/lib/core/command-outcome";
import { formatVnd, vnd } from "@/lib/core/money";
import { accountsFor, type MoneyAccount } from "@/modules/finance/quick-payment";

const AMOUNTS = [50_000n, 100_000n, 200_000n, 500_000n, 1_000_000n];
const shortMoney = (value: bigint) => value >= 1_000_000n ? `${value / 1_000_000n} triệu` : `${value / 1_000n}k`;
const integer = (value: string) => /^\d+$/.test(value) ? BigInt(value) : 0n;
/** Giờ chi = lúc bấm Ghi chi, giờ Việt Nam ("YYYY-MM-DDTHH:mm"), để màn mở lâu vẫn ghi đúng giờ. */
const localNow = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
  .format(new Date()).replace(" ", "T");

/**
 * Ghi chi một màn (Sổ quỹ gọn, Owner 15/12): gõ số tiền, bấm loại chi, Tiền mặt / Chuyển khoản, "Ghi chi" — quỹ trừ ngay.
 * Sends the same "Ghi chi phí" command as the expense page (recorded and approved at once, paid now from the chosen fund).
 * An unclear answer keeps the operation, so pressing again cannot record twice.
 */
export function QuickExpenseForm({ action, types, accounts }: {
  action: (form: FormData) => Promise<CommandOutcome>; types: string[]; accounts: MoneyAccount[];
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [typing, setTyping] = useState(false);
  const [method, setMethod] = useState<"CASH" | "BANK_TRANSFER">("CASH");
  const choices = accountsFor(accounts, method);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const accountId = picked[method] && choices.some((account) => account.id === picked[method]) ? picked[method] : choices[0]?.id ?? "";
  const [note, setNote] = useState("");
  const [payee, setPayee] = useState("");
  const [operationId, setOperationId] = useState(() => crypto.randomUUID());
  // The command's fingerprint includes the time, so a retry after an unclear answer resends the first attempt's time.
  const [sentAt, setSentAt] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<CommandOutcome | null>(null);
  const [done, setDone] = useState<{ amount: string; category: string; account: string } | null>(null);
  const spent = integer(amount);
  const ready = spent > 0n && category.trim().length >= 2 && !!accountId && !sending;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready) return;
    const at = sentAt ?? localNow();
    setSentAt(at);
    const data = new FormData();
    for (const [name, value] of Object.entries({ categoryName: category.trim(), amount, effectiveAt: at, payeeKind: "OTHER", payeeName: payee.trim(),
      settlement: "PAID_NOW", accountId, countsInProfit: "on", description: note.trim(), operationId })) data.set(name, value);
    setSending(true);
    try {
      const result = await action(data);
      setOutcome(result);
      if (result.status === "UNKNOWN") return;
      setOperationId(crypto.randomUUID());
      setSentAt(null);
      if (result.status === "SUCCESS") {
        setDone({ amount, category: category.trim(), account: choices.find((account) => account.id === accountId)?.name ?? "" });
        router.refresh();
      }
    } catch {
      setOutcome({ status: "UNKNOWN", message: "Mất kết nối, chưa rõ đã ghi được chưa. Bấm Ghi chi lần nữa để kiểm tra; hệ thống không ghi hai lần." });
    } finally { setSending(false); }
  }

  function again() {
    setDone(null); setOutcome(null); setAmount(""); setCategory(""); setTyping(false); setNote(""); setPayee("");
  }

  if (done) return <div className="page-stack">
    <section className="pay-done" aria-labelledby="expense-done-title">
      <CircleCheck aria-hidden size={56} strokeWidth={1.8} />
      <h1 id="expense-done-title">Đã chi {formatVnd(vnd(done.amount))}</h1>
      <p>{done.category} · {done.account}</p>
      <p className="muted">Phiếu chi đã vào Sổ quỹ, quỹ đã trừ.</p>
    </section>
    <div className="pay-done-actions">
      <button type="button" className="button button-primary" onClick={again}>Ghi khoản chi khác</button>
      <Link className="button button-secondary" href="/admin/so-quy">Về Sổ quỹ</Link>
    </div>
  </div>;

  return <form className="quick-pay quick-expense" onSubmit={(event) => { void submit(event); }} noValidate>
    <label className="quick-pay-label" htmlFor="quick-pay-amount">Chi bao nhiêu?</label>
    <MoneyInput id="quick-pay-amount" name="amount" value={amount} onValue={setAmount} placeholder="Gõ số tiền" required />
    <div className="quick-pay-chips">{AMOUNTS.map((value) => <button key={value.toString()} type="button" className={spent === value ? "on" : undefined}
      aria-pressed={spent === value} onClick={() => setAmount(value.toString())}>{shortMoney(value)}</button>)}</div>

    <p className="quick-pay-label" id="quick-expense-type">Chi cho việc gì?</p>
    <div className="quick-pay-chips quick-expense-types" role="group" aria-labelledby="quick-expense-type">
      {types.map((name) => <button key={name} type="button" className={!typing && category === name ? "on" : undefined} aria-pressed={!typing && category === name}
        onClick={() => { setTyping(false); setCategory(name); }}>{name}</button>)}
      <button type="button" className={typing ? "on" : undefined} aria-pressed={typing} onClick={() => { setTyping(true); setCategory(""); }}>Loại khác…</button>
    </div>
    {typing && <label className="quick-pay-account">Gõ loại chi<input autoFocus value={category} maxLength={120} placeholder="VD: Thuê xe cẩu" onChange={(event) => setCategory(event.target.value)} /></label>}

    <p className="quick-pay-label" id="quick-expense-method">Trả bằng gì?</p>
    <div className="quick-pay-seg" role="group" aria-labelledby="quick-expense-method">
      <button type="button" aria-pressed={method === "CASH"} onClick={() => setMethod("CASH")}>Tiền mặt</button>
      <button type="button" aria-pressed={method === "BANK_TRANSFER"} onClick={() => setMethod("BANK_TRANSFER")}>Chuyển khoản</button>
    </div>
    {choices.length > 1 ? <label className="quick-pay-account">Lấy từ {method === "CASH" ? "quỹ" : "tài khoản"}
      <select value={accountId} onChange={(event) => setPicked((current) => ({ ...current, [method]: event.target.value }))}>
        {choices.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
      : choices.length === 1 ? <p className="muted quick-pay-note">Tự lấy từ {choices[0].name}.</p>
      : <p className="form-message" role="alert">Chưa có {method === "CASH" ? "quỹ tiền mặt" : "tài khoản ngân hàng"} đang dùng. Tạo ở Sổ quỹ chi tiết trước khi ghi chi.</p>}

    <details className="quick-pay-alloc"><summary>Thêm ghi chú, người nhận (không bắt buộc)</summary>
      <label className="quick-pay-account">Ghi chú<input value={note} maxLength={500} placeholder="VD: Đổ xăng xe 29C" onChange={(event) => setNote(event.target.value)} /></label>
      <label className="quick-pay-account">Chi cho ai<input value={payee} maxLength={160} placeholder="VD: Tiệm sửa xe Hùng" onChange={(event) => setPayee(event.target.value)} /></label>
    </details>

    {outcome && outcome.status !== "SUCCESS" && <p className={`form-message${outcome.status === "FAILED" ? " error" : ""}`} role={outcome.status === "FAILED" ? "alert" : "status"}>{outcome.message}</p>}

    <div className="quick-pay-foot">
      <span><small>Ghi chi</small><b>{formatVnd(vnd(spent.toString()))}</b></span>
      <button className="button button-primary" type="submit" disabled={!ready}>{sending ? "Đang ghi…" : "Ghi chi"}</button>
    </div>
  </form>;
}

/** The kinds offered first: the usual ones for a building-materials shop, then the branch's own. Stock-count losses are left out. */
export function quickExpenseTypes(branchTypes: readonly string[]) {
  const usual = ["Xăng xe", "Ăn uống", "Sửa xe", "Bốc xếp", "Lương thưởng", "Điện nước", "Mua đồ dùng"];
  const seen = new Set<string>();
  return [...usual, ...branchTypes].filter((name) => {
    const key = name.trim().toLocaleLowerCase("vi-VN");
    if (!key || key === "hao hụt kiểm kho" || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 12);
}
