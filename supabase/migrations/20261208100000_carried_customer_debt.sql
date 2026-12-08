-- Owner 08/12/2026: "nợ cũ chuyển sang" — ghi nhận công nợ của khách từ các kỳ trước khi dùng phần mềm.
-- Đường nhập đầu kỳ cũ (gói opening do Owner duyệt) đã bị bỏ khỏi vận hành từ 12/10/2026, nên cần một lệnh riêng,
-- ghi đúng một khoản phải thu loại "Số dư đầu kỳ" có nguồn, lý do, người ghi, và chỉ cộng nợ (không bao giờ làm nợ âm).
-- Cổng ghi vẫn bắt buộc: lệnh phải chạy qua public.record_carried_customer_debt (quyền finance.ar.adjust, idempotent),
-- không mở lại đường gói opening và không nới quyền ghi trực tiếp vào bảng.
begin;

-- Giấy phép dùng một lần trong chính giao dịch của lệnh (khóa theo xid như operational_opening_executions).
create table private.carried_debt_runs (
  transaction_id xid8 primary key,
  branch_id uuid not null references public.branches(id),
  payload jsonb not null,
  created_at timestamptz not null default now()
);
alter table private.carried_debt_runs enable row level security;
revoke all on private.carried_debt_runs from public, anon, authenticated, service_role;

create function private.carried_debt_run_active(b uuid, p jsonb) returns boolean
language sql stable security definer set search_path = '' as $f$
  select p->>'kind' = 'CARRIED_DEBT' and exists(
    select 1 from private.carried_debt_runs r
    where r.transaction_id = pg_current_xact_id() and r.branch_id = b and r.payload = p)
$f$;
revoke all on function private.carried_debt_run_active(uuid, jsonb) from public, anon, authenticated, service_role;

-- Giống bản hiện hành của private.enforce_operational_write; chỉ khác: nguồn đầu kỳ kiểu CARRIED_DEBT do lệnh trên
-- ghi trong cùng giao dịch được đi theo nhánh "chi nhánh đang vận hành" thay vì đòi gói opening.
create or replace function private.enforce_operational_write() returns trigger
 language plpgsql security definer set search_path='' as $f$
