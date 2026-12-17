import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { AiBubble } from "./ai-bubble";
import { OPEN_AI_EVENT } from "./events";

const nav = vi.hoisted(() => ({ pathname: "/admin/orders/new", push: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname, useRouter: () => ({ push: nav.push }) }));
vi.mock("@/modules/ai/actions", () => ({ loadAiChatAction: vi.fn(async () => []) }));
vi.mock("@/modules/ai/chat", () => ({ AiChat: () => <p>Khung chat</p> }));

beforeEach(() => { nav.pathname = "/admin/orders/new"; nav.push.mockClear(); });
afterEach(cleanup);

const openFromTopBar = () => act(() => { window.dispatchEvent(new Event(OPEN_AI_EVENT)); });

it("shows no floating button: nothing is on the page until the top bar button asks for the assistant", async () => {
  const { container } = render(<AiBubble />);
  expect(container).toBeEmptyDOMElement();
  expect(screen.queryByRole("button", { name: "Mở trợ lý AI" })).not.toBeInTheDocument();
  openFromTopBar();
  expect(await screen.findByText("Khung chat")).toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: "Trợ lý AI" })).toBeInTheDocument();
});

it("closes with its close button and with Escape, leaving nothing behind", async () => {
  const { container } = render(<AiBubble />);
  openFromTopBar();
  await screen.findByText("Khung chat");
  fireEvent.click(screen.getByRole("button", { name: "Đóng trợ lý AI" }));
  expect(container).toBeEmptyDOMElement();
  openFromTopBar();
  await screen.findByText("Khung chat");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(container).toBeEmptyDOMElement();
});

it("on Tin nhắn, opens the assistant's conversation there instead", () => {
  nav.pathname = "/admin/messages";
  const { container } = render(<AiBubble />);
  openFromTopBar();
  expect(nav.push).toHaveBeenCalledWith("/admin/messages?ai=1");
  expect(container).toBeEmptyDOMElement();
});
