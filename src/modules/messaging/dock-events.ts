// Owner 17/12/2026: the contact bar is closed by default and opened from a "Danh bạ" button in the top bar. The button and
// the bar live in different parts of the page, so they talk through window events; the last state is kept for a button
// that mounts after the bar announced itself.
export const TOGGLE_CONTACTS_EVENT = "hx:toggle-contacts";
export const CONTACTS_STATE_EVENT = "hx:contacts-state";
export const CONTACTS_OPEN_KEY = "hx_contacts_open";

export type ContactsState = { available: boolean; open: boolean; unread: number };
let last: ContactsState = { available: false, open: false, unread: 0 };

export function lastContactsState() { return last; }
export function announceContacts(state: ContactsState) {
  last = state;
  window.dispatchEvent(new CustomEvent<ContactsState>(CONTACTS_STATE_EVENT, { detail: state }));
}
