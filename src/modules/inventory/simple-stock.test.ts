import { expect, it } from "vitest";
import { countedMaterials, filterStock, isRealCount, stockFilter, stockRows, stockValue } from "./simple-stock";

const materials = [
  { id: "a", code: "CAT", name: "Cát đen", symbol: "m3" },
  { id: "b", code: "XM", name: "Xi măng", symbol: "bao" },
  { id: "c", code: "GD", name: "Gạch đặc", symbol: "viên" },
];
const positions = [
  { material_id: "a", on_hand_base_quantity: "10", available_base_quantity: "8", inventory_value_vnd: "3000000" },
  { material_id: "b", on_hand_base_quantity: "100", available_base_quantity: "100", inventory_value_vnd: "9000000" },
  { material_id: "c", on_hand_base_quantity: "500", available_base_quantity: "500", inventory_value_vnd: "600000" },
];

it("counts what is left to sell after deliveries waiting and orders promised, out of stock first", () => {
  const rows = stockRows(materials, positions, new Map([["a", "8"], ["b", "20.5"]]), new Set(["c"]));
  expect(rows.map((row) => [row.name, row.available, row.held, row.state])).toEqual([
    ["Cát đen", "0", "10", "het"],
    ["Gạch đặc", "500", "0", "sap-het"],
    ["Xi măng", "79.5", "20.5", "con"],
  ]);
});

it("treats a material with no stock row as out of stock", () => {
  const rows = stockRows([{ id: "z", code: "Z", name: "Đá 1x2", symbol: "m3" }], [], new Map(), new Set());
  expect(rows[0]).toMatchObject({ onHand: "0", available: "0", state: "het" });
});

it("filters by state and by name without diacritics", () => {
  const rows = stockRows(materials, positions, new Map(), new Set(["c"]));
  expect(filterStock(rows, "sap-het", "").map((row) => row.id)).toEqual(["c"]);
  expect(filterStock(rows, "tat-ca", "gach dac").map((row) => row.id)).toEqual(["c"]);
  expect(filterStock(rows, "tat-ca", "xm").map((row) => row.id)).toEqual(["b"]);
  expect(stockFilter("het")).toBe("het");
  expect(stockFilter("nonsense")).toBe("tat-ca");
});

it("adds the value of stock only over the counted goods, and only when each of them has one", () => {
  const all = new Set(["a", "b", "c", "d"]);
  expect(stockValue(positions, all)).toBe(12_600_000n);
  expect(stockValue(positions, new Set(["b"]))).toBe(9_000_000n);
  expect(stockValue(positions, new Set())).toBe(0n);
  const unreadable = [...positions, { material_id: "d", on_hand_base_quantity: "1", available_base_quantity: "1", inventory_value_vnd: null }];
  expect(stockValue(unreadable, all)).toBeNull();
  // A material left out (not counted) does not hide the money of the others.
  expect(stockValue(unreadable, new Set(["a"]))).toBe(3_000_000n);
});

it("treats goods received, top-ups and the opening / sample quantities as not counted", () => {
  expect(isRealCount(null)).toBe(true);
  expect(isRealCount("Đếm lệch do vỡ 2 bao")).toBe(true);
  expect(isRealCount("Hàng về: xe anh Toàn")).toBe(false);
  expect(isRealCount("Bù tồn trước khi giao theo sổ bán hàng 12.26 ngày 2026-12-14 (giá vốn 85% giá bán)")).toBe(false);
  expect(isRealCount("Kiểm kho theo lệnh Owner 15/11/2026: đặt tồn 1000 đơn vị gốc (giá vốn: 85% bảng giá bán)")).toBe(false);
  expect(isRealCount("Tồn đầu kỳ theo sổ bán hàng 11.26")).toBe(false);
  expect(isRealCount("Owner 16/11/2026: kiểm kho thêm 50.000 viên mỗi loại gạch (giá vốn 85% giá bán chung)")).toBe(false);
  const counted = countedMaterials(new Set(["approved"]), [
    { stock_count_id: "approved", material_id: "a", reason: null },
    { stock_count_id: "approved", material_id: "b", reason: "Bù tồn trước khi giao" },
    { stock_count_id: "open", material_id: "c", reason: null },
  ]);
  expect([...counted]).toEqual(["a"]);
});

it("filters the materials never counted", () => {
  const rows = stockRows(materials.map((row) => ({ ...row, counted: row.id === "b" })), positions, new Map(), new Set());
  expect(filterStock(rows, "chua-dem", "").map((row) => row.id)).toEqual(["a", "c"]);
  expect(stockFilter("chua-dem")).toBe("chua-dem");
});
