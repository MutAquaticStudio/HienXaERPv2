import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BulkRowCheckbox, BulkSelection } from "@/components/lists/bulk-selection";
import { CustomerPeriodExport } from "./customer-period-export";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/modules/catalog/bulk-actions", () => ({ bulkCatalogAction: vi.fn(), exportCatalogCsvAction: vi.fn() }));
vi.mock("@/modules/pricing/purchase-book-actions", () => ({ assignSupplierToMaterialsAction: vi.fn() }));

const customers = [{ id: "c1", code: "KH001", display_name: "Anh Tư" }, { id: "c2", code: "KH002", display_name: "Chị Ba Đình" }, { id: "c3", code: "KH003", display_name: "Công ty Minh Phát" }];
const fetchMock = vi.fn();
const file = () => new Response("x", { status: 200, headers: { "content-disposition": `attachment; filename="cong-no.xlsx"; filename*=UTF-8''${encodeURIComponent("Công nợ khách hàng 01-12-2026 đến 31-12-2026.xlsx")}` } });
const sent = () => JSON.parse(fetchMock.mock.calls[0][1].body as string);
function open(ticked: string[] = []) {
  render(<BulkSelection><BulkRowCheckbox id="c1" label="KH001 Anh Tư" /><BulkRowCheckbox id="c2" label="KH002 Chị Ba Đình" /><CustomerPeriodExport customers={customers} /></BulkSelection>);
  for (const name of ticked) fireEvent.click(screen.getByRole("checkbox", { name: `Chọn ${name}` }));
  fireEvent.click(screen.getByRole("button", { name: "Xuất Excel" }));
  return within(screen.getByRole("dialog", { name: "Xuất Excel công nợ khách hàng" }));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-31T03:00:00Z"));
  fetchMock.mockReset().mockImplementation(async () => file());
  vi.stubGlobal("fetch", fetchMock);
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it("exports every customer of this month when nobody is chosen", async () => {
  const dialog = open();
  expect(dialog.getByText("Chưa chọn khách nào: xuất tất cả khách có phát sinh trong kỳ")).toBeInTheDocument();
  expect(dialog.getByLabelText("Từ ngày")).toHaveValue("01/12/2026");
  expect(dialog.getByLabelText("Đến ngày")).toHaveValue("31/12/2026");
  expect(dialog.getByRole("button", { name: "Tháng này" })).toHaveAttribute("aria-pressed", "true");
  expect(dialog.queryByRole("button", { name: "Mai" })).not.toBeInTheDocument();
  fireEvent.click(dialog.getByRole("button", { name: "Tải file Excel" }));
  await waitFor(() => expect(dialog.getByRole("status")).toHaveTextContent("Đã tải file Excel"));
  expect(fetchMock).toHaveBeenCalledWith("/api/customers/period-export", expect.objectContaining({ method: "POST" }));
  expect(sent()).toEqual({ from: "2026-12-01", to: "2026-12-31", customerIds: [] });
});

it("starts from the rows ticked in the table and lets more be chosen by name", () => {
  const dialog = open(["KH001 Anh Tư"]);
  expect(dialog.getByText("Xuất 1 khách đã chọn")).toBeInTheDocument();
  expect(dialog.getByRole("checkbox", { name: /Anh Tư/ })).toBeChecked();
  fireEvent.change(dialog.getByLabelText("Khách hàng"), { target: { value: "minh phat" } });
  expect(dialog.queryByRole("checkbox", { name: /Anh Tư/ })).not.toBeInTheDocument();
  fireEvent.click(dialog.getByRole("checkbox", { name: /Công ty Minh Phát/ }));
  expect(dialog.getByText("Xuất 2 khách đã chọn")).toBeInTheDocument();
  fireEvent.change(dialog.getByLabelText("Khách hàng"), { target: { value: "khong co ai" } });
  expect(dialog.getByText("Không có khách hàng phù hợp.")).toBeInTheDocument();
  fireEvent.click(dialog.getByRole("button", { name: "Tháng trước" }));
  expect(dialog.getByLabelText("Từ ngày")).toHaveValue("01/11/2026");
  fireEvent.click(dialog.getByRole("button", { name: "Tải file Excel" }));
  expect(sent()).toEqual({ from: "2026-11-01", to: "2026-11-30", customerIds: ["c1", "c3"] });
});

it("goes back to everyone with Bỏ chọn hết, and takes days typed by hand", () => {
  const dialog = open(["KH001 Anh Tư", "KH002 Chị Ba Đình"]);
  fireEvent.click(dialog.getByRole("button", { name: "Bỏ chọn hết" }));
  expect(dialog.getByText("Chưa chọn khách nào: xuất tất cả khách có phát sinh trong kỳ")).toBeInTheDocument();
  const from = dialog.getByLabelText("Từ ngày");
  fireEvent.change(from, { target: { value: "15/12/2026" } });
  fireEvent.blur(from);
  const to = dialog.getByLabelText("Đến ngày");
  fireEvent.change(to, { target: { value: "20/12/2026" } });
  fireEvent.blur(to);
  fireEvent.click(dialog.getByRole("button", { name: "Tải file Excel" }));
  expect(sent()).toEqual({ from: "2026-12-15", to: "2026-12-20", customerIds: [] });
});

it("asks for a usable period before sending anything", () => {
  const dialog = open();
  const to = dialog.getByLabelText("Đến ngày");
  fireEvent.change(to, { target: { value: "20/11/2026" } });
  fireEvent.blur(to);
  fireEvent.click(dialog.getByRole("button", { name: "Tải file Excel" }));
  expect(dialog.getByRole("alert")).toHaveTextContent("Từ ngày phải trước hoặc bằng Đến ngày.");
  expect(fetchMock).not.toHaveBeenCalled();
});

it("shows the reason in words when the file cannot be made, and a lost connection as such", async () => {
  fetchMock.mockImplementationOnce(async () => Response.json({ error: "Không có hàng, dịch vụ hay khoản thu nào trong khoảng ngày này. Chọn khoảng ngày khác." }, { status: 404 }));
  const dialog = open();
  fireEvent.click(dialog.getByRole("button", { name: "Tải file Excel" }));
  await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Không có hàng, dịch vụ hay khoản thu nào trong khoảng ngày này."));
  fetchMock.mockImplementationOnce(async () => { throw new TypeError("network"); });
  fireEvent.click(dialog.getByRole("button", { name: "Tải file Excel" }));
  await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Mất kết nối khi tạo file. Kiểm tra mạng rồi bấm lại."));
  expect(dialog.getByRole("button", { name: "Tải file Excel" })).toBeEnabled();
});
