import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BulkRowCheckbox, BulkSelection } from "@/components/lists/bulk-selection";
import { CustomerPeriodExport } from "./customer-period-export";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/modules/catalog/bulk-actions", () => ({ bulkCatalogAction: vi.fn(), exportCatalogCsvAction: vi.fn() }));
vi.mock("@/modules/pricing/purchase-book-actions", () => ({ assignSupplierToMaterialsAction: vi.fn() }));
const files = vi.hoisted(() => ({ supported: vi.fn(), remembered: vi.fn(), remember: vi.fn(), forget: vi.fn(), pick: vi.fn(), allow: vi.fn(), write: vi.fn(), discard: vi.fn() }));
vi.mock("@/lib/export-file-target", () => ({ fileTargetSupported: files.supported, rememberedFileTarget: files.remembered, rememberFileTarget: files.remember, forgetFileTarget: files.forget,
  pickFileTarget: files.pick, allowWriting: files.allow, writeFileTarget: files.write, discardFileTarget: files.discard }));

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

const savedFile = { name: "Công nợ khách hàng.xlsx" };
/** A computer browser that can write to a chosen file; `remembered` is the file picked on an earlier visit. */
function onComputer(remembered: typeof savedFile | null = null) {
  files.supported.mockReturnValue(true);
  files.remembered.mockResolvedValue(remembered);
}

