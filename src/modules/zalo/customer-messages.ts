// D51 (Owner 03/11/2026): the customer is told about an order, a delivery, a payment or a debt by a Zalo message the staff
// send themselves ("Gửi qua Zalo"), free of charge — Zalo has no free way for an OA to message a phone number (only paid
// ZBS template messages). These are the texts the button prepares; the staff can read them before sending.
import { formatBusinessDate, formatBusinessDateTime } from "@/lib/core/business-time";
import { formatVnd, vnd } from "@/lib/core/money";

const money = (value: string | bigint) => formatVnd(vnd(String(value)));
const sign = (company: string | null) => company ? `— ${company}` : "";
const lines = (items: readonly { name: string; quantity: string; unit: string }[]) => items.map((item) => `• ${item.name}: ${item.quantity} ${item.unit}`.trim());

/** zalo.me opens the chat with a Vietnamese mobile number (0912…; +84 / 84 numbers are written back to 0…). */
export function zaloChatLink(phone: string | null | undefined): string | null {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (/^84[35789]\d{8}$/.test(digits)) digits = `0${digits.slice(2)}`;
  return /^0[35789]\d{8}$/.test(digits) ? `https://zalo.me/${digits}` : null;
}

export type OrderMessage = { company: string | null; orderNumber: string; customerName: string; siteName: string; address: string;
  lines: { name: string; quantity: string; unit: string }[]; totalVnd: string; prepaidVnd?: string; deliveryAt: string | null };

export function orderConfirmedMessage(order: OrderMessage) {
  const prepaid = order.prepaidVnd && BigInt(order.prepaidVnd) > 0n ? BigInt(order.prepaidVnd) : 0n;
  return [
    `Xác nhận đơn hàng ${order.orderNumber} ${sign(order.company)}`.trim(),
    `Kính gửi ${order.customerName},`,
    "Cửa hàng đã xác nhận đơn của quý khách:",
    ...lines(order.lines),
    `Tổng tiền: ${money(order.totalVnd)}`,
    ...(prepaid > 0n ? [`Đã trả trước: ${money(prepaid)} · Còn lại: ${money(BigInt(order.totalVnd) - prepaid)}`] : []),
    `Giao tới: ${order.siteName} — ${order.address}`,
    order.deliveryAt ? `Dự kiến giao: ${formatBusinessDateTime(order.deliveryAt)}` : "Ngày giao: cửa hàng sẽ báo sau",
    "Cảm ơn quý khách!",
  ].join("\n");
}

export type DeliveryMessage = { company: string | null; deliveryNumber: string; customerName: string; siteName: string;
  deliveredAt: string | null; receiver: string | null; lines: { name: string; quantity: string; unit: string }[]; partial: boolean };

export function deliveryDoneMessage(delivery: DeliveryMessage) {
  return [
    `Đã giao hàng ${delivery.deliveryNumber} ${sign(delivery.company)}`.trim(),
    `Kính gửi ${delivery.customerName},`,
    `Cửa hàng đã giao tới ${delivery.siteName}${delivery.deliveredAt ? ` lúc ${formatBusinessDateTime(delivery.deliveredAt)}` : ""}${delivery.receiver ? `, người nhận: ${delivery.receiver}` : ""}.`,
    "Hàng đã nhận:",
    ...lines(delivery.lines),
    ...(delivery.partial ? ["Phần còn lại cửa hàng sẽ liên hệ giao sau."] : []),
    "Quý khách kiểm tra giúp, có sai sót xin báo lại cửa hàng. Cảm ơn quý khách!",
  ].join("\n");
}

export type PaymentMessage = { company: string | null; paymentNumber: string; customerName: string; amountVnd: string; paidAt: string;
  outstandingVnd: string | null };

export function paymentReceivedMessage(payment: PaymentMessage) {
  return [
    `Xác nhận đã nhận tiền ${sign(payment.company)}`.trim(),
    `Kính gửi ${payment.customerName},`,
    `Cửa hàng đã nhận ${money(payment.amountVnd)} ngày ${formatBusinessDate(payment.paidAt)} (phiếu thu ${payment.paymentNumber}).`,
    ...(payment.outstandingVnd !== null ? [BigInt(payment.outstandingVnd) > 0n ? `Công nợ hiện tại của quý khách: ${money(payment.outstandingVnd)}.` : "Hiện quý khách không còn công nợ."] : []),
    "Cảm ơn quý khách!",
  ].join("\n");
}

