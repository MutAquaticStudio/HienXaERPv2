"use client";

// FB14 (D36): Facebook-style contacts on every page and small chat windows at the bottom that stay open while the person
// works. Owner 17/12/2026: on wide screens the contact bar ("Danh bạ") is closed by default and opens over the page from the
// top bar's button (it never narrows the tables); full names, phone or site underneath, search at the top. Narrow screens use the Tin nhắn
// page instead. The database decides the contacts and checks every message, as on the Tin nhắn page.
import { BookUser, Minus, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { ChatAvatar, ScrollToEnd, useMessageInserts } from "@/components/messaging/messaging-controls";
import { loadAiChatAction } from "@/modules/ai/actions";
import type { AiTurn } from "@/modules/ai/assistant";
import { AiChat } from "@/modules/ai/chat";
import { CHAT_DOCK_QUERY, OPEN_AI_EVENT } from "@/modules/ai/events";
import { loadChatAction, loadDockAction, sendChatAction, type ChatData } from "@/modules/messaging/dock-actions";
import { announceContacts, CONTACTS_OPEN_KEY, CONTACTS_STATE_EVENT, lastContactsState, TOGGLE_CONTACTS_EVENT, type ContactsState } from "@/modules/messaging/dock-events";
import { contactSubline, groupContacts, matchesContact, type DockCustomer } from "@/modules/messaging/dock-list";
import type { MessageSurface, MessengerContact } from "@/modules/messaging/server";

type DockWindow = { key: string; contact: MessengerContact | null };
/** Open chats kept at once; those that do not fit as windows (or are minimized) show as round chat heads, like Facebook. */
const MAX_CHATS = 10;
const WINDOW_WIDTH = 342;

/** Owner 17/12/2026: the bar starts closed; opening or closing it with the "Danh bạ" button is remembered on this device. */
const readOpen = () => {
  try { return typeof window !== "undefined" && window.localStorage.getItem(CONTACTS_OPEN_KEY) === "1"; } catch { return false; }
};
const keyOf = (contact: MessengerContact) => `${contact.auth_user_id}:${contact.customer_id ?? ""}`;

export function ChatDock({ surface }: { surface: MessageSurface }) {
  const pathname = usePathname();
  const [wide, setWide] = useState(false);
  const [contacts, setContacts] = useState<MessengerContact[]>([]);
  const [customers, setCustomers] = useState<Record<string, DockCustomer>>({});
  const [canAi, setCanAi] = useState(false);
  const [query, setQuery] = useState("");
  // Read once on this device; the bar only renders after the screen width is known, so server and first paint agree.
  const [opened, setOpened] = useState(readOpen);
  const [viewport, setViewport] = useState(1440);
  const panel = useRef<HTMLElement>(null);
  const setOpen = useCallback((next: boolean) => {
    try { window.localStorage.setItem(CONTACTS_OPEN_KEY, next ? "1" : "0"); } catch { /* private mode: not remembered */ }
    setOpened(next);
  }, []);
  const [chats, setChats] = useState<DockWindow[]>([]);
  const [minimized, setMinimized] = useState<string[]>([]);
  const [version, setVersion] = useState(0);
  // The Tin nhắn page already is the messenger.
  const onMessagesPage = pathname.startsWith(`/${surface}/messages`);
  const active = wide && !onMessagesPage;
  const open = active && opened;
  const unread = contacts.reduce((total, contact) => total + contact.unread_count, 0);

  useEffect(() => {
    const media = window.matchMedia(CHAT_DOCK_QUERY);
    const update = () => { setWide(media.matches); setViewport(window.innerWidth); };
    update();
    media.addEventListener("change", update);
    window.addEventListener("resize", update);
    return () => { media.removeEventListener("change", update); window.removeEventListener("resize", update); };
  }, []);
  useEffect(() => { announceContacts({ available: active, open, unread }); }, [active, open, unread]);
  useEffect(() => () => announceContacts({ available: false, open: false, unread: 0 }), []);
  useEffect(() => {
    if (!active) return;
    const toggle = () => setOpen(!opened);
    window.addEventListener(TOGGLE_CONTACTS_EVENT, toggle);
    return () => window.removeEventListener(TOGGLE_CONTACTS_EVENT, toggle);
  }, [active, opened, setOpen]);
  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLInputElement>("input[type=search]")?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const reload = useCallback(() => {
    // The open chat windows reload with the list (version), after a new message or a send.
    loadDockAction(surface).then((data) => { setContacts(data.contacts); setCustomers(data.customers ?? {}); setCanAi(data.canAi); setVersion((value) => value + 1); })
      .catch(() => { /* keep the last list */ });
  }, [surface]);
  useEffect(() => { if (active) reload(); }, [active, reload]);
  useMessageInserts(undefined, reload, active);

  // Opening a chat (again) brings it to the front: the newest windows show, older ones become chat heads.
  const openChat = useCallback((item: DockWindow) => {
    setMinimized((current) => current.filter((key) => key !== item.key));
    setChats((current) => [...current.filter((existing) => existing.key !== item.key), item].slice(-MAX_CHATS));
  }, []);
  useEffect(() => {
    if (!active || !canAi) return;
    const listener = () => openChat({ key: "ai", contact: null });
    window.addEventListener(OPEN_AI_EVENT, listener);
    return () => window.removeEventListener(OPEN_AI_EVENT, listener);
  }, [active, canAi, openChat]);

  if (!active) return null;
  const aiShown = canAi && matchesContact({ display_name: "Trợ lý AI", contact_kind: "EMPLOYEE" } as MessengerContact, {}, query);
  const groups = groupContacts(contacts, customers, query);
  const item = (contact: MessengerContact) => <li key={keyOf(contact)}>
    <button type="button" className={`chat-dock-item${contact.unread_count ? " unread" : ""}`} onClick={() => openChat({ key: keyOf(contact), contact })}>
      <ChatAvatar name={contact.display_name} />
      <span className="chat-dock-name"><strong>{contact.display_name}</strong><small>{contactSubline(contact, customers)}</small></span>
      {contact.unread_count > 0 && <span className="messenger-unread" aria-label={`${contact.unread_count} tin chưa đọc`}>{contact.unread_count}</span>}
    </button>
  </li>;
  return <div className={`chat-dock-host${open ? " open" : ""}`}>
    {open && <>
      <button type="button" className="chat-dock-backdrop" tabIndex={-1} aria-label="Đóng danh bạ" onClick={() => setOpen(false)} />
      <aside ref={panel} id="chat-dock" className="chat-dock" aria-label="Danh bạ">
        <header className="chat-dock-head"><h2>Danh bạ</h2><Link href={`/${surface}/messages`}>Mở Tin nhắn</Link>
          <button type="button" className="icon-button" aria-label="Đóng danh bạ" title="Đóng danh bạ" onClick={() => setOpen(false)}><X size={18} /></button></header>
        <label className="sr-only" htmlFor="chat-dock-search">Tìm tên hoặc số điện thoại</label>
        <input id="chat-dock-search" className="chat-dock-search" type="search" placeholder="Tìm tên hoặc số điện thoại…" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} />
        <div className="chat-dock-list">
          {aiShown && <ul><li><button type="button" className="chat-dock-item" onClick={() => openChat({ key: "ai", contact: null })}>
            <ChatAvatar name="Trợ lý AI" ai /><span className="chat-dock-name"><strong>Trợ lý AI</strong><small>Hỏi số liệu theo quyền của bạn</small></span></button></li></ul>}
          {groups.map((group) => <div key={group.id} role="group" aria-label={group.label}>
            <h3 className="chat-dock-group">{group.label} <span>{group.contacts.length}</span></h3>
            <ul>{group.contacts.map(item)}</ul>
          </div>)}
          {!groups.length && !aiShown && <p className="empty-inline">Không có ai phù hợp.</p>}
        </div>
      </aside>
    </>}
    <div className="chat-windows">
      {(() => {
        const slots = Math.max(1, Math.min(3, Math.floor((viewport - (open ? 320 : 0) - 96) / WINDOW_WIDTH)));
        const shown = chats.filter((chat) => !minimized.includes(chat.key)).slice(-slots);
        const heads = chats.filter((chat) => !shown.includes(chat));
        const close = (key: string) => { setChats((current) => current.filter((item) => item.key !== key)); setMinimized((current) => current.filter((item) => item !== key)); };
        const contactOf = (chat: DockWindow) => chat.contact ? contacts.find((contact) => keyOf(contact) === chat.key) ?? chat.contact : null;
        return <>
          {shown.map((win) => {
            const latest = contactOf(win);
            const minimize = () => setMinimized((current) => [...current, win.key]);
            return <section key={win.key} className="chat-window" aria-label={latest ? `Chat với ${latest.display_name}` : "Trợ lý AI"}>
              <header className="chat-window-head">
                {latest ? <ChatAvatar name={latest.display_name} /> : <ChatAvatar name="Trợ lý AI" ai />}
                <button type="button" className="chat-window-title" onClick={minimize}><strong>{latest?.display_name ?? "Trợ lý AI"}</strong>
                  <small>{latest ? (latest.contact_kind === "CUSTOMER" ? "Khách hàng" : latest.subtitle) : "Đọc dữ liệu theo quyền của bạn"}</small></button>
                <button type="button" className="icon-button" aria-label="Thu nhỏ" onClick={minimize}><Minus size={16} /></button>
                <button type="button" className="icon-button" aria-label="Đóng" onClick={() => close(win.key)}><X size={16} /></button>
              </header>
              {latest ? <ContactChat surface={surface} contact={latest} version={version} onSent={reload} /> : <AiWindow />}
            </section>;
          })}
          {heads.length > 0 && <ul className="chat-heads" aria-label="Cuộc trò chuyện đang mở">
            {heads.map((head) => {
              const latest = contactOf(head);
              const name = latest?.display_name ?? "Trợ lý AI";
              return <li key={head.key} className="chat-head">
                <button type="button" className="chat-head-open" title={name} aria-label={latest?.unread_count ? `Mở chat với ${name}, ${latest.unread_count} tin chưa đọc` : `Mở chat với ${name}`}
                  onClick={() => openChat(head)}>
                  <ChatAvatar name={name} ai={!latest} />{latest && latest.unread_count > 0 && <span className="chat-dock-dot" aria-hidden="true">{latest.unread_count}</span>}
                </button>
                <button type="button" className="chat-head-close" aria-label={`Đóng chat với ${name}`} onClick={() => close(head.key)}><X size={12} /></button>
              </li>;
            })}
          </ul>}
        </>;
      })()}
    </div>
  </div>;
}

