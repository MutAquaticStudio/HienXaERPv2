// @vitest-environment node
import ExcelJS from "exceljs";
import { expect, it } from "vitest";
import type { Statement, StatementRow } from "./period-export";
import { sheetNames, toStatementsXlsx } from "./period-export-xlsx";

const row = (day: string, label: string, amount: string | null, paid: string | null = null): StatementRow =>
  ({ day, label, unit: amount ? "Xe" : null, quantity: amount ? "1.5" : null, unitPrice: amount ? "400000" : null, amount, paid, document: amount ? "SO-2026-000001" : null });
const statement = (code: string, name: string, rows: StatementRow[], opening = 0n): Statement => {
  const charged = rows.reduce((sum, item) => sum + BigInt(item.amount ?? "0"), 0n);
  const paid = rows.reduce((sum, item) => sum + BigInt(item.paid ?? "0"), 0n);
  return { customer: { id: code, code, name, phone: "0909000111" }, opening, charged, paid, closing: opening + charged - paid, lastPaymentDay: paid ? "2026-12-05" : null, rows };
};
const company = { name: "Cửa hàng vật liệu Hiền Xa", lines: ["Đường Đại Linh, Hà Nội", "ĐT: 0983578486"] };
const now = new Date("2026-12-31T03:00:00Z");
async function open(statements: Statement[], picked = true) {
  const workbook = new ExcelJS.Workbook();
  // @ts-expect-error exceljs types predate Node's generic Buffer
  await workbook.xlsx.load(await toStatementsXlsx({ statements, company, picked, from: "2026-12-01", to: "2026-12-31", now }));
  return workbook;
}
const texts = (sheet: ExcelJS.Worksheet) => { const all: string[] = []; sheet.eachRow((line) => line.eachCell((cell) => { all.push(cell.text); })); return all; };
const find = (sheet: ExcelJS.Worksheet, text: string) => { let found = 0; sheet.eachRow((line, number) => { if (line.getCell(1).text === text) found = number; }); return found; };

const one = statement("KH001", "Anh Tư", [row("2026-12-02", "Cát đen", "600000"), row("2026-12-02", "Gạch đặc", "850000"), row("2026-12-05", "Xi măng", "1670000"), row("2026-12-05", "Thanh toán công nợ", null, "2000000")], 5000000n);

it("lays one customer out like the printed statement, with the four figures of the period", async () => {
  const workbook = await open([one]);
  expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["Anh Tư"]);
  const sheet = workbook.worksheets[0];
  const all = texts(sheet);
  for (const text of ["CỬA HÀNG VẬT LIỆU HIỀN XA", "BẢNG ĐỐI CHIẾU CÔNG NỢ", "Chi tiết mua hàng và thanh toán", "Anh Tư | 0909000111", "Từ ngày 01/12/2026 đến ngày 31/12/2026",
    "05/12/2026 · 4 giao dịch trong kỳ", "Đơn vị: đồng. Số dư âm là số tiền khách thanh toán thừa.", "Hết 4 giao dịch trong kỳ", "ĐẠI DIỆN HIỀN XA", "KHÁCH HÀNG"]) expect(all).toContain(text);
  expect(sheet.getRow(16).values).toEqual([undefined, "Ngày", "Nội dung", "ĐVT", "Số lượng", "Đơn giá", "Thành tiền", "Đã trả"]);
  expect([sheet.getCell("A12").text, sheet.getCell("C12").value, sheet.getCell("E12").text, sheet.getCell("G12").value]).toEqual(["Nợ đầu kỳ", 5000000, "Phát sinh trong kỳ", 3120000]);
  expect([sheet.getCell("A13").text, sheet.getCell("C13").value, sheet.getCell("E13").text, sheet.getCell("G13").value]).toEqual(["Đã trả trong kỳ", 2000000, "Số dư cuối kỳ", 6120000]);
  expect(sheet.pageSetup.printTitlesRow).toBe("16:16");
});

