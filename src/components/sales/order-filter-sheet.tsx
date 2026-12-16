"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/**
 * Phone layout of the order list filters: the seller and date fields fold behind a "Lọc" button and open in a sheet
 * that slides up from the bottom. The fields stay inside the surrounding AutoFilterForm, so they apply exactly as on
 * a computer (URL ?seller=, ?createdFrom=…). From 768px wide the button and the sheet frame are hidden by CSS and the
 * fields show in place, as before.
 */
export function OrderFilterSheet({ activeCount, clearHref, children }: { activeCount: number; clearHref?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const titleId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (!open) {
      if (wasOpen.current) buttonRef.current?.focus();
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    panelRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; document.removeEventListener("keydown", onKey); };
  }, [open]);

  return <>
    <button ref={buttonRef} type="button" className="orders-filter-toggle" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(true)}>
      Lọc{activeCount > 0 && <span className="orders-filter-badge" aria-label={`${activeCount} bộ lọc đang bật`}>{activeCount}</span>}
    </button>
    <div className="orders-filter-more" data-open={open || undefined}>
      <button type="button" className="orders-filter-backdrop" tabIndex={-1} aria-hidden="true" onClick={() => setOpen(false)} />
      <div ref={panelRef} id={panelId} className="orders-filter-panel" tabIndex={-1}
        {...(open ? { role: "dialog", "aria-modal": true, "aria-labelledby": titleId } : {})}>
        <div className="orders-filter-head"><h2 id={titleId}>Lọc đơn bán</h2>
          <button type="button" className="button button-secondary" onClick={() => setOpen(false)}>Xong</button></div>
        {children}
        {clearHref && <div className="orders-filter-foot"><Link className="code-link" href={clearHref} onClick={() => setOpen(false)}>Xóa bộ lọc</Link></div>}
      </div>
    </div>
  </>;
}
