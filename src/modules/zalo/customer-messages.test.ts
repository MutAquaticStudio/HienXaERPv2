import { describe, expect, it } from "vitest";

import { debtReminderMessage, deliveryDoneMessage, orderConfirmedMessage, paymentReceivedMessage, zaloChatLink } from "./customer-messages";

describe("D51: the texts staff send the customer by Zalo", () => {
  it("opens the customer's Zalo chat only for a Vietnamese mobile number", () => {
    expect(zaloChatLink("0912 345 678")).toBe("https://zalo.me/0912345678");
    expect(zaloChatLink("+84 912-345-678")).toBe("https://zalo.me/0912345678");
    expect(zaloChatLink("84912345678")).toBe("https://zalo.me/0912345678");
    expect(zaloChatLink("024 3555 1234")).toBeNull();
    expect(zaloChatLink(null)).toBeNull();
  });

  it("confirms an order with its lines, total, prepayment, place and time", () => {
    const text = orderConfirmedMessage({ company: "VLXD Hiền Xa", orderNumber: "SO-2026-000080", customerName: "Công ty An Phát", siteName: "Đại Mỗ",
      address: "Số 1 Đại Mỗ", lines: [{ name: "Xi măng PCB40", quantity: "20", unit: "bao" }], totalVnd: "1900000", prepaidVnd: "500000",
      deliveryAt: "2026-11-04T01:00:00Z" });
    expect(text.split("\n")[0]).toBe("Xác nhận đơn hàng SO-2026-000080 — VLXD Hiền Xa");
    expect(text).toContain("• Xi măng PCB40: 20 bao");
    expect(text).toMatch(/Tổng tiền: 1\.900\.000/);
    expect(text).toMatch(/Đã trả trước: 500\.000.*Còn lại: 1\.400\.000/);
    expect(text).toContain("Giao tới: Đại Mỗ — Số 1 Đại Mỗ");
    expect(text).toMatch(/Dự kiến giao: .*04\/11\/2026/);
    expect(orderConfirmedMessage({ company: null, orderNumber: "SO-1", customerName: "A", siteName: "B", address: "C", lines: [], totalVnd: "0", deliveryAt: null }))
      .toContain("Ngày giao: cửa hàng sẽ báo sau");
  });

  it("reports a delivery with what was received, and says when the rest comes later", () => {
    const text = deliveryDoneMessage({ company: null, deliveryNumber: "DL-041", customerName: "An Phát", siteName: "Đại Mỗ", deliveredAt: "2026-11-03T03:00:00Z",
      receiver: "Anh Nam", lines: [{ name: "Cát vàng", quantity: "5", unit: "m³" }], partial: true });
    expect(text.split("\n")[0]).toBe("Đã giao hàng DL-041");
    expect(text).toMatch(/Cửa hàng đã giao tới Đại Mỗ lúc .*, người nhận: Anh Nam\./);
    expect(text).toContain("• Cát vàng: 5 m³");
    expect(text).toContain("Phần còn lại cửa hàng sẽ liên hệ giao sau.");
  });

  it("confirms a payment and the debt still open", () => {
    const text = paymentReceivedMessage({ company: "Hiền Xa", paymentNumber: "REC-075", customerName: "An Phát", amountVnd: "2000000", paidAt: "2026-11-03T03:00:00Z", outstandingVnd: "300000" });
    expect(text).toMatch(/Cửa hàng đã nhận 2\.000\.000.*ngày 03\/11\/2026 \(phiếu thu REC-075\)\./);
    expect(text).toMatch(/Công nợ hiện tại của quý khách: 300\.000/);
    expect(paymentReceivedMessage({ company: null, paymentNumber: "R", customerName: "A", amountVnd: "1", paidAt: "2026-11-03T03:00:00Z", outstandingVnd: "0" }))
      .toContain("Hiện quý khách không còn công nợ.");
  });

  const bank = { bankName: "Vietcombank", accountNumber: "0123456789", holder: "CONG TY HIEN XA" };
  const order = (key: string, day: string, amount: string, site: string | null = null) =>
    ({ opening: false, orderKey: key, recordedAt: `${day}T03:00:00Z`, dueDate: day, siteName: site, outstandingVnd: amount });

  it("writes the old debt in plain words, drops a zero part and never uses accounting words", () => {
    const text = debtReminderMessage({ customerName: "An Phát", today: "2026-12-16", bank, transferNote: "TT KH01",
      lines: [{ opening: true, orderKey: "o", recordedAt: "2026-12-08T01:00:00Z", dueDate: "2026-11-01", siteName: null, outstandingVnd: "12500000" }] });
    expect(text).toBe([
      "Chào anh/chị An Phát, Hiền Xa gửi số tiền hàng còn nợ đến ngày 16/12/2026:",
      "- Nợ cũ đến hết tháng 10/2026: 12.500.000 đ",
      "Tổng cộng: 12.500.000 đ",
      "Anh/chị chuyển khoản giúp vào tài khoản Vietcombank 0123456789 (CONG TY HIEN XA), nội dung: TT KH01. Cảm ơn anh/chị.",
    ].join("\n"));
    expect(text).not.toMatch(/đầu kỳ|(?<!chuyển |tài )khoản|phải thu|chứng từ|₫/i);
  });

  it("counts orders (an order in several trips once), sums them and lists the 10 newest only on request", () => {
    const lines = [
      { opening: true, orderKey: "x", recordedAt: "2026-12-08T01:00:00Z", dueDate: "2026-11-01", siteName: null, outstandingVnd: "1000000" },
      ...Array.from({ length: 12 }, (_, i) => order(`o${i}`, `2026-11-${String(i + 10).padStart(2, "0")}`, "250000", i === 11 ? "Tây Mỗ" : null)),
      order("o11", "2026-11-25", "100000"),
      order("paid", "2026-11-30", "0"),
    ];
    const text = debtReminderMessage({ customerName: "B", today: "2026-12-16", bank: null, transferNote: null, lines });
    expect(text).toContain("- Hàng lấy từ tháng 11 đến nay: 3.100.000 đ (12 đơn)");
    expect(text).toContain("Tổng cộng: 4.100.000 đ");
    expect(text).toContain("Anh/chị thanh toán giúp Hiền Xa. Cảm ơn anh/chị.");
    expect(text).not.toContain("Các đơn gần nhất");
    const list = debtReminderMessage({ customerName: "B", today: "2026-12-16", bank: null, transferNote: null, lines }, { withOrders: true });
    expect(list).toContain("- 25/11/2026 · Tây Mỗ: 350.000 đ");
    expect(list.split("\n").filter((line) => /^- \d\d\//.test(line))).toHaveLength(10);
    expect(list).toContain("và 2 đơn khác");
  });

  it("starts the new goods at the first order's month when there is no old debt", () => {
    const text = debtReminderMessage({ customerName: "C", today: "2027-01-05", bank: null, transferNote: null, lines: [order("a", "2026-12-03", "500000")] });
    expect(text).toContain("- Hàng lấy từ tháng 12/2026 đến nay: 500.000 đ (1 đơn)");
    expect(text).not.toContain("Nợ cũ");
  });
});