/** One open debt line: the opening balance from the old books, or goods/services taken since (a delivery or a service). */
export type DebtLine = { opening: boolean; orderKey: string; recordedAt: string; dueDate: string; siteName: string | null; outstandingVnd: string };
export type DebtMessage = { customerName: string; today: string; lines: DebtLine[];
  bank: { bankName: string | null; accountNumber: string; holder: string | null } | null; transferNote: string | null };

/** Owner 16/12: money in the reminder is written 1.250.000 đ. */
const dong = (value: bigint) => `${value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} đ`;
const ddmmyyyy = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
const dayBefore = (day: string) => new Date(Date.parse(`${day.slice(0, 10)}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
const businessDay = (instant: string) => instant.length <= 10 ? instant : new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(instant));

/** Orders taken since the old books, newest first: one entry per order (an order delivered in several trips is summed). */
export function debtOrders(lines: readonly DebtLine[]) {
  const orders = new Map<string, { day: string; siteName: string | null; amount: bigint }>();
  for (const line of lines) {
    const amount = BigInt(line.outstandingVnd);
    if (line.opening || amount <= 0n) continue;
    const day = businessDay(line.recordedAt);
    const order = orders.get(line.orderKey);
    if (order) { order.amount += amount; if (day > order.day) order.day = day; order.siteName ??= line.siteName; }
    else orders.set(line.orderKey, { day, siteName: line.siteName, amount });
  }
  return [...orders.values()].sort((a, b) => b.day.localeCompare(a.day));
}

/**
 * Owner 16/12: the reminder is short and in plain words — the old debt (up to the month the opening balance closes), the goods
 * taken since (with the number of orders), the total and where to transfer. A part that is 0 is left out. Orders are listed
 * only on request (`withOrders`): the 10 newest, then "và X đơn khác".
 */
export function debtReminderMessage(debt: DebtMessage, { withOrders = false }: { withOrders?: boolean } = {}) {
  const owed = debt.lines.filter((line) => BigInt(line.outstandingVnd) > 0n);
  const opening = owed.filter((line) => line.opening);
  const oldVnd = opening.reduce((sum, line) => sum + BigInt(line.outstandingVnd), 0n);
  const orders = debtOrders(owed);
  const newVnd = orders.reduce((sum, order) => sum + order.amount, 0n);
  // The opening balance falls due on the first day after the old books close (01/11 → "đến hết tháng 10").
  const cutoff = opening.length ? dayBefore(opening.map((line) => line.dueDate).sort().at(-1)!) : null;
  const oldMonth = cutoff ? `${cutoff.slice(5, 7)}/${cutoff.slice(0, 4)}` : "";
  const since = cutoff ? dayAfterMonth(cutoff) : orders.map((order) => order.day).sort()[0];
  const sinceMonth = since ? (since.slice(0, 4) === debt.today.slice(0, 4) ? String(Number(since.slice(5, 7))) : `${Number(since.slice(5, 7))}/${since.slice(0, 4)}`) : "";
  const bank = debt.bank;
  const account = bank ? [bank.bankName, bank.accountNumber, bank.holder && `(${bank.holder})`].filter(Boolean).join(" ") : null;
  const listed = withOrders ? orders.slice(0, 10) : [];
  return [
    `Chào anh/chị ${debt.customerName}, Hiền Xa gửi số tiền hàng còn nợ đến ngày ${ddmmyyyy(debt.today)}:`,
    ...(oldVnd > 0n ? [`- Nợ cũ đến hết tháng ${oldMonth}: ${dong(oldVnd)}`] : []),
    ...(newVnd > 0n ? [`- Hàng lấy từ tháng ${sinceMonth} đến nay: ${dong(newVnd)} (${orders.length} đơn)`] : []),
    `Tổng cộng: ${dong(oldVnd + newVnd)}`,
    ...(listed.length ? ["", "Các đơn gần nhất:", ...listed.map((order) => `- ${ddmmyyyy(order.day)}${order.siteName ? ` · ${order.siteName}` : ""}: ${dong(order.amount)}`),
      ...(orders.length > listed.length ? [`và ${orders.length - listed.length} đơn khác`] : []), ""] : []),
    account
      ? `Anh/chị chuyển khoản giúp vào tài khoản ${account}${debt.transferNote ? `, nội dung: ${debt.transferNote}` : ""}. Cảm ơn anh/chị.`
      : "Anh/chị thanh toán giúp Hiền Xa. Cảm ơn anh/chị.",
  ].join("\n");
}

/** The first day of the month after `day` (YYYY-MM-DD). */
function dayAfterMonth(day: string) {
  const year = Number(day.slice(0, 4)), month = Number(day.slice(5, 7));
  return month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, "0")}-01`;
}
