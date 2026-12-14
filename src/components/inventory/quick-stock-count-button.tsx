"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { ClipboardCheck } from "lucide-react";
import { OpenStockCountButton } from "@/components/inventory/open-stock-count-button";
import { openStockCountAction } from "@/modules/inventory/actions";

function Submit({ onClick }: { onClick: () => void }) {
  const { pending } = useFormStatus();
  return <button className="button button-secondary" type="submit" disabled={pending} onClick={onClick}><ClipboardCheck aria-hidden size={18} />{pending ? "Đang mở..." : "Đếm kho"}</button>;
}

/**
 * "Đếm kho" (Kho gọn): with one warehouse the count opens at once, the book cut off at the moment of the tap, and the count
 * sheet lists every material in stock. With several warehouses the usual popup asks which one.
 */
export function QuickStockCountButton({ warehouses }: { warehouses: { id: string; name: string }[] }) {
  const cutoff = useRef<HTMLInputElement>(null);
  const operation = useRef<HTMLInputElement>(null);
  if (warehouses.length !== 1) return <OpenStockCountButton warehouses={warehouses} />;
  // Set on the first tap (the click runs before the form is read), so a second tap sends the very same command.
  const stamp = () => {
    if (cutoff.current && !cutoff.current.value) cutoff.current.value = new Date().toISOString();
    if (operation.current && !operation.current.value) operation.current.value = crypto.randomUUID();
  };
  return <form action={openStockCountAction}>
    <input type="hidden" name="warehouseId" value={warehouses[0].id} />
    <input ref={cutoff} type="hidden" name="cutoffAt" defaultValue="" />
    <input ref={operation} type="hidden" name="operationId" defaultValue="" />
    <Submit onClick={stamp} />
  </form>;
}
