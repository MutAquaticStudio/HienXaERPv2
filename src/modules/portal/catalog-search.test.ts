import { expect, it } from "vitest";

import { foldVietnamese, searchCatalog } from "./catalog-search";

const goods = [
  { name: "Cát đen", code: "CAT-DEN", group: "Cát", label: "Đen" },
  { name: "Cát nền", code: "CAT-NEN", group: "Cát", label: "Nền" },
  { name: "Cát vàng bê tông (Cvbt)", code: "CVBT", group: "Cát", label: "Vàng bê tông" },
  { name: "Đá", code: "DA", group: "Đá", label: "Đá" },
  { name: "Gạch đặc", code: "GACH-DAC", group: "Gạch", label: "Đặc" },
  { name: "Gạch lỗ", code: "GACH-LO", group: "Gạch", label: "Lỗ" },
  { name: "Chạc", code: "CHAC", group: "Phế thải", label: null },
  { name: "Sắt phi 10 CB300", code: "SAT10-CB300", group: "Sắt thép", label: "10 CB300" },
  { name: "Sắt phi 14 CB300", code: "SAT14-CB300", group: "Sắt thép", label: "14 CB300" },
  { name: "Sắt phi 16 CB300", code: "SAT16-CB300", group: "Sắt thép", label: "16 CB300" },
  { name: "Sắt 6", code: "SAT6", group: "Sắt thép", label: "6 Thường" },
  { name: "Sắt 6 đai", code: "SAT6-DAI", group: "Sắt thép", label: "6 Đai" },
  { name: "Xi măng Bút Sơn PC30", code: "XIBS30", group: "Xi măng", label: "Bút Sơn PC30" },
  { name: "Xi măng Bút Sơn PC40", code: "XIBS40", group: "Xi măng", label: "Bút Sơn PC40" },
  { name: "Xi măng Hoàng Long PC30", code: "XIHL30", group: "Xi măng", label: "Hoàng Long PC30" },
];
const find = (query: string) => searchCatalog(goods, query, (item) => ({ name: item.name, code: item.code, more: [item.group, item.label] })).map((item) => item.name);

it("folds Vietnamese text to plain letters", () => {
  expect(foldVietnamese("Xi măng Bút Sơn PC30")).toBe("xi mang but son pc30");
  expect(foldVietnamese("  ĐÁ 1×2 – (mạt) ")).toBe("da 1 2 mat");
});

it("returns everything, in the catalog's order, for an empty query", () => {
  expect(find("   ")).toEqual(goods.map((item) => item.name));
});

it("finds goods typed without accents, in any word order (UX-CUST-009)", () => {
  expect(find("xi mang")).toEqual(["Xi măng Bút Sơn PC30", "Xi măng Bút Sơn PC40", "Xi măng Hoàng Long PC30"]);
  expect(find("cat den")).toEqual(["Cát đen"]);
  expect(find("30 but son")).toEqual(["Xi măng Bút Sơn PC30"]);
  expect(find("GACH LO")).toEqual(["Gạch lỗ"]);
  expect(find("ximang")).toHaveLength(3);
});

it("reads a number as a whole number: 6 is not 16, 30 is not 300", () => {
  expect(find("sat 6")).toEqual(["Sắt 6", "Sắt 6 đai"]);
  expect(find("xi 30")).toEqual(["Xi măng Bút Sơn PC30", "Xi măng Hoàng Long PC30"]);
});

it("knows the words customers use: thép for sắt, d14 / phi 14 for the bar size, the store's short codes", () => {
  expect(find("thép 14")).toEqual(["Sắt phi 14 CB300"]);
  expect(find("d10")).toEqual(["Sắt phi 10 CB300"]);
  expect(find("fi 16")).toEqual(["Sắt phi 16 CB300"]);
  expect(find("phi 6")).toEqual(["Sắt 6", "Sắt 6 đai"]);
  expect(find("xibs40")).toEqual(["Xi măng Bút Sơn PC40"]);
  expect(find("bs 30")).toEqual(["Xi măng Bút Sơn PC30"]);
  expect(find("cvbt")).toEqual(["Cát vàng bê tông (Cvbt)"]);
});

it("puts the goods named exactly as typed first", () => {
  expect(find("đá")[0]).toBe("Đá");
  expect(find("da")).toEqual(expect.arrayContaining(["Đá", "Gạch đặc", "Sắt 6 đai"]));
  // The group's name finds its goods too.
  expect(find("thep")).toHaveLength(5);
});

it("still finds goods spelled by ear or with one wrong letter, only when nothing fits as typed", () => {
  expect(find("si mang")).toHaveLength(3);
  expect(find("trạc")).toEqual(["Chạc"]);
  expect(find("cát lền")).toEqual(["Cát nền"]);
  expect(find("xi mamg")).toHaveLength(3);
  expect(find("gạhc")).toEqual(["Gạch đặc", "Gạch lỗ"]);
  expect(find("ngói")).toEqual([]);
});