declare row_value jsonb; previous jsonb; b uuid; p jsonb; kind text; parent_id uuid;
begin
 row_value=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
 previous=case when tg_op='UPDATE' then to_jsonb(old) else null end;
 if tg_op='UPDATE' and row_value->>'branch_id' is distinct from previous->>'branch_id'
 then raise exception 'operational_branch_reassignment_forbidden' using errcode='42501';end if;
 b=(row_value->>'branch_id')::uuid;
 if tg_table_name='sales_orders' and row_value->>'commercial_state' in ('DRAFT','CANCELLED')
 and (tg_op<>'UPDATE' or previous->>'commercial_state' in ('DRAFT','CANCELLED')) then
  -- D72: a BEFORE DELETE trigger must return OLD; returning NEW (null) skipped the delete without an error.
  if tg_op='DELETE' then return old;end if;
  return new;
 end if;
 if tg_table_name='purchase_orders' and row_value->>'state' in ('DRAFT','CANCELLED')
 and (tg_op<>'UPDATE' or previous->>'state' in ('DRAFT','CANCELLED')) then return new;end if;
 if tg_table_name='expenses' and row_value->>'approval_state'='DRAFT'
 and (tg_op<>'UPDATE' or previous->>'approval_state'='DRAFT') then return new;end if;
 if tg_table_name='stock_counts' and row_value->>'state'<>'APPROVED'
 and (tg_op<>'UPDATE' or previous->>'state'<>'APPROVED') then return new;end if;
 if tg_table_name='supply_allocations'
 and (tg_op<>'UPDATE' or
  (row_value-array['allocated_base_quantity','version','updated_at'])
  is not distinct from (previous-array['allocated_base_quantity','version','updated_at']))
 and private.operational_direct_purchase_draft_allocation_allowed(row_value) then
  if tg_op='DELETE' then return old;end if;
  return new;
 end if;
 if b is null then
  if tg_table_name in ('payment_allocations') then select branch_id into b from public.payments where id=(row_value->>'payment_id')::uuid;
  elsif tg_table_name='receivable_adjustments' then select branch_id into b from public.receivable_obligations where id=(row_value->>'obligation_id')::uuid;
  elsif tg_table_name='payable_adjustments' then select branch_id into b from public.payable_obligations where id=(row_value->>'obligation_id')::uuid;
  elsif tg_table_name in ('delivery_handoffs','delivery_verifications') then select branch_id into b from public.deliveries where id=(row_value->>'delivery_id')::uuid;
  elsif tg_table_name='delivery_handoff_lines' then select d.branch_id into b from public.delivery_handoffs h join public.deliveries d on d.id=h.delivery_id where h.id=(row_value->>'delivery_handoff_id')::uuid;
  elsif tg_table_name='delivery_verification_lines' then select d.branch_id into b from public.delivery_verifications v join public.deliveries d on d.id=v.delivery_id where v.id=(row_value->>'delivery_verification_id')::uuid;
  elsif tg_table_name='purchase_receipt_lines' then select branch_id into b from public.purchase_receipts where id=(row_value->>'purchase_receipt_id')::uuid;
  elsif tg_table_name='supplier_fulfillment_lines' then select branch_id into b from public.supplier_fulfillments where id=(row_value->>'supplier_fulfillment_id')::uuid;
  elsif tg_table_name='work_item_verifications' then select branch_id into b from public.work_items where id=(row_value->>'work_item_id')::uuid;
  elsif tg_table_name='service_verifications' then select branch_id into b from public.service_jobs where id=(row_value->>'service_job_id')::uuid;
  end if;
 end if;
 -- Opening records always need a consumed-per-run manifest capability, even if SQL is owned by postgres.
 if tg_table_name in ('inventory_opening_sources','opening_balance_sources','cash_opening_balances') then
  if tg_op<>'INSERT' then raise exception 'opening_history_immutable' using errcode='42501';end if;
  p=coalesce(row_value->'payload',row_value->'import_payload');
  kind=case tg_table_name when 'inventory_opening_sources' then 'INVENTORY' when 'cash_opening_balances' then 'CASH' else 'FINANCE' end;
  if tg_table_name='opening_balance_sources' and row_value->>'side'='RECEIVABLE' and private.carried_debt_run_active(b,p) then
   perform private.require_active_operations(b);
  else
   perform private.require_authorized_opening(b,kind,p);
  end if;
 elsif tg_table_name='inventory_movements' and row_value->>'movement_type'='OPENING' then
  parent_id=(row_value->>'source_inventory_opening_id')::uuid;
  if parent_id is null then raise exception 'opening_source_required' using errcode='42501';end if;
  execute 'select payload from public.inventory_opening_sources where id=$1 and branch_id=$2' into p using parent_id,b;
  perform private.require_authorized_opening(b,'INVENTORY',p);
  if tg_op<>'INSERT' or row_value->>'location_kind' is distinct from p->>'location_kind'
  or (row_value->>'material_id')::uuid is distinct from (p->>'material_id')::uuid
  or (row_value->>'base_uom_id')::uuid is distinct from (p->>'base_uom_id')::uuid
  or (row_value->>'warehouse_id')::uuid is distinct from (p->>'warehouse_id')::uuid
  or (row_value->>'base_quantity_delta')::numeric is distinct from (p->>'base_quantity')::numeric
  or (row_value->>'inventory_value_delta_vnd')::bigint is distinct from (p->>'value_vnd')::bigint
  then raise exception 'opening_movement_scope_denied' using errcode='42501';end if;
 elsif tg_table_name in ('receivable_obligations','payable_obligations') and row_value->>'opening_source_id' is not null then
  select to_jsonb(s)->'import_payload' into p from public.opening_balance_sources s
  where id=(row_value->>'opening_source_id')::uuid and branch_id=b;
  if tg_table_name='receivable_obligations' and private.carried_debt_run_active(b,p) then
   perform private.require_active_operations(b);
  else
   perform private.require_authorized_opening(b,'FINANCE',p);
  end if;
  if tg_op<>'INSERT' or (row_value->>'original_amount_vnd')::bigint is distinct from (p->>'outstanding_vnd')::bigint
  or (tg_table_name='receivable_obligations' and (
   p->>'party_kind'<>'CUSTOMER' or (row_value->>'customer_id')::uuid is distinct from (p->>'party_id')::uuid
   or (row_value->>'site_id')::uuid is distinct from (p->>'site_id')::uuid
   or row_value->>'delivery_verification_id' is not null or row_value->>'service_verification_id' is not null))
  or (tg_table_name='payable_obligations' and (
   p->>'party_kind' not in ('SUPPLIER','EMPLOYEE')
   or coalesce(row_value->>'supplier_id',row_value->>'employee_id') is distinct from p->>'party_id'
   or row_value->>'purchase_receipt_id' is not null or row_value->>'supplier_fulfillment_id' is not null
   or row_value->>'expense_id' is not null or row_value->>'earning_event_id' is not null))
  then raise exception 'opening_obligation_scope_denied' using errcode='42501';end if;
 else perform private.require_active_operations(b);
 end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end $f$;

