import { FilePicker } from "@/components/ui/file-picker";
import { formatQuantity } from "@/lib/core/quantity";
import { returnCaseKindLabel } from "@/modules/delivery/presentation";
import { ReturnCaseHistory } from "@/components/sales/return-case-history";
import { OwnerWorkResultEvidence } from "@/components/delivery/owner-work-result-evidence";
import { DeliveryWorkItemBridge } from "@/components/delivery/work-item-bridge";
import { DeliveryPhotos } from "@/components/delivery/delivery-photos";
import { OpenReturnCaseForm } from "@/components/delivery/open-return-case-form";
import Decimal from "decimal.js";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { Navigation, Phone } from "lucide-react";
import { notFound } from "next/navigation";
import { ActionNotice } from "@/components/sales/action-notice";
import { ButtonLink } from "@/components/ui/button-link";
import { requireInternalPermission } from "@/lib/access/context";
import { formatBusinessDateTime } from "@/lib/core/business-time";
import { createServerSupabase } from "@/lib/supabase/server";
import { assignDeliveryAction, handoffDeliveryAction, resolveReturnCaseAction, submitDeliveryResultAction, uploadDeliveryEvidenceAction, verifyDeliveryAction, submitSupplierDeliveryDoneAction } from "@/modules/delivery/actions";
import { deliveryStateLabel, sourceModeLabel, vehicleStatusLabel } from "@/modules/delivery/presentation";
import { listAssignmentEmployees } from "@/modules/delivery/assignment-options";
import { loadCompanyProfile } from "@/lib/company/profile";
import { SendToCustomerZalo } from "@/components/zalo/send-to-customer";
import { deliveryDoneMessage, zaloChatLink } from "@/modules/zalo/customer-messages";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { deliveryStatus, lateness, lateNote, vehicleName } from "@/modules/delivery/simple-board";
import { deliveryAddress, goodsNote } from "@/modules/delivery/detail-view";
import { directionsHref, telHref } from "@/modules/portal/presentation";

type Delivery = { id: string; sales_order_id: string; customer_id: string; delivery_number: string; execution_state: string; result_kind: string | null; customer_name_snapshot: string; site_name_snapshot: string; delivery_address_snapshot: string; receiver_name_snapshot: string | null; receiver_phone_snapshot: string | null; scheduled_at: string | null; scheduled_end_at: string | null; version: number; employee_id: string | null; vehicle_id: string | null; external_carrier_name: string | null };
type DeliveryLine = { id: string; sales_order_line_id: string; material_name_snapshot: string; source_mode: string; warehouse_id: string | null; planned_base_quantity: string; loaded_base_quantity: string | null; actual_base_quantity: string; accepted_base_quantity: string; billable_base_quantity: string; base_uom_symbol: string };
type Result = { id: string; result_kind: string; receiver_name: string | null; note: string | null; evidence_object_id: string | null; submitted_at: string };
type VerificationLine = { id: string; delivery_line_id: string; accepted_base_quantity: string; billable_base_quantity: string; receivable_amount_vnd: string; inventory_cost_vnd: string | null };
type ReturnCase = { id: string; delivery_verification_line_id: string; case_kind: string; base_quantity: string; reason: string; state: string; version: number };

