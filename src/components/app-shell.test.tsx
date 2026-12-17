import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "./app-shell";

const location = vi.hoisted(() => ({ pathname: "/admin/orders/new" }));
vi.mock("next/navigation", () => ({ usePathname: () => location.pathname }));
// The bell loads its feed through a server action; it has its own tests.
vi.mock("@/components/notifications/notification-bell", () => ({ NotificationBell: ({ branchId }: { branchId: string }) => <button type="button" data-branch={branchId}>Thông báo</button> }));
vi.mock("@/modules/ai/ai-bubble", () => ({ AiBubble: () => <div data-testid="ai-bubble" /> }));
vi.mock("@/components/search/global-search", () => ({ GlobalSearch: () => <button type="button">Tìm chung</button> }));
vi.mock("@/components/messaging/chat-dock", () => ({ ChatDock: () => null, ContactsButton: () => null }));
vi.mock("@/lib/auth/actions", () => ({ selectBranchAction: vi.fn() }));

const ownerPermissions = ["dashboard.read", "quotation.read", "orders.read", "purchasing.read", "inventory.read", "delivery.read", "service.read", "workforce.read", "compensation.read", "finance.ar.read", "finance.payment.post", "finance.payment_notice.review", "finance.ap.read", "finance.expense.read", "customers.read", "suppliers.read", "catalog.read", "roles.manage", "customers.manage", "suppliers.manage", "catalog.manage", "pricing.read"];
const shell = (permissions: readonly string[] = ownerPermissions) => <AppShell surface="admin" permissions={permissions} actorName="Chủ QA" branchName="Chi nhánh QA"><p>Nội dung</p></AppShell>;

beforeEach(() => { location.pathname = "/admin/orders/new"; });
afterEach(cleanup);

const openDrawer = () => fireEvent.click(screen.getByRole("button", { name: "Mở menu" }));

