import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ save: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: m.push }) }));
vi.mock("@/modules/pricing/price-group-actions", () => ({ savePriceGroupAction: m.save }));
import { NewPriceBook, priceGroupCode } from "./new-price-book";

beforeEach(() => { vi.clearAllMocks(); m.save.mockResolvedValue({ success: true, message: "ok" }); });
afterEach(cleanup);

it("mã nhóm tự sinh từ tên, không trùng mã đã có", () => {
  expect(priceGroupCode("Anh Hòa 125", [])).toBe("ANH_HOA_125");
  expect(priceGroupCode("Đội  thợ — Đông Anh", [])).toBe("DOI_THO_DONG_ANH");
  expect(priceGroupCode("Anh Hòa 125", ["ANH_HOA_125", "ANH_HOA_125_2"])).toBe("ANH_HOA_125_3");
  expect(priceGroupCode("A", [])).toBe("NHOM_A");
  expect(priceGroupCode("!!!", [])).toBe("NHOM");
  expect(priceGroupCode("x".repeat(80), []).length).toBeLessThanOrEqual(40);
});

it("gõ tên → tạo nhóm → mở bảng giá của nhóm", async () => {
  render(<NewPriceBook takenCodes={["ANH_HOA_125"]} takenNames={["Anh Hòa 125"]} />);
  fireEvent.click(screen.getByRole("button", { name: "+ Tạo bảng giá mới" }));
  const dialog = screen.getByRole("dialog", { name: "Tạo bảng giá mới" });
  fireEvent.change(within(dialog).getByLabelText("Tên bảng giá *"), { target: { value: "anh hòa 125" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Tạo và nhập giá" }));
  expect(within(dialog).getByRole("status")).toHaveTextContent("Đã có bảng giá “anh hòa 125”");
  expect(m.save).not.toHaveBeenCalled();
  fireEvent.change(within(dialog).getByLabelText("Tên bảng giá *"), { target: { value: "  Chị Lan   ngõ 39 " } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Tạo và nhập giá" }));
  await waitFor(() => expect(m.push).toHaveBeenCalledWith("/admin/products/pricing?book=CHI_LAN_NGO_39"));
  expect(m.save).toHaveBeenCalledWith(expect.objectContaining({ code: "CHI_LAN_NGO_39", name: "Chị Lan ngõ 39", active: true }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("chưa rõ kết quả thì tạo lại đúng thao tác cũ", async () => {
  m.save.mockRejectedValueOnce(new Error("network"));
  render(<NewPriceBook takenCodes={[]} takenNames={[]} />);
  fireEvent.click(screen.getByRole("button", { name: "+ Tạo bảng giá mới" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Tên bảng giá *"), { target: { value: "Anh Tú" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Tạo và nhập giá" }));
  const retry = await within(dialog).findByRole("button", { name: "Tạo lại" });
  fireEvent.click(retry);
  await waitFor(() => expect(m.push).toHaveBeenCalledWith("/admin/products/pricing?book=ANH_TU"));
  expect(m.save.mock.calls[0][0]).toEqual(m.save.mock.calls[1][0]);
});