export default async function DeliveryDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string; error?: string; evidence?: string }> }) {
  const access = await requireInternalPermission("delivery.read");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const [deliveryResult, lineResult, resultResult, assignmentResult, employeeResult, vehicleResult, warehouseResult, scheduleResult, settingsResult] = await Promise.all([
    supabase.from("delivery_read").select("id, sales_order_id, customer_id, delivery_number, execution_state, result_kind, customer_name_snapshot, site_name_snapshot, delivery_address_snapshot, receiver_name_snapshot, receiver_phone_snapshot, scheduled_at, version, employee_id, vehicle_id, external_carrier_name").eq("id", id).eq("branch_id", access.branchId).maybeSingle(),
    supabase.from("delivery_line_read").select("id, sales_order_line_id, material_name_snapshot, source_mode, warehouse_id, planned_base_quantity, loaded_base_quantity, actual_base_quantity, accepted_base_quantity, billable_base_quantity, base_uom_symbol").eq("delivery_id", id).order("id"),
    supabase.from("delivery_results").select("id, result_kind, receiver_name, note, evidence_object_id, submitted_at").eq("delivery_id", id).maybeSingle(),
    supabase.from("delivery_assignments").select("id, assignment_version, employee_id, vehicle_id, external_carrier_name, external_carrier_phone, assigned_at, superseded_at").eq("delivery_id", id).order("assignment_version", { ascending: false }),
    access.permissions.has("delivery.assign") ? listAssignmentEmployees(supabase, access.branchId) : Promise.resolve({ data: [], error: null }),
    supabase.from("vehicle_status_read").select("vehicle_id, plate_number, capacity_quantity, capacity_symbol, busy_delivery_number, busy_state, busy_until").eq("branch_id", access.branchId).order("plate_number"),
    supabase.from("warehouses").select("id, name").eq("branch_id", access.branchId).eq("active", true).order("name"),
    supabase.from("deliveries").select("scheduled_end_at, split_from_delivery_id").eq("id", id).eq("branch_id", access.branchId).maybeSingle(),
    supabase.from("branch_operation_settings").select("stop_minutes").eq("branch_id", access.branchId).maybeSingle(),
  ]);
  const stopMinutes = (settingsResult.data as { stop_minutes: number } | null)?.stop_minutes ?? 60;
  if (!deliveryResult.data) notFound();
  const delivery = { ...deliveryResult.data, scheduled_end_at: scheduleResult.data?.scheduled_end_at ?? null } as Delivery;
  const lines = (lineResult.data ?? []) as DeliveryLine[];
  const result = resultResult.data as Result | null;
  // A5: everything that only needs the delivery's lines is read in one round trip.
  const [{ data: verification }, { data: returnCases }, { data: soldLines }] = await Promise.all([
    supabase.from("delivery_verifications").select("id").eq("delivery_id", id).maybeSingle(),
    supabase.from("return_cases").select("id, delivery_verification_line_id, case_kind, base_quantity, reason, state, version").eq("branch_id", access.branchId).in("delivery_line_id", lines.map((line) => line.id)),
    lines.length ? supabase.from("sales_order_lines").select("id, conversion_numerator, conversion_denominator, units_of_measure:ordered_uom_id(symbol)")
      .in("id", lines.map((item) => item.sales_order_line_id)) : Promise.resolve({ data: [] }),
  ]);
  const { data: verificationLines } = verification ? await supabase.from("delivery_verification_line_read").select("id, delivery_line_id, accepted_base_quantity, billable_base_quantity, receivable_amount_vnd::text, inventory_cost_vnd::text").eq("delivery_verification_id", verification.id) : { data: [] };
  const verified = (verificationLines ?? []) as VerificationLine[];
  const cases = (returnCases ?? []) as ReturnCase[];
  const isDirect = lines.length > 0 && lines.every((item) => item.source_mode === "SUPPLIER_DIRECT");
  const hasMixedSources = lines.some((item) => item.source_mode === "SUPPLIER_DIRECT") && lines.some((item) => item.source_mode !== "SUPPLIER_DIRECT");
  const sourceLabels = [...new Set(lines.map((item) => sourceModeLabel(item.source_mode)))];
  // Quantities stay in base units; the unit the order was sold in is shown beside them when it differs (3 bao = 150 kg).
  const soldUnits = new Map(((soldLines ?? []) as unknown as { id: string; conversion_numerator: string | number; conversion_denominator: string | number; units_of_measure: { symbol: string } | { symbol: string }[] | null }[])
    .map((row) => [row.id, { symbol: (Array.isArray(row.units_of_measure) ? row.units_of_measure[0] : row.units_of_measure)?.symbol ?? "", ratio: new Decimal(row.conversion_numerator).div(row.conversion_denominator) }]));
  const sold = (item: DeliveryLine, base: string | null) => {
    const unit = soldUnits.get(item.sales_order_line_id);
    if (!unit || !base || !unit.symbol || unit.symbol === item.base_uom_symbol || unit.ratio.eq(1)) return "";
    return ` ≈ ${formatQuantity(new Decimal(base).div(unit.ratio).toDecimalPlaces(3, Decimal.ROUND_DOWN).toFixed())} ${unit.symbol}`;
  };
  const returnedOf = (item: DeliveryLine) => {
    const ids = new Set(verified.filter((row) => row.delivery_line_id === item.id).map((row) => row.id));
    return cases.filter((row) => ids.has(row.delivery_verification_line_id) && row.case_kind === "TRANSIT_REMAINDER" && row.state !== "OPEN")
      .reduce((total, row) => total.plus(row.base_quantity), new Decimal(0));
  };
  // D46: where a split note came from, and what an original was split into.
  const splitFromId = (scheduleResult.data as { split_from_delivery_id?: string | null } | null)?.split_from_delivery_id ?? null;
  const [{ data: splitFrom }, { data: splitInto }, { data: orderCustomer }, company] = await Promise.all([
    splitFromId ? supabase.from("deliveries").select("id, delivery_number").eq("id", splitFromId).maybeSingle() : Promise.resolve({ data: null }),
    delivery.execution_state === "CANCELLED" ? supabase.from("deliveries").select("id, delivery_number").eq("split_from_delivery_id", id).order("delivery_number") : Promise.resolve({ data: [] }),
    // D51: "Báo đã giao qua Zalo" — the customer's phone and the company name for the prepared text.
    delivery.execution_state === "VERIFIED" ? supabase.from("sales_orders").select("customers(phone)").eq("id", delivery.sales_order_id).maybeSingle() : Promise.resolve({ data: null }),
    delivery.execution_state === "VERIFIED" ? loadCompanyProfile(supabase).catch(() => null) : Promise.resolve(null),
  ]);
  const customerPhone = (() => {
    const customers = (orderCustomer as { customers?: { phone: string | null } | { phone: string | null }[] | null } | null)?.customers;
    return (Array.isArray(customers) ? customers[0] : customers)?.phone ?? null;
  })();
  /** A quantity in the unit the order was sold in when it differs (3 bao), else the base unit — as plain text. */
  const soldText = (item: DeliveryLine, base: string) => {
    const unit = soldUnits.get(item.sales_order_line_id);
    if (!unit || !unit.symbol || unit.symbol === item.base_uom_symbol || unit.ratio.eq(1)) return { quantity: formatQuantity(base), unit: item.base_uom_symbol };
    return { quantity: formatQuantity(new Decimal(base).div(unit.ratio).toDecimalPlaces(3, Decimal.ROUND_DOWN).toFixed()), unit: unit.symbol };
  };
  const canSplit = ["PLANNED", "ASSIGNED"].includes(delivery.execution_state) && lines.length > 0
    && access.permissions.has("delivery.assign") && access.permissions.has("delivery.create");
  const query = await searchParams;
  const state = delivery.execution_state;
  const { data: driverRow } = delivery.employee_id
    ? await supabase.from("employees").select("id, display_name").eq("id", delivery.employee_id).maybeSingle()
    : { data: null };
  const driver = (driverRow as { id: string; display_name: string } | null)?.display_name ?? null;
  const driverName = driver ?? "thợ được giao";
  const current = (assignmentResult.data ?? []).find((assignment) => !assignment.superseded_at) as { external_carrier_phone?: string | null } | undefined;
  const carrierPhone = current?.external_carrier_phone?.trim() || null;
  const vehicle = (vehicleResult.data ?? []).find((row) => row.vehicle_id === delivery.vehicle_id);
  // Chi tiết phiếu giao (16/12): the head of the page says who, where, whom to call and when, in the words of "Giao hàng".
  const status = deliveryStatus(delivery, new Map(driver && delivery.employee_id ? [[delivery.employee_id, driver]] : []));
  const statusText = status.text || deliveryStateLabel(state);
  const late = ["PLANNED", "ASSIGNED", "DISPATCHED", "ARRIVED"].includes(state) ? lateness(delivery.scheduled_at) : null;
  const address = deliveryAddress(delivery.site_name_snapshot, delivery.delivery_address_snapshot);
  const receiverPhone = delivery.receiver_phone_snapshot?.trim() || null;
  const canAssign = ["PLANNED", "ASSIGNED"].includes(state) && lines.length > 0 && !hasMixedSources && access.permissions.has("delivery.assign");
  const assignForm = (label: string) => <form className="command-panel delivery-assign" action={assignDeliveryAction}>
    <input type="hidden" name="deliveryId" value={delivery.id} /><input type="hidden" name="version" value={delivery.version} /><input type="hidden" name="operationId" value={randomUUID()} />
    {isDirect ? <><div className="field"><label htmlFor="externalCarrierName">Đầu mối NCC/xe ngoài</label><input id="externalCarrierName" name="externalCarrierName" defaultValue={delivery.external_carrier_name ?? ""} required /></div>
      <div className="field"><label htmlFor="externalCarrierPhone">Điện thoại</label><input id="externalCarrierPhone" name="externalCarrierPhone" type="tel" defaultValue={carrierPhone ?? ""} /></div></>
      : <><div className="field"><label htmlFor="employeeId">Tài xế / thợ giao</label><select id="employeeId" name="employeeId" defaultValue={delivery.employee_id ?? ""} required><option value="">Chọn người giao</option>
        {(employeeResult.data ?? []).map((employee) => <option key={employee.id} value={employee.id}>{employee.display_name}</option>)}</select></div>
      <div className="field"><label htmlFor="vehicleId">Xe</label><select id="vehicleId" name="vehicleId" defaultValue={delivery.vehicle_id ?? ""} required><option value="">Chọn xe</option>
        {(vehicleResult.data ?? []).map((row) => <option key={row.vehicle_id} value={row.vehicle_id}>{row.plate_number}{vehicleStatusLabel(row)}</option>)}</select></div></>}
    <input type="hidden" name="receiverNameBefore" value={delivery.receiver_name_snapshot ?? ""} /><input type="hidden" name="receiverPhoneBefore" value={delivery.receiver_phone_snapshot ?? ""} />
    <div className="field"><label htmlFor="receiver-contact-name">Tên người nhận</label><input id="receiver-contact-name" name="receiverName" defaultValue={delivery.receiver_name_snapshot ?? ""} maxLength={120} /></div>
    <div className="field"><label htmlFor="receiver-contact-phone">Điện thoại người nhận</label><input id="receiver-contact-phone" name="receiverPhone" type="tel" defaultValue={delivery.receiver_phone_snapshot ?? ""} maxLength={40} /></div>
    <ScheduleFields delivery={delivery} stopMinutes={stopMinutes} />
    <button className="button button-primary action-full delivery-assign-submit" type="submit">{label}</button>
  </form>;
  const quantityOf = (item: DeliveryLine, base: string) => { const value = soldText(item, base); return `${value.quantity} ${value.unit}`; };
  const returned = (item: DeliveryLine) => state === "VERIFIED" ? returnedOf(item) : new Decimal(0);
  const historyFacts = [
    delivery.result_kind ? { label: "Kết quả", value: deliveryStateLabel(delivery.result_kind) } : null,
    sourceLabels.length ? { label: "Nguồn hàng", value: sourceLabels.join(" + ") } : null,
  ].filter((fact): fact is { label: string; value: string } => !!fact);
  const otherWork = (state === "ASSIGNED" && lines.length > 0 && access.permissions.has("delivery.handoff") && !isDirect)
    || (!isDirect && ["DISPATCHED", "ARRIVED"].includes(state) && access.permissions.has("delivery.submit"))
    || (state === "VERIFIED" && verified.length > 0 && access.permissions.has("delivery.exception"))
    || cases.some((item) => item.state === "OPEN") || state === "VERIFIED" || canSplit
    || (["PLANNED", "ASSIGNED"].includes(state) && access.permissions.has("delivery.exception"));
  const handoffForm = <form action={handoffDeliveryAction}><input type="hidden" name="deliveryId" value={delivery.id} /><input type="hidden" name="version" value={delivery.version} /><input type="hidden" name="operationId" value={randomUUID()} /><input type="hidden" name="salesOrderId" value={delivery.sales_order_id} /><p className="muted">Ghi đúng lượng đã lấy theo từng dòng. Phần chưa lấy được giải phóng giữ chỗ để giao đợt sau.</p>{lines.map(item => <div className="field" key={item.id}><input type="hidden" name="deliveryLineId" value={item.id} /><label htmlFor={"loaded-" + item.id}>Thực lấy · {item.material_name_snapshot} ({item.base_uom_symbol}) · kế hoạch {formatQuantity(String(item.planned_base_quantity))}{sold(item, String(item.planned_base_quantity))}</label><input id={"loaded-" + item.id} name="loadedQuantity" defaultValue={item.planned_base_quantity} inputMode="decimal" required /></div>)}<button className="button button-primary action-full" type="submit">{isDirect ? "NCC bắt đầu giao" : "Bàn giao hàng lên xe"}</button></form>;

  return <div className="page-stack delivery-detail desk-page">
    <header className="page-heading"><div><Breadcrumb parent={{ href: "/admin/giao-hang", label: "Phiếu giao" }} /><h1 className="mono">{delivery.delivery_number}</h1></div>
      <div className="inline-actions"><ButtonLink href={`/api/deliveries/${delivery.id}/note/pdf`} variant="secondary">Tải phiếu giao</ButtonLink><ButtonLink href="/admin/giao-hang" variant="secondary">Về danh sách</ButtonLink></div></header>
    <ActionNotice notice={query.notice} error={query.error} />
    {/* Màn rộng (Owner 20/12): trái là thông tin phiếu và người giao; phải là hàng giao, ảnh, việc khác, lịch sử. Điện thoại một cột như cũ. */}
    <div className="delivery-cols">
    <div className="delivery-col">
    <section className="card card-pad delivery-head" aria-label="Thông tin phiếu giao">
      <p className="delivery-head-customer">{delivery.customer_name_snapshot}</p>
      <p className="delivery-head-status"><span className={`simple-delivery-status ${status.tone}`}>{statusText}</span>{late && <span className="simple-delivery-late">{late.text}</span>}</p>
      <dl className="delivery-head-facts">
        <div className="delivery-head-fact"><dt>Địa chỉ giao</dt><dd>{address.text || "Chưa có địa chỉ"}
          {address.thin && <small className="muted">Mới có địa chỉ chung. Bổ sung số nhà, ngõ, đường ở <Link className="code-link" href={`/admin/customers/${delivery.customer_id}`}>công trình của khách</Link>.</small>}</dd>
          {address.text && <a className="button button-secondary delivery-head-action" href={directionsHref(address.text)} target="_blank" rel="noreferrer"><Navigation aria-hidden size={18} />Chỉ đường</a>}</div>
        <div className="delivery-head-fact"><dt>Người nhận</dt><dd>{delivery.receiver_name_snapshot?.trim() || "Chưa có tên"}{receiverPhone ? <span className="mono delivery-head-sub">{receiverPhone}</span> : <span className="muted delivery-head-sub">Chưa có số</span>}</dd>
          {receiverPhone && <a className="button button-secondary delivery-head-action" href={telHref(receiverPhone)}><Phone aria-hidden size={18} />Gọi</a>}</div>
        <div className="delivery-head-fact"><dt>Giờ hẹn giao</dt><dd>{delivery.scheduled_at ? formatBusinessDateTime(delivery.scheduled_at) : "Chưa hẹn"}</dd></div>
      </dl>
      {splitFrom && <p className="command-note" role="status">Tách từ phiếu <Link className="code-link" href={`/admin/deliveries/${splitFrom.id}`}>{splitFrom.delivery_number}</Link>.</p>}
      {(splitInto ?? []).length > 0 && <p className="command-note" role="status">Phiếu đã hủy để tách thành {(splitInto ?? []).map((item, index) => <span key={item.id}>{index > 0 && ", "}<Link className="code-link" href={`/admin/deliveries/${item.id}`}>{item.delivery_number}</Link></span>)}.</p>}
    </section>

    <section className="card card-pad delivery-task" aria-label="Việc cần làm">
      {state === "PLANNED" && canAssign && <><h2>{isDirect ? "Giao cho NCC / xe ngoài" : "Phân người giao"}</h2>{assignForm(isDirect ? "Xác nhận phân giao ngoài" : "Phân người và xe")}</>}
      {state === "PLANNED" && !canAssign && <p className="muted">{hasMixedSources ? "Phiếu trộn nguồn kho và NCC giao thẳng không thể phân giao bằng một đầu mối." : lines.length ? "Phiếu chưa phân người giao." : "Phiếu giao chưa có dòng vật tư."}</p>}
      {["ASSIGNED", "DISPATCHED", "ARRIVED"].includes(state) && <>
        <h2>Người giao</h2>
        <div className="delivery-driver">
          <div><strong>{isDirect ? delivery.external_carrier_name ?? "NCC giao thẳng" : delivery.external_carrier_name ?? driver ?? "Chưa rõ người giao"}</strong>
            {!isDirect && <span className="muted">{vehicle ? vehicleName(vehicle.plate_number) : delivery.vehicle_id ? "Có xe" : "Chưa có xe"}</span>}</div>
          {carrierPhone && <a className="button button-secondary delivery-head-action" href={telHref(carrierPhone)}><Phone aria-hidden size={18} />Gọi {isDirect ? "NCC" : "tài xế"}</a>}
        </div>
        {!isDirect && late && <div className="command-note delivery-late-note" role="status"><p>{lateNote(late.text, driverName)}</p>
          {carrierPhone && <a className="button button-secondary delivery-head-action" href={telHref(carrierPhone)}><Phone aria-hidden size={18} />Gọi tài xế</a>}</div>}
        {!isDirect && !late && <p className="command-note" role="status">{state === "ASSIGNED"
          ? `Chờ ${driverName} bấm “Đã lấy hàng lên xe” (kèm ảnh) trên cổng thợ. Bạn không cần thao tác thêm.`
          : `${driverName} đang giao. Thợ bấm “Đã giao” (kèm ảnh) là phiếu tự hoàn tất và ghi công nợ.`}</p>}
        {state === "ASSIGNED" && canAssign && <details className="delivery-change"><summary className="button button-secondary">Đổi người</summary>{assignForm(isDirect ? "Xác nhận phân giao ngoài" : "Phân người và xe")}</details>}
      </>}
      {state === "ASSIGNED" && lines.length === 0 && <p className="form-message">Phiếu giao chưa có dòng vật tư. Không thể bàn giao; hãy kiểm tra phiếu trước khi tiếp tục.</p>}
      {state === "ASSIGNED" && isDirect && lines.length > 0 && access.permissions.has("delivery.handoff") && handoffForm}
      {["DISPATCHED", "ARRIVED"].includes(state) && access.permissions.has("evidence.manage") && <form className="command-panel" action={uploadDeliveryEvidenceAction}><input type="hidden" name="deliveryId" value={delivery.id} /><div className="field"><label htmlFor="deliveryProof">Minh chứng giao hàng (riêng tư)</label><FilePicker id="deliveryProof" name="file" accept="image/*,application/pdf" required /></div><button className="button button-secondary action-full" type="submit">Tải bằng chứng lên</button>{query.evidence && <p className="form-message success">Minh chứng đã xác minh và sẽ đi cùng kết quả.</p>}</form>}
      {isDirect && ["ASSIGNED", "DISPATCHED", "ARRIVED"].includes(state) && access.permissions.has("delivery.submit")
        && (state !== "ASSIGNED" || access.permissions.has("delivery.handoff")) && <SupplierDoneForm delivery={delivery} lines={lines} evidenceId={query.evidence} />}
      {state === "RESULT_SUBMITTED" && <h2>Cần kiểm tra</h2>}
      {state === "RESULT_SUBMITTED" && result && lines.length > 0 && access.permissions.has("delivery.verify") && <form className="command-panel" action={verifyDeliveryAction}>
        <OwnerWorkResultEvidence deliveryId={delivery.id} />
        <input type="hidden" name="deliveryId" value={delivery.id} /><input type="hidden" name="deliveryResultId" value={result.id} /><input type="hidden" name="version" value={delivery.version} /><input type="hidden" name="operationId" value={randomUUID()} />
        <strong>Cần xác minh tay</strong><p className="muted">Thợ đã báo giao nhưng hệ thống chưa tự ghi nhận được (ví dụ khách vượt hạn mức). Kiểm tra rồi bấm xác minh.</p>
        {lines.map((item, index) => <div className="command-panel" key={item.id}><input type="hidden" name="deliveryLineId" value={item.id} /><strong>Dòng {index + 1} · {item.material_name_snapshot} ({item.base_uom_symbol}) · thực tế {formatQuantity(String(item.actual_base_quantity))}</strong><div className="field"><label htmlFor={"accepted-" + item.id}>Khách chấp nhận</label><input id={"accepted-" + item.id} name="acceptedQuantity" defaultValue={item.actual_base_quantity} inputMode="decimal" required /></div><div className="field"><label htmlFor={"billable-" + item.id}>Lượng tính tiền</label><input id={"billable-" + item.id} name="billableQuantity" defaultValue={item.actual_base_quantity} inputMode="decimal" required /></div><div className="field"><label htmlFor={"variance-" + item.id}>Ghi chú nếu hai lượng khác nhau (không bắt buộc)</label><textarea id={"variance-" + item.id} name="billingVarianceReason" /></div></div>)}
        <button className="button button-primary action-full" type="submit">Xác minh và ghi nhận</button>
      </form>}
      {state === "VERIFIED" && <p className="command-note" role="status">{delivery.result_kind === "FAILED" ? "Không giao được, hàng đã về kho." : "Khách đã nhận hàng. Công nợ, doanh thu và giá vốn đã ghi theo lượng giao."}</p>}
      {state === "CANCELLED" && <p className="command-note" role="status">Phiếu giao đã hủy.</p>}
    </section>

    <DeliveryWorkItemBridge deliveryId={id} />
    </div>

    <div className="delivery-col">
    <section className="card card-pad delivery-goods" aria-labelledby="delivery-goods-title">
      <div className="section-head flush"><h2 id="delivery-goods-title">Hàng giao và ảnh</h2><Link className="code-link" href={`/admin/orders/${delivery.sales_order_id}`}>Mở đơn bán</Link></div>
      {lines.length ? <table className="delivery-goods-table"><thead><tr><th>Tên hàng</th><th className="numeric">Số lượng</th><th>Đơn vị</th><th>Ghi chú</th></tr></thead>
        <tbody>{lines.map((item) => {
          const planned = soldText(item, String(item.planned_base_quantity));
          const unit = soldUnits.get(item.sales_order_line_id);
          const converted = unit && unit.symbol && unit.symbol !== item.base_uom_symbol && !unit.ratio.eq(1);
          const note = goodsNote([
            converted && `= ${formatQuantity(String(item.planned_base_quantity))} ${item.base_uom_symbol}`,
            item.source_mode === "SUPPLIER_DIRECT" && "NCC giao thẳng",
            item.loaded_base_quantity !== null && `Đã lấy lên xe ${quantityOf(item, item.loaded_base_quantity)}`,
            state === "RESULT_SUBMITTED" && `Báo giao ${quantityOf(item, String(item.actual_base_quantity))}`,
            state === "VERIFIED" && `Khách nhận ${quantityOf(item, String(item.accepted_base_quantity))}`,
            returned(item).gt(0) && `Trả về kho ${quantityOf(item, returned(item).toFixed())}`,
          ]);
          return <tr key={item.id}><td className="delivery-goods-name">{item.material_name_snapshot}</td><td className="numeric delivery-goods-qty">{planned.quantity}</td>
            <td className="delivery-goods-unit">{planned.unit}</td><td className="delivery-goods-note">{note}</td></tr>;
        })}</tbody></table> : <p className="muted">Phiếu chưa có dòng hàng.</p>}
      <DeliveryPhotos deliveryId={delivery.id} canView={access.permissions.has("evidence.manage") || access.permissions.has("delivery.verify")} canViewInternal={access.permissions.has("evidence.manage")} />
    </section>

    {otherWork && <section className="card card-pad delivery-more" aria-label="Việc khác">
      <h2>Việc khác</h2>
      {state === "ASSIGNED" && lines.length > 0 && access.permissions.has("delivery.handoff") && !isDirect && <details className="quick-create"><summary>Làm thay thợ: ghi hàng đã lấy lên xe</summary>{handoffForm}</details>}
      {!isDirect && ["DISPATCHED", "ARRIVED"].includes(state) && access.permissions.has("delivery.submit") && <details className="quick-create"><summary>Làm thay thợ: báo đã giao</summary><ResultForm delivery={delivery} lines={lines} evidenceId={query.evidence} /></details>}
      {state === "VERIFIED" && verified.length > 0 && access.permissions.has("delivery.exception") && <OpenReturnCaseForm key={delivery.id} deliveryId={delivery.id} operationId={randomUUID()} lines={verified.map((item) => {
        const lineNumber = lines.findIndex((line) => line.id === item.delivery_line_id) + 1;
        const deliveryLine = lines[lineNumber - 1];
        return { id: item.id, label: `Dòng ${lineNumber} · ${deliveryLine?.material_name_snapshot ?? "Dòng giao"} · khách nhận ${formatQuantity(String(item.accepted_base_quantity))} ${deliveryLine?.base_uom_symbol ?? "đơn vị cơ sở"}` };
      })} />}
      {cases.filter((item) => item.state === "OPEN").map((item) => <form className="exception-card" action={resolveReturnCaseAction} key={item.id}><strong>{lines.find((line) => line.id === verified.find((row) => row.id === item.delivery_verification_line_id)?.delivery_line_id)?.material_name_snapshot ?? "Dòng giao"} · {returnCaseKindLabel(item.case_kind)} · {formatQuantity(item.base_quantity)} đơn vị cơ sở</strong><p>{item.reason}</p><input type="hidden" name="deliveryId" value={delivery.id} /><input type="hidden" name="returnCaseId" value={item.id} /><input type="hidden" name="version" value={item.version} /><input type="hidden" name="resolution" value={item.case_kind === "TRANSIT_LOSS" ? "LOSS_APPROVED" : "RETURNED"} /><input type="hidden" name="operationId" value={randomUUID()} />{item.case_kind !== "TRANSIT_LOSS" && <div className="field"><label>Kho nhận lại</label><select name="warehouseId" required><option value="">Chọn kho</option>{(warehouseResult.data ?? []).map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></div>}<div className="field"><label>Ghi chú (không bắt buộc)</label><input name="reason" maxLength={500} /></div><button className="button button-danger action-full" type="submit">{item.case_kind === "TRANSIT_LOSS" ? "Duyệt hao hụt" : "Xác nhận về kho"}</button></form>)}
      {state === "VERIFIED" && <SendToCustomerZalo label="Báo khách đã giao qua Zalo" pdfUrl={`/api/deliveries/${delivery.id}/note/pdf`} pdfName={`${delivery.delivery_number}.pdf`}
        zaloUrl={zaloChatLink(customerPhone)} text={deliveryDoneMessage({ company: company?.legal_name ?? null, deliveryNumber: delivery.delivery_number,
          customerName: delivery.customer_name_snapshot, siteName: delivery.site_name_snapshot, deliveredAt: result?.submitted_at ?? null,
          receiver: result?.receiver_name ?? delivery.receiver_name_snapshot, partial: delivery.result_kind === "PARTIAL",
          lines: lines.filter((item) => new Decimal(String(item.accepted_base_quantity ?? 0)).gt(0))
            .map((item) => ({ name: item.material_name_snapshot, ...soldText(item, String(item.accepted_base_quantity)) })) })} />}
      {state === "VERIFIED" && cases.length === 0 && <p className="muted command-note">Trả hàng, hàng còn xe và hao hụt phải mở hồ sơ riêng.</p>}
      {canSplit && <div className="command-panel split-entry"><p className="muted">Hàng cần đi nhiều xe hoặc nhiều người? Chia phiếu này thành 2–20 phiếu (theo số chuyến) trước khi lấy hàng.</p>
        <ButtonLink href={`/admin/deliveries/${delivery.id}/split`} variant="secondary">Tách phiếu giao</ButtonLink></div>}
      {["PLANNED", "ASSIGNED"].includes(state) && access.permissions.has("delivery.exception") && <div className="command-panel cancel-entry"><p className="muted">Phiếu chưa lên hàng và thợ chưa bắt đầu việc thì hủy được: gỡ phân công, giải phóng tồn đặt trước, giữ lại lịch sử.</p>
        <Link className="button button-danger" href={`/admin/deliveries/${delivery.id}/cancel`}>Hủy kế hoạch giao</Link></div>}
    </section>}

    <details className="card card-pad delivery-history">
      <summary><h2>Lịch sử phiếu</h2></summary>
      {historyFacts.length > 0 && <dl className="detail-grid">{historyFacts.map((fact) => <div className="detail-item" key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>}
      {result && <div className="result-note"><strong>Kết quả do hiện trường gửi</strong><p>{result.receiver_name ?? "Không có người nhận"} · {result.note ?? "Không ghi chú"}</p><small>{result.evidence_object_id ? "Ảnh kèm kết quả: xem mục Hàng giao và ảnh" : "Không yêu cầu ảnh trong lần gửi này"}</small></div>}
      <ol className="timeline"><li>Tạo phiếu từ nguồn hàng đã phân<small>Không tự xác nhận giao.</small></li>{(assignmentResult.data ?? []).map((assignment) => <li key={assignment.id}>{assignment.superseded_at ? "Đã thay phân công" : "Phân công hiện tại"}<small>Lần {assignment.assignment_version} · {assignment.external_carrier_name ?? "Người/xe nội bộ"}{assignment.assigned_at ? ` · ${formatBusinessDateTime(assignment.assigned_at)}` : ""}</small></li>)}{result && <li>Hiện trường gửi {deliveryStateLabel(result.result_kind)}<small>{formatBusinessDateTime(result.submitted_at)}</small></li>}{verification && <li>Đã ghi nhận giao hàng<small>Công nợ, doanh thu và giá vốn được ghi nhận theo kết quả đã xác minh.</small></li>}</ol>
      <ReturnCaseHistory cases={cases} />
    </details>
    </div>
    </div>
  </div>;
}

function ResultForm({ delivery, lines, evidenceId }: { delivery: Delivery; lines: DeliveryLine[]; evidenceId?: string }) {
  if (!lines.length) return <p className="form-message">Phiếu không có dòng giao hợp lệ.</p>;
  return <form className="command-panel" action={submitDeliveryResultAction}><input type="hidden" name="deliveryId" value={delivery.id} /><input type="hidden" name="deliveryState" value={delivery.execution_state} /><input type="hidden" name="evidenceId" value={evidenceId ?? ""} /><input type="hidden" name="version" value={delivery.version} /><input type="hidden" name="operationId" value={randomUUID()} /><div className="field"><label htmlFor="result-kind">Kết quả</label><select id="result-kind" name="resultKind"><option value="FULL">Giao đủ</option><option value="PARTIAL">Giao thiếu</option><option value="FAILED">Không giao được</option></select></div><p className="muted">Nếu không giao được, nhập 0 cho mọi dòng.</p>{lines.map((item, index) => <div className="field" key={item.id}><input type="hidden" name="deliveryLineId" value={item.id} /><label htmlFor={"actual-" + item.id}>Dòng {index + 1} · {item.material_name_snapshot} · lượng khách nhận ({item.base_uom_symbol}) · đã lấy {formatQuantity(String(item.loaded_base_quantity ?? item.planned_base_quantity))}</label><input id={"actual-" + item.id} name="actualQuantity" defaultValue={item.loaded_base_quantity ?? item.planned_base_quantity} inputMode="decimal" required /></div>)}<div className="field"><label htmlFor={"result-receiver-" + delivery.id}>Người nhận</label><input id={"result-receiver-" + delivery.id} name="receiverName" defaultValue={delivery.receiver_name_snapshot ?? ""} /></div><div className="field"><label htmlFor={"result-note-" + delivery.id}>Ghi chú (không bắt buộc)</label><textarea id={"result-note-" + delivery.id} name="note" /></div><button className="button button-primary action-full" type="submit">Báo đã giao thay thợ</button></form>;
}

/** D20: one step for a supplier-direct delivery — the photo is uploaded with "Tải bằng chứng lên" above, then "NCC đã giao". */
function SupplierDoneForm({ delivery, lines, evidenceId }: { delivery: Delivery; lines: DeliveryLine[]; evidenceId?: string }) {
  return <form className="command-panel supplier-done" action={submitSupplierDeliveryDoneAction}>
    <strong>NCC đã giao</strong>
    <p className="muted">Một bước thay cho “NCC bắt đầu giao → Đã tới nơi → Gửi kết quả”. {evidenceId ? "Ảnh đã tải sẽ được gắn vào kết quả." : "Tải ảnh hàng đã giao lên trước bằng nút “Tải bằng chứng lên”."}</p>
    <input type="hidden" name="deliveryId" value={delivery.id} /><input type="hidden" name="version" value={delivery.version} />
    <input type="hidden" name="operationId" value={randomUUID()} /><input type="hidden" name="evidenceId" value={evidenceId ?? ""} />
    {lines.map((item) => <div className="field" key={item.id}><input type="hidden" name="deliveryLineId" value={item.id} />
      <label htmlFor={"supplier-actual-" + item.id}>Khách nhận · {item.material_name_snapshot} ({item.base_uom_symbol}) · kế hoạch {formatQuantity(String(item.planned_base_quantity))}</label>
      <input id={"supplier-actual-" + item.id} name="actualQuantity" defaultValue={item.loaded_base_quantity ?? item.planned_base_quantity} inputMode="decimal" required /></div>)}
    <div className="field"><label htmlFor="supplier-receiver">Người nhận</label><input id="supplier-receiver" name="receiverName" defaultValue={delivery.receiver_name_snapshot ?? ""} maxLength={120} /></div>
    <div className="field"><label htmlFor="supplier-note">Ghi chú (không bắt buộc)</label><textarea id="supplier-note" name="note" maxLength={500} /></div>
    <button className="button button-primary action-full" type="submit">NCC đã giao</button>
  </form>;
}

function ScheduleFields({ delivery, stopMinutes }: { delivery: Delivery; stopMinutes: number }) {
  const localValue = (value: string | null) => value ? new Date(Date.parse(value) + 7 * 60 * 60 * 1000).toISOString().slice(0, 16) : "";
  // D21: a stop takes the branch's "thời gian mỗi điểm giao" unless an end time was saved.
  const finish = delivery.scheduled_end_at ?? (delivery.scheduled_at ? new Date(Date.parse(delivery.scheduled_at) + stopMinutes * 60 * 1000).toISOString() : null);
  return <><div className="field"><label htmlFor="scheduledStart">Giờ bắt đầu giao</label><input id="scheduledStart" name="scheduledStart" type="datetime-local" defaultValue={localValue(delivery.scheduled_at)} required /></div><div className="field"><label htmlFor="scheduledEnd">Giờ kết thúc dự kiến</label><input id="scheduledEnd" name="scheduledEnd" type="datetime-local" defaultValue={localValue(finish)} required /></div><p className="muted">Giờ Việt Nam. Mặc định mỗi điểm giao {stopMinutes} phút (Cài đặt → Vận hành giao hàng); trùng việc khác thì báo giờ trống gần nhất.</p></>;
}