/** The top bar's "Danh bạ" button (wide screens, outside Tin nhắn); unread messages show on it while the bar is closed. */
export function ContactsButton({ className = "utility-ai" }: { className?: string }) {
  const [state, setState] = useState<ContactsState>(lastContactsState);
  useEffect(() => {
    const listener = (event: Event) => setState((event as CustomEvent<ContactsState>).detail);
    window.addEventListener(CONTACTS_STATE_EVENT, listener);
    return () => window.removeEventListener(CONTACTS_STATE_EVENT, listener);
  }, []);
  // Owner 20/12: the button's place is kept from the first paint (an invisible copy) so the top bar does not jump when the
  // contact bar announces itself; narrow screens, where there is no contact bar, do not keep the place (CSS).
  if (!state.available) return <span className={`contacts-button contacts-slot ${className}`} aria-hidden="true"><BookUser size={17} /><span>Danh bạ</span></span>;
  return <button type="button" className={`contacts-button ${className}`} aria-expanded={state.open} aria-controls="chat-dock"
    aria-label={state.unread ? `Danh bạ, ${state.unread} tin chưa đọc` : "Danh bạ"} onClick={() => window.dispatchEvent(new Event(TOGGLE_CONTACTS_EVENT))}>
    <BookUser aria-hidden="true" size={17} /><span>Danh bạ</span>{state.unread > 0 && !state.open && <span className="contacts-button-dot" aria-hidden="true">{state.unread}</span>}
  </button>;
}

