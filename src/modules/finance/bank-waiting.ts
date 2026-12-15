/** D42: why a bank movement from SePay waits for the accountant. */
export const BANK_REASON: Record<string, string> = {
  no_match: "Nội dung không có mã đơn hoặc mã khách",
  customer_mismatch: "Mã đơn / mã yêu cầu và mã khách không khớp nhau",
  request_already_paid: "Khách chuyển lại cho yêu cầu thanh toán đã trả đủ — gọi khách xác nhận trước khi ghi",
  ambiguous_customer: "Mã khách trùng nhiều khách hàng",
  customer_inactive: "Khách hàng đã ngừng",
  post_failed: "Người bật tự ghi sổ không còn quyền — bật lại ở tài khoản ngân hàng",
  // D96 (F1): the receipt made from it was reversed; choose the right customer and "Ghi thu" again.
  reversed: "Phiếu thu đã ghi cho giao dịch này bị đảo — chọn đúng khách rồi ghi thu lại",
};

export type WaitingCustomer = { id: string; code: string; name: string; phone: string | null };

/** Lower case, no Vietnamese marks, words split by single spaces: "Anh Hòa 125" → "anh hoa 125". */
export function plainWords(value: string) {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Sổ quỹ gọn phần 3: khách có vẻ là người chuyển, để kế toán bấm một nút thay vì dò danh sách.
 * Chỉ là gợi ý trên màn hình (người dùng vẫn bấm chọn); ghi sổ và kiểm tra vẫn do resolve_bank_transaction.
 * Thứ tự: khách hệ thống đã nhận ra (customer_id), rồi khách có mã, số điện thoại hoặc tên đầy đủ nằm trong nội dung chuyển khoản.
 */
export function suggestCustomers(content: string | null, customers: readonly WaitingCustomer[], knownId: string | null, limit = 3) {
  const text = ` ${plainWords(content ?? "")} `;
  const digits = (content ?? "").replace(/\D+/g, " ");
  const found: WaitingCustomer[] = [];
  const known = knownId ? customers.find((customer) => customer.id === knownId) : undefined;
  if (known) found.push(known);
  for (const customer of customers) {
    if (found.length >= limit) break;
    if (customer === known) continue;
    const code = plainWords(customer.code);
    const name = plainWords(customer.name);
    const phone = (customer.phone ?? "").replace(/\D+/g, "");
    const byCode = code.length >= 3 && text.includes(` ${code} `);
    const byName = (name.includes(" ") || name.length >= 6) && text.includes(` ${name} `);
    const byPhone = phone.length >= 9 && ` ${digits} `.includes(` ${phone} `);
    if (byCode || byName || byPhone) found.push(customer);
  }
  return found;
}
