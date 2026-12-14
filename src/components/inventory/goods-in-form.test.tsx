import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ push: vi.fn(), receive: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: m.push }) }));
vi.mock("@/modules/inventory/goods-in-actions", () => ({ receiveGoodsAction: m.receive }));

import { GoodsInForm } from "./goods-in-form";

const materials = [
  { id: "sand", code: "CAT", name: "Cát đen", symbol: "m3", onHand: "0" },
  { id: "cement", code: "XM", name: "Xi măng", symbol: "bao", onHand: "40" },
];
const warehouses = [{ id: "w1", name: "Kho chính" }];

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); m.receive.mockResolvedValue({ status: "SUCCESS", message: "ok" }); });

it("asks a price for goods out of stock, then adds them and goes back to the warehouse", async () => {
  render(<GoodsInForm materials={materials} warehouses={warehouses} />);
  fireEvent.change(screen.getByLabelText("Hàng"), { target: { value: "sand" } });
  expect(screen.getByText("Trong kho đang có 0 m3")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Số lượng về (m3)"), { target: { value: "5" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu — cộng vào kho" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Cát đen đang hết trong kho: gõ giá nhập mỗi m3");
  expect(m.receive).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Giá nhập mỗi m3 (đ)"), { target: { value: "300.000" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu — cộng vào kho" }));
  await waitFor(() => expect(m.push).toHaveBeenCalledWith("/admin/kho?notice=goods-in"));
  expect(m.receive).toHaveBeenCalledWith(expect.objectContaining({ warehouseId: "w1", note: "", lines: [{ materialId: "sand", quantity: "5", unitCost: "300000" }] }));
});

it("keeps the same command for a retry after an unclear result", async () => {
  m.receive.mockResolvedValueOnce({ status: "UNKNOWN", message: "Chưa xác định được kết quả." });
  render(<GoodsInForm materials={materials} warehouses={warehouses} />);
  fireEvent.change(screen.getByLabelText("Hàng"), { target: { value: "cement" } });
  fireEvent.change(screen.getByLabelText("Số lượng về (bao)"), { target: { value: "100" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu — cộng vào kho" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Chưa xác định được kết quả.");
  fireEvent.click(screen.getByRole("button", { name: "Lưu — cộng vào kho" }));
  await waitFor(() => expect(m.push).toHaveBeenCalled());
  const [first, second] = m.receive.mock.calls.map((call) => call[0]);
  expect(second.operationId).toBe(first.operationId);
  expect(second.cutoffAt).toBe(first.cutoffAt);
  expect(first.lines).toEqual([{ materialId: "cement", quantity: "100", unitCost: null }]);
});
