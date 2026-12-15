import { resolvePrice, type PriceRule } from "@/modules/pricing/resolve-price";

/** Prices by material, then by unit: VND per unit as text. */
export type BookPrices = Record<string, Record<string, string>>;
export type PriceBookGroup = { code: string; name: string };
export type OrderPriceBook = {
  /** The customer's own price group, if any ("mỗi nhà một giá": each house has its group). */
  customerGroup: PriceBookGroup | null;
  /** Every active group, to price this order from another one. */
  groups: PriceBookGroup[];
  /** What the order is priced from: the customer's own prices (null), a group's code, or "" for the common list. */
  book: string | null;
  prices: BookPrices;
};

/** The reason kept on a line priced from another group's list, so it can be told apart from a typed price. */
export const BOOK_REASON_PREFIX = "Theo bảng giá ";
export const bookReason = (name: string) => `${BOOK_REASON_PREFIX}${name}`;
export const isBookPrice = (reason: string) => reason.startsWith(BOOK_REASON_PREFIX);

/**
 * Resolves, with the same rule order as the server (customer > customer group > price group > common list), the price of
 * every material in each unit that has one. With `customerId` empty only group and common prices count, which is how an
 * order is priced from another group's list.
 */
export function bookPrices(input: { branchId: string; customerId: string; tierCode?: string; at: Date; rules: readonly PriceRule[];
  materials: readonly { id: string; groupId: string }[] }): BookPrices {
  const uoms = [...new Set(input.rules.map((rule) => rule.priceUomId))];
  const prices: BookPrices = {};
  for (const material of input.materials) {
    for (const uomId of uoms) {
      try {
        const rule = resolvePrice({ branchId: input.branchId, customerId: input.customerId, customerTierCode: input.tierCode,
          materialId: material.id, materialGroupId: material.groupId, priceUomId: uomId, at: input.at, rules: input.rules });
        (prices[material.id] ??= {})[uomId] = rule.unitPriceVnd;
      } catch { /* no price in this unit */ }
    }
  }
  return prices;
}

/** The unit a newly picked material starts in: the first of its units that has a price, else its first unit. */
export function pricedUom(uomIds: readonly string[], prices: Record<string, string> | undefined) {
  return uomIds.find((id) => prices?.[id]) ?? uomIds[0] ?? "";
}
