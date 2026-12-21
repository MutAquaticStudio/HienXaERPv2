import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CommercialDocumentForm } from "./commercial-document-form";

const mocks = vi.hoisted(() => ({ save: vi.fn(), preview: vi.fn(), sites: vi.fn(), customers: vi.fn(), debt: vi.fn(), last: vi.fn(), lastSite: vi.fn(), book: vi.fn() }));
vi.mock("@/modules/sales/order-price-book-actions", () => ({ loadOrderPriceBookAction: mocks.book }));
vi.mock("@/modules/sales/customer-debt-actions", () => ({ loadCustomerDebtAction: mocks.debt }));
vi.mock("@/modules/sales/repeat-order-actions", () => ({ loadLastOrderAction: mocks.last, loadLastOrderSiteAction: mocks.lastSite }));
vi.mock("@/modules/sales/actions", () => ({
  createQuotationAction: mocks.save, createSalesOrderAction: mocks.save,
  updateQuotationDraftAction: mocks.save, updateSalesOrderDraftAction: mocks.save,
  previewCommercialDocumentAction: mocks.preview,
}));
vi.mock("@/modules/sales/form-lookup-actions", () => ({ searchSalesCustomersAction: mocks.customers, searchSalesSitesAction: mocks.sites }));
vi.mock("@/modules/customers/actions", () => ({ createCustomerQuickAction: vi.fn(), createSiteQuickAction: vi.fn() }));

const props = {
  kind: "order" as const, operationId: "10000000-0000-4000-8000-000000000001", canManagePrice: true, canManageCustomers: false,
  options: { customers: [
    { id: "customer-a", name: "Khách A", sites: [{ id: "site-a", name: "Công trình A", address: "Địa chỉ A" }] },
    { id: "customer-b", name: "Khách B", sites: [{ id: "site-b", name: "Công trình B", address: "Địa chỉ B" }] },
  ], materials: [
    { id: "material", code: "XM01", name: "Xi măng", uoms: [{ id: "uom-a", symbol: "bao" }, { id: "uom-b", symbol: "tấn" }] },
    { id: "stone", code: "DA12", name: "Đá 1x2", uoms: [{ id: "uom-m3", symbol: "m3" }] },
  ] },
};
const ready = { ...props, initialCustomerId: "customer-a", initialSiteId: "site-a", initialMaterialId: "material" };
const confirmId = "20000000-0000-4000-8000-000000000002";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.save.mockResolvedValue({ message: "Không thể lưu: kiểm tra dữ liệu." });
  mocks.preview.mockResolvedValue({ success: true, message: "Đã xem giá", totalVnd: "120000", lines: [{ unitPriceVnd: "120000", priceSourceType: "LIST", lineTotalVnd: "120000" }] });
  mocks.sites.mockResolvedValue(props.options.customers[1].sites);
  mocks.customers.mockResolvedValue([]);
  mocks.debt.mockResolvedValue({ outstandingVnd: "5000000", overdueVnd: "1000000", openCount: 2 });
  mocks.book.mockResolvedValue(null);
  mocks.lastSite.mockResolvedValue(null);
});
afterEach(cleanup);

const quantity = (row = 1) => screen.getByLabelText(`Số lượng dòng ${row}`);
const draftButton = () => screen.getByRole("button", { name: "Lưu nháp" });
async function waitForPrice() { await waitFor(() => expect(draftButton()).toBeEnabled()); }
function pickCustomer(name: string) {
  const input = screen.getByRole("combobox", { name: "Khách hàng" });
  fireEvent.focus(input);
  fireEvent.mouseDown(screen.getByRole("option", { name }));
}
function setLinePrice(row: number, change: { price?: string; percent?: string; amount?: string }) {
  fireEvent.click(screen.getByRole("button", { name: `Đơn giá và giảm giá dòng ${row}` }));
  const dialog = screen.getByRole("dialog");
  if (change.price !== undefined) fireEvent.change(within(dialog).getByLabelText("Đơn giá"), { target: { value: change.price } });
  if (change.percent !== undefined) {
    fireEvent.click(within(dialog).getByRole("button", { name: "%" }));
    fireEvent.change(within(dialog).getByLabelText("Giảm giá mỗi đơn vị"), { target: { value: change.percent } });
  }
  if (change.amount !== undefined) fireEvent.change(within(dialog).getByLabelText("Giảm giá mỗi đơn vị"), { target: { value: change.amount } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Xong" }));
}
function searchMaterial(text: string) {
  const input = screen.getByRole("combobox", { name: "Tìm vật tư" });
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: "Enter" });
}

