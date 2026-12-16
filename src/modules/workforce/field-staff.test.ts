import { expect, it } from "vitest";
import { fieldStaff, onlyFieldStaff } from "./field-staff";

const member = (id: string, name: string, code: string, active = true) => ({ employees: { id, display_name: name, active }, roles: { code } });

it("keeps workers, drivers and warehouse staff, never the owner, accountant or a manager", () => {
  expect(fieldStaff([
    member("t", "Trường", "builtin_worker"), member("k", "An", "builtin_warehouse"), member("x", "Xế", "builtin_driver"),
    member("o", "Chủ", "owner"), member("a", "Kế toán", "builtin_accountant"), member("s", "Bán hàng", "builtin_sales"),
    member("m", "Lâm", "builtin_worker"), member("m", "Lâm", "builtin_manager"), member("q", "Nghỉ", "builtin_worker", false),
  ]).map((person) => person.display_name)).toEqual(["An", "Trường", "Xế"]);
});

it("filters a roster to field staff but keeps people who already have records", () => {
  const people = [{ id: "t" }, { id: "o" }, { id: "z" }];
  expect(onlyFieldStaff(people, [{ id: "t", display_name: "Trường" }])).toEqual([{ id: "t" }]);
  expect(onlyFieldStaff(people, [{ id: "t", display_name: "Trường" }], ["o"])).toEqual([{ id: "t" }, { id: "o" }]);
});
