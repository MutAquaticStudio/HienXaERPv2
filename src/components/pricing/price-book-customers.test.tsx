import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ assign: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("@/modules/pricing/price-group-actions", () => ({ assignPriceGroupCustomerAction: m.assign }));
import { PriceBookCustomers } from "./price-book-customers";

beforeEach(() => { vi.clearAllMocks(); m.assign.mockResolvedValue({ success: true, message: "Đã gán khách vào bảng giá." }); });
afterEach(cleanup);
const customers = [
  { id: "00000000-0000-4000-8000-000000000001", code: "KH089", name: "Lan Toản Đại Mỗ (ngõ 91/20)", tierCode: null, tierName: null },
  { id: "00000000-0000-4000-8000-000000000002", code: "KH024", name: "HƯNG TOAN", tierCode: "KH024", tierName: "HƯNG TOAN" },
  { id: "00000000-0000-4000-8000-000000000003", code: "KH009", name: "Anh Hòa 125", tierCode: "NHOM_LAN_TOAN", tierName: "Nhóm Lan Toản" },
];

it("nhóm chưa có khách thì nhắc gán; gõ không dấu tìm được khách và gán", async () => {
  render(<PriceBookCustomers code="NHOM_X" name="Nhóm X" customers={customers} canAssign />);
  expect(screen.getByText(/Chưa có khách nào dùng bảng giá này/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Thêm khách vào bảng giá này"), { target: { value: "toan" } });
  const matches = screen.getAllByRole("listitem");
  expect(matches).toHaveLength(2);
  expect(matches[1]).toHaveTextContent("đang dùng bảng giá “HƯNG TOAN”");
  expect(within(matches[1]).getByRole("button")).toHaveTextContent("Chuyển sang");
  fireEvent.click(screen.getByRole("button", { name: "Gán Lan Toản Đại Mỗ (ngõ 91/20) vào bảng giá" }));
  await waitFor(() => expect(m.refresh).toHaveBeenCalled());
  expect(m.assign).toHaveBeenCalledWith(expect.objectContaining({ customerId: customers[0].id, code: "NHOM_X", expectedCode: null }));
  expect(screen.getByRole("status")).toHaveTextContent("Đã gán khách vào bảng giá.");
});

it("khách trong nhóm có nút Bỏ ra; chưa rõ kết quả thì bấm lại cùng mã thao tác", async () => {
  m.assign.mockRejectedValueOnce(new Error("network"));
  render(<PriceBookCustomers code="NHOM_LAN_TOAN" name="Nhóm Lan Toản" customers={customers} canAssign />);
  const remove = screen.getByRole("button", { name: "Bỏ Anh Hòa 125 khỏi bảng giá" });
  fireEvent.click(remove);
  await screen.findByText(/Chưa rõ đã lưu được chưa/);
  fireEvent.click(remove);
  await waitFor(() => expect(m.assign).toHaveBeenCalledTimes(2));
  expect(m.assign.mock.calls[0][0]).toEqual(m.assign.mock.calls[1][0]);
  expect(m.assign.mock.calls[0][0]).toMatchObject({ code: null, expectedCode: "NHOM_LAN_TOAN" });
});

it("không có quyền thì chỉ xem", () => {
  render(<PriceBookCustomers code="NHOM_LAN_TOAN" name="Nhóm Lan Toản" customers={customers} canAssign={false} />);
  expect(screen.getByText("Anh Hòa 125")).toBeInTheDocument();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.queryByLabelText("Thêm khách vào bảng giá này")).toBeNull();
});