it("automatically previews valid new input without writing a document", async () => {
  render(<CommercialDocumentForm {...ready} />);
  fireEvent.change(quantity(), { target: { value: "2" } });
  await waitFor(() => expect(mocks.preview).toHaveBeenCalledWith(expect.objectContaining({ lines: [expect.objectContaining({ quantity: "2", orderedUomId: "uom-a" })] })));
  expect(mocks.save).not.toHaveBeenCalled();
  expect(await screen.findByText("120.000 ₫", { selector: ".doc-editor-total dd" })).toBeInTheDocument();
});

it("adds a line from the search box by code or accent-free name, and adds one more on a repeat pick", async () => {
  render(<CommercialDocumentForm {...props} />);
  expect(screen.getByText(/Chưa có dòng hàng/)).toBeInTheDocument();
  searchMaterial("da 1x2");
  expect(screen.getByText("Đá 1x2")).toBeInTheDocument();
  expect(quantity()).toHaveValue("1");
  await waitFor(() => expect(quantity()).toHaveFocus());
  searchMaterial("xm01");
  searchMaterial("XM01");
  expect(screen.getAllByRole("row")).toHaveLength(3);
  expect(quantity(2)).toHaveValue("2");
});

it("keeps Enter inside a line from submitting and returns to the material search", async () => {
  render(<CommercialDocumentForm {...ready} />);
  await waitForPrice();
  fireEvent.keyDown(quantity(), { key: "Enter" });
  expect(mocks.save).not.toHaveBeenCalled();
  expect(screen.getByRole("combobox", { name: "Tìm vật tư" })).toHaveFocus();
});

it("does not passively reprice a stored draft when it first opens", async () => {
  render(<CommercialDocumentForm {...props} existing={{ id: "draft", version: 1, customerId: "customer-a", siteId: "site-a", effectiveAt: null, terms: "Original", lines: [{ sourceLineId: "old-line", materialId: "material", uomId: "uom-a", quantity: "2", manualPriceVnd: "90000", manualReason: "Old approved reason" }] }} />);
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 350)); });
  expect(mocks.preview).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Đơn giá và giảm giá dòng 1" })).toHaveTextContent("90.000");
  expect(screen.getByLabelText("Ghi chú giá thủ công dòng 1 (không bắt buộc)")).toHaveValue("Old approved reason");
  expect(screen.getByText("Khách A")).toBeInTheDocument();
});

it("discards an older asynchronous result after UOM changes", async () => {
  let finishOld: (value: Awaited<ReturnType<typeof mocks.preview>>) => void = () => {};
  mocks.preview.mockImplementationOnce(() => new Promise(resolve => { finishOld = resolve; }));
  render(<CommercialDocumentForm {...ready} />);
  fireEvent.change(quantity(), { target: { value: "2" } });
  await waitFor(() => expect(mocks.preview).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByLabelText("ĐVT bán dòng 1"), { target: { value: "uom-b" } });
  await act(async () => finishOld({ success: false, message: "Giá cũ không còn đúng", lines: [], totalVnd: "999" }));
  expect(screen.queryByText("Giá cũ không còn đúng")).not.toBeInTheDocument();
  await waitFor(() => expect(mocks.preview).toHaveBeenLastCalledWith(expect.objectContaining({ lines: [expect.objectContaining({ orderedUomId: "uom-b" })] })));
});

