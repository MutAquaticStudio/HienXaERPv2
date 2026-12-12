import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  fieldSplitDeliveryAction: vi.fn(),
  fieldSplitDeliveryLinesAction: vi.fn(async () => ({ ok: true, numbers: ["DL-1", "DL-2", "DL-3"] })),
}));
vi.mock("@/modules/portal/field-dispatch-actions", () => actions);
import { FieldSplitPanel } from "./field-split-panel";

afterEach(() => { cleanup(); vi.clearAllMocks(); });
const lines = [
  { id: "a0000000-0000-4000-8000-000000000001", material_name: "Xi măng", quantity: "2", unit: "tấn" },
  { id: "a0000000-0000-4000-8000-000000000002", material_name: "Gạch đặc", quantity: "1000", unit: "viên" },
  { id: "a0000000-0000-4000-8000-000000000003", material_name: "Cát đen", quantity: "3", unit: "xe" },
];
const field = (name: string, trip: number) => screen.getByRole("textbox", { name: new RegExp(`^${name} cho Chuyến ${trip}`) });

it("types the trip count freely: clearing then typing 3 gives 3, not 20", () => {
  render(<FieldSplitPanel deliveryId="d1" version={1} lines={lines} disabled={false} onDone={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Tách chuyến" }));
  const count = screen.getByLabelText("Số chuyến (2–20)");
  fireEvent.change(count, { target: { value: "" } });
  fireEvent.change(count, { target: { value: "3" } });
  expect(count).toHaveValue("3");
  expect(screen.getByRole("button", { name: "Tách thành 3 phiếu" })).toBeInTheDocument();
  fireEvent.change(count, { target: { value: "4" } });
  expect(screen.getByRole("button", { name: "Tách thành 4 phiếu" })).toBeInTheDocument();
});

it("lets the lead write what each trip carries, trip 1 keeps the rest", async () => {
  const onDone = vi.fn();
  render(<FieldSplitPanel deliveryId="d1" version={7} lines={lines} disabled={false} onDone={onDone} />);
  fireEvent.click(screen.getByRole("button", { name: "Tách chuyến" }));
  fireEvent.click(screen.getByRole("button", { name: "Thêm một chuyến" }));
  // Chuyến 2: 1 tấn xi + 500 viên gạch; Chuyến 3: 2 xe cát + 500 viên gạch; Chuyến 1 còn 1 tấn xi + 1 xe cát.
  fireEvent.change(field("Xi măng", 2), { target: { value: "1" } });
  fireEvent.change(field("Gạch đặc", 2), { target: { value: "500" } });
  fireEvent.change(field("Cát đen", 3), { target: { value: "2" } });
  fireEvent.change(field("Gạch đặc", 3), { target: { value: "500" } });
  const first = screen.getByText("Chuyến 1 · phần còn lại").closest("fieldset")!;
  expect(first).toHaveTextContent("Xi măng1 tấn");
  expect(first).toHaveTextContent("Gạch đặc0 viên");
  expect(first).toHaveTextContent("Cát đen1 xe");
  fireEvent.click(screen.getByRole("button", { name: "Tách thành 3 phiếu" }));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(actions.fieldSplitDeliveryLinesAction).toHaveBeenCalledWith(expect.objectContaining({ deliveryId: "d1", version: 7, takes: [
    [{ delivery_line_id: lines[0].id, quantity: "1" }, { delivery_line_id: lines[1].id, quantity: "500" }],
    [{ delivery_line_id: lines[1].id, quantity: "500" }, { delivery_line_id: lines[2].id, quantity: "2" }],
  ] }));
});

it("refuses a trip with nothing and more than the delivery holds", () => {
  render(<FieldSplitPanel deliveryId="d1" version={1} lines={lines} disabled={false} onDone={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Tách chuyến" }));
  fireEvent.click(screen.getByRole("button", { name: "Tách thành 2 phiếu" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Chuyến 2 chưa có hàng");
  fireEvent.change(field("Cát đen", 2), { target: { value: "4" } });
  fireEvent.click(screen.getByRole("button", { name: "Tách thành 2 phiếu" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Cát đen: chia quá số lượng");
  expect(actions.fieldSplitDeliveryLinesAction).not.toHaveBeenCalled();
});

it("'Chia đều' fills every trip; decimals with a comma are accepted", async () => {
  render(<FieldSplitPanel deliveryId="d1" version={1} lines={lines} disabled={false} onDone={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Tách chuyến" }));
  fireEvent.click(screen.getByRole("button", { name: "Chia đều 2 chuyến" }));
  expect(field("Gạch đặc", 2)).toHaveValue("500");
  fireEvent.change(field("Cát đen", 2), { target: { value: "1,5" } });
  fireEvent.click(screen.getByRole("button", { name: "Tách thành 2 phiếu" }));
  await waitFor(() => expect(actions.fieldSplitDeliveryLinesAction).toHaveBeenCalled());
  expect((actions.fieldSplitDeliveryLinesAction.mock.calls as unknown as [{ takes: unknown[][] }][])[0][0].takes[0]).toContainEqual({ delivery_line_id: lines[2].id, quantity: "1.5" });
});