beforeEach(() => {
  for (const mock of Object.values(files)) mock.mockReset();
  files.supported.mockReturnValue(false);
  files.remembered.mockResolvedValue(null);
  files.allow.mockResolvedValue(true);
  files.write.mockResolvedValue("written");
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

// Owner 31/12/2026: "mỗi lần xuất thì vào luôn file cũ, không lên thêm file mới".
it("asks once where to save on a computer, then remembers that file", async () => {
  onComputer();
  files.pick.mockResolvedValue(savedFile);
  const dialog = open();
  expect(dialog.getByText("Lần đầu máy hỏi nơi lưu file. Các lần sau ghi thẳng vào file đó, không tạo file mới.")).toBeInTheDocument();
  fireEvent.click(dialog.getByRole("button", { name: "Tải file Excel" }));
  await waitFor(() => expect(dialog.getByRole("status")).toHaveTextContent("Đã lưu file Công nợ khách hàng.xlsx. Các lần xuất sau ghi thẳng vào file này, không tạo file mới."));
  expect(files.pick).toHaveBeenCalledWith("Công nợ khách hàng.xlsx");
  // The place is asked before the data is fetched: the browser only allows the question straight after the click.
  expect(files.pick.mock.invocationCallOrder[0]).toBeLessThan(fetchMock.mock.invocationCallOrder[0]);
  expect(files.write).toHaveBeenCalledWith(savedFile, expect.anything());
  expect(files.remember).toHaveBeenCalledWith("customers.period-export", savedFile);
  expect(URL.createObjectURL).not.toHaveBeenCalled();
  expect(dialog.getByText("Công nợ khách hàng.xlsx", { selector: "strong" })).toBeInTheDocument();
  expect(dialog.getByRole("button", { name: "Ghi vào file Excel" })).toBeEnabled();
});

it("writes every later export into the remembered file, with no new file and no question", async () => {
  onComputer(savedFile);
  const dialog = open();
  fireEvent.click(await dialog.findByRole("button", { name: "Ghi vào file Excel" }));
  await waitFor(() => expect(dialog.getByRole("status")).toHaveTextContent("Đã ghi vào file Công nợ khách hàng.xlsx. Nội dung lần xuất trước đã được thay bằng lần này."));
  expect(files.allow).toHaveBeenCalledWith(savedFile);
  expect(files.pick).not.toHaveBeenCalled();
  expect(files.remember).not.toHaveBeenCalled();
  expect(files.write).toHaveBeenCalledTimes(1);
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});

it("sends nothing when the place is not chosen or the browser may not write", async () => {
  onComputer();
  files.pick.mockResolvedValue(null);
  const first = open();
  fireEvent.click(first.getByRole("button", { name: "Tải file Excel" }));
  await waitFor(() => expect(first.getByRole("status")).toHaveTextContent("Chưa chọn nơi lưu nên chưa xuất file. Bấm lại để chọn."));
  cleanup();
  onComputer(savedFile);
  files.allow.mockResolvedValue(false);
  const later = open();
  fireEvent.click(await later.findByRole("button", { name: "Ghi vào file Excel" }));
  await waitFor(() => expect(later.getByRole("alert")).toHaveTextContent("Trình duyệt chưa được phép ghi vào file Công nợ khách hàng.xlsx. Bấm lại rồi chọn Cho phép, hoặc bấm Đổi file."));
  expect(fetchMock).not.toHaveBeenCalled();
  expect(files.write).not.toHaveBeenCalled();
});

it("leaves no empty file behind when the first export has nothing to write", async () => {
  onComputer();
  files.pick.mockResolvedValue(savedFile);
  fetchMock.mockImplementationOnce(async () => Response.json({ error: "Không có hàng, dịch vụ hay khoản thu nào trong khoảng ngày này. Chọn khoảng ngày khác." }, { status: 404 }));
  const dialog = open();
  fireEvent.click(dialog.getByRole("button", { name: "Tải file Excel" }));
  await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Không có hàng, dịch vụ hay khoản thu nào trong khoảng ngày này."));
  expect(files.discard).toHaveBeenCalledWith(savedFile);
  expect(files.remember).not.toHaveBeenCalled();
  expect(files.write).not.toHaveBeenCalled();
  expect(dialog.getByRole("button", { name: "Tải file Excel" })).toBeEnabled();
});

it("keeps the remembered file untouched when an export fails, and says to close Excel when it cannot write", async () => {
  onComputer(savedFile);
  fetchMock.mockImplementationOnce(async () => Response.json({ error: "Chưa tạo được file. Thử lại sau ít phút." }, { status: 503 }));
  const dialog = open();
  fireEvent.click(await dialog.findByRole("button", { name: "Ghi vào file Excel" }));
  await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Chưa tạo được file. Thử lại sau ít phút."));
  expect(files.discard).not.toHaveBeenCalled();
  expect(files.write).not.toHaveBeenCalled();
  files.write.mockResolvedValue("blocked");
  fireEvent.click(dialog.getByRole("button", { name: "Ghi vào file Excel" }));
  await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Chưa ghi được vào file Công nợ khách hàng.xlsx. Nếu file đang mở trong Excel thì đóng file rồi bấm lại."));
  expect(files.forget).not.toHaveBeenCalled();
});

it("asks for a new place when the file is gone, or when Đổi file is pressed", async () => {
  onComputer(savedFile);
  files.write.mockResolvedValue("missing");
  const dialog = open();
  fireEvent.click(await dialog.findByRole("button", { name: "Ghi vào file Excel" }));
  await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Không tìm thấy file Công nợ khách hàng.xlsx (đã xóa hoặc chuyển chỗ khác). Bấm lại để chọn nơi lưu mới."));
  expect(files.forget).toHaveBeenCalledWith("customers.period-export");
  expect(dialog.getByRole("button", { name: "Tải file Excel" })).toBeInTheDocument();
  cleanup();
  files.forget.mockClear();
  onComputer(savedFile);
  const again = open();
  fireEvent.click(await again.findByRole("button", { name: "Đổi file" }));
  await waitFor(() => expect(again.getByRole("status")).toHaveTextContent("Lần xuất tới máy sẽ hỏi nơi lưu file mới."));
  expect(files.forget).toHaveBeenCalledWith("customers.period-export");
  expect(again.getByRole("button", { name: "Tải file Excel" })).toBeInTheDocument();
});

it("downloads as before when the browser cannot show its save window after all", async () => {
  onComputer();
  files.pick.mockRejectedValue(new Error("SecurityError"));
  const dialog = open();
  fireEvent.click(dialog.getByRole("button", { name: "Tải file Excel" }));
  await waitFor(() => expect(dialog.getByRole("status")).toHaveTextContent("Đã tải file Excel. Mở trong mục Tải xuống của máy."));
  expect(files.write).not.toHaveBeenCalled();
  expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
});
