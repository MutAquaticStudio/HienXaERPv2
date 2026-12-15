import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/core/command-outcome-actions", () => ({
  getCommandDraftAction: vi.fn(async () => null),
  lookupCommandOutcomeAction: vi.fn(async () => ({ status: "UNKNOWN", message: "" })),
  saveCommandDraftAction: vi.fn(async () => ({ status: "SUCCESS", resultId: "draft", message: "" })),
}));

import { ReceiveAllForm } from "./receive-all-form";

afterEach(() => { cleanup(); localStorage.clear(); });

const lines = [
  { id: "11111111-1111-4111-8111-111111111111", name: "Xi măng Hà Tiên", unit: "bao", remaining: "50" },
  { id: "22222222-2222-4222-8222-222222222222", name: "Thép phi 10", unit: "cây", remaining: "2.5" },
];

it("Hàng về đủ sends every open line with what is still due in one tap", async () => {
  const action = vi.fn(async () => ({ status: "SUCCESS" as const, resultId: "r1", message: "Đã ghi nhận hàng nhập và công nợ đúng nguồn." }));
  render(<ReceiveAllForm toWarehouse purchaseOrderId="33333333-3333-4333-8333-333333333333" lines={lines} scope="u:b:po:du"
    operationId="44444444-4444-4444-8444-444444444444" receivedAt="2026-12-15T03:00:00.000Z" action={action} />);
  expect(screen.getByRole("heading", { name: "Hàng về đủ chưa?" })).toBeInTheDocument();
  expect(screen.getByText("50 bao")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Về thiếu? Nhập từng dòng" })).toHaveAttribute("href", "#nhan-hang");
  const button = screen.getByRole("button", { name: "Hàng về đủ" });
  await waitFor(() => expect(button.closest("fieldset")).not.toBeDisabled());
  fireEvent.click(button);
  await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  const sent = (action.mock.calls[0] as unknown as [FormData])[0];
  expect(sent.get("purchaseOrderId")).toBe("33333333-3333-4333-8333-333333333333");
  expect(sent.get("receivedAt")).toBe("2026-12-15T03:00:00.000Z");
  expect(sent.getAll("purchaseOrderLineId")).toEqual(lines.map((line) => line.id));
  expect(sent.getAll("quantity")).toEqual(["50", "2.5"]);
  expect(await screen.findByText(/Đã ghi nhận hàng nhập/)).toBeInTheDocument();
});

it("a supplier-direct order says NCC đã giao đủ and sends no receive time", async () => {
  const action = vi.fn(async () => ({ status: "SUCCESS" as const, resultId: "f1", message: "Đã xác minh." }));
  render(<ReceiveAllForm toWarehouse={false} purchaseOrderId="33333333-3333-4333-8333-333333333333" lines={lines.slice(0, 1)} scope="u:b:po:du"
    operationId="44444444-4444-4444-8444-444444444444" receivedAt="2026-12-15T03:00:00.000Z" action={action} />);
  const button = screen.getByRole("button", { name: "NCC đã giao đủ" });
  await waitFor(() => expect(button.closest("fieldset")).not.toBeDisabled());
  fireEvent.click(button);
  await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  const sent = (action.mock.calls[0] as unknown as [FormData])[0];
  expect(sent.get("receivedAt")).toBeNull();
  expect(sent.getAll("quantity")).toEqual(["50"]);
});

it("shows nothing when every line is already in", () => {
  const { container } = render(<ReceiveAllForm toWarehouse purchaseOrderId="p" lines={[]} scope="s" operationId="o" receivedAt="" action={vi.fn()} />);
  expect(container).toBeEmptyDOMElement();
});
