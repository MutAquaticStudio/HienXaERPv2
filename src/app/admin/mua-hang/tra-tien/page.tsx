import { randomUUID } from "node:crypto";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { requireInternalPermission } from "@/lib/access/context";
import { formatVnd, vnd } from "@/lib/core/money";
import { createServerSupabase } from "@/lib/supabase/server";
import { shortVnd } from "@/modules/dashboard/format";
import { financeSourceLabel } from "@/modules/finance/presentation";
import { QuickPaymentForm } from "@/modules/finance/quick-payment-form";
import type { MoneyAccount } from "@/modules/finance/quick-payment";
import { matchesCustomer } from "@/modules/finance/customer-debts";
import { groupPayablesBySupplier, type OpenPayable } from "@/modules/purchasing/buying-home";

type Query = { supplier?: string; payment?: string; q?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIMIT = 5000;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
const localNow = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()).replace(" ", "T");
const HOME = "/admin/mua-hang/tra-tien";

/**
 * Mua hàng gọn (phần 4): trả tiền nhà cung cấp một màn, cùng cách với Thu tiền của khách — chọn NCC đang nợ → gõ số hoặc
 * "Trả hết" → Tiền mặt / Chuyển khoản → Ghi chi. Tiền trừ vào khoản đến hạn sớm nhất trước; ghi sổ qua đúng lệnh post_payment.
 */
export default async function SupplierPaymentPage({ searchParams }: { searchParams: Promise<Query> }) {
  const access = await requireInternalPermission("finance.payment.post");
  await requireInternalPermission("finance.ap.read");
  const query = await searchParams;
  const supplierId = UUID.test(query.supplier ?? "") ? query.supplier! : null;
  const paymentId = UUID.test(query.payment ?? "") ? query.payment! : null;
  const supabase = await createServerSupabase();

  let request = supabase.from("payable_read").select("id, supplier_id, supplier_name, source_label, due_date, outstanding_amount_vnd::text, state")
    .eq("branch_id", access.branchId).gt("outstanding_amount_vnd", 0);
  if (supplierId) request = request.eq("supplier_id", supplierId);
  const { data, error } = await request.order("due_date").order("id").limit(LIMIT);
  if (error) throw new Error("Không thể tải nợ nhà cung cấp.");
  const rows = (data ?? []) as OpenPayable[];
  const debts = groupPayablesBySupplier(rows, today());

  if (!supplierId) {
    const search = (query.q ?? "").slice(0, 80);
    const shown = debts.filter((debt) => matchesCustomer(debt.supplierName, search));
    return <div className="page-stack debts">
      <header className="page-heading"><div><h1>Trả tiền nhà cung cấp</h1><p className="lede">Chọn nhà cung cấp cần trả. Nợ quá hạn lâu nhất ở trên cùng.</p></div></header>
      {debts.length > 6 && <form className="debts-search" action={HOME} role="search">
        <label className="sr-only" htmlFor="pay-q">Tên nhà cung cấp</label>
        <input id="pay-q" name="q" type="search" defaultValue={search} placeholder="Gõ tên nhà cung cấp" autoComplete="off" />
        <button type="submit" className="button button-secondary">Tìm</button>
      </form>}
      {!shown.length ? <p className="empty-inline debts-empty">{debts.length ? "Không có nhà cung cấp nào khớp tên này." : "Không còn nợ nhà cung cấp nào."}</p>
        : <ul className="pay-pick">{shown.map((debt) => <li key={debt.supplierId}><Link href={`${HOME}?supplier=${debt.supplierId}`}>
          <span><strong>{debt.supplierName}</strong><small>Còn nợ {shortVnd(debt.totalVnd)}</small></span>
          {debt.overdueVnd > 0n && <span className="debt-badge late">quá hạn {shortVnd(debt.overdueVnd)}</span>}</Link></li>)}</ul>}
      <p className="muted"><Link href="/admin/mua-hang">Về Mua hàng</Link></p>
    </div>;
  }

  const [supplierResult, accountResult, paymentResult] = await Promise.all([
    supabase.from("suppliers").select("id, name").eq("id", supplierId).eq("branch_id", access.branchId).maybeSingle(),
    supabase.from("finance_accounts").select("id, code, name, account_kind, shown_to_customers").eq("branch_id", access.branchId).eq("active", true).order("code").limit(100),
    paymentId ? supabase.from("payment_read").select("id, payment_number, amount_vnd::text, method").eq("id", paymentId).eq("branch_id", access.branchId).eq("supplier_id", supplierId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const supplier = supplierResult.data as { id: string; name: string } | null;
  if (!supplier) return <div className="page-stack debts"><h1>Trả tiền nhà cung cấp</h1><p className="form-message">Không tìm thấy nhà cung cấp này. <Link href={HOME}>Chọn nhà cung cấp khác</Link></p></div>;
  const debt = debts[0];
  const owedVnd = debt?.totalVnd ?? 0n;
  const payment = paymentResult.data as { id: string; payment_number: string; amount_vnd: string; method: string } | null;

  if (payment) return <div className="page-stack debts">
    <section className="pay-done" aria-labelledby="pay-done-title">
      <CircleCheck aria-hidden size={56} strokeWidth={1.8} />
      <h1 id="pay-done-title">Đã trả {formatVnd(vnd(payment.amount_vnd))}</h1>
      <p>{supplier.name} · {payment.method === "CASH" ? "Tiền mặt" : "Chuyển khoản"} · {owedVnd > 0n ? `còn nợ ${formatVnd(vnd(owedVnd.toString()))}` : "đã hết nợ"}</p>
      <p className="muted">Phiếu chi {payment.payment_number}. Tiền đã trừ vào khoản đến hạn sớm nhất trước.</p>
    </section>
    <div className="pay-done-actions">
      <a className="button button-secondary" href={`/api/payments/${payment.id}/voucher/pdf`} target="_blank" rel="noreferrer">Tải phiếu chi</a>
      <Link className="button button-secondary" href="/admin/mua-hang">Về Mua hàng</Link>
    </div>
  </div>;

  const accounts: MoneyAccount[] = ((accountResult.data ?? []) as { id: string; code: string; name: string; account_kind: "CASH" | "BANK"; shown_to_customers: boolean | null }[])
    .map((row) => ({ id: row.id, code: row.code, name: row.name, kind: row.account_kind, shownToCustomers: !!row.shown_to_customers }));
  const lines = rows.filter((row) => row.supplier_id === supplier.id);
  return <div className="page-stack debts">
    <header className="page-heading"><div><h1>Trả tiền nhà cung cấp</h1><p className="lede"><Link href={HOME}>Đổi nhà cung cấp</Link> · <Link href={`/admin/payables?supplier=${supplier.id}`}>Ghi chi chi tiết từng khoản</Link></p></div></header>
    {!debt ? <p className="empty-inline debts-empty">Không còn nợ {supplier.name}.</p>
      : <QuickPaymentForm direction="DISBURSEMENT" partyId={supplier.id} partyName={supplier.name} totalVnd={debt.totalVnd.toString()} overdueVnd={debt.overdueVnd.toString()}
        obligations={lines.map((line) => ({ id: line.id, sourceLabel: financeSourceLabel(line.source_label), dueDate: line.due_date, outstandingAmountVnd: line.outstanding_amount_vnd }))}
        accounts={accounts} defaultEffectiveAt={localNow()} operationId={randomUUID()} actorScope={`${access.authUserId}:${access.branchId}`}
        doneHref={`${HOME}?supplier=${supplier.id}`} />}
  </div>;
}
