import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PriceBookEditor, type PriceBookRow } from "./price-book-editor";

const m = vi.hoisted(() => ({ save: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("@/modules/pricing/price-book-actions", () => ({ savePriceBookAction: m.save }));

const rows: PriceBookRow[] = [
  { materialId: "m1", code: "XM01", name: "Xi măng", group: "Xi măng", uomId: "bao", uom: "bao", currentVnd: "95000", costVnd: "80000", target: { ruleId: "r1", version: 3 } },
  { materialId: "m2", code: "DA12", name: "Đá 1x2", group: "Cát đá", uomId: "m3", uom: "m³", currentVnd: "450000", costVnd: null, target: { ruleId: "r2", version: 1 } },
  { materialId: "m3", code: "CAT", name: "Cát vàng", group: "Cát đá", uomId: "m3", uom: "m³", currentVnd: null, costVnd: null, target: null },
];
const props = { rows, operationId: "10000000-0000-4000-8000-000000000001", today: "2026-10-16", canManage: true, showCost: true };
beforeEach(() => { vi.clearAllMocks(); m.save.mockResolvedValue({ success: true, count: 2, message: "Đã lưu 2 giá mới." }); });
afterEach(cleanup);

const saveButton = () => screen.getByRole("button", { name: /Lưu bảng giá/ });

it("raises selected prices by a percentage with rounding, previews the change and saves them in one call", async () => {
  render(<PriceBookEditor {...props} />);
  fireEvent.click(screen.getByLabelText("Chọn tất cả"));
  fireEvent.change(screen.getByLabelText("Phần trăm (âm để giảm)"), { target: { value: "10" } });
  fireEvent.click(screen.getByRole("button", { name: "Áp dụng cho dòng đã chọn" }));
  expect(screen.getByLabelText("Giá mới Xi măng")).toHaveValue("105.000");
  expect(screen.getByLabelText("Giá mới Đá 1x2")).toHaveValue("495.000");
  expect(screen.getByLabelText("Giá mới Cát vàng")).toHaveValue("");
  expect(screen.getByRole("status")).toHaveTextContent("bỏ qua 1 dòng chưa có giá hiện tại");
  const row = screen.getByLabelText("Giá mới Xi măng").closest("tr")!;
  expect(within(row).getByText("+10.000 ₫")).toBeInTheDocument();
  expect(saveButton()).toHaveTextContent("Lưu bảng giá (2 thay đổi)");
  // FB7: no reason to type before saving.
  expect(screen.queryByLabelText(/Lý do/)).not.toBeInTheDocument();
  expect(saveButton()).toBeEnabled();
  fireEvent.click(saveButton());
  await waitFor(() => expect(m.save).toHaveBeenCalledTimes(1));
  expect(m.save).toHaveBeenCalledWith({ operationId: props.operationId, effectiveDate: "2026-10-16", items: [
    { materialId: "m1", uomId: "bao", priceVnd: "105000", supersedesId: "r1", expectedVersion: 3 },
    { materialId: "m2", uomId: "m3", priceVnd: "495000", supersedesId: "r2", expectedVersion: 1 },
  ] });
  await waitFor(() => expect(m.refresh).toHaveBeenCalled());
});

it("creates a first price for a material without one and ignores unchanged rows", async () => {
  render(<PriceBookEditor {...props} />);
  fireEvent.change(screen.getByLabelText("Giá mới Cát vàng"), { target: { value: "320.000 ₫" } });
  fireEvent.change(screen.getByLabelText("Giá mới Xi măng"), { target: { value: "95000" } });
  expect(saveButton()).toHaveTextContent("(1 thay đổi)");
  fireEvent.click(saveButton());
  await waitFor(() => expect(m.save).toHaveBeenCalledWith(expect.objectContaining({ items: [{ materialId: "m3", uomId: "m3", priceVnd: "320000" }] })));
});

it("keeps every edit and the same operation when the save outcome is unknown", async () => {
  m.save.mockRejectedValueOnce(new Error("network"));
  render(<PriceBookEditor {...props} />);
  fireEvent.change(screen.getByLabelText("Giá mới Xi măng"), { target: { value: "99000" } });
  fireEvent.click(saveButton());
  expect(await screen.findByText(/Chưa xác định kết quả lưu/)).toBeInTheDocument();
  expect(screen.getByLabelText("Giá mới Xi măng")).toHaveValue("99.000");
  // The message can render a beat before the transition settles; retry only once the button is back.
  await waitFor(() => expect(saveButton()).toBeEnabled());
  fireEvent.click(saveButton());
  await waitFor(() => expect(m.save).toHaveBeenCalledTimes(2));
  expect(m.save.mock.calls[1][0]).toEqual(m.save.mock.calls[0][0]);
  expect(m.refresh).toHaveBeenCalledTimes(1);
});

it("is read-only without pricing.manage and hides cost without cost permission", () => {
  render(<PriceBookEditor {...props} canManage={false} showCost={false} />);
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Lưu bảng giá/ })).not.toBeInTheDocument();
  expect(screen.queryByRole("columnheader", { name: "Giá vốn" })).not.toBeInTheDocument();
  expect(screen.getByText("95.000 ₫")).toBeInTheDocument();
});

