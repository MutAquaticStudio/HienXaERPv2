import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import styles from "@/components/portal/portal.module.css";
import { PortalOrderForm } from "@/components/portal/portal-order-form";
import { businessDay, shiftBusinessDay } from "@/lib/core/business-time";
import { getPortalCatalog } from "@/modules/portal/order-actions";
import { getCustomerPortalOrder, loadOrderedReport } from "@/modules/portal/actions";
import { frequentGoods } from "@/modules/portal/frequent-goods";
import { ORDERED_REPORT_MAX_DAYS } from "@/modules/portal/ordered-report";
import { reorderLines } from "@/modules/portal/reorder";

export default async function CustomerNewOrderPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const catalog = await getPortalCatalog((await cookies()).get("hx_customer_id")?.value);
  // FB18: "Đặt lại" opens this form with an earlier order's goods at today's prices.
  const from = (await searchParams).from;
  // Cổng khách dễ tìm hàng: what this customer bought again and again in the last three months comes first. It is read from
  // their own "Báo cáo hàng đã đặt"; when that cannot be read the form simply lists the goods by group.
  const today = businessDay();
  const [initial, bought] = await Promise.all([
    from && /^[0-9a-f-]{36}$/i.test(from) ? getCustomerPortalOrder(from).then((order) => reorderLines(order, catalog)).catch(() => undefined) : undefined,
    loadOrderedReport({ customerId: catalog.customer.id, from: shiftBusinessDay(today, -(ORDERED_REPORT_MAX_DAYS - 1)), to: today }).catch(() => null),
  ]);
  return (
    <div className={styles.page}>
      <header className={styles.pageHead}>
        <Link className={styles.backButton} href="/customer" aria-label="Quay lại"><ChevronLeft aria-hidden size={20} /></Link>
        <div><p>Giá theo bảng giá của bạn</p><h1>Đặt hàng</h1></div>
      </header>
      <PortalOrderForm catalog={catalog} operationId={randomUUID()} initial={initial} frequent={bought?.status === "ok" ? frequentGoods(bought.report) : undefined} />
    </div>
  );
}
