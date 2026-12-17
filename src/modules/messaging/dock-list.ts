// Owner 17/12/2026: the contact bar ("Danh bạ") lists full names with a phone number or site underneath, a search box at
// the top that matches a name or a phone number, customers who owe money first ("Đang nợ"), then customers by their
// latest purchase, then colleagues.
import type { MessengerContact } from "@/modules/messaging/server";

/** What the contact bar shows about a customer, read with the signed-in person's own rights (empty when they lack them). */
export type DockCustomer = { phone: string | null; site: string | null; lastOrderAt: string | null; owes: boolean };
export type DockGroup = { id: "owes" | "customers" | "staff"; label: string; contacts: MessengerContact[] };

const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLocaleLowerCase("vi-VN").trim();
const digits = (text: string) => text.replace(/\D/g, "");

export function customerOf(contact: MessengerContact, customers: Record<string, DockCustomer>) {
  return contact.contact_kind === "CUSTOMER" && contact.customer_id ? customers[contact.customer_id] ?? null : null;
}

/** The small line under a name: the phone number, else the site, else what the contact is. */
export function contactSubline(contact: MessengerContact, customers: Record<string, DockCustomer>) {
  const customer = customerOf(contact, customers);
  if (contact.contact_kind !== "CUSTOMER") return contact.subtitle;
  return customer?.phone || customer?.site || "Khách hàng";
}

/** A name (accents optional) or at least 3 digits of a phone number. */
export function matchesContact(contact: MessengerContact, customers: Record<string, DockCustomer>, query: string) {
  const text = fold(query);
  if (!text) return true;
  if (fold(contact.display_name).includes(text)) return true;
  const customer = customerOf(contact, customers);
  if (customer?.site && fold(customer.site).includes(text)) return true;
  const number = digits(query);
  return number.length >= 3 && !!customer?.phone && digits(customer.phone).includes(number);
}

const latest = (contact: MessengerContact, customers: Record<string, DockCustomer>) => customerOf(contact, customers)?.lastOrderAt ?? "";
const byPurchase = (customers: Record<string, DockCustomer>) => (left: MessengerContact, right: MessengerContact) =>
  latest(right, customers).localeCompare(latest(left, customers)) || left.display_name.localeCompare(right.display_name, "vi");

export function groupContacts(contacts: MessengerContact[], customers: Record<string, DockCustomer>, query: string): DockGroup[] {
  const shown = contacts.filter((contact) => matchesContact(contact, customers, query));
  const owes = shown.filter((contact) => customerOf(contact, customers)?.owes).sort(byPurchase(customers));
  const others = shown.filter((contact) => contact.contact_kind === "CUSTOMER" && !customerOf(contact, customers)?.owes).sort(byPurchase(customers));
  const staff = shown.filter((contact) => contact.contact_kind !== "CUSTOMER").sort((left, right) => left.display_name.localeCompare(right.display_name, "vi"));
  return ([
    { id: "owes", label: "Đang nợ", contacts: owes },
    { id: "customers", label: owes.length ? "Khách khác" : "Khách hàng", contacts: others },
    { id: "staff", label: "Nhân viên", contacts: staff },
  ] satisfies DockGroup[]).filter((group) => group.contacts.length > 0);
}