it("preserves customer, site, all line fields, date, notes and intent after a rejected save", async () => {
  const { container } = render(<CommercialDocumentForm {...ready} initialCustomerId="customer-b" initialSiteId="site-b" />);
  fireEvent.change(screen.getByLabelText("ĐVT bán dòng 1"), { target: { value: "uom-b" } });
  fireEvent.change(quantity(), { target: { value: "2.5" } });
  setLinePrice(1, { price: "120000" });
  fireEvent.change(screen.getByLabelText("Ghi chú giá thủ công dòng 1 (không bắt buộc)"), { target: { value: "Giá đã duyệt" } });
  fireEvent.change(screen.getByLabelText("Ngày giao dự kiến"), { target: { value: "2026-10-28T09:00" } });
  fireEvent.change(screen.getByLabelText("Điều khoản / ghi chú"), { target: { value: "Giữ nguyên ghi chú" } });
  await waitForPrice();
  fireEvent.click(draftButton());
  await screen.findByText("Không thể lưu: kiểm tra dữ liệu.");
  expect(container.querySelector<HTMLInputElement>("input[name=customerId]")?.value).toBe("customer-b");
  expect(container.querySelector<HTMLInputElement>("input[name=siteId]")?.value).toBe("site-b");
  expect(screen.getByLabelText("ĐVT bán dòng 1")).toHaveValue("uom-b");
  expect(quantity()).toHaveValue("2.5");
  expect(screen.getByLabelText("Ghi chú giá thủ công dòng 1 (không bắt buộc)")).toHaveValue("Giá đã duyệt");
  expect(screen.getByLabelText("Ngày giao dự kiến")).toHaveValue("2026-10-28T09:00");
  expect(screen.getByLabelText("Điều khoản / ghi chú")).toHaveValue("Giữ nguyên ghi chú");
  const first = mocks.save.mock.calls[0][1] as FormData;
  expect(first.getAll("manualReason")).toEqual(["Giá đã duyệt"]);
  expect(first.get("intent")).toBe("draft");
  fireEvent.change(quantity(), { target: { value: "3" } });
  await waitForPrice();
  fireEvent.click(draftButton());
  await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(2));
  expect(mocks.save.mock.calls.map(call => call[1].get("operationId"))).toEqual([props.operationId, props.operationId]);
  expect(mocks.save.mock.calls[1][1].get("quantity")).toBe("3");
});

it("posts one value per field for every line, in line order", async () => {
  render(<CommercialDocumentForm {...ready} />);
  searchMaterial("DA12");
  setLinePrice(2, { price: "500000" });
  fireEvent.change(screen.getByLabelText("Ghi chú giá thủ công dòng 2 (không bắt buộc)"), { target: { value: "Giá công trình" } });
  mocks.preview.mockResolvedValue({ success: true, message: "", totalVnd: "620000", lines: [
    { unitPriceVnd: "120000", priceSourceType: "LIST", lineTotalVnd: "120000" }, { unitPriceVnd: "500000", priceSourceType: "MANUAL_APPROVED", lineTotalVnd: "500000" }] });
  await waitForPrice();
  fireEvent.click(draftButton());
  await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
  const data = mocks.save.mock.calls[0][1] as FormData;
  expect(data.getAll("materialId")).toEqual(["material", "stone"]);
  expect(data.getAll("orderedUomId")).toEqual(["uom-a", "uom-m3"]);
  expect(data.getAll("quantity")).toEqual(["1", "1"]);
  expect(data.getAll("manualPriceVnd")).toEqual(["", "500000"]);
  expect(data.getAll("manualReason")).toEqual(["", "Giá công trình"]);
  expect(data.getAll("sourceLineId")).toEqual(["", ""]);
});

