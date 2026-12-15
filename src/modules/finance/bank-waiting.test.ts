import { expect, it } from "vitest";
import { plainWords, suggestCustomers } from "./bank-waiting";

const customers = [
  { id: "c1", code: "KH009", name: "Anh Hòa 125", phone: "0912345678" },
  { id: "c2", code: "KH063", name: "Vang 132", phone: null },
  { id: "c3", code: "KH072", name: "Đức", phone: "0987654321" },
  { id: "c4", code: "KH001", name: "Hòa", phone: null },
];

it("bỏ dấu tiếng Việt để so nội dung chuyển khoản", () => {
  expect(plainWords("Anh Hòa 125 - Đá mạt")).toBe("anh hoa 125 da mat");
});

it("gợi ý khách theo tên đầy đủ, mã khách hoặc số điện thoại trong nội dung", () => {
  expect(suggestCustomers("ANH HOA 125 CK tien da", customers, null).map((c) => c.id)).toEqual(["c1"]);
  expect(suggestCustomers("kh063 thanh toan", customers, null).map((c) => c.id)).toEqual(["c2"]);
  expect(suggestCustomers("MBVCB.123.0987654321.chuyen tien", customers, null).map((c) => c.id)).toEqual(["c3"]);
  // Tên một chữ ngắn ("Hòa", "Đức") không tự khớp, tránh gợi ý sai.
  expect(suggestCustomers("hoa chuyen tien duc", customers, null)).toEqual([]);
  expect(suggestCustomers(null, customers, null)).toEqual([]);
});

it("khách hệ thống đã nhận ra đứng đầu, không lặp, tối đa 3", () => {
  expect(suggestCustomers("anh hoa 125 vang 132 kh072 kh001", customers, "c2").map((c) => c.id)).toEqual(["c2", "c1", "c3"]);
});
