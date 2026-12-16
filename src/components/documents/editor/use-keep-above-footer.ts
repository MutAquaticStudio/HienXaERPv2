"use client";

import { useEffect, type RefObject } from "react";

const GAP = 12;
/** Inputs that are typed into while the total panel is pinned: the material search and each line's quantity. */
const WATCHED = ".doc-editor-search input, .doc-editor-lines input";

/** How far down the screen is still visible: above the pinned total panel and above a phone keyboard. */
export function visibleBottom(footer: DOMRect | null, pinned: boolean, viewport: { offsetTop: number; height: number } | null, innerHeight: number) {
  const screenBottom = viewport ? viewport.offsetTop + viewport.height : innerHeight;
  return Math.min(screenBottom, pinned && footer ? footer.top : Number.POSITIVE_INFINITY) - GAP;
}

/** Pixels to scroll so `box` sits above `bottom` (and below `top`); 0 when it is already in view. */
export function scrollNeeded(box: { top: number; bottom: number }, top: number, bottom: number, room = 0) {
  if (box.bottom + room > bottom) return Math.min(box.bottom + room - bottom, box.top - top);
  return box.top < top ? box.top - top : 0;
}

/**
 * Below 1440px the order total is pinned to the bottom of the screen. When the material search or a quantity box is
 * focused — also once a phone keyboard has opened — scroll it up so neither the total panel nor the keyboard covers it.
 * The search gets extra room under it for its suggestion list.
 */
export function useKeepAboveFooter(formRef: RefObject<HTMLElement | null>, footerRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    let target: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reveal = () => {
      if (!target || !target.isConnected || document.activeElement !== target) return;
      const footer = footerRef.current;
      const pinned = !!footer && getComputedStyle(footer).position === "sticky";
      const viewport = window.visualViewport;
      const bottom = visibleBottom(footer?.getBoundingClientRect() ?? null, pinned, viewport ? { offsetTop: viewport.offsetTop, height: viewport.height } : null, window.innerHeight);
      const header = document.querySelector(".utility-bar")?.getBoundingClientRect();
      const top = (viewport?.offsetTop ?? 0) + Math.max(0, header?.bottom ?? 0) + GAP;
      const room = target.closest(".doc-editor-search") ? Math.min(240, Math.max(0, bottom - top) / 2) : 0;
      const delta = scrollNeeded(target.getBoundingClientRect(), top, bottom, room);
      if (Math.abs(delta) < 2) return;
      const smooth = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      window.scrollBy({ top: delta, behavior: smooth ? "smooth" : "auto" });
    };
    const onFocus = (event: FocusEvent) => {
      const element = event.target;
      if (!(element instanceof HTMLElement) || !element.matches(WATCHED)) return;
      target = element;
      // Once now, and again after a phone keyboard has had time to open.
      requestAnimationFrame(reveal);
      clearTimeout(timer);
      timer = setTimeout(reveal, 350);
    };
    const onResize = () => { clearTimeout(timer); timer = setTimeout(reveal, 60); };
    form.addEventListener("focusin", onFocus);
    window.visualViewport?.addEventListener("resize", onResize);
    return () => {
      clearTimeout(timer);
      form.removeEventListener("focusin", onFocus);
      window.visualViewport?.removeEventListener("resize", onResize);
    };
  }, [formRef, footerRef]);
}