create function public.record_carried_customer_debt(
  target_branch_id uuid, target_customer_id uuid, debt_amount_vnd bigint, as_of_date date, debt_note text, operation_id uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  payload jsonb; payload_hash text; receipt public.command_receipts%rowtype; source_id uuid; obligation_id uuid;
  note text := nullif(trim(debt_note), '');
begin
  if not private.has_permission(target_branch_id, 'finance.ar.adjust') then raise exception 'forbidden' using errcode = '42501'; end if;
  if operation_id is null or debt_amount_vnd is null or debt_amount_vnd <= 0 or as_of_date is null
     or as_of_date > (now() at time zone 'Asia/Ho_Chi_Minh')::date or note is null or char_length(note) not between 3 and 500
  then raise exception 'invalid_carried_debt' using errcode = '22023'; end if;
  payload_hash := private.command_payload_hash(jsonb_build_object('branch_id', target_branch_id, 'customer_id', target_customer_id,
    'amount', debt_amount_vnd, 'as_of', as_of_date, 'note', note));
  select * into receipt from public.command_receipts where command_receipts.operation_id = record_carried_customer_debt.operation_id;
  if found then
    if receipt.command_name <> 'record_carried_customer_debt' or receipt.payload_hash <> payload_hash then raise exception 'operation_payload_conflict' using errcode = '23505'; end if;
    return receipt.result_entity_id;
  end if;
  perform 1 from public.customers where id = target_customer_id and branch_id = target_branch_id and active for update;
  if not found then raise exception 'invalid_carried_debt_customer' using errcode = '23503'; end if;
  payload := jsonb_build_object('kind', 'CARRIED_DEBT', 'branch_id', target_branch_id, 'party_kind', 'CUSTOMER', 'party_id', target_customer_id,
    'source_ref', 'carried-debt:' || operation_id::text, 'original_vnd', debt_amount_vnd, 'outstanding_vnd', debt_amount_vnd,
    'cutover_at', ((as_of_date::text || ' 00:00:00')::timestamp at time zone 'Asia/Ho_Chi_Minh'), 'due_date', as_of_date, 'document_ref', note);
  insert into private.carried_debt_runs(transaction_id, branch_id, payload) values (pg_current_xact_id(), target_branch_id, payload)
    on conflict (transaction_id) do update set branch_id = excluded.branch_id, payload = excluded.payload;
  insert into public.opening_balance_sources(branch_id, side, source_ref, note, recorded_at, historical_original_amount_vnd,
    outstanding_at_cutover_vnd, cutover_at, source_document_ref, operation_id, import_payload)
  values (target_branch_id, 'RECEIVABLE', payload->>'source_ref', 'Nợ cũ chuyển sang: ' || note, now(), debt_amount_vnd, debt_amount_vnd,
    (payload->>'cutover_at')::timestamptz, note, operation_id, payload) returning id into source_id;
  insert into public.receivable_obligations(branch_id, customer_id, site_id, opening_source_id, original_amount_vnd, due_date, recorded_at, recorded_by)
  values (target_branch_id, target_customer_id, null, source_id, debt_amount_vnd, as_of_date, now(), (select auth.uid())) returning id into obligation_id;
  insert into public.command_receipts values (operation_id, (select auth.uid()), 'record_carried_customer_debt', payload_hash, 'receivable_obligation', obligation_id, now());
  insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id, trace_id, changed_fields, reason)
  values ((select auth.uid()), target_branch_id, 'finance.carried_debt.recorded', 'receivable_obligation', obligation_id, operation_id,
    array['original_amount_vnd', 'customer_id', 'due_date'], note);
  return obligation_id;
end $$;
revoke all on function public.record_carried_customer_debt(uuid, uuid, bigint, date, text, uuid) from public, anon;
grant execute on function public.record_carried_customer_debt(uuid, uuid, bigint, date, text, uuid) to authenticated;

commit;
