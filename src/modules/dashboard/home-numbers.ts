/** undefined = không có quyền xem (ẩn ô); null = đọc lỗi (hiện "—"). */
export type TodayNumbers = {
  soldVnd: bigint | null | undefined;
  receivedVnd: bigint | null | undefined;
  owedVnd: bigint | null | undefined;
  overdueVnd: bigint | null | undefined;
};

/** Tổng giá trị đơn bán đã xác nhận (đơn hủy không tính). */
export function sumTodayOrders(rows: { total_vnd: string; commercial_state: string }[]): bigint {
  return rows.filter((row) => row.commercial_state !== "CANCELLED" && row.commercial_state !== "DRAFT")
    .reduce((sum, row) => sum + BigInt(row.total_vnd || "0"), 0n);
}

/** Tổng phiếu thu của khách; phiếu bị hủy và chính phiếu hủy đều không tính. */
export function sumTodayReceipts(rows: { id: string; amount_vnd: string; reversal_of_payment_id: string | null }[]): bigint {
  const reversed = new Set(rows.map((row) => row.reversal_of_payment_id).filter((id): id is string => !!id));
  return rows.filter((row) => !row.reversal_of_payment_id && !reversed.has(row.id))
    .reduce((sum, row) => sum + BigInt(row.amount_vnd || "0"), 0n);
}
