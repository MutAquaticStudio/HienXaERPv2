import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PurchaseOrderForm } from "./purchase-order-form";
import { supplierReorderAction } from "@/modules/purchasing/reorder-actions";

vi.mock("@/modules/purchasing/actions", () => ({
  createPurchaseOrderAction: vi.fn(), updatePurchaseOrderDraftAction: vi.fn(), createSupplierQuickAction: vi.fn(),
  updatePurchaseWarehouseAddressAction: vi.fn(), updatePurchaseDraftDestinationAction: vi.fn(),
  searchPurchaseSuppliersAction: vi.fn(async () => ({ suppliers: [], message: "" })),
  previewWarehousePurchaseAction: vi.fn(async () => ({ success: true, message: "", lines: [], totalVnd: "0" })),
}));
vi.mock("@/modules/purchasing/reorder-actions", () => ({ supplierReorderAction: vi.fn() }));
afterEach(cleanup);
beforeEach(() => {
  vi.mocked(supplierReorderAction).mockResolvedValue({
    last: { number: "PO-7", createdAt: "2026-12-10T02:00:00Z", lines: [{ materialId: "xm", uomId: "bao", quantity: "20" }, { materialId: "gone", uomId: "bao", quantity: "5" }] },
    items: [{ materialId: "sat", uomId: "cay" }, { materialId: "xm", uomId: "bao" }],
  });
});

const options = {
  suppliers: [{ id: "s1", name: "Văn An" }], warehouses: [{ id: "w", name: "Kho chính", address: "Hà Nội" }], customers: [],
  materials: [{ id: "xm", code: "XM", name: "Xi măng PC30", uoms: [{ id: "bao", symbol: "Bao" }] }, { id: "sat", code: "S10", name: "Sắt 10", uoms: [{ id: "cay", symbol: "Cây" }] }],
};
const form = () => render(<PurchaseOrderForm operationId="op" canCreateSales canManagePrice canReadPrice initialSupplierId="s1" options={options} />);
const quantities = () => screen.queryAllByLabelText(/^Số lượng dòng/).map((input) => (input as HTMLInputElement).value);

it("puts back the supplier's last order in one tap, leaving out goods that can no longer be bought", async () => {
  form();
  expect(await screen.findByText(/Xi măng PC30 20 Bao/)).toBeInTheDocument();
  expect(screen.getByText("10/12 · PO-7")).toBeInTheDocument();
  expect(supplierReorderAction).toHaveBeenCalledWith("s1");
  fireEvent.click(screen.getByRole("button", { name: "Đặt lại như lần trước" }));
  expect(quantities()).toEqual(["20"]);
  expect(screen.getByRole("button", { name: "Đã thêm hàng lần trước" })).toBeDisabled();
});

it("adds one of the supplier's goods per tap, in the supplier's unit, adding up the same item", async () => {
  form();
  fireEvent.click(await screen.findByRole("button", { name: /\+ Sắt 10/ }));
  fireEvent.click(screen.getByRole("button", { name: /\+ Sắt 10/ }));
  fireEvent.click(screen.getByRole("button", { name: /\+ Xi măng PC30/ }));
  expect(quantities()).toEqual(["2", "1"]);
  expect([...document.querySelectorAll<HTMLInputElement>('input[name="materialId"]')].map((input) => input.value)).toEqual(["sat", "xm"]);
});

it("sets the expected day with one tap", async () => {
  form();
  fireEvent.click(screen.getByRole("button", { name: "Về ngày mai" }));
  const tomorrow = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(Date.now() + 86_400_000));
  await waitFor(() => expect(screen.getByLabelText("Ngày dự kiến")).toHaveValue(`${tomorrow}T08:00`));
});

it("shows nothing extra when the supplier has no history and no price book", async () => {
  vi.mocked(supplierReorderAction).mockResolvedValue({ last: null, items: [] });
  form();
  await waitFor(() => expect(screen.queryByText(/Đang xem lần trước/)).not.toBeInTheDocument());
  expect(screen.queryByRole("region", { name: /Mua nhanh/ })).not.toBeInTheDocument();
});