it("edits a customer group's book next to the general price and saves the group code", async () => {
  render(<PriceBookEditor {...props} tierCode="SI" rows={[{ ...rows[0], currentVnd: null, target: null, generalVnd: "95000", otherUnits: ["tấn 1.900.000 ₫"] }]} />);
  const row = screen.getByText("Xi măng", { selector: "strong" }).closest("tr")!;
  expect(row.querySelector('td[data-label="Giá chung"]')).toHaveTextContent("95.000");
  expect(row.querySelector('td[data-label="Giá hiện tại"]')).toHaveTextContent("Theo giá chung");
  expect(row).toHaveTextContent("tấn 1.900.000 ₫");
  fireEvent.change(screen.getByLabelText("Giá mới Xi măng"), { target: { value: "92.000" } });
  fireEvent.click(saveButton());
  await waitFor(() => expect(m.save).toHaveBeenCalledWith(expect.objectContaining({ items: [{ materialId: "m1", uomId: "bao", priceVnd: "92000", tierCode: "SI" }] })));
});

const withUnits: PriceBookRow[] = [
  { ...rows[0], units: [{ uomId: "tan", uom: "Tấn", numerator: "20", denominator: "1", currentVnd: "1900000", target: { ruleId: "r9", version: 2 } }] },
  { ...rows[1], units: [{ uomId: "xe", uom: "Xe cn nhỏ", numerator: "2", denominator: "1", currentVnd: null, target: null }] },
];

it("opens per-unit prices (xe, tấn) under a material and saves them with their own unit", async () => {
  render(<PriceBookEditor {...props} rows={withUnits} />);
  expect(screen.queryByLabelText("Giá mới Đá 1x2 theo Xe cn nhỏ")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Giá theo xe cn nhỏ/ }));
  const unitRow = screen.getByLabelText("Giá mới Đá 1x2 theo Xe cn nhỏ").closest("tr")!;
  expect(unitRow).toHaveTextContent("1 xe cn nhỏ = 2 m³");
  // Suggestion = base price × units per vehicle.
  fireEvent.click(within(unitRow).getByRole("button", { name: /Điền 900\.000 ₫ cho Đá 1x2 theo Xe cn nhỏ/ }));
  expect(screen.getByLabelText("Giá mới Đá 1x2 theo Xe cn nhỏ")).toHaveValue("900.000");
  fireEvent.click(saveButton());
  await waitFor(() => expect(m.save).toHaveBeenCalledWith(expect.objectContaining({ items: [{ materialId: "m2", uomId: "xe", priceVnd: "900000" }] })));
});

it("opens every unit row at once and includes priced units in a bulk adjustment", async () => {
  render(<PriceBookEditor {...props} rows={withUnits} />);
  fireEvent.click(screen.getByRole("button", { name: "Mở giá theo xe cho tất cả" }));
  expect(screen.getByLabelText("Giá mới Xi măng theo Tấn")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ẩn giá theo xe" })).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("Chọn tất cả"));
  fireEvent.change(screen.getByLabelText("Phần trăm (âm để giảm)"), { target: { value: "10" } });
  fireEvent.click(screen.getByRole("button", { name: "Áp dụng cho dòng đã chọn" }));
  expect(screen.getByRole("status")).toHaveTextContent("Đã tính 3 giá mới");
  expect(screen.getByLabelText("Giá mới Xi măng theo Tấn")).toHaveValue("2.090.000");
  expect(screen.getByLabelText("Giá mới Đá 1x2 theo Xe cn nhỏ")).toHaveValue("");
  fireEvent.click(saveButton());
  await waitFor(() => expect(m.save).toHaveBeenCalledTimes(1));
  expect(m.save.mock.calls[0][0].items).toContainEqual({ materialId: "m1", uomId: "tan", priceVnd: "2090000", supersedesId: "r9", expectedVersion: 2 });
  expect(m.save.mock.calls[0][0].items).toHaveLength(3);
});