function ContactChat({ surface, contact, version, onSent }: { surface: MessageSurface; contact: MessengerContact; version: number; onSent: () => void }) {
  const [conversationId, setConversationId] = useState(contact.conversation_id);
  const [chat, setChat] = useState<ChatData | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const operationId = useRef<string | null>(null);
  const target = { conversationId, contactId: contact.auth_user_id, contactCustomerId: contact.customer_id };

  useEffect(() => {
    let current = true;
    loadChatAction(surface, { conversationId, contactId: contact.auth_user_id, contactCustomerId: contact.customer_id })
      .then((data) => { if (current) setChat(data); }).catch(() => { if (current) setError("Không tải được tin nhắn."); });
    return () => { current = false; };
  }, [surface, conversationId, contact.auth_user_id, contact.customer_id, version]);

  function send() {
    const body = text.trim();
    if (!body || pending) return;
    operationId.current ??= crypto.randomUUID();
    start(async () => {
      const result = await sendChatAction(surface, target, body, operationId.current!);
      if (!result.ok) { setError(result.message); return; }
      operationId.current = null;
      setText("");
      setError("");
      setConversationId(result.conversationId);
      onSent();
    });
  }

  return <>
    <div className="chat-window-body">
      {chat?.messages.map((message) => <div key={message.id} className={`chat-bubble-row ${message.sender_auth_user_id === chat.me ? "mine" : "theirs"}`}>
        <div className="chat-bubble">{message.body}</div>
      </div>)}
      {chat && !chat.messages.length && <p className="messenger-placeholder">Gửi tin nhắn đầu tiên cho {contact.display_name}.</p>}
      {!chat && !error && <p className="messenger-placeholder">Đang tải…</p>}
      <ScrollToEnd signal={`${chat?.messages.at(-1)?.id ?? ""}`} />
    </div>
    {error && <p role="alert" className="error-message chat-window-error">{error}</p>}
    <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); send(); }}>
      <label className="sr-only" htmlFor={`dock-body-${contact.auth_user_id}`}>Nội dung tin nhắn</label>
      <textarea id={`dock-body-${contact.auth_user_id}`} rows={1} maxLength={4000} value={text} placeholder="Aa" onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); } }} />
      <button className="button button-primary" type="submit" disabled={pending || !text.trim()}>Gửi</button>
    </form>
  </>;
}

function AiWindow() {
  const [turns, setTurns] = useState<AiTurn[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { loadAiChatAction().then(setTurns).catch(() => setFailed(true)); }, []);
  if (failed) return <p className="form-message chat-window-error" role="status">Không tải được cuộc trò chuyện.</p>;
  if (!turns) return <p className="messenger-placeholder"><Sparkles size={16} aria-hidden="true" /> Đang mở…</p>;
  return <AiChat initialTurns={turns} compact />;
}