it("'Xác nhận đơn' reviews the order, then saves and confirms with its own operation ID; it is absent without confirm permission", async () => {
  const { unmount } = render(<CommercialDocumentForm {...ready} canConfirm confirmOperationId={confirmId} />);
  const create = screen.getByRole("button", { name: "Xác nhận đơn" });
  await waitFor(() => expect(create).toBeEnabled());
  fireEvent.click(create);
  const review = screen.getByRole("dialog", { name: "Xác nhận đơn bán" });
  expect(within(review).getByText("Công trình A")).toBeInTheDocument();
  expect(within(review).getAllByText("120.000 ₫").length).toBeGreaterThan(0);
  expect(await within(review).findByText("1.000.000 ₫")).toBeInTheDocument();
  expect(within(review).getByText(/nợ quá hạn/)).toBeInTheDocument();
  expect(mocks.save).not.toHaveBeenCalled();
  fireEvent.click(within(review).getByRole("button", { name: "Xác nhận đơn" }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
  const data = mocks.save.mock.calls[0][1] as FormData;
  expect(data.get("intent")).toBe("confirm");
  expect(data.get("confirmOperationId")).toBe(confirmId);
  expect(data.get("operationId")).toBe(props.operationId);
  unmount();
  render(<CommercialDocumentForm {...ready} confirmOperationId={confirmId} />);
  expect(screen.queryByRole("button", { name: "Xác nhận đơn" })).not.toBeInTheDocument();
});

it.each(["", "0", "-1", "NaN", "Infinity", "0.0000001"])("blocks invalid quantity %s with a line error", (value) => {
  render(<CommercialDocumentForm {...ready} />);
  fireEvent.change(quantity(), { target: { value } });
  expect(draftButton()).toBeDisabled();
  expect(quantity()).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByRole("alert")).toHaveTextContent("Nhập số lượng lớn hơn 0");
});

it("does not silently save the valid subset of a multiline draft", async () => {
  render(<CommercialDocumentForm {...ready} />);
  searchMaterial("DA12");
  fireEvent.change(quantity(2), { target: { value: "0" } });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 350)); });
  expect(draftButton()).toBeDisabled();
  expect(mocks.preview).not.toHaveBeenCalled();
  expect(mocks.save).not.toHaveBeenCalled();
});

const twoSites = [{ id: "site-b", name: "Công trình B", address: "Địa chỉ B" }, { id: "site-b2", name: "Kho B2", address: "Địa chỉ B2" }];

it("takes the customer's only site at once and says so (Owner 16/12)", async () => {
  const { container } = render(<CommercialDocumentForm {...props} />);
  expect(container.querySelector<HTMLInputElement>("input[name=customerId]")?.value).toBe("");
  pickCustomer("Khách B");
  await waitFor(() => expect(container.querySelector<HTMLInputElement>("input[name=siteId]")?.value).toBe("site-b"));
  expect(mocks.lastSite).not.toHaveBeenCalled();
  expect(screen.getByText("Khách chỉ có công trình này nên đã tự chọn.")).toBeInTheDocument();
});

it("starts on the site of the customer's latest order when there are several, and it can be changed", async () => {
  mocks.sites.mockResolvedValue(twoSites);
  mocks.lastSite.mockResolvedValue("site-b2");
  const { container } = render(<CommercialDocumentForm {...props} />);
  pickCustomer("Khách B");
  await waitFor(() => expect(container.querySelector<HTMLInputElement>("input[name=siteId]")?.value).toBe("site-b2"));
  expect(mocks.lastSite).toHaveBeenCalledWith("customer-b");
  expect(screen.getByText(/Tự chọn theo đơn gần nhất của khách/)).toBeInTheDocument();
  const site = screen.getByRole("combobox", { name: "Công trình / điểm giao" });
  fireEvent.focus(site);
  fireEvent.mouseDown(screen.getByRole("option", { name: /Công trình B/ }));
  expect(container.querySelector<HTMLInputElement>("input[name=siteId]")?.value).toBe("site-b");
  expect(screen.queryByText(/Tự chọn theo đơn gần nhất/)).not.toBeInTheDocument();
});

it("leaves the site for the seller when the customer has several and no earlier order", async () => {
  mocks.sites.mockResolvedValue(twoSites);
  const { container } = render(<CommercialDocumentForm {...props} />);
  pickCustomer("Khách B");
  await waitFor(() => expect(screen.getByRole("combobox", { name: "Công trình / điểm giao" })).toHaveFocus());
  expect(container.querySelector<HTMLInputElement>("input[name=siteId]")?.value).toBe("");
});

it("retries an unknown outcome with the exact captured payload and operation ID", async () => {
  mocks.save.mockRejectedValueOnce(new Error("QA transport disconnected"));
  render(<CommercialDocumentForm {...ready} />);
  fireEvent.change(quantity(), { target: { value: "2" } });
  await waitForPrice();
  fireEvent.click(draftButton());
  const retry = await screen.findByRole("button", { name: "Thử lại đúng thao tác" });
  fireEvent.change(quantity(), { target: { value: "3" } });
  fireEvent.click(retry);
  await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(2));
  expect(mocks.save.mock.calls.map(call => call[1].get("quantity"))).toEqual(["2", "2"]);
  expect(mocks.save.mock.calls.map(call => call[1].get("operationId"))).toEqual([props.operationId, props.operationId]);
});

