import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ dock: vi.fn(), chat: vi.fn(), send: vi.fn(), path: "/admin/orders", wide: true }));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.path }));
vi.mock("@/modules/messaging/dock-actions", () => ({ loadDockAction: mocks.dock, loadChatAction: mocks.chat, sendChatAction: mocks.send }));
vi.mock("@/modules/ai/agent/actions", () => ({ listAiActionsAction: vi.fn(async () => []), confirmAiActionAction: vi.fn(), dismissAiActionAction: vi.fn() }));
vi.mock("@/modules/ai/actions", () => ({ loadAiChatAction: vi.fn(async () => []), askAiAction: vi.fn(), newAiChatAction: vi.fn(), listAiProposalsAction: vi.fn(async () => ({ proposals: [], canDecide: false })) }));
vi.mock("@/modules/messaging/actions", () => ({ sendMessageAction: vi.fn(), sendDirectMessageAction: vi.fn() }));
vi.mock("./messaging-controls", async (original) => ({ ...(await original<typeof import("./messaging-controls")>()), useMessageInserts: () => undefined }));

import { ChatDock, ContactsButton } from "./chat-dock";

const lan = { auth_user_id: "a1b2c3d4-0000-4000-8000-000000000001", contact_kind: "EMPLOYEE", display_name: "Chị Lan", subtitle: "Kế toán", customer_id: null,
  conversation_id: null, last_message_preview: null, last_message_at: null, unread_count: 1 };
const minh = { ...lan, auth_user_id: "a1b2c3d4-0000-4000-8000-000000000002", display_name: "Anh Minh", unread_count: 0 };

