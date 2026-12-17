"use server";

import { z } from "zod";
import { requireInternalAccess } from "@/lib/access/context";
import { createServerSupabase } from "@/lib/supabase/server";
import { loadTodayFacts, todayItems, type TodayItem } from "@/modules/dashboard/today";

export type NotificationItem = { id: string; kind: string; title: string; body: string | null; link: string | null; created_at: string; read: boolean };
export type NotificationFeed = { unread: number; items: NotificationItem[] };
/** M3 (Owner 17/12/2026): what the bell shows: open owner work only, read live from the documents (done work drops out). */
export type BellTasks = { total: number; items: TodayItem[] };

/** Rows of "Cần xử lý hôm nay" that are not owner work for the bell (still shown on Hôm nay). */
const NOT_ON_BELL = new Set(["reconcile"]);

export async function getBellTasksAction(): Promise<BellTasks | null> {
  const access = await requireInternalAccess();
  const supabase = await createServerSupabase();
  try {
    const items = todayItems(await loadTodayFacts(supabase, access.branchId, access.permissions)).filter((item) => !NOT_ON_BELL.has(item.key));
    return { total: items.reduce((sum, item) => sum + item.count, 0), items };
  } catch {
    return null;
  }
}

const feedInput = z.object({ limit: z.number().int().min(1).max(100).default(10), before: z.iso.datetime({ offset: true }).nullable().default(null) });
const markInput = z.object({ ids: z.array(z.guid()).max(200).nullable() });

/** The bell and /admin/notifications: newest notifications of the active branch the employee may see. Null when unavailable. */
export async function getNotificationFeedAction(input: unknown = {}): Promise<NotificationFeed | null> {
  const parsed = feedInput.safeParse(input ?? {});
  if (!parsed.success) return null;
  const access = await requireInternalAccess();
  const supabase = await createServerSupabase();
  try {
    const { data, error } = await supabase.rpc("notification_feed", { target_branch_id: access.branchId, page_limit: parsed.data.limit, before_at: parsed.data.before });
    if (error || !data) return null;
    const feed = data as NotificationFeed;
    return { unread: Number(feed.unread ?? 0), items: Array.isArray(feed.items) ? feed.items : [] };
  } catch {
    return null;
  }
}

/** Marks the given notifications read for this login, or all of the branch when ids is null. False when it did not go through. */
export async function markNotificationsReadAction(input: unknown): Promise<boolean> {
  const parsed = markInput.safeParse(input);
  if (!parsed.success) return false;
  const access = await requireInternalAccess();
  const supabase = await createServerSupabase();
  try {
    const { error } = await supabase.rpc("mark_notifications_read", { target_branch_id: access.branchId, notification_ids: parsed.data.ids });
    return !error;
  } catch {
    return false;
  }
}
