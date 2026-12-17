import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { categoryFilter, classifyNotification, NOTIFICATION_KINDS } from "./classify";

it("files the Owner's work kinds under Cần chủ làm and the rest under Tin vặt", () => {
  for (const kind of ["delivery.waiting_dispatch", "finance.overdue_digest", "inventory.low_stock_digest", "payment.bank_needs_review", "purchase.draft_ready"])
    expect(classifyNotification(kind).group).toBe("action");
  for (const kind of ["work.assigned", "delivery.field_assigned", "payment.bank_received", "order.portal_submitted", "customer.self_registered"])
    expect(classifyNotification(kind).group).toBe("log");
});

it("treats a kind it does not know as Tin vặt, filed by its prefix", () => {
  expect(classifyNotification("order.something_new")).toEqual({ group: "log", category: "orders", label: "Báo tự động" });
  expect(classifyNotification("x.y_z").category).toBe("system");
});

it("lists every kind the database writes", () => {
  const dir = join(process.cwd(), "supabase/migrations");
  const kinds = new Set<string>();
  for (const file of readdirSync(dir)) for (const match of readFileSync(join(dir, file), "utf8").matchAll(/private\.notify\(\s*[^,]+,\s*'([a-z0-9_.]+)'/g)) kinds.add(match[1]);
  expect(kinds.size).toBeGreaterThan(20);
  for (const kind of kinds) expect(NOTIFICATION_KINDS[kind], kind).toBeDefined();
});

it("builds the Loại filter from known kinds and prefixes, and ignores an unknown key", () => {
  expect(categoryFilter("money")).toBe('kind.in.("finance.overdue_digest","payment.bank_needs_review","payment.bank_received"),kind.like."finance.*",kind.like."payment.*"');
  expect(categoryFilter("nope")).toBeNull();
  expect(categoryFilter(undefined)).toBeNull();
});
