// @vitest-environment node
import ExcelJS from "exceljs";
import { beforeEach, expect, it, vi } from "vitest";
import { AppError } from "@/lib/core/errors";
import type { LedgerCharge } from "@/modules/customers/period-export";

const m = vi.hoisted(() => ({ access: vi.fn(), ledger: vi.fn(), heading: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/access/context", () => ({ resolveInternalAccess: m.access }));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabase: async () => ({ marker: "session" }) }));
vi.mock("@/lib/company/profile", () => ({ loadCompanyDocumentHeading: m.heading }));
vi.mock("@/modules/customers/period-export-data", () => ({ loadPeriodLedger: m.ledger }));

import { POST } from "./route";

const one = "11111111-1111-4111-8111-111111111111";
const two = "22222222-2222-4222-8222-222222222222";
const post = (body: unknown, headers: Record<string, string> = {}) => POST(new Request("http://localhost/api/customers/period-export", { method: "POST",
  headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) }));
const december = { from: "2026-12-01", to: "2026-12-31" };
const charge = (id: string, customerId: string, amount: string): LedgerCharge =>
  ({ id, customerId, at: "2026-12-02T02:05:00+00:00", amount, document: "SO-2026-000001", lines: [{ name: "Cát đen", unit: "Xe", quantity: "1", unitPrice: amount, amount }] });
const ledger = (charges: LedgerCharge[]) => ({ customers: [{ id: one, code: "KH001", name: "Anh Tư", phone: "0909" }, { id: two, code: "KH002", name: "Chị Ba", phone: null }], charges, adjustments: [], payments: [] });
async function workbook(response: Response) {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await response.arrayBuffer());
  return book;
}

beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({ branchId: "branch-1", permissions: new Set(["customers.read", "finance.ar.read"]) });
  m.heading.mockResolvedValue({ name: "Cửa hàng Hiền Xa", lines: ["Đại Linh, Hà Nội", "ĐT: 0983578486", "STK: 123 - Ngân hàng"] });
  m.ledger.mockResolvedValue(ledger([charge("a", one, "800000"), charge("b", two, "350000")]));
});

it("sends every customer with something in the period when nobody was chosen", async () => {
  const response = await post({ ...december, customerIds: [] });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(decodeURIComponent(response.headers.get("content-disposition")!)).toContain("Công nợ khách hàng 01-12-2026 đến 31-12-2026.xlsx");
  expect(m.ledger).toHaveBeenCalledWith({ marker: "session" }, "branch-1", { customerIds: [], ...december });
  const book = await workbook(response);
  expect(book.worksheets.map((sheet) => sheet.name)).toEqual(["Tổng hợp", "Theo ngày", "Anh Tư", "Chị Ba"]);
  expect(book.getWorksheet("Tổng hợp")!.getCell("A2").text).toContain("Tất cả khách có phát sinh trong kỳ");
  // Letterhead without the bank line.
  expect(book.getWorksheet("Anh Tư")!.getCell("A2").text).toBe("Đại Linh, Hà Nội | ĐT: 0983578486");
});

it("sends one chosen customer as a single statement named after them", async () => {
  m.ledger.mockResolvedValue({ ...ledger([charge("a", one, "800000")]), customers: [{ id: one, code: "KH001", name: "Anh Tư", phone: "0909" }] });
  const response = await post({ ...december, customerIds: [one, one] });
  expect(response.status).toBe(200);
  expect(m.ledger).toHaveBeenCalledWith(expect.anything(), "branch-1", { customerIds: [one], ...december });
  expect(decodeURIComponent(response.headers.get("content-disposition")!)).toContain("Công nợ - Anh Tư 01-12-2026 đến 31-12-2026.xlsx");
  expect((await workbook(response)).worksheets.map((sheet) => sheet.name)).toEqual(["Anh Tư"]);
});

it("keeps a chosen customer with nothing in the period, and says so when the whole period is empty", async () => {
  m.ledger.mockResolvedValue({ ...ledger([]), customers: [{ id: two, code: "KH002", name: "Chị Ba", phone: null }] });
  expect((await post({ ...december, customerIds: [two] })).status).toBe(200);
  m.ledger.mockResolvedValue(ledger([]));
  const empty = await post({ ...december, customerIds: [] });
  expect(empty.status).toBe(404);
  expect(await empty.json()).toEqual({ error: "Không có hàng, dịch vụ hay khoản thu nào trong khoảng ngày này. Chọn khoảng ngày khác." });
  m.ledger.mockResolvedValue({ ...ledger([]), customers: [] });
  const missing = await post({ ...december, customerIds: [one] });
  expect(missing.status).toBe(404);
  expect(await missing.json()).toEqual({ error: "Không tìm thấy khách hàng đã chọn." });
});

it("refuses people who may not see receivables, before reading anything", async () => {
  m.access.mockResolvedValue({ branchId: "branch-1", permissions: new Set(["customers.read"]) });
  const response = await post({ ...december, customerIds: [] });
  expect(response.status).toBe(403);
  expect(await response.json()).toEqual({ error: "Bạn chưa có quyền xem công nợ khách hàng." });
  m.access.mockRejectedValue(new AppError({ code: "UNAUTHENTICATED", message: "Cần đăng nhập.", status: 401 }));
  expect((await post({ ...december, customerIds: [] })).status).toBe(401);
  expect(m.ledger).not.toHaveBeenCalled();
});

it("refuses a request from another site", async () => {
  const response = await post({ ...december, customerIds: [] }, { origin: "https://evil.example", host: "localhost" });
  expect(response.status).toBe(403);
  expect(m.access).not.toHaveBeenCalled();
});

it("explains a period or a choice it cannot use", async () => {
  for (const body of ["not json", { from: "2026-12-01", to: "2026-12-31", customerIds: ["khong-phai-ma"] }, { from: "2026-12-01", to: "2026-12-31", customerIds: Array.from({ length: 201 }, () => one) }, { from: "2026-12-01" }]) {
    const response = await post(body);
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("Chọn lại khách hàng");
  }
  const backwards = await post({ from: "2026-12-31", to: "2026-12-01", customerIds: [] });
  expect([backwards.status, await backwards.json()]).toEqual([400, { error: "Từ ngày phải trước hoặc bằng Đến ngày." }]);
  const long = await post({ from: "2025-01-01", to: "2026-12-31", customerIds: [] });
  expect((await long.json()).error).toContain("tối đa 1 năm");
  expect(m.ledger).not.toHaveBeenCalled();
});

it("gives no file at all when a read fails", async () => {
  m.ledger.mockRejectedValue(new Error("PERIOD_EXPORT_READ_FAILED"));
  const response = await post({ ...december, customerIds: [] });
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: "Chưa tạo được file. Thử lại sau ít phút." });
});
