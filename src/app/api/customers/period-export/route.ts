import { z } from "zod";
import { resolveInternalAccess } from "@/lib/access/context";
import { loadCompanyDocumentHeading } from "@/lib/company/profile";
import { AppError } from "@/lib/core/errors";
import { crossOriginRefusal } from "@/lib/core/request-origin";
import { createServerSupabase } from "@/lib/supabase/server";
import { buildStatements, exportPeriodProblem, PERIOD_EXPORT_MAX_CUSTOMERS } from "@/modules/customers/period-export";
import { loadPeriodLedger } from "@/modules/customers/period-export-data";
import { toStatementsXlsx } from "@/modules/customers/period-export-xlsx";
import { attachmentHeader, EXPORT_CONTENT_TYPE, reportFileBase } from "@/modules/reports/export-table";

const input = z.object({ from: z.string(), to: z.string(), customerIds: z.array(z.uuid()).max(PERIOD_EXPORT_MAX_CUSTOMERS) });
const noStore = { "cache-control": "private, no-store" };
const refuse = (error: string, status: number) => Response.json({ error }, { status, headers: noStore });

/**
 * The customers page's "Xuất Excel": the debt statement (goods and services by day, payments, balance) of the chosen
 * customers for a period; nobody chosen means every customer with something in the period.
 */
export async function POST(request: Request) {
  const foreign = crossOriginRefusal(request);
  if (foreign) return foreign;
  let access: Awaited<ReturnType<typeof resolveInternalAccess>>;
  try { access = await resolveInternalAccess(); }
  catch (error) { return refuse("Bạn chưa có quyền xuất file này.", error instanceof AppError ? error.status : 503); }
  if (!access.permissions.has("customers.read") || !access.permissions.has("finance.ar.read")) return refuse("Bạn chưa có quyền xem công nợ khách hàng.", 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return refuse(`Chọn lại khách hàng (tối đa ${PERIOD_EXPORT_MAX_CUSTOMERS} khách) và khoảng ngày.`, 400);
  const { from, to } = parsed.data;
  const customerIds = [...new Set(parsed.data.customerIds)];
  const problem = exportPeriodProblem(from, to);
  if (problem) return refuse(problem, 400);
  try {
    const supabase = await createServerSupabase();
    const [ledger, heading] = await Promise.all([loadPeriodLedger(supabase, access.branchId, { customerIds, from, to }), loadCompanyDocumentHeading(supabase)]);
    const picked = customerIds.length > 0;
    const statements = buildStatements({ ...ledger, picked, from, to });
    if (!statements.length) return refuse(picked ? "Không tìm thấy khách hàng đã chọn." : "Không có hàng, dịch vụ hay khoản thu nào trong khoảng ngày này. Chọn khoảng ngày khác.", 404);
    // The bank line of the letterhead belongs on payment papers, not here.
    const company = { name: heading.name, lines: heading.lines.filter((text) => !text.startsWith("STK:")) };
    const file = await toStatementsXlsx({ statements, company, picked, from, to });
    const name = reportFileBase(statements.length === 1 ? `Công nợ - ${statements[0].customer.name}` : "Công nợ khách hàng", from, to);
    return new Response(new Uint8Array(file), { headers: { "content-type": EXPORT_CONTENT_TYPE.xlsx, ...noStore, "content-disposition": attachmentHeader(name, "xlsx") } });
  } catch { return refuse("Chưa tạo được file. Thử lại sau ít phút.", 503); }
}
