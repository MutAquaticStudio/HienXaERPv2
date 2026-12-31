import ExcelJS from "exceljs";
import { dayText, exportedAtText, type ExportKind, type ExportValue } from "@/modules/reports/export-table";
import { excelCell } from "@/modules/reports/export-xlsx";
import { groupByDay, type Statement, type StatementRow } from "./period-export";

/**
 * The customers page's Excel file, laid out like the shop's printed "Bảng đối chiếu công nợ": heading, the four figures
 * of the period, then every line by day. Each day sits in its own heavy black box that ends with the day's total in bold
 * (Owner 31/12/2026). One customer gives one sheet; several give "Tổng hợp", "Theo ngày" and a sheet per customer.
 */
type Column = { label: string; kind: ExportKind; width: number; value: (row: DayRow) => ExportValue };
type DayRow = StatementRow & { customerName?: string };
type Side = Partial<ExcelJS.Border>;

const BLACK = { argb: "FF000000" };
const HEAVY: Side = { style: "medium", color: BLACK };
const LIGHT: Side = { style: "thin", color: { argb: "FF9AA5B1" } };
const HEAD_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE3E8EF" } };
const TOTAL_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F5F8" } };
const MUTED = { argb: "FF5B6573" };

const CUSTOMER_COLUMNS: Column[] = [
  { label: "Ngày", kind: "date", width: 12, value: (row) => row.day },
  { label: "Nội dung", kind: "text", width: 34, value: (row) => row.label },
  { label: "ĐVT", kind: "text", width: 10, value: (row) => row.unit },
  { label: "Số lượng", kind: "quantity", width: 11, value: (row) => row.quantity },
  { label: "Đơn giá", kind: "number", width: 13, value: (row) => row.unitPrice },
  { label: "Thành tiền", kind: "number", width: 16, value: (row) => row.amount },
  { label: "Đã trả", kind: "number", width: 16, value: (row) => row.paid },
];
const ALL_COLUMNS: Column[] = [
  CUSTOMER_COLUMNS[0],
  { label: "Khách hàng", kind: "text", width: 28, value: (row) => row.customerName ?? null },
  ...CUSTOMER_COLUMNS.slice(1),
  { label: "Số đơn", kind: "text", width: 21, value: (row) => row.document },
];

function put(cell: ExcelJS.Cell, kind: ExportKind, value: ExportValue) {
  const typed = excelCell(kind, value);
  cell.value = typed.value;
  if (typed.numFmt) cell.numFmt = typed.numFmt;
  cell.alignment = { vertical: "middle", horizontal: kind === "text" ? "left" : kind === "date" ? "center" : "right", wrapText: kind === "text" };
}

const sum = (rows: readonly DayRow[], pick: (row: DayRow) => string | null) => rows.reduce((total, row) => total + BigInt(pick(row) ?? "0"), 0n).toString();

/**
 * A row that spans the table: label on the left, the money columns on the right, heavy black frame, bold. A day's total
 * leaves a column empty when the day had nothing in it, so a day of deliveries only is not followed by a row of zeros.
 */
function totalRow(sheet: ExcelJS.Worksheet, rowNumber: number, columns: Column[], label: string, rows: readonly DayRow[], frame: { top: Side; bottom: Side }, emptyWhenNone = false) {
  const amountIndex = columns.findIndex((column) => column.label === "Thành tiền") + 1;
  const row = sheet.getRow(rowNumber);
  sheet.mergeCells(rowNumber, 1, rowNumber, amountIndex - 1);
  row.getCell(1).value = label;
  row.getCell(1).alignment = { vertical: "middle", horizontal: "right" };
  ([[amountIndex, (item: DayRow) => item.amount], [amountIndex + 1, (item: DayRow) => item.paid]] as const).forEach(([column, pick]) =>
    put(row.getCell(column), "number", emptyWhenNone && !rows.some((item) => pick(item) !== null) ? null : sum(rows, pick)));
  // Merged cells share one style: the label block is styled once, through its first cell.
  columns.forEach((_, index) => {
    if (index > 0 && index < amountIndex - 1) return;
    const cell = row.getCell(index + 1);
    cell.font = { bold: true };
    cell.fill = TOTAL_FILL;
    cell.border = { top: frame.top, bottom: frame.bottom, left: index === 0 ? HEAVY : LIGHT, right: index === columns.length - 1 ? HEAVY : LIGHT };
  });
}