describe("blue menu bar (D29)", () => {
  it("marks the current group as a tab and opens one drop-down at a time", () => {
    render(shell());
    const menu = screen.getByRole("navigation", { name: "Menu chính" });
    const sales = within(menu).getByRole("button", { name: "Bán hàng" });
    expect(sales).toHaveClass("current");
    expect(sales).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(sales);
    expect(sales).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Đơn bán" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(within(menu).getByRole("button", { name: "Tài chính" }));
    expect(sales).toHaveAttribute("aria-expanded", "false");
    expect(within(screen.getByRole("navigation", { name: "Menu chính" })).getByRole("link", { name: "Công nợ" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Đơn bán" })).not.toBeInTheDocument();
  });

  it("closes a drop-down with Escape and returns focus to its button, and on a click elsewhere", () => {
    render(shell());
    const sales = screen.getByRole("button", { name: "Bán hàng" });
    fireEvent.click(sales);
    fireEvent.keyDown(screen.getByRole("link", { name: "Khách hàng" }), { key: "Escape" });
    expect(sales).toHaveAttribute("aria-expanded", "false");
    expect(sales).toHaveFocus();
    fireEvent.click(sales);
    fireEvent.pointerDown(screen.getByText("Nội dung"));
    expect(sales).toHaveAttribute("aria-expanded", "false");
  });

  // V42 (Owner 17/12/2026): no "Tạo đơn" in the menu bar or the phone drawer; it lives on Hôm nay and at the top of Đơn bán.
  it("has no \u201cTạo đơn\u201d button in the menu, even for staff who may create orders", () => {
    render(shell([...ownerPermissions, "orders.create"]));
    expect(screen.queryByRole("link", { name: /Tạo đơn/ })).not.toBeInTheDocument();
  });

  // V42: one "Kho" item; the detailed "Tồn kho" is a tab of it, so it is not a menu item of its own.
  it("lists Kho once and no separate Tồn kho item", () => {
    const { container } = render(shell());
    const links = [...container.querySelectorAll("nav a")];
    expect(links.filter((link) => link.textContent?.trim() === "Kho").map((link) => link.getAttribute("href"))).toEqual(["/admin/kho"]);
    expect(links.some((link) => link.textContent?.trim() === "Tồn kho" || link.getAttribute("href") === "/admin/inventory")).toBe(false);
  });

  it("keeps appearance and sign-out in the user menu, with the branch", () => {
    render(shell());
    expect(screen.queryByRole("button", { name: "Đăng xuất" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Chủ QA/ }));
    expect(within(document.getElementById("user-menu-panel")!).getByRole("button", { name: "Giao diện" })).toBeInTheDocument();
    // D59: the phone drawer carries it too.
    expect(screen.getByRole("navigation", { name: "Menu chính" }).querySelector(".menu-drawer-foot button")).toHaveTextContent("Giao diện");
    expect(screen.getByRole("button", { name: "Đăng xuất" }).closest("form")).toHaveAttribute("method", "post");
    expect(screen.getAllByText("Chi nhánh QA").length).toBeGreaterThan(0);
  });

  it("opens the current business group in the drawer and collapses unrelated groups", () => {
    render(shell());
    openDrawer();
    expect(screen.getByRole("button", { name: "Bán hàng" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Tài chính" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Đơn bán" })).toHaveAttribute("aria-current", "page");
    expect(within(screen.getByRole("navigation", { name: "Menu chính" })).queryByRole("link", { name: "Công nợ" })).not.toBeInTheDocument();
  });

  it("keeps all existing destinations and exposes existing stock-count and purchase-document routes", () => {
    const { container } = render(shell());
    const hrefs = [...container.querySelectorAll("nav a")].map((link) => link.getAttribute("href"));
    // Giao diện gọn: the "Giao hàng" tab opens /admin/giao-hang; "Kho" opens /admin/kho; "Mua hàng" opens /admin/mua-hang.
    // V42: "Tồn kho" (/admin/inventory) is now a tab of Kho, so one destination fewer.
    expect(new Set(hrefs).size).toBe(26);
    expect(hrefs).toContain("/admin/kho");
    expect(hrefs).toContain("/admin/mua-hang");
    // FB12: Bảng lương under Nhân công.
    expect(hrefs).toContain("/admin/payroll");
    expect(hrefs).not.toContain("/admin/quotations");
    expect(hrefs).not.toContain("/admin/payment-notices");
    expect(hrefs).toContain("/admin/stock-counts");
    expect(hrefs).toContain("/admin/debts");
    expect(hrefs).toContain("/admin/invoices");
    expect(hrefs).toContain("/admin/access");
    expect(hrefs).toContain("/admin/settings");
    // D89: the update composer is under Cài đặt, not a menu item of its own.
    expect(hrefs).not.toContain("/admin/notifications/updates");
  });

  it("hides quotations even for actors who still hold quotation permissions (owner decision D1)", () => {
    render(shell());
    expect(screen.queryByRole("link", { name: "Báo giá" })).not.toBeInTheDocument();
  });

  it("does not render unauthorized links or empty groups", () => {
    const { container } = render(shell(["orders.read", "quotation.read", "customers.read"]));
    expect(screen.getByRole("button", { name: "Bán hàng" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tài chính" })).not.toBeInTheDocument();
    expect(container.querySelector('a[href="/admin/access"]')).toBeNull();
    expect(container.querySelector('a[href="/admin/payables"]')).toBeNull();
    expect(container.querySelector('a[href="/admin/settings"]')).toBeNull();
  });

  it.each([
    ["catalog.manage", "Vật tư", "/admin/products/manage"],
    ["customers.manage", "Khách hàng", "/admin/customers/manage"],
    ["pricing.read", "Giá bán", "/admin/products/pricing"],
  ])("preserves the independently authorized %s module", (permission, label, href) => {
    render(shell([permission]));
    expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", href);
    expect(screen.queryByRole("link", { name: "Cài đặt" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Quản lý danh mục" })).not.toBeInTheDocument();
  });

  it("no longer offers a supplier management page: suppliers are edited on the supplier list", () => {
    const { container } = render(shell(["suppliers.manage"]));
    expect(container.querySelector('a[href^="/admin/suppliers"]')).toBeNull();
  });

  it("D43: sales and accountant presets do not see the cash book, reports, deliveries or purchasing", () => {
    const hrefs = (permissions: string[]) => {
      const { container, unmount } = render(shell(permissions));
      const found = [...container.querySelectorAll("nav a")].map((link) => link.getAttribute("href"));
      unmount();
      return found;
    };
    const sales = hrefs(["catalog.read", "customers.read", "orders.read", "orders.create", "delivery.read", "inventory.read", "finance.ar.read"]);
    expect(sales).toContain("/admin/debts");
    for (const href of ["/admin/so-quy", "/admin/bao-cao"]) expect(sales).not.toContain(href);
    const accountant = hrefs(["catalog.read", "customers.read", "suppliers.read", "orders.read", "inventory.read", "finance.ar.read", "finance.ap.read",
      "finance.payment.post", "finance.expense.read", "finance.profit.read"]);
    for (const href of ["/admin/debts", "/admin/so-quy", "/admin/expenses"]) expect(accountant).toContain(href);
    for (const href of ["/admin/bao-cao", "/admin/deliveries", "/admin/dispatch", "/admin/routes", "/admin/purchase-orders", "/admin/suppliers"]) expect(accountant).not.toContain(href);
  });

  it("renders a single permitted destination without an extra expansion step", () => {
    location.pathname = "/admin/payables";
    render(shell(["finance.ap.read"]));
    openDrawer();
    expect(screen.getByRole("button", { name: "Tài chính" })).toBeInTheDocument();
    expect(within(screen.getByRole("navigation", { name: "Menu chính" })).getByRole("link", { name: "Công nợ" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Hóa đơn điện tử (tạm ngừng)" })).toHaveAttribute("href", "/admin/invoices");
    expect(screen.queryByRole("link", { name: "Sổ quỹ" })).not.toBeInTheDocument();
  });

  it("allows collapse and reopens the current group on a subsequent route", () => {
    const { rerender } = render(shell());
    openDrawer();
    fireEvent.click(screen.getByRole("button", { name: "Bán hàng" }));
    expect(screen.getByRole("button", { name: "Bán hàng" })).toHaveAttribute("aria-expanded", "false");
    location.pathname = "/admin/customers/manage";
    rerender(shell());
    expect(screen.getByRole("button", { name: "Bán hàng" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Khách hàng" })).toHaveAttribute("aria-current", "page");
  });

  it("D61: Giá mua sits in Mua hàng beside Nhà cung cấp and is the one active entry on its pages", () => {
    location.pathname = "/admin/suppliers/pricing/history";
    const { container } = render(shell(["purchasing.read", "purchasing.price.read"]));
    openDrawer();
    const group = screen.getByRole("button", { name: "Mua hàng" }).closest("li, div, section")!;
    expect(within(group as HTMLElement).getByRole("link", { name: "Giá mua" })).toHaveAttribute("href", "/admin/suppliers/pricing");
    expect(screen.getByRole("link", { name: "Giá mua" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Nhà cung cấp" })).not.toHaveAttribute("aria-current");
    expect(container.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    cleanup();
    location.pathname = "/admin/suppliers/abc";
    render(shell(["purchasing.read", "purchasing.price.manage"]));
    openDrawer();
    expect(screen.getByRole("link", { name: "Nhà cung cấp" })).toHaveAttribute("aria-current", "page");
    cleanup();
    render(shell(["purchasing.read"]));
    openDrawer();
    expect(screen.queryByRole("link", { name: "Giá mua" })).not.toBeInTheDocument();
  });

  it("keeps one finance entry active across its tabs (FB2 Đợt 6)", () => {
    location.pathname = "/admin/invoices/purchases/matching";
    const { container } = render(shell());
    openDrawer();
    expect(screen.getByRole("link", { name: "Hóa đơn điện tử (tạm ngừng)" })).toHaveAttribute("aria-current", "page");
    expect(container.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    cleanup();
    location.pathname = "/admin/receivables/abc";
    render(shell());
    openDrawer();
    expect(within(screen.getByRole("navigation", { name: "Menu chính" })).getByRole("link", { name: "Công nợ" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Báo chuyển khoản" })).not.toBeInTheDocument();
  });

  it("does not match a route with a similar but different path segment", () => {
    location.pathname = "/admin/orders-other";
    const { container } = render(shell());
    expect(container.querySelector('[aria-current="page"]')).toBeNull();
  });

  it("supports keyboard closing of the mobile drawer", () => {
    render(shell());
    const opener = screen.getByRole("button", { name: "Mở menu" });
    fireEvent.click(opener);
    expect(opener).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(screen.getByRole("navigation", { name: "Menu chính" }), { key: "Escape" });
    expect(opener).toHaveAttribute("aria-expanded", "false");
    expect(opener).toHaveFocus();
  });

  it.each(["Đóng menu", "Đóng điều hướng"])("restores focus after %s removes the inert workspace", (label) => {
    const { container } = render(shell());
    const opener = screen.getByRole("button", { name: "Mở menu" });
    fireEvent.click(opener);
    expect(container.querySelector(".workspace")).toHaveAttribute("inert");
    fireEvent.click(screen.getByRole("button", { name: label }));
    expect(container.querySelector(".workspace")).not.toHaveAttribute("inert");
    expect(opener).toHaveFocus();
  });

  it("keeps Vietnamese labels and the actor intact", () => {
    render(shell());
    const menu = screen.getByRole("navigation", { name: "Menu chính" });
    expect(within(menu).getByRole("button", { name: "Kho hàng" })).toBeInTheDocument();
    expect(within(menu).getByRole("button", { name: "Nhân công" })).toBeInTheDocument();
    expect(menu.textContent).not.toMatch(/\uFFFD|Ã[\u0080-\u00bf]|Â[\u0080-\u00bf]/u);
    expect(screen.getAllByText("Chủ QA").length).toBeGreaterThan(0);
  });
});

it("shows the notification bell in the office top bar of the active branch only", () => {
  const { unmount } = render(<AppShell surface="admin" permissions={ownerPermissions} actorName="Chủ QA" branchId="b1"><p>Nội dung</p></AppShell>);
  expect(screen.getByRole("button", { name: "Thông báo" })).toHaveAttribute("data-branch", "b1");
  unmount();
  render(<AppShell surface="work" permissions={[]} actorName="Thợ" branchId="b1"><p>Nội dung</p></AppShell>);
  expect(screen.queryByRole("button", { name: "Thông báo" })).not.toBeInTheDocument();
});

describe("brand and branch in the top bar", () => {
  it("shows the company logo when one is set, otherwise HX", () => {
    const { container, rerender } = render(shell());
    expect(container.querySelector(".brand-mark")).toHaveTextContent("HX");
    rerender(<AppShell surface="admin" permissions={ownerPermissions} actorName="Chủ QA" branchName="Chi nhánh QA" logoUrl="/api/company/logo?v=abc"><p>Nội dung</p></AppShell>);
    expect(container.querySelector("img.brand-logo")).toHaveAttribute("src", "/api/company/logo?v=abc");
    expect(container.querySelector(".brand-mark")).not.toHaveTextContent("HX");
  });

  it("keeps one branch as a plain label and lets someone with several branches switch from the bar", () => {
    const { rerender } = render(shell());
    expect(screen.queryByRole("button", { name: /Đổi chi nhánh/ })).not.toBeInTheDocument();
    rerender(<AppShell surface="admin" permissions={ownerPermissions} actorName="Chủ QA" branchName="Hiền Xa" branchId="b1"
      branches={[{ id: "b1", name: "Hiền Xa" }, { id: "b2", name: "Hiền Xa 2" }]}><p>Nội dung</p></AppShell>);
    const chip = screen.getByRole("button", { name: "Chi nhánh: Hiền Xa. Đổi chi nhánh" });
    fireEvent.click(chip);
    const panel = document.getElementById("branch-switch-panel")!;
    expect(within(panel).getByRole("button", { name: "Hiền Xa" })).toBeDisabled();
    expect(within(panel).getByRole("button", { name: "Hiền Xa 2" })).toBeEnabled();
  });
});


it("starts with a skip link to the page content (WCAG 2.4.1)", () => {
  render(<AppShell surface="admin" permissions={ownerPermissions} actorName="Chủ QA" branchId="b1"><p>Nội dung</p></AppShell>);
  const skip = screen.getByRole("link", { name: "Bỏ qua menu" });
  expect(skip).toHaveAttribute("href", "#main-content");
  expect(document.getElementById("main-content")).toHaveTextContent("Nội dung");
});

describe("thanh 5 thẻ dưới đáy (giao diện gọn)", () => {
  it("shows Hôm nay, Đơn, Giao hàng, Công nợ and Thêm, marking the current one", () => {
    location.pathname = "/admin/receivables";
    render(shell());
    const bar = screen.getByRole("navigation", { name: "Thanh việc chính" });
    expect(within(bar).getAllByRole("link").map((link) => link.textContent)).toEqual(["Hôm nay", "Đơn", "Giao hàng", "Công nợ"]);
    expect(within(bar).getByRole("link", { name: "Công nợ" })).toHaveAttribute("aria-current", "page");
    expect(within(bar).getByRole("link", { name: "Hôm nay" })).not.toHaveAttribute("aria-current");
    fireEvent.click(within(bar).getByRole("button", { name: "Thêm" }));
    expect(document.getElementById("app-menu")).toHaveClass("open");
  });

  it("opens the simple delivery screen and stays marked on the detailed dispatch pages", () => {
    location.pathname = "/admin/dispatch";
    render(shell());
    const tab = within(screen.getByRole("navigation", { name: "Thanh việc chính" })).getByRole("link", { name: "Giao hàng" });
    expect(tab).toHaveAttribute("href", "/admin/giao-hang");
    expect(tab).toHaveAttribute("aria-current", "page");
  });

  it("leaves out tabs the person may not open", () => {
    render(shell(["orders.read"]));
    const bar = screen.getByRole("navigation", { name: "Thanh việc chính" });
    expect(within(bar).getAllByRole("link").map((link) => link.textContent)).toEqual(["Đơn"]);
    expect(within(bar).getByRole("link", { name: "Đơn" })).toHaveAttribute("aria-current", "page");
  });

  it("is not shown in the worker portal", () => {
    render(<AppShell surface="work" actorName="Thợ"><p>Nội dung</p></AppShell>);
    expect(screen.queryByRole("navigation", { name: "Thanh việc chính" })).not.toBeInTheDocument();
  });
});

describe("one way into the AI assistant (Owner 17/12/2026)", () => {
  it("keeps the AI button in the top bar, which opens the assistant's chat window", () => {
    const opened = vi.fn();
    window.addEventListener("hx:open-ai", opened);
    render(shell([...ownerPermissions, "ai.use"]));
    const button = screen.getByRole("button", { name: "Mở trợ lý AI" });
    expect(button.closest(".utility-bar")).not.toBeNull();
    expect(screen.getAllByRole("button", { name: "Mở trợ lý AI" })).toHaveLength(1);
    fireEvent.click(button);
    expect(opened).toHaveBeenCalledTimes(1);
    window.removeEventListener("hx:open-ai", opened);
  });
});
