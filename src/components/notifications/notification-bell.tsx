"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatBusinessDateTime } from "@/lib/core/business-time";
import { getBellTasksAction, type BellTasks, type NotificationItem } from "@/modules/notifications/actions";
import { classifyNotification } from "@/modules/notifications/classify";
import { createBrowserSupabase } from "@/lib/supabase/browser";

/** Realtime only says "something new for this branch"; the feed is always read again through the authorised command. */
function useNotificationSignal(branchId: string, onSignal: () => void) {
  useEffect(() => {
    let supabase: ReturnType<typeof createBrowserSupabase>;
    try { supabase = createBrowserSupabase(); } catch { return; }
    let active = true;
    const channel = supabase.channel(`notifications-${branchId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `branch_id=eq.${branchId}` }, () => { if (active) onSignal(); });
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (!active || !data.session) return;
      await supabase.realtime.setAuth(data.session.access_token);
      if (active) channel.subscribe();
    })().catch(() => { /* The bell still reloads on focus. */ });
    const reload = () => { if (document.visibilityState === "visible") onSignal(); };
    window.addEventListener("focus", reload);
    document.addEventListener("visibilitychange", reload);
    return () => {
      active = false;
      window.removeEventListener("focus", reload);
      document.removeEventListener("visibilitychange", reload);
      void supabase.removeChannel(channel);
    };
  }, [branchId, onSignal]);
}

export function NotificationList({ items, onOpen }: { items: NotificationItem[]; onOpen?: (item: NotificationItem) => void }) {
  if (!items.length) return <p className="empty-inline">Chưa có tin nào.</p>;
  return <ul className="notification-list">
    {items.map((item) => {
      const rule = classifyNotification(item.kind);
      const content = <><span className="notification-title">{!item.read && <span className="notification-dot" aria-label="Chưa đọc" />}{item.title}</span>
        {item.body && <span className="notification-body">{item.body}</span>}
        <span className="notification-meta"><time className="notification-time" dateTime={item.created_at}>{formatBusinessDateTime(item.created_at)}</time>
          <span className={`notification-tag${rule.group === "action" ? " action" : ""}`}>{rule.group === "action" ? "Việc" : "Tin vặt"}</span></span></>;
      return <li key={item.id} className={item.read ? "notification-item" : "notification-item unread"}>
        {item.link ? <Link href={item.link} onClick={() => onOpen?.(item)}>{content}</Link> : <div>{content}</div>}
      </li>;
    })}
  </ul>;
}

/** M3 (Owner 17/12/2026): the bell shows and counts only work still to do ("Cần chủ làm"), read live from the documents, so done
 * work drops out by itself. Every stored notification is in Nhật ký (/admin/notifications) and never raises this number. */
export function NotificationBell({ branchId }: { branchId: string }) {
  const [tasks, setTasks] = useState<BellTasks | null>(null);
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const load = useCallback(() => { void getBellTasksAction().then((next) => { if (next) setTasks(next); }).catch(() => { /* Keep the last count. */ }); }, []);
  useEffect(() => { load(); }, [load]);
  useNotificationSignal(branchId, load);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !panel.current?.contains(event.target as Node) && !button.current?.contains(event.target as Node)) {
        setOpen(false);
        if (event instanceof KeyboardEvent) button.current?.focus();
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  const total = tasks?.total ?? 0;
  return <div className="notification-bell">
    <button ref={button} type="button" className="notification-button" aria-expanded={open} aria-haspopup="dialog"
      aria-label={total ? `Việc cần làm, còn ${total} việc` : "Việc cần làm"} onClick={() => { setOpen(!open); if (!open) load(); }}>
      <Bell aria-hidden="true" size={22} />{total > 0 && <span className="notification-count" aria-hidden="true">{total > 99 ? "99+" : total}</span>}
    </button>
    {open && <div ref={panel} className="notification-panel" role="dialog" aria-label="Việc cần làm">
      <div className="notification-head"><strong>Cần chủ làm</strong>{tasks && total > 0 && <span className="muted">{total} việc</span>}</div>
      {!tasks ? <p className="empty-inline">Đang tải...</p>
        : !tasks.items.length ? <p className="empty-inline">Không còn việc nào cần làm. Tin khác xem ở Nhật ký.</p>
        : <ul className="bell-task-list">
          {tasks.items.map((item) => <li key={item.key} className="bell-task">
            <strong className={`today-count tone-${item.tone}`}>{item.count}</strong>
            <span className="bell-task-text"><span>{item.title}</span>{item.detail && <small>{item.detail}</small>}</span>
            <Link className="button button-secondary bell-task-go" href={item.href} onClick={() => setOpen(false)}
              aria-label={`${item.action}: ${item.title}`}>{item.action}</Link>
          </li>)}
        </ul>}
      <Link className="code-link notification-all" href="/admin/notifications" onClick={() => setOpen(false)}>Xem Nhật ký (tin vặt)</Link>
    </div>}
  </div>;
}
