"use client";

import { useEffect } from "react";

/** What keeps its own click inside a clickable row or card: links, buttons, form fields, folded sections. */
const OWN_CLICK = "a, button, input, select, textarea, label, summary, [role='button'], [contenteditable='true']";

/**
 * Owner 20/12/2026: a whole row or card opens its record, not just the customer's name. A row says where it goes with
 * `data-row-href`; the click is handed to the row's own link to that place (so the browser and Next.js treat it as that
 * link: Ctrl/⌘ opens a new tab, keyboard users still tab to the link). Buttons and links inside the row keep their own
 * click, and selecting text to copy does not open anything.
 */
export function handleRowClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const row = target.closest<HTMLElement>("[data-row-href]");
  if (!row) return;
  const own = target.closest(OWN_CLICK);
  if (own && row.contains(own)) return;
  if (window.getSelection()?.toString()) return;
  const href = row.dataset.rowHref;
  if (!href) return;
  const link = [...row.querySelectorAll<HTMLAnchorElement>("a[href]")].find((item) => item.getAttribute("href") === href);
  if (link) {
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey, altKey: event.altKey }));
    return;
  }
  if (event.ctrlKey || event.metaKey) window.open(href, "_blank", "noopener");
  else window.location.assign(href);
}

/** Mounted once by the app shells; listens on the document so server-rendered lists need no client code of their own. */
export function RowClick() {
  useEffect(() => {
    document.addEventListener("click", handleRowClick);
    return () => document.removeEventListener("click", handleRowClick);
  }, []);
  return null;
}
