import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ snapshot: vi.fn(), requests: vi.fn(), report: vi.fn() }));
vi.mock("@/modules/portal/actions", () => ({ getCustomerPortalSnapshot: m.snapshot, loadOrderedReport: m.report, requestQuotationChangeAction: vi.fn() }));
vi.mock("@/modules/portal/service-actions", () => ({ getCustomerServiceRequests: m.requests }));

import Page from "./page";
import { businessDay, shiftBusinessDay } from "@/lib/core/business-time";
import { orderedReport } from "@/test/ordered-report-fixture";

const customerId = "11111111-1111-4111-8111-111111111111";
const yesterday = () => shiftBusinessDay(businessDay(), -1);
const open = async () => render(await Page({ searchParams: Promise.resolve({}) }));
beforeEach(() => {
  vi.clearAllMocks();
  m.snapshot.mockResolvedValue({ customer: { id: customerId, code: "KH1", display_name: "Anh Minh" }, membership_role: "OWNER", can_view_debt: false, debt: null, quotation: null, orders: [], payment_notices: [] });
  m.requests.mockResolvedValue({ customer_id: customerId, membership_role: "OWNER", requests: [] });
  m.report.mockImplementation(async () => ({ status: "ok", report: orderedReport({ from: yesterday(), to: yesterday() }) }));
});
afterEach(cleanup);

it("tells what was ordered yesterday, with a link to the report of that day (D98)", async () => {
  await open();
  expect(m.report).toHaveBeenCalledWith({ customerId, from: yesterday(), to: yesterday() });
  const row = screen.getByRole("link", { name: /Hôm qua anh\/chị đặt 3 món/ });
  expect(row).toHaveAttribute("href", `/customer/reports/ordered?from=${yesterday()}&to=${yesterday()}`);
  expect(row).toHaveTextContent("Cát đen 2 xe · Gạch đặc 1.000 viên · và 1 món khác · Tổng 5.260.000 ₫");
  expect(row).toHaveTextContent("Xem báo cáo");
});

it("leaves the total out for a receiver", async () => {
  m.report.mockImplementation(async () => ({ status: "ok", report: orderedReport({ money: false }) }));
  await open();
  const row = screen.getByRole("link", { name: /Hôm qua anh\/chị đặt 3 món/ });
  expect(row.textContent).not.toMatch(/Tổng|₫/);
});

it("shows no row when yesterday has no order that counts", async () => {
  m.report.mockImplementation(async () => ({ status: "ok", report: { ...orderedReport(), order_count: 0, goods: [], material_kinds: 0 } }));
  await open();
  expect(screen.queryByText(/Hôm qua anh\/chị đặt/)).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Anh Minh" })).toBeInTheDocument();
});

it.each([
  ["refuses", () => m.report.mockResolvedValue({ status: "forbidden" })],
  ["fails", () => m.report.mockResolvedValue({ status: "error" })],
  ["throws", () => m.report.mockRejectedValue(new Error("network"))],
])("never breaks the home page when the report %s: the row is simply left out", async (_name, arrange) => {
  arrange();
  await open();
  expect(screen.queryByText(/Hôm qua anh\/chị đặt/)).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Anh Minh" })).toBeInTheDocument();
});

const order = (id: string, at: string, lines: { material_name: string; quantity: string; uom_symbol: string }[], state = "CONFIRMED") => ({
  id, number: `DH-${id}`, state, channel: "CUSTOMER_PORTAL", site_name: "Nhà phố Phước Thắng", ordered_at: at, deliveries: [],
  lines: lines.map((line, index) => ({ id: `${id}-${index}`, ...line })),
});

it("puts the last order first with one big Đặt lại như lần trước, and the other ways to order below (cổng khách gọn)", async () => {
  m.snapshot.mockResolvedValue({ customer: { id: customerId, code: "KH1", display_name: "Anh Minh" }, membership_role: "OWNER", can_view_debt: false, debt: null,
    quotation: null, payment_notices: [], orders: [
      order("a1", "2026-12-12T03:00:00Z", [{ material_name: "Cát vàng", quantity: "2", uom_symbol: "khối" }, { material_name: "Xi măng", quantity: "20", uom_symbol: "bao" },
        { material_name: "Gạch ống", quantity: "1000", uom_symbol: "viên" }]),
      order("a0", "2026-12-01T03:00:00Z", [{ material_name: "Đá 1x2", quantity: "3", uom_symbol: "khối" }]),
    ] });
  await open();
  const hero = screen.getByRole("region", { name: "Đặt hàng" });
  expect(hero).toHaveTextContent("Lần trước anh/chị đặt (12/12)");
  expect(hero).toHaveTextContent("2 khối Cát vàng · 20 bao Xi măng · và 1 món khác");
  expect(screen.getByRole("link", { name: "Đặt lại như lần trước" })).toHaveAttribute("href", "/customer/orders/new?from=a1");
  expect(screen.getByRole("link", { name: "Đặt hàng khác" })).toHaveAttribute("href", "/customer/orders/new");
  expect(screen.getByRole("link", { name: "Đặt dịch vụ" })).toHaveAttribute("href", "/customer/services/new");
  // The earlier order is still one tap away, below.
  expect(screen.getByRole("heading", { name: "Đặt lại đơn khác" })).toBeInTheDocument();
});

