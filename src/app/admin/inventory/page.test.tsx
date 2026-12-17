import { expect, it, vi } from "vitest";

const redirect = vi.hoisted(() => vi.fn((target: string) => { throw new Error(`REDIRECT ${target}`); }));
vi.mock("next/navigation", () => ({ redirect }));

import InventoryRedirect from "./page";

// V42 (Owner 17/12/2026): the old "Tồn kho" address opens the "Tồn kho" tab of Kho with the same filters.
it("sends the old address to the Tồn kho tab of Kho", async () => {
  await expect(InventoryRedirect({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT /admin/kho?tab=ton-kho");
});

it("keeps the filters of an old link", async () => {
  await expect(InventoryRedirect({ searchParams: Promise.resolve({ warehouse: "w1", material: "m1", tab: "x" }) }))
    .rejects.toThrow("REDIRECT /admin/kho?tab=ton-kho&warehouse=w1&material=m1");
});