it("boxes each day in a heavy black frame that ends with the day's total in bold", async () => {
  const sheet = (await open([one])).worksheets[0];
  // 02/12: rows 17–18, total 19. 05/12: rows 20–21, total 22. Whole period: row 23.
  expect([sheet.getCell("A17").value, sheet.getCell("B17").value, sheet.getCell("D17").value, sheet.getCell("F17").value]).toEqual([new Date(Date.UTC(2026, 11, 2)), "Cát đen", 1.5, 600000]);
  expect([sheet.getCell("A19").text, sheet.getCell("F19").value, sheet.getCell("G19").value]).toEqual(["Cộng ngày 02/12/2026", 1450000, null]);
  expect([sheet.getCell("A22").text, sheet.getCell("F22").value, sheet.getCell("G22").value]).toEqual(["Cộng ngày 05/12/2026", 1670000, 2000000]);
  expect([sheet.getCell("A23").text, sheet.getCell("F23").value, sheet.getCell("G23").value]).toEqual(["CỘNG CẢ KỲ", 3120000, 2000000]);
  expect(sheet.getCell("F19").font?.bold).toBe(true);
  const heavy = { style: "medium", color: { argb: "FF000000" } };
  for (const [top, bottom] of [[17, 19], [20, 22]]) {
    for (const column of ["A", "D", "G"]) {
      expect(sheet.getCell(`${column}${top}`).border?.top).toEqual(heavy);
      expect(sheet.getCell(`${column}${bottom}`).border?.bottom).toEqual(heavy);
    }
    for (let line = top; line <= bottom; line += 1) {
      expect(sheet.getCell(`A${line}`).border?.left).toEqual(heavy);
      expect(sheet.getCell(`G${line}`).border?.right).toEqual(heavy);
    }
  }
  // Inside a day the lines are light, so the day reads as one block.
  expect(sheet.getCell("B17").border?.bottom?.style).toBe("thin");
  expect(sheet.getCell("B18").border?.top?.style).toBe("thin");
});

it("adds a summary and an every-customer day sheet when there are several customers", async () => {
  const two = statement("KH002", "THĂNG 28/8", [row("2026-12-02", "Sắt 14", "490000")]);
  const workbook = await open([one, two], false);
  expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(["Tổng hợp", "Theo ngày", "Anh Tư", "THĂNG 28-8"]);
  const summary = workbook.getWorksheet("Tổng hợp")!;
  expect(texts(summary).join("|")).toContain("Tất cả khách có phát sinh trong kỳ");
  expect(summary.getRow(5).values).toEqual([undefined, "STT", "Mã khách", "Khách hàng", "Điện thoại", "Nợ đầu kỳ", "Phát sinh trong kỳ", "Đã trả trong kỳ", "Số dư cuối kỳ"]);
  expect([summary.getCell("B6").value, summary.getCell("C6").text, summary.getCell("E6").value, summary.getCell("F6").value, summary.getCell("G6").value, summary.getCell("H6").value]).toEqual(["KH001", "Anh Tư", 5000000, 3120000, 2000000, 6120000]);
  expect((summary.getCell("C7").value as ExcelJS.CellHyperlinkValue).hyperlink).toBe("#'THĂNG 28-8'!A1");
  expect([summary.getCell("A8").text, summary.getCell("E8").value, summary.getCell("F8").value, summary.getCell("G8").value, summary.getCell("H8").value]).toEqual(["TỔNG CỘNG", 5000000, 3610000, 2000000, 6610000]);
  const days = workbook.getWorksheet("Theo ngày")!;
  expect(days.getRow(4).values).toEqual([undefined, "Ngày", "Khách hàng", "Nội dung", "ĐVT", "Số lượng", "Đơn giá", "Thành tiền", "Đã trả", "Số đơn"]);
  const firstDay = find(days, "Cộng ngày 02/12/2026");
  expect(firstDay).toBe(8);
  expect([5, 6, 7].map((line) => [days.getCell(`B${line}`).value, days.getCell(`C${line}`).value, days.getCell(`I${line}`).value])).toEqual([["Anh Tư", "Cát đen", "SO-2026-000001"], ["Anh Tư", "Gạch đặc", "SO-2026-000001"], ["THĂNG 28/8", "Sắt 14", "SO-2026-000001"]]);
  expect(days.getCell("G8").value).toBe(1940000);
  expect(days.getCell(`G${find(days, "CỘNG CẢ KỲ")}`).value).toBe(3610000);
});

it("says so when a chosen customer had nothing in the period", async () => {
  const sheet = (await open([statement("KH003", "Chị Ba", [], 750000n)])).worksheets[0];
  expect(texts(sheet)).toContain("Không có phát sinh trong kỳ.");
  expect([sheet.getCell("C12").value, sheet.getCell("G13").value]).toEqual([750000, 750000]);
});

it("gives every sheet a name Excel accepts, each one different", () => {
  const named = (name: string, code: string) => statement(code, name, []);
  expect(sheetNames([named("Lan Toản Đại Mỗ (ngõ 91/20) và công trình rất dài", "KH089"), named("Tổng hợp", "KH001"), named("Quyết 28/8", "KH002"), named("QUYẾT 28/8", "KH003"), named("[*?:]", "KH004")], ["Tổng hợp", "Theo ngày"]))
    .toEqual(["Lan Toản Đại Mỗ (ngõ 91-20) và", "Tổng hợp (KH001)", "Quyết 28-8", "QUYẾT 28-8 (KH003)", "KH004"]);
});
