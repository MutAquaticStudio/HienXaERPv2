import { redirect } from "next/navigation";

const INVENTORY_TAB_PATH = "/admin/kho?tab=ton-kho";

/** V42 (Owner 17/12/2026): "Tồn kho" is now a tab of Kho; old links and bookmarks keep their filters. */
export default async function InventoryRedirect({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (key === "tab") continue;
    for (const item of Array.isArray(value) ? value : value ? [value] : []) search.append(key, item);
  }
  redirect(search.size ? `${INVENTORY_TAB_PATH}&${search}` : INVENTORY_TAB_PATH);
}
