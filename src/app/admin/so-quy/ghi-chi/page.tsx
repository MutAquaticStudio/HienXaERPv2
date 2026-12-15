import Link from "next/link";
import { requireInternalPermission } from "@/lib/access/context";
import { createServerSupabase } from "@/lib/supabase/server";
import { recordOperatingExpenseAction } from "@/modules/finance/operating-expense-actions";
import { QuickExpenseForm, quickExpenseTypes } from "@/modules/finance/quick-expense-form";
import type { MoneyAccount } from "@/modules/finance/quick-payment";

/**
 * Ghi chi một màn (Sổ quỹ gọn phần 2): gõ số tiền, bấm loại chi, chọn Tiền mặt / Chuyển khoản, bấm Ghi chi là quỹ trừ ngay.
 * Chi trả cho nhà cung cấp, chi chưa trả ngay, chi theo đơn vẫn ở màn Chi phí đầy đủ.
 */
export default async function QuickExpensePage() {
  const access = await requireInternalPermission("finance.expense.manage");
  const canPay = access.permissions.has("finance.payment.post");
  const supabase = canPay ? await createServerSupabase() : null;
  const [categoryResult, accountResult] = supabase ? await Promise.all([
    supabase.from("expense_categories").select("name").eq("branch_id", access.branchId).eq("active", true).order("name").limit(50),
    supabase.from("finance_accounts").select("id, code, name, account_kind, shown_to_customers").eq("branch_id", access.branchId).eq("active", true).order("code").limit(100),
  ]) : [{ data: [], error: null }, { data: [], error: null }];
  if (categoryResult.error || accountResult.error) throw new Error("Không thể tải màn ghi chi.");
  const types = quickExpenseTypes(((categoryResult.data ?? []) as { name: string }[]).map((row) => row.name));
  const accounts: MoneyAccount[] = ((accountResult.data ?? []) as { id: string; code: string; name: string; account_kind: "CASH" | "BANK"; shown_to_customers: boolean | null }[])
    .map((row) => ({ id: row.id, code: row.code, name: row.name, kind: row.account_kind, shownToCustomers: !!row.shown_to_customers }));

  return <div className="page-stack debts">
    <header className="page-heading"><div><h1>Ghi chi</h1><p className="lede">Bấm Ghi chi là quỹ trừ ngay · <Link href="/admin/so-quy">Về Sổ quỹ</Link></p></div></header>
    {canPay ? <QuickExpenseForm action={recordOperatingExpenseAction} types={types} accounts={accounts} />
      : <p className="empty-inline debts-empty">Tài khoản này chưa được ghi phiếu chi từ quỹ. Nhờ quản lý cấp quyền, hoặc ghi khoản chi chưa trả ở <Link href="/admin/expenses">Chi phí</Link>.</p>}
    <p className="muted">Chi cho nhà cung cấp, chi chưa trả ngay hoặc chi theo đơn hàng: dùng <Link href="/admin/expenses">màn Chi phí đầy đủ</Link>.</p>
  </div>;
}
