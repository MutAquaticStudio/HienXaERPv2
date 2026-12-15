import { ReliableCommandForm } from "@/components/reliable-command-form";
import type { CommandOutcome } from "@/lib/core/command-outcome";
import { formatQuantity } from "@/lib/core/quantity";

export type ReceiveAllLine = { id: string; name: string; unit: string; remaining: string };

/**
 * Mua hàng gọn (phần 3): one tap when everything still due has arrived. It sends every open line with its remaining quantity
 * through the same receive / supplier-verify command as the line-by-line form below it, so stock, payable and the order state
 * are booked by the database exactly as before. A short delivery is still entered line by line.
 */
export function ReceiveAllForm({ toWarehouse, purchaseOrderId, lines, scope, operationId, receivedAt, action }: {
  toWarehouse: boolean; purchaseOrderId: string; lines: ReceiveAllLine[]; scope: string; operationId: string; receivedAt: string;
  action: (form: FormData) => Promise<CommandOutcome>;
}) {
  if (!lines.length) return null;
  return <section className="card card-pad receive-all" aria-labelledby="receive-all-title" id="hang-ve-du">
    <h2 id="receive-all-title">{toWarehouse ? "Hàng về đủ chưa?" : "NCC đã giao đủ chưa?"}</h2>
    <ul className="receive-all-lines">{lines.map((line) => <li key={line.id}><span>{line.name}</span><strong>{formatQuantity(line.remaining)} {line.unit}</strong></li>)}</ul>
    <ReliableCommandForm action={action} command={toWarehouse ? "receive_purchase_order" : "verify_supplier_fulfillment"} scope={scope} operationId={operationId}>
      <input type="hidden" name="purchaseOrderId" value={purchaseOrderId} />
      {toWarehouse && <input type="hidden" name="receivedAt" value={receivedAt} />}
      {lines.map((line) => <span key={line.id} hidden><input type="hidden" name="purchaseOrderLineId" value={line.id} /><input type="hidden" name="quantity" value={line.remaining} /></span>)}
      <button className="button button-primary action-full receive-all-button" type="submit">{toWarehouse ? "Hàng về đủ" : "NCC đã giao đủ"}</button>
      <p className="muted">{toWarehouse ? "Cộng đủ số trên vào kho và ghi nợ NCC theo giá đơn." : "Ghi nhận NCC đã giao đủ số trên tới công trình và ghi nợ NCC theo giá đơn."} <a className="code-link" href="#nhan-hang">Về thiếu? Nhập từng dòng</a></p>
    </ReliableCommandForm>
  </section>;
}
