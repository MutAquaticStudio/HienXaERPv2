import { expect, it } from "vitest";
import { filterStock, stockFilter, stockRows, stockValue } from "./simple-stock";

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

it("adds the value of stock only when every position has one", () => {
  expect(stockValue(positions)).toBe(12_600_000n);
  expect(stockValue([...positions, { material_id: "d", on_hand_base_quantity: "1", available_base_quantity: "1", inventory_value_vnd: null }])).toBeNull();
});
