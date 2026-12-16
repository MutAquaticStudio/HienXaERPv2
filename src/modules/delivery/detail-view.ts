/**
 * Chi tiết phiếu giao (16/12): the address to show and to open in Google Maps — the site name (which often carries the
 * street, "ngõ 91/20") followed by the saved address, without repeating it. `thin` when only a city like "Hà Nội" is known.
 */
export function deliveryAddress(siteName: string | null, address: string | null) {
  const site = siteName?.trim() ?? "";
  const saved = address?.trim() ?? "";
  const text = !site ? saved : !saved || site.toLowerCase().includes(saved.toLowerCase()) ? site : `${site}, ${saved}`;
  return { text, thin: text.length < 15 };
}

/** "≈ 150 kg · Đã lấy lên xe 3 bao" — the notes under a goods line; empty parts are left out. */
export function goodsNote(parts: (string | false | null | undefined)[]) {
  return parts.filter((part): part is string => !!part).join(" · ");
}