/** The table: header, one boxed block per day ending in "Cộng ngày …", then "CỘNG CẢ KỲ". Returns the next free row. */
function writeDays(sheet: ExcelJS.Worksheet, startRow: number, columns: Column[], rows: readonly DayRow[]) {
  const header = sheet.getRow(startRow);
  header.height = 22;
  columns.forEach((column, index) => {
    const cell = header.getCell(index + 1);
    cell.value = column.label;
    cell.font = { bold: true };
    cell.fill = HEAD_FILL;
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = { top: HEAVY, bottom: HEAVY, left: index === 0 ? HEAVY : LIGHT, right: index === columns.length - 1 ? HEAVY : LIGHT };
  });
  let next = startRow + 1;
  if (!rows.length) {
    sheet.mergeCells(next, 1, next, columns.length);
    const cell = sheet.getRow(next).getCell(1);
    cell.value = "Không có phát sinh trong kỳ.";
    cell.font = { italic: true, color: MUTED };
    cell.alignment = { horizontal: "center" };
    cell.border = { top: LIGHT, bottom: LIGHT, left: HEAVY, right: HEAVY };
    next += 1;
  }
  for (const group of groupByDay(rows)) {
    group.rows.forEach((item, position) => {
      const row = sheet.getRow(next);
      columns.forEach((column, index) => {
        const cell = row.getCell(index + 1);
        put(cell, column.kind, column.value(item));
        cell.border = { top: position === 0 ? HEAVY : LIGHT, bottom: LIGHT, left: index === 0 ? HEAVY : LIGHT, right: index === columns.length - 1 ? HEAVY : LIGHT };
      });
      next += 1;
    });
    totalRow(sheet, next, columns, `Cộng ngày ${dayText(group.day)}`, group.rows, { top: LIGHT, bottom: HEAVY }, true);
    next += 1;
  }
  totalRow(sheet, next, columns, "CỘNG CẢ KỲ", rows, { top: HEAVY, bottom: HEAVY });
  sheet.getRow(next).height = 22;
  return next + 1;
}

function setUp(sheet: ExcelJS.Worksheet, columns: readonly { width: number }[], headerRow: number, landscape = false) {
  columns.forEach((column, index) => { sheet.getColumn(index + 1).width = column.width; });
  sheet.pageSetup = { paperSize: 9, orientation: landscape ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 }, printTitlesRow: `${headerRow}:${headerRow}` };
  sheet.headerFooter = { oddFooter: "&CTrang &P / &N" };
}

function line(sheet: ExcelJS.Worksheet, rowNumber: number, width: number, text: string, font: Partial<ExcelJS.Font> = {}, horizontal: "left" | "center" = "left") {
  sheet.mergeCells(rowNumber, 1, rowNumber, width);
  const cell = sheet.getRow(rowNumber).getCell(1);
  cell.value = text;
  cell.font = font;
  cell.alignment = { vertical: "middle", horizontal, wrapText: true };
}

/** Excel sheet names: at most 31 characters, none of \ / * ? : [ ], each one different. */
export function sheetNames(statements: readonly Statement[], taken: readonly string[] = []) {
  const used = new Set(taken.map((name) => name.toLowerCase()));
  return statements.map((statement) => {
    const clean = (text: string) => text.replace(/[\\/]/g, "-").replace(/[*?:[\]]/g, " ").replace(/\s+/g, " ").trim().replace(/^'+|'+$/g, "");
    const base = clean(statement.customer.name) || statement.customer.code;
    let name = base.slice(0, 31).trimEnd();
    for (let attempt = 0; used.has(name.toLowerCase()); attempt += 1) {
      const suffix = attempt === 0 ? ` (${clean(statement.customer.code)})` : ` (${attempt + 1})`;
      name = `${base.slice(0, 31 - suffix.length).trimEnd()}${suffix}`;
    }
    used.add(name.toLowerCase());
    return name;
  });
}

type Heading = { name: string; lines: string[] };
type Period = { from: string; to: string; now: Date };

