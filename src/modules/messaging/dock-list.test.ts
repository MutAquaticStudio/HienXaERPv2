import { expect, it } from "vitest";
import { contactSubline, groupContacts, matchesContact, type DockCustomer } from "./dock-list";
import type { MessengerContact } from "./server";

const contact = (name: string, customer: string | null): MessengerContact => ({ auth_user_id: name, contact_kind: customer ? "CUSTOMER" : "EMPLOYEE", display_name: name,
  subtitle: customer ? "Khách hàng · chủ tài khoản" : "Kế toán", customer_id: customer, conversation_id: null, last_message_preview: null, last_message_at: null, unread_count: 0 });
const customers: Record<string, DockCustomer> = {
  a: { phone: "0905.111.222", site: "Nhà anh Tư", lastOrderAt: "2026-12-01", owes: false },
  b: { phone: null, site: "Công trình Hòa Xuân", lastOrderAt: "2026-12-16", owes: true },
  c: { phone: null, site: null, lastOrderAt: null, owes: false },
};

it("shows phone, else site, else what the contact is", () => {
  expect(contactSubline(contact("Anh Tư", "a"), customers)).toBe("0905.111.222");
  expect(contactSubline(contact("Cô Ba", "b"), customers)).toBe("Công trình Hòa Xuân");
  expect(contactSubline(contact("Chú Năm", "c"), customers)).toBe("Khách hàng");
  expect(contactSubline(contact("Chị Lan", null), customers)).toBe("Kế toán");
});

it("matches names without accents, sites, and phone digits", () => {
  expect(matchesContact(contact("Anh Tư", "a"), customers, "anh tu")).toBe(true);
  expect(matchesContact(contact("Anh Tư", "a"), customers, "111 222")).toBe(true);
  expect(matchesContact(contact("Cô Ba", "b"), customers, "hoa xuan")).toBe(true);
  expect(matchesContact(contact("Anh Tư", "a"), customers, "12")).toBe(false);
});

it("puts customers who owe first, then customers by latest purchase, then colleagues", () => {
  const groups = groupContacts([contact("Chị Lan", null), contact("Chú Năm", "c"), contact("Anh Tư", "a"), contact("Cô Ba", "b")], customers, "");
  expect(groups.map((group) => [group.label, group.contacts.map((row) => row.display_name)])).toEqual([
    ["Đang nợ", ["Cô Ba"]], ["Khách khác", ["Anh Tư", "Chú Năm"]], ["Nhân viên", ["Chị Lan"]],
  ]);
  expect(groupContacts([contact("Anh Tư", "a")], customers, "").map((group) => group.label)).toEqual(["Khách hàng"]);
});
