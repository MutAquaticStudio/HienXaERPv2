"use client";

import Link from "next/link";
import { Fragment, useState, type ComponentProps } from "react";
import { StatusBadge } from "@/components/ui/status-badge";

type Tone = ComponentProps<typeof StatusBadge>["tone"];

export type CustomerOrderLine = { name: string; quantity: string; unit: string };
export type CustomerOrderDelivery = { id: string; number: string; state: string; tone: Tone; vehicle: string | null; driver: string | null; when: string | null };
export type CustomerOrderRow = {
  id: string; number: string; site: string; state: string; stateTone: Tone; delivery: string; payment: string; total: string; created: string;
  lines: CustomerOrderLine[]; deliveries: CustomerOrderDelivery[];
};

/**
 * Tab "Đơn bán" of a customer: a ▸ before each order code opens what the customer ordered (in the unit they ordered it, e.g.
 * "Xe cn to"), the delivery notes with the truck and the person delivering — no need to open the order.
 */
/** Names of the people delivering an order (each once, in delivery order), e.g. "Nhật, Đối". */
function driversOf(row: CustomerOrderRow) {
  return [...new Set(row.deliveries.flatMap((item) => item.driver ? [item.driver] : []))].join(", ");
}

export function CustomerOrdersTable({ rows, showDeliveries }: { rows: CustomerOrderRow[]; showDeliveries: boolean }) {
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const toggle = (id: string) => setOpen((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  return <div className="table-wrap"><table className="customer-orders">
    <thead><tr><th scope="col">Mã đơn</th><th scope="col">Công trình</th><th scope="col">Trạng thái</th><th scope="col">Giao hàng</th><th scope="col">Người giao</th><th scope="col">Thanh toán</th><th scope="col" className="numeric">Tổng tiền</th><th scope="col">Ngày tạo</th></tr></thead>
    <tbody>{rows.map((row) => {
      const expanded = open.has(row.id);
      return <Fragment key={row.id}>
        <tr>
          <td className="mono" data-label="Mã đơn"><span className="order-toggle-cell">
            <button type="button" className="order-toggle" aria-expanded={expanded} aria-controls={`order-detail-${row.id}`}
              aria-label={`${expanded ? "Thu gọn" : "Xem hàng và người giao của"} ${row.number}`} onClick={() => toggle(row.id)}>
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <Link className="code-link" href={`/admin/orders/${row.id}`}>{row.number}</Link></span></td>
          <td data-label="Công trình">{row.site}</td>
          <td data-label="Trạng thái"><StatusBadge tone={row.stateTone}>{row.state}</StatusBadge></td>
          <td data-label="Giao hàng">{row.delivery}</td>
          <td data-label="Người giao">{showDeliveries ? driversOf(row) || "—" : "—"}</td>
          <td data-label="Thanh toán">{row.payment}</td>
          <td className="numeric mono" data-label="Tổng tiền">{row.total}</td>
          <td data-label="Ngày tạo">{row.created}</td>
        </tr>
        {expanded && <tr className="order-detail-row" id={`order-detail-${row.id}`}><td colSpan={8}>
          <div className="order-detail">
            <div><h3>Hàng khách đặt</h3>
              {row.lines.length ? <ul className="order-detail-list">{row.lines.map((line, index) => <li key={index}><span>{line.name}</span>
                <strong className="mono">{line.quantity} {line.unit}</strong></li>)}</ul> : <p className="muted">Chưa có dòng hàng.</p>}</div>
            {showDeliveries && <div><h3>Giao hàng</h3>
              {row.deliveries.length ? <ul className="order-detail-list">{row.deliveries.map((item) => <li key={item.id}>
                <span><Link className="code-link mono" href={`/admin/deliveries/${item.id}`}>{item.number}</Link>
                  <small className="table-subline">Xe: {item.vehicle ?? "Chưa gán xe"} · Người giao: {item.driver ?? "Chưa phân"}{item.when ? ` · ${item.when}` : ""}</small></span>
                <StatusBadge tone={item.tone}>{item.state}</StatusBadge></li>)}</ul> : <p className="muted">Chưa lập phiếu giao.</p>}</div>}
          </div>
        </td></tr>}
      </Fragment>;
    })}</tbody>
  </table></div>;
}