function customerSheet(workbook: ExcelJS.Workbook, name: string, statement: Statement, company: Heading, period: Period) {
  const columns = CUSTOMER_COLUMNS;
  const sheet = workbook.addWorksheet(name);
  const width = columns.length;
  line(sheet, 1, width, company.name.toLocaleUpperCase("vi-VN"), { bold: true, size: 12 });
  line(sheet, 2, width, company.lines.join(" | "), { color: MUTED });
  line(sheet, 4, width, "BẢNG ĐỐI CHIẾU CÔNG NỢ", { bold: true, size: 16 }, "center");
  line(sheet, 5, width, "Chi tiết mua hàng và thanh toán", { color: MUTED }, "center");
  sheet.getRow(4).height = 26;
  const facts: [string, string][] = [
    ["Khách hàng", [statement.customer.name, statement.customer.phone].filter(Boolean).join(" | ")],
    ["Kỳ", `Từ ngày ${dayText(period.from)} đến ngày ${dayText(period.to)}`],
    ["Ngày lập", exportedAtText(period.now).slice(0, 10)],
    ["Thanh toán gần nhất", `${statement.lastPaymentDay ? dayText(statement.lastPaymentDay) : "Chưa có"} · ${statement.rows.length} giao dịch trong kỳ`],
  ];
  facts.forEach(([label, value], index) => {
    const rowNumber = 7 + index;
    sheet.mergeCells(rowNumber, 1, rowNumber, 2);
    sheet.mergeCells(rowNumber, 3, rowNumber, width);
    const row = sheet.getRow(rowNumber);
    row.getCell(1).value = label;
    row.getCell(1).font = { color: MUTED };
    row.getCell(3).value = value;
    row.getCell(3).font = { bold: index === 0 };
  });
  // The four figures of the period, two by two as on the printed statement.
  const figures: [string, bigint][] = [["Nợ đầu kỳ", statement.opening], ["Phát sinh trong kỳ", statement.charged], ["Đã trả trong kỳ", statement.paid], ["Số dư cuối kỳ", statement.closing]];
  figures.forEach(([label, value], index) => {
    const rowNumber = 12 + Math.floor(index / 2);
    const [labelFrom, labelTo, valueFrom, valueTo] = index % 2 === 0 ? [1, 2, 3, 4] : [5, 6, 7, 7];
    sheet.mergeCells(rowNumber, labelFrom, rowNumber, labelTo);
    if (valueTo > valueFrom) sheet.mergeCells(rowNumber, valueFrom, rowNumber, valueTo);
    const row = sheet.getRow(rowNumber);
    row.height = 22;
    const closing = index === 3;
    // One style per merged block: the label carries the left edge, the value the right edge.
    row.getCell(labelFrom).border = { top: HEAVY, bottom: HEAVY, left: HEAVY };
    row.getCell(valueFrom).border = { top: HEAVY, bottom: HEAVY, right: HEAVY };
    if (closing) { row.getCell(labelFrom).fill = HEAD_FILL; row.getCell(valueFrom).fill = HEAD_FILL; }
    row.getCell(labelFrom).value = label;
    row.getCell(labelFrom).font = { bold: closing };
    row.getCell(labelFrom).alignment = { vertical: "middle", indent: 1 };
    put(row.getCell(valueFrom), "number", value.toString());
    row.getCell(valueFrom).alignment = { vertical: "middle", horizontal: "right", indent: 1 };
    row.getCell(valueFrom).font = { bold: true, size: closing ? 13 : 11 };
  });
  line(sheet, 14, width, "Đơn vị: đồng. Số dư âm là số tiền khách thanh toán thừa.", { italic: true, color: MUTED });
  const headerRow = 16;
  const end = writeDays(sheet, headerRow, columns, statement.rows);
  line(sheet, end, width, `Hết ${statement.rows.length} giao dịch trong kỳ`, { italic: true, color: MUTED }, "center");
  const sign = sheet.getRow(end + 2);
  const hint = sheet.getRow(end + 3);
  ([[1, 3, "ĐẠI DIỆN HIỀN XA"], [5, 7, "KHÁCH HÀNG"]] as const).forEach(([fromColumn, toColumn, title]) => {
    sheet.mergeCells(end + 2, fromColumn, end + 2, toColumn);
    sheet.mergeCells(end + 3, fromColumn, end + 3, toColumn);
    sign.getCell(fromColumn).value = title;
    sign.getCell(fromColumn).font = { bold: true };
    sign.getCell(fromColumn).alignment = { horizontal: "center" };
    hint.getCell(fromColumn).value = "(Ký, ghi rõ họ tên)";
    hint.getCell(fromColumn).font = { italic: true, color: MUTED };
    hint.getCell(fromColumn).alignment = { horizontal: "center" };
  });
  setUp(sheet, columns, headerRow);
}