beforeEach(() => {
  vi.clearAllMocks(); mocks.path = "/admin/orders"; mocks.wide = true;
  Object.defineProperty(window, "innerWidth", { value: 1920, configurable: true });
  window.matchMedia = vi.fn(() => ({ matches: mocks.wide, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as never;
  mocks.dock.mockResolvedValue({ contacts: [lan, minh], canAi: true, customers: {} });
  window.localStorage.removeItem("hx_contacts_open");
  mocks.chat.mockResolvedValue({ conversationId: null, messages: [], me: "me" });
});
afterEach(cleanup);

// Owner 17/12/2026: closed by default; the top bar's "Danh bạ" button opens it over the page and the choice is remembered.
const renderDock = () => render(<><ContactsButton /><ChatDock surface="admin" /></>);
const openDock = async () => { fireEvent.click(await screen.findByRole("button", { name: /^Danh bạ/ })); return screen.findByRole("complementary", { name: "Danh bạ" }); };

it("starts closed with a Danh bạ button that shows unread messages, opens over the page and closes with X, outside or Escape", async () => {
  renderDock();
  const button = await screen.findByRole("button", { name: "Danh bạ, 1 tin chưa đọc" });
  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  fireEvent.click(button);
  const dock = await screen.findByRole("complementary", { name: "Danh bạ" });
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(window.localStorage.getItem("hx_contacts_open")).toBe("1");
  fireEvent.click(within(dock).getByRole("button", { name: "Đóng danh bạ" }));
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  expect(window.localStorage.getItem("hx_contacts_open")).toBe("0");
  fireEvent.click(button);
  fireEvent.click(document.querySelector(".chat-dock-backdrop")!);
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  fireEvent.click(button);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
});

it("remembers an open bar for next time", async () => {
  window.localStorage.setItem("hx_contacts_open", "1");
  renderDock();
  expect(await screen.findByRole("complementary", { name: "Danh bạ" })).toBeInTheDocument();
});

it("lists full names with the search box on top, filtering by name or phone", async () => {
  const khach = (id: string, name: string, customer: string) => ({ ...lan, auth_user_id: `a1b2c3d4-0000-4000-8000-0000000001${id}`, contact_kind: "CUSTOMER", display_name: name,
    subtitle: "Khách hàng · chủ tài khoản", customer_id: customer, unread_count: 0 });
  mocks.dock.mockResolvedValue({ canAi: false, contacts: [lan, khach("1", "Công ty TNHH Xây dựng Phú Mỹ", "c1"), khach("2", "Chú Nên", "c2"), khach("3", "Anh Hải", "c3")],
    customers: {
      c1: { phone: "0912 345 678", site: "Nhà xưởng KCN", lastOrderAt: "2026-12-01T00:00:00Z", owes: false },
      c2: { phone: null, site: "Nhà chú Nên", lastOrderAt: "2026-12-15T00:00:00Z", owes: true },
      c3: { phone: null, site: null, lastOrderAt: "2026-12-10T00:00:00Z", owes: false },
    } });
  renderDock();
  const dock = await openDock();
  await within(dock).findByText("Công ty TNHH Xây dựng Phú Mỹ");
  expect([...dock.children].findIndex((child) => child.tagName === "INPUT")).toBeLessThan([...dock.children].findIndex((child) => child.classList.contains("chat-dock-list")));
  expect(within(within(dock).getByRole("group", { name: "Đang nợ" })).getByText("Chú Nên")).toBeInTheDocument();
  expect(within(dock).getByText("Nhà chú Nên")).toBeInTheDocument();
  const others = within(dock).getByRole("group", { name: "Khách khác" });
  expect(within(others).getAllByRole("button").map((row) => row.querySelector("strong")?.textContent)).toEqual(["Anh Hải", "Công ty TNHH Xây dựng Phú Mỹ"]);
  expect(within(others).getByText("0912 345 678")).toBeInTheDocument();
  expect(within(dock).getByRole("group", { name: "Nhân viên" })).toHaveTextContent("Chị Lan");
  fireEvent.change(within(dock).getByPlaceholderText("Tìm tên hoặc số điện thoại…"), { target: { value: "345678" } });
  expect(within(dock).getByText("Công ty TNHH Xây dựng Phú Mỹ")).toBeInTheDocument();
  expect(within(dock).queryByText("Chú Nên")).not.toBeInTheDocument();
  fireEvent.change(within(dock).getByPlaceholderText("Tìm tên hoặc số điện thoại…"), { target: { value: "chu nen" } });
  expect(within(dock).getByText("Chú Nên")).toBeInTheDocument();
  expect(within(dock).queryByText("Chị Lan")).not.toBeInTheDocument();
});

it("opens a small chat window and sends the first message to the contact", async () => {
  mocks.send.mockResolvedValue({ ok: true, conversationId: "c1" });
  renderDock();
  fireEvent.click(within(await openDock()).getByRole("button", { name: /Chị Lan/ }));
  const window = await screen.findByRole("region", { name: "Chat với Chị Lan" });
  await within(window).findByText("Gửi tin nhắn đầu tiên cho Chị Lan.");
  fireEvent.change(within(window).getByLabelText("Nội dung tin nhắn"), { target: { value: "Chào chị" } });
  await act(async () => { fireEvent.click(within(window).getByRole("button", { name: "Gửi" })); });
  await waitFor(() => expect(mocks.send).toHaveBeenCalledWith("admin", { conversationId: null, contactId: lan.auth_user_id, contactCustomerId: null }, "Chào chị", expect.any(String)));
});

it("stays out of the Tin nhắn page and of narrow screens", async () => {
  mocks.path = "/admin/messages";
  const { container, unmount } = render(<ChatDock surface="admin" />);
  expect(container).toBeEmptyDOMElement();
  unmount();
  mocks.path = "/admin"; mocks.wide = false;
  expect(render(<ChatDock surface="admin" />).container).toBeEmptyDOMElement();
  expect(mocks.dock).not.toHaveBeenCalled();
  const slot = render(<ContactsButton />);
  expect(slot.queryByRole("button")).toBeNull();
  expect(slot.container.querySelector(".contacts-slot")).toHaveAttribute("aria-hidden", "true");
});

it("keeps many chats open: up to three windows, the others as chat heads", async () => {
  Object.defineProperty(window, "innerWidth", { value: 1920, configurable: true });
  const people = ["Chị Lan", "Anh Minh", "Cô Hoa", "Chú Ba"].map((name, index) => ({ ...lan, auth_user_id: `a1b2c3d4-0000-4000-8000-00000000001${index}`, display_name: name, unread_count: 0 }));
  mocks.dock.mockResolvedValue({ contacts: people, canAi: true, customers: {} });
  renderDock();
  const dock = await openDock();
  for (const name of ["Chị Lan", "Anh Minh", "Cô Hoa", "Chú Ba"]) fireEvent.click(await within(dock).findByRole("button", { name: new RegExp(`^${name.split(" ")[0]}.*${name.split(" ")[1]}`) }));
  expect(screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"))).toEqual(["Chat với Anh Minh", "Chat với Cô Hoa", "Chat với Chú Ba"]);
  const heads = screen.getByRole("list", { name: "Cuộc trò chuyện đang mở" });
  expect(within(heads).getByRole("button", { name: "Mở chat với Chị Lan" })).toBeInTheDocument();
  // Minimizing turns a window into a head; opening a head brings it back.
  fireEvent.click(within(screen.getByRole("region", { name: "Chat với Chú Ba" })).getByRole("button", { name: "Thu nhỏ" }));
  expect(screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"))).toEqual(["Chat với Chị Lan", "Chat với Anh Minh", "Chat với Cô Hoa"]);
  fireEvent.click(within(heads).getByRole("button", { name: "Mở chat với Chú Ba" }));
  expect(screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"))).toEqual(["Chat với Anh Minh", "Chat với Cô Hoa", "Chat với Chú Ba"]);
  fireEvent.click(within(screen.getByRole("list", { name: "Cuộc trò chuyện đang mở" })).getByRole("button", { name: "Đóng chat với Chị Lan" }));
  expect(screen.queryByRole("list", { name: "Cuộc trò chuyện đang mở" })).not.toBeInTheDocument();
});
