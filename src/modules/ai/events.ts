// FB14 (D36): the top bar's "Trợ lý AI" button asks to open the assistant; the contact bar answers on wide screens (where it
// is shown), the floating bubble on the others.
export const OPEN_AI_EVENT = "hx:open-ai";
export const CHAT_DOCK_QUERY = "(min-width: 1280px)";

/** Whether the contact bar's chat windows are on the page (narrow screens and the Tin nhắn page have none); the bar itself
 * may be closed, the assistant still opens as a chat window. */
export function chatDockVisible() {
  return typeof window !== "undefined" && !!document.querySelector(".chat-dock-host") && window.matchMedia(CHAT_DOCK_QUERY).matches;
}