it("tells the cashier what is missing instead of a blank total, then prices Vietnamese quantities", async () => {
  render(<CommercialDocumentForm {...props} initialMaterialId="material" />);
  expect(screen.getByText("Chọn khách hàng và công trình để tính giá", { selector: ".doc-editor-total-hint" })).toBeInTheDocument();
  expect(screen.getByText("—", { selector: ".doc-editor-total dd" })).toBeInTheDocument();
  expect(mocks.preview).not.toHaveBeenCalled();

  pickCustomer("Khách B");
  await waitFor(() => expect(screen.getByRole("combobox", { name: "Công trình / điểm giao" })).toBeEnabled());
  fireEvent.focus(screen.getByRole("combobox", { name: "Công trình / điểm giao" }));
  fireEvent.mouseDown(await screen.findByRole("option", { name: /Công trình B/ }));
  fireEvent.change(quantity(), { target: { value: "1,5" } });
  await waitFor(() => expect(mocks.preview).toHaveBeenLastCalledWith(expect.objectContaining({ customerId: "customer-b", siteId: "site-b", lines: [expect.objectContaining({ quantity: "1.5" })] })));
  expect(await screen.findByText("120.000 ₫", { selector: ".doc-editor-total dd" })).toBeInTheDocument();
});

it("steps the quantity with − / + and keeps it positive", async () => {
  render(<CommercialDocumentForm {...ready} />);
  expect(screen.getByRole("button", { name: "Giảm số lượng dòng 1" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Tăng số lượng dòng 1" }));
  expect(quantity()).toHaveValue("2");
  fireEvent.change(quantity(), { target: { value: "1,5" } });
  fireEvent.click(screen.getByRole("button", { name: "Tăng số lượng dòng 1" }));
  expect(quantity()).toHaveValue("2,5");
  fireEvent.click(screen.getByRole("button", { name: "Giảm số lượng dòng 1" }));
  fireEvent.click(screen.getByRole("button", { name: "Giảm số lượng dòng 1" }));
  expect(quantity()).toHaveValue("0,5");
  expect(screen.getByRole("button", { name: "Giảm số lượng dòng 1" })).toBeDisabled();
});

it("shows what can be sold from the chosen warehouse in the line's unit", () => {
  const availability = { incomplete: false, warehouses: [{ id: "w1", name: "Kho chính" }, { id: "w2", name: "Kho phụ" }], positions: [
    { warehouse_id: "w1", material_id: "material", base_uom_id: "uom-kg", baseSymbol: "kg", on_hand_base_quantity: "5000", reserved_base_quantity: "150", available_base_quantity: "4850" },
  ] };
  const materials = [{ id: "material", code: "XM01", name: "Xi măng", uoms: [{ id: "uom-kg", symbol: "kg", ratio: { numerator: "1", denominator: "1" } }, { id: "uom-a", symbol: "bao", ratio: { numerator: "50", denominator: "1" } }] }];
  render(<CommercialDocumentForm {...ready} options={{ ...props.options, materials, availability }} />);
  fireEvent.change(screen.getByLabelText("ĐVT bán dòng 1"), { target: { value: "uom-a" } });
  expect(screen.getByText("Có thể bán: 97 bao (4.850 kg) · Kho chính")).toBeInTheDocument();
  fireEvent.change(quantity(), { target: { value: "98" } });
  expect(screen.getByText(/Thiếu so với số lượng đặt/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole("combobox", { name: "Xem tồn tại" }), { target: { value: "w2" } });
  expect(screen.getByText("Chưa có tồn tại kho đang xem.")).toBeInTheDocument();
});

it("discounts a line by % in the price popup and the whole order by VND, KiotViet style", async () => {
  mocks.preview.mockResolvedValue({ success: true, message: "", totalVnd: "240000", lines: [{ quantity: "2", unitPriceVnd: "120000", priceSourceType: "LIST", lineTotalVnd: "240000" }] });
  render(<CommercialDocumentForm {...ready} />);
  fireEvent.change(quantity(), { target: { value: "2" } });
  await waitForPrice();
  setLinePrice(1, { percent: "5" });
  const priceButton = screen.getByRole("button", { name: "Đơn giá và giảm giá dòng 1" });
  expect(priceButton).toHaveTextContent("114.000");
  expect(priceButton).toHaveTextContent("−5%");
  fireEvent.change(screen.getByLabelText("Giảm giá đơn"), { target: { value: "8000" } });
  const totals = screen.getByRole("group", { name: "Tổng tiền và lưu đơn" });
  expect(within(totals).getByText("Giảm giá").nextElementSibling).toHaveTextContent("20.000");
  expect(within(totals).getByText("Khách cần trả").nextElementSibling).toHaveTextContent("220.000");
  expect(mocks.preview).toHaveBeenCalledTimes(1);
  fireEvent.click(draftButton());
  await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
  const data = mocks.save.mock.calls[0][1] as FormData;
  expect(data.getAll("discountMode")).toEqual(["PERCENT"]);
  expect(data.getAll("discountValue")).toEqual(["5"]);
  expect(data.get("orderDiscountMode")).toBe("AMOUNT");
  expect(data.get("orderDiscountValue")).toBe("8000");
  expect(data.getAll("manualPriceVnd")).toEqual([""]);
});

it("prices a stored draft when only its discounts change, so the change can be saved", async () => {
  const existing = { id: "draft", version: 2, customerId: "customer-a", siteId: "site-a", effectiveAt: null, terms: "",
    lines: [{ sourceLineId: "old-line", materialId: "material", uomId: "uom-a", quantity: "1", manualPriceVnd: "", manualReason: "", discountMode: "PERCENT" as const, discountValue: "5" }],
    orderDiscount: { mode: "AMOUNT" as const, value: "10000" } };
  const saveChanges = () => screen.getByRole("button", { name: "Lưu thay đổi bản nháp" });
  const { unmount } = render(<CommercialDocumentForm {...props} existing={existing} />);
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 350)); });
  expect(mocks.preview).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Giảm giá đơn"), { target: { value: "20000" } });
  await waitFor(() => expect(saveChanges()).toBeEnabled());
  expect(mocks.preview).toHaveBeenCalledWith(expect.objectContaining({ documentId: "draft", expectedVersion: 2 }));
  const totals = screen.getByRole("group", { name: "Tổng tiền và lưu đơn" });
  expect(within(totals).getByText("Khách cần trả").nextElementSibling).toHaveTextContent("94.000");
  unmount();

  // Opening a line's price popup shows its price straight away.
  mocks.preview.mockClear();
  render(<CommercialDocumentForm {...props} existing={existing} />);
  fireEvent.click(screen.getByRole("button", { name: "Đơn giá và giảm giá dòng 1" }));
  await waitFor(() => expect(within(screen.getByRole("dialog")).getByText("114.000 ₫")).toBeInTheDocument());
  expect(mocks.preview).toHaveBeenCalledTimes(1);
});