function summarySheet(workbook: ExcelJS.Workbook, statements: readonly Statement[], names: readonly string[], scope: string, period: Period) {
  const sheet = workbook.addWorksheet("Tổng hợp");
  const columns: { label: string; width: number; kind: ExportKind }[] = [
    { label: "STT", width: 6, kind: "number" }, { label: "Mã khách", width: 11, kind: "text" }, { label: "Khách hàng", width: 32, kind: "text" }, { label: "Điện thoại", width: 14, kind: "text" },
    { label: "Nợ đầu kỳ", width: 16, kind: "number" }, { label: "Phát sinh trong kỳ", width: 18, kind: "number" }, { label: "Đã trả trong kỳ", width: 16, kind: "number" }, { label: "Số dư cuối kỳ", width: 16, kind: "number" },
  ];
  line(sheet, 1, columns.length, "TỔNG HỢP CÔNG NỢ KHÁCH HÀNG", { bold: true, size: 14 });
  line(sheet, 2, columns.length, `Kỳ: từ ngày ${dayText(period.from)} đến ngày ${dayText(period.to)} · ${scope} · Xuất lúc ${exportedAtText(period.now)}`, { color: MUTED });
  line(sheet, 3, columns.length, "Đơn vị: đồng. Số dư âm là số tiền khách thanh toán thừa. Bấm tên khách để mở bảng chi tiết của khách đó.", { italic: true, color: MUTED });
  const headerRow = 5;
  const frame = (rowNumber: number, top: Side, bottom: Side) => columns.forEach((_, index) => {
    sheet.getRow(rowNumber).getCell(index + 1).border = { top, bottom, left: index === 0 ? HEAVY : LIGHT, right: index === columns.length - 1 ? HEAVY : LIGHT };
  });
  columns.forEach((column, index) => {
    const cell = sheet.getRow(headerRow).getCell(index + 1);
    cell.value = column.label;
    cell.font = { bold: true };
    cell.fill = HEAD_FILL;
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  });
  frame(headerRow, HEAVY, HEAVY);
  statements.forEach((statement, index) => {
    const rowNumber = headerRow + 1 + index;
    const row = sheet.getRow(rowNumber);
    const values: ExportValue[] = [String(index + 1), statement.customer.code, statement.customer.name, statement.customer.phone,
      statement.opening.toString(), statement.charged.toString(), statement.paid.toString(), statement.closing.toString()];
    columns.forEach((column, position) => put(row.getCell(position + 1), column.kind, values[position]));
    row.getCell(3).value = { text: statement.customer.name, hyperlink: `#'${names[index].replaceAll("'", "''")}'!A1` };
    row.getCell(3).font = { color: { argb: "FF1D4ED8" }, underline: true };
    row.getCell(8).font = { bold: true };
    frame(rowNumber, LIGHT, LIGHT);
  });
  const totalNumber = headerRow + 1 + statements.length;
  const total = sheet.getRow(totalNumber);
  sheet.mergeCells(totalNumber, 1, totalNumber, 4);
  total.getCell(1).value = "TỔNG CỘNG";
  total.getCell(1).alignment = { horizontal: "right", vertical: "middle" };
  ([["opening", 5], ["charged", 6], ["paid", 7], ["closing", 8]] as const).forEach(([key, column]) =>
    put(total.getCell(column), "number", statements.reduce((all, statement) => all + statement[key], 0n).toString()));
  columns.forEach((_, index) => {
    if (index > 0 && index < 4) return;
    const cell = total.getCell(index + 1);
    cell.font = { bold: true };
    cell.fill = TOTAL_FILL;
    cell.border = { top: HEAVY, bottom: HEAVY, left: index === 0 ? HEAVY : LIGHT, right: index === columns.length - 1 ? HEAVY : LIGHT };
  });
  sheet.views = [{ state: "frozen", ySplit: headerRow }];
  setUp(sheet, columns, headerRow);
}

function allDaysSheet(workbook: ExcelJS.Workbook, statements: readonly Statement[], scope: string, period: Period) {
  const sheet = workbook.addWorksheet("Theo ngày");
  const columns = ALL_COLUMNS;
  line(sheet, 1, columns.length, "HÀNG BÁN VÀ TIỀN THU THEO NGÀY", { bold: true, size: 14 });
  line(sheet, 2, columns.length, `Kỳ: từ ngày ${dayText(period.from)} đến ngày ${dayText(period.to)} · ${scope} · Xuất lúc ${exportedAtText(period.now)}`, { color: MUTED });
  // Stable: within a day the customers follow each other by name, each customer's lines stay in their own order.
  const rows = statements.flatMap((statement, order) => statement.rows.map((row, position) => ({ ...row, customerName: statement.customer.name, order, position })))
    .sort((a, b) => a.day.localeCompare(b.day) || a.order - b.order || a.position - b.position);
  const headerRow = 4;
  writeDays(sheet, headerRow, columns, rows);
  sheet.views = [{ state: "frozen", ySplit: headerRow }];
  setUp(sheet, columns, headerRow, true);
}

export async function toStatementsXlsx(input: { statements: readonly Statement[]; company: Heading; picked: boolean; from: string; to: string; now?: Date }): Promise<Buffer> {
  const period: Period = { from: input.from, to: input.to, now: input.now ?? new Date() };
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Hiền Xa ERP";
  workbook.created = period.now;
  const several = input.statements.length !== 1;
  const names = sheetNames(input.statements, several ? ["Tổng hợp", "Theo ngày"] : []);
  if (several) {
    const scope = input.picked ? `${input.statements.length} khách đã chọn` : "Tất cả khách có phát sinh trong kỳ";
    summarySheet(workbook, input.statements, names, scope, period);
    allDaysSheet(workbook, input.statements, scope, period);
  }
  input.statements.forEach((statement, index) => customerSheet(workbook, names[index], statement, input.company, period));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
