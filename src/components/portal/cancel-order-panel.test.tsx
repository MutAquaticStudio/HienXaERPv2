import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/modules/portal/order-actions", () => ({ cancelPortalOrderAction: vi.fn() }));
import { CancelOrderPanel } from "./cancel-order-panel";

const props = { orderId: "11111111-1111-4111-8111-111111111111", orderNumber: "DH-0007", operationId: "22222222-2222-4222-8222-222222222222" };
afterEach(cleanup);

it("opens a short confirm from one clear button and can be closed again", () => {
  render(<CancelOrderPanel {...props} approved />);
  expect(screen.getByText("Đặt nhầm? Hủy được cho tới khi xe lên hàng.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Hủy đơn" }));
  expect(screen.getByRole("heading", { name: "Hủy đơn DH-0007?" })).toBeTruthy();
  expect(screen.getByText(/Xe chưa lên hàng nên vẫn hủy được/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Hủy đơn này" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Không hủy" }));
  expect(screen.queryByRole("button", { name: "Hủy đơn này" })).toBeNull();
});

it("sends the quick reason when one is picked, nothing when skipped", () => {
  const { container } = render(<CancelOrderPanel {...props} approved={false} />);
  fireEvent.click(screen.getByRole("button", { name: "Hủy đơn" }));
  expect(screen.getByText(/Đơn đang chờ cửa hàng duyệt/)).toBeTruthy();
  const reason = () => (container.querySelector('input[name="reason"]') as HTMLInputElement).value;
  expect(reason()).toBe("");
  fireEvent.click(screen.getByRole("button", { name: "Đổi ý" }));
  expect(reason()).toBe("Đổi ý");
  expect(screen.getByRole("button", { name: "Đổi ý" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Đặt nhầm" }));
  expect(reason()).toBe("Đặt nhầm");
  fireEvent.click(screen.getByRole("button", { name: "Đặt nhầm" }));
  expect(reason()).toBe("");
  expect((container.querySelector('input[name="orderId"]') as HTMLInputElement).value).toBe(props.orderId);
  expect((container.querySelector('input[name="operationId"]') as HTMLInputElement).value).toBe(props.operationId);
});
