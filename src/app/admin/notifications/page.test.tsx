import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ calls: [] as [string, unknown[]][], rows: [] as unknown[], feed: vi.fn(), mark: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/access/context", () => ({ requireInternalAccess: vi.fn(async () => ({ branchId: "b1", permissions: new Set(["dashboard.read"]) })) }));
vi.mock("@/modules/announcements/server", () => ({ loadAnnouncementHistory: vi.fn(async () => []) }));
vi.mock("@/components/announcements/announcement-history", () => ({ AnnouncementHistory: () => null }));
vi.mock("@/components/notifications/push-toggle", () => ({ PushToggle: () => null }));
vi.mock("@/components/ui/auto-filter-form", () => ({ AutoFilterForm: ({ children }: { children: React.ReactNode }) => <form>{children}</form> }));
vi.mock("@/modules/notifications/actions", () => ({ getNotificationFeedAction: m.feed, markNotificationsReadAction: m.mark }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: vi.fn(async () => ({
    from: (table: string) => {
      const result = table === "notifications" ? { data: m.rows, error: null } : { data: [{ notification_id: "n2" }], error: null };
      const chain: Record<string, unknown> = {};
      for (const name of ["select", "eq", "gte", "lt", "or", "order", "in"]) chain[name] = (...args: unknown[]) => { m.calls.push([`${table}.${name}`, args]); return chain; };
      chain.limit = async () => result;
      chain.then = (resolve: (value: unknown) => unknown) => resolve(result);
      return chain;
    },
  })),
}));

import NotificationsPage from "./page";

beforeEach(() => {
  vi.clearAllMocks(); m.calls = [];
  m.feed.mockResolvedValue({ unread: 353, items: [] });
  m.rows = [
    { id: "n1", kind: "work.assigned", title: "Việc mới: Giao hàng DL-1", body: null, link: null, created_at: "2026-12-17T03:00:00Z" },
    { id: "n2", kind: "finance.overdue_digest", title: "Nợ quá hạn: 227 khoản", body: null, link: "/admin/receivables", created_at: "2026-12-17T00:00:00Z" },
  ];
});
afterEach(cleanup);

it("is the Nhật ký: newest first, with a mark-all button the owner presses (never pressed for them)", async () => {
  render(await NotificationsPage({ searchParams: Promise.resolve({}) }));
  expect(screen.getByRole("heading", { level: 1, name: "Nhật ký thông báo" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Đánh dấu đã đọc tất cả (353)" })).toBeInTheDocument();
  expect(m.mark).not.toHaveBeenCalled();
  const titles = screen.getAllByRole("listitem").map((item) => item.textContent);
  expect(titles[0]).toContain("Việc mới: Giao hàng DL-1");
  expect(titles[0]).toContain("Tin vặt");
  expect(titles[1]).toContain("Việc");
  expect(screen.getAllByLabelText("Chưa đọc")).toHaveLength(1);
  expect(m.calls).toContainEqual(["notifications.order", ["created_at", { ascending: false }]]);
});

it("filters by business day and by type", async () => {
  render(await NotificationsPage({ searchParams: Promise.resolve({ ngay: "2026-12-16", loai: "money" }) }));
  expect(m.calls).toContainEqual(["notifications.gte", ["created_at", "2026-12-16T00:00:00+07:00"]]);
  expect(m.calls).toContainEqual(["notifications.lt", ["created_at", "2026-12-17T00:00:00+07:00"]]);
  expect(m.calls.find(([name]) => name === "notifications.or")?.[1][0]).toContain('"finance.overdue_digest"');
  expect(screen.getByRole("link", { name: "Bỏ lọc" })).toHaveAttribute("href", "/admin/notifications");
});

it("ignores a malformed day or type", async () => {
  render(await NotificationsPage({ searchParams: Promise.resolve({ ngay: "17/12", loai: "abc" }) }));
  expect(m.calls.some(([name]) => name === "notifications.gte" || name === "notifications.or")).toBe(false);
});
