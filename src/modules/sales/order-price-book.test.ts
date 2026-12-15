import { expect, it } from "vitest";
import type { PriceRule } from "@/modules/pricing/resolve-price";
import { bookPrices, bookReason, isBookPrice, pricedUom } from "./order-price-book";

const rule = (over: Partial<PriceRule>): PriceRule => ({ id: Math.random().toString(), branchId: "b", scope: "DEFAULT", priceUomId: "xe", unitPriceVnd: "400000",
  version: 1, sourceType: "LIST", effectiveFrom: "2026-01-01T00:00:00Z", active: true, materialId: "da", ...over });
const rules = [rule({}), rule({ scope: "CUSTOMER_TIER", customerTierCode: "KH063", unitPriceVnd: "350000" }),
  rule({ scope: "CUSTOMER_MATERIAL", customerId: "c1", unitPriceVnd: "380000" }), rule({ materialId: "xm", priceUomId: "bao", unitPriceVnd: "90000" })];
const materials = [{ id: "da", groupId: "g" }, { id: "xm", groupId: "g" }];
const at = new Date("2026-12-15T00:00:00Z");

it("prices each material in each unit with the server's rule order", () => {
  expect(bookPrices({ branchId: "b", customerId: "c1", tierCode: "KH063", at, rules, materials })).toEqual({ da: { xe: "380000" }, xm: { bao: "90000" } });
  expect(bookPrices({ branchId: "b", customerId: "", tierCode: "KH063", at, rules, materials }).da).toEqual({ xe: "350000" });
  expect(bookPrices({ branchId: "b", customerId: "", at, rules, materials }).da).toEqual({ xe: "400000" });
});

it("starts in the first unit with a price and marks prices taken from a list", () => {
  expect(pricedUom(["khoi", "xe"], { xe: "400000" })).toBe("xe");
  expect(pricedUom(["khoi", "xe"], undefined)).toBe("khoi");
  expect(isBookPrice(bookReason("Vang 132"))).toBe(true);
  expect(isBookPrice("Giá công trình đã thỏa thuận")).toBe(false);
});