it("names the goods of an order that comes without its lines, from the report of the last three months (cổng khách dễ hiểu)", async () => {
  // The snapshot of the live database lists orders without their goods: an order number tells a customer nothing.
  const bare = (id: string, at: string) => { const { lines: _lines, ...rest } = order(id, at, []); return rest; };
  m.snapshot.mockResolvedValue({ customer: { id: customerId, code: "KH1", display_name: "Anh Minh" }, membership_role: "OWNER", can_view_debt: false, debt: null,
    quotation: null, payment_notices: [], orders: [bare("o2", "2026-11-16T03:00:00Z"), bare("o1", "2026-11-16T02:00:00Z"), bare("zz", "2026-07-01T02:00:00Z")] });
  await open();
  expect(m.report).toHaveBeenCalledWith({ customerId, from: shiftBusinessDay(businessDay(), -91), to: businessDay() });
  expect(screen.getByRole("region", { name: "Đặt hàng" })).toHaveTextContent("600 viên Gạch đặc");
  const recent = screen.getByRole("region", { name: "Đơn gần đây" });
  expect(within(recent).getByRole("link", { name: /2 xe Cát đen/ })).toHaveTextContent("DH-o1");
  // Older than the report: the order number, as before.
  expect(within(recent).getByRole("link", { name: /DH-zz/ })).toHaveAttribute("href", "/customer/orders/zz");
});

it("offers one big Đặt hàng to a customer without orders, and nothing to order to a receiver", async () => {
  const { unmount } = await open();
  expect(screen.getByRole("link", { name: "Đặt hàng" })).toHaveAttribute("href", "/customer/orders/new");
  expect(screen.queryByRole("link", { name: "Đặt lại như lần trước" })).toBeNull();
  unmount();
  m.snapshot.mockResolvedValue({ customer: { id: customerId, code: "KH1", display_name: "Anh Minh" }, membership_role: "RECEIVER", can_view_debt: false, debt: null, quotation: null, orders: [], payment_notices: [] });
  await open();
  expect(screen.queryByRole("region", { name: "Đặt hàng" })).toBeNull();
});

it("shows every order still on its way in one plain sentence, with the truck (cổng khách gọn — hàng tới chưa)", async () => {
  m.snapshot.mockResolvedValue({ customer: { id: customerId, code: "KH1", display_name: "Anh Minh" }, membership_role: "OWNER", can_view_debt: false, debt: null,
    quotation: null, payment_notices: [], orders: [
      { ...order("r1", "2026-12-12T03:00:00Z", [{ material_name: "Cát vàng", quantity: "2", uom_symbol: "khối" }]),
        deliveries: [{ id: "d1", number: "PG-1", state: "DISPATCHED", driver_name: "Anh Tâm", vehicle_plate: "29C-123.45" }] },
      order("w1", "2026-12-12T02:00:00Z", [{ material_name: "Xi măng", quantity: "20", uom_symbol: "bao" }], "DRAFT"),
      { ...order("old", "2026-11-01T02:00:00Z", [{ material_name: "Đá", quantity: "1", uom_symbol: "khối" }]), fulfillment_state: "FULFILLED",
        deliveries: [{ id: "d0", state: "VERIFIED", delivered_at: "2026-11-02T02:00:00Z" }] },
    ] });
  await open();
  const list = screen.getByRole("region", { name: "Đơn đang giao" });
  expect(within(list).getByRole("link", { name: "Đơn DH-r1: Xe đang tới" })).toHaveTextContent("Xe giao: Anh Tâm · 29C-123.45");
  // The card names the goods, not the order number (cổng khách dễ hiểu).
  expect(within(list).getByRole("link", { name: "Đơn DH-r1: Xe đang tới" })).toHaveTextContent("2 khối Cát vàng · Nhà phố Phước Thắng");
  expect(within(list).getByRole("link", { name: "Đơn DH-w1: Chờ cửa hàng duyệt" })).toHaveAttribute("href", "/customer/orders/w1");
  // Delivered long ago: not followed any more.
  expect(within(list).queryByRole("link", { name: /DH-old/ })).toBeNull();
});