it("refuses a discount as large as the price, in the popup and for the whole order", async () => {
  render(<CommercialDocumentForm {...ready} />);
  await waitForPrice();
  fireEvent.click(screen.getByRole("button", { name: "Đơn giá và giảm giá dòng 1" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Giảm giá mỗi đơn vị"), { target: { value: "120000" } });
  expect(within(dialog).getByRole("alert")).toHaveTextContent("Giảm giá phải nhỏ hơn đơn giá.");
  expect(within(dialog).getByRole("button", { name: "Xong" })).toBeDisabled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Hủy" }));
  fireEvent.change(screen.getByLabelText("Giảm giá đơn"), { target: { value: "120000" } });
  expect(await screen.findByText("Giảm giá đơn phải nhỏ hơn tổng tiền hàng.")).toBeInTheDocument();
  expect(draftButton()).toBeDisabled();
});

it("takes what the customer paid up front, into the account matching the method, and shows what is left in the review", async () => {
  const prepayment = { at: "2026-10-18T09:30", accounts: [{ id: "cash", name: "Quỹ tiền mặt", kind: "CASH" as const }, { id: "bank", name: "VCB", kind: "BANK" as const }] };
  const { unmount } = render(<CommercialDocumentForm {...ready} canConfirm confirmOperationId={confirmId} prepayment={prepayment} />);
  const group = screen.getByRole("group", { name: "Khách trả trước" });
  expect(within(group).getByLabelText("Vào quỹ")).toHaveValue("cash");
  fireEvent.change(within(group).getByLabelText("Phương thức"), { target: { value: "BANK_TRANSFER" } });
  expect(within(group).getByLabelText("Vào quỹ")).toHaveValue("bank");
  fireEvent.change(within(group).getByLabelText("Số tiền"), { target: { value: "20000" } });
  expect(await within(group).findByText(/Còn phải trả 100.000 ₫/)).toBeInTheDocument();
  // Folded behind one button on small screens (CSS), the button says what was entered and opens / closes the details.
  const more = screen.getByRole("button", { name: "Đã nhập trả trước 20.000 ₫ · Sửa" });
  expect(more).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(more);
  expect(screen.getByRole("button", { name: "Thu gọn" })).toHaveAttribute("aria-expanded", "true");
  const create = screen.getByRole("button", { name: "Xác nhận đơn" });
  await waitFor(() => expect(create).toBeEnabled());
  fireEvent.click(create);
  const review = screen.getByRole("dialog", { name: "Xác nhận đơn bán" });
  expect(within(review).getByText("20.000 ₫ · Chuyển khoản · VCB")).toBeInTheDocument();
  expect(within(review).getByText("100.000 ₫")).toBeInTheDocument();
  fireEvent.click(within(review).getByRole("button", { name: "Xác nhận đơn" }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
  const data = mocks.save.mock.calls[0][1] as FormData;
  expect([data.get("prepaymentVnd"), data.get("prepaymentMethod"), data.get("prepaymentAccountId"), data.get("prepaymentAt")]).toEqual(["20000", "BANK_TRANSFER", "bank", "2026-10-18T09:30"]);
  unmount();
  // Without the right to post receipts there is no box, and an existing draft never records one.
  render(<CommercialDocumentForm {...ready} />);
  expect(screen.queryByRole("group", { name: "Khách trả trước" })).not.toBeInTheDocument();
});

it("shows the seller choice only to the owner, defaulting to the customer's salesperson (D38)", () => {
  const { unmount } = render(<CommercialDocumentForm {...ready} sellers={[{ id: "e1", name: "Chị Lan" }]} />);
  const seller = screen.getByRole("combobox", { name: "NV bán hàng" });
  expect(seller).toHaveValue("");
  expect(within(seller).getByRole("option", { name: "Theo NV phụ trách khách / công trình" })).toBeInTheDocument();
  expect(within(seller).getByRole("option", { name: "Chị Lan" })).toBeInTheDocument();
  unmount();
  render(<CommercialDocumentForm {...ready} />);
  expect(screen.queryByRole("combobox", { name: "NV bán hàng" })).not.toBeInTheDocument();
});

it("repeats the customer's last order: copies sellable lines and its site, prices again", async () => {
  mocks.sites.mockResolvedValue(twoSites);
  mocks.last.mockResolvedValue({ orderNumber: "DH-0009", orderedAt: "2026-12-12T03:00:00Z", siteId: "site-b", lines: [
    { materialId: "stone", uomId: "uom-m3", quantity: "3.5" },
    { materialId: "gone", uomId: "uom-x", quantity: "1" },
  ] });
  render(<CommercialDocumentForm {...props} />);
  expect(screen.queryByRole("button", { name: "Lặp đơn trước" })).not.toBeInTheDocument();
  pickCustomer("Khách B");
  await waitFor(() => expect(mocks.sites).toHaveBeenCalled());
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Lặp đơn trước" })); });
  expect(mocks.last).toHaveBeenCalledWith("customer-b");
  expect(quantity()).toHaveValue("3,5");
  expect(screen.getByRole("combobox", { name: "Công trình / điểm giao" })).toHaveValue("Công trình B");
  const note = screen.getByText(/Đã chép 1 dòng từ đơn ngày 12\/12(\/2026)?, bỏ 1 vật tư không còn bán/);
  expect(note).toHaveClass("form-message", "success");
  expect(screen.queryByRole("button", { name: "Lặp đơn trước" })).not.toBeInTheDocument();
});

it("says so when the customer has no confirmed order to repeat", async () => {
  mocks.last.mockResolvedValue(null);
  render(<CommercialDocumentForm {...props} />);
  pickCustomer("Khách A");
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Lặp đơn trước" })); });
  expect(screen.getByText("Khách chưa có đơn đã xác nhận để lặp lại.")).toBeInTheDocument();
});

it("offers \"Khách lấy luôn\" when confirming and says so in the review", async () => {
  render(<CommercialDocumentForm {...ready} canConfirm confirmOperationId={confirmId} canPickUp />);
  const pickup = screen.getByRole("checkbox", { name: /Khách lấy luôn tại kho/ });
  expect(pickup).toHaveAttribute("name", "pickupNow");
  fireEvent.click(pickup);
  await waitForPrice();
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận đơn" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText(/hàng trừ khỏi kho và ghi nợ cho khách ngay/)).toBeInTheDocument();
  expect(within(dialog).getByRole("button", { name: "Xác nhận — khách lấy luôn" })).toBeInTheDocument();
});

it("hides \"Khách lấy luôn\" without the rights to hand goods over", () => {
  render(<CommercialDocumentForm {...ready} canConfirm confirmOperationId={confirmId} />);
  expect(screen.queryByRole("checkbox", { name: /Khách lấy luôn/ })).not.toBeInTheDocument();
});


const GROUPS = [{ code: "KH009", name: "Anh Hòa 125" }, { code: "KH063", name: "Vang 132" }];
it("starts a picked material in a unit that has a price and offers to switch a line without one", async () => {
  mocks.book.mockResolvedValue({ customerGroup: GROUPS[0], groups: GROUPS, book: null, prices: { material: { "uom-b": "1500000" } } });
  render(<CommercialDocumentForm {...props} initialCustomerId="customer-a" initialSiteId="site-a" initialMaterialId="material" />);
  expect(await screen.findByText(/Chưa có giá theo bao · có giá 1.500.000 ₫ \/ tấn/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Đổi sang tấn" }));
  expect((screen.getByLabelText("ĐVT bán dòng 1") as HTMLSelectElement).value).toBe("uom-b");
  expect(screen.queryByText(/Chưa có giá theo bao/)).not.toBeInTheDocument();
});

it("prices the order from another house's list as noted typed prices, and back", async () => {
  mocks.book.mockImplementation(async (_customer: string, book: string | null) => book === null
    ? { customerGroup: GROUPS[0], groups: GROUPS, book: null, prices: { material: { "uom-a": "100000" } } }
    : { customerGroup: GROUPS[0], groups: GROUPS, book, prices: { material: { "uom-a": "90000" } } });
  render(<CommercialDocumentForm {...ready} />);
  const picker = await screen.findByLabelText("Bảng giá");
  expect(within(picker).getByRole("option", { name: "Giá của khách (Anh Hòa 125)" })).toBeInTheDocument();
  expect(within(picker).queryByRole("option", { name: "Anh Hòa 125" })).not.toBeInTheDocument();
  fireEvent.change(picker, { target: { value: "KH063" } });
  await waitFor(() => expect(mocks.book).toHaveBeenLastCalledWith("customer-a", "KH063"));
  await waitFor(() => expect((document.querySelector('input[name="manualPriceVnd"]') as HTMLInputElement).value).toBe("90000"));
  expect(screen.getAllByText("Theo bảng giá Vang 132").length).toBeGreaterThan(0);
  fireEvent.change(picker, { target: { value: "__own" } });
  await waitFor(() => expect((document.querySelector('input[name="manualPriceVnd"]') as HTMLInputElement).value).toBe(""));
});

it("puts the cursor in Khách hàng on a wide screen, but not on a phone", () => {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({ matches: query.includes("1024"), media: query })) as unknown as typeof window.matchMedia;
  try {
    render(<CommercialDocumentForm {...props} />);
    expect(document.activeElement).toBe(screen.getByRole("combobox", { name: "Khách hàng" }));
    cleanup();
    window.matchMedia = ((query: string) => ({ matches: false, media: query })) as unknown as typeof window.matchMedia;
    render(<CommercialDocumentForm {...props} />);
    expect(document.activeElement).not.toBe(screen.getByRole("combobox", { name: "Khách hàng" }));
  } finally { window.matchMedia = original; }
});
