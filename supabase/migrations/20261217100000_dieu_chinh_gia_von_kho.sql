-- Owner 17/12/2026 ("Làm bước 2", đơn mua Hải PO-2026-000037): a stock entry was posted at a wrong unit cost, so the
-- warehouse average, the cost of every later delivery and the later count loss were all valued too high.
-- correct_inventory_inbound_cost re-prices that one inbound entry and posts the differences forward-only:
--   * a COST_CORRECTION pair on the warehouse (−quantity at the current value, +quantity at the corrected value), so the
--     quantity never changes and the average becomes the corrected one;
--   * a COST_CORRECTION direct cost entry (negative or positive) on each sales order whose delivery took stock after it;
--   * the approved count-loss expense of each later stock count is set to the corrected loss, with an audit event.
-- Only a plain history is supported: after the entry, the warehouse position may only have gone out through verified
-- warehouse deliveries (no return) and stock-count losses. Anything else is refused and nothing is written.

create table public.inventory_cost_corrections (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete restrict,
  warehouse_id uuid not null references public.warehouses(id) on delete restrict,
  material_id uuid not null references public.materials(id) on delete restrict,
  source_movement_id uuid not null unique references public.inventory_movements(id) on delete restrict,
  old_unit_cost_vnd_per_base numeric(20,6) not null check (old_unit_cost_vnd_per_base > 0),
  new_unit_cost_vnd_per_base numeric(20,6) not null check (new_unit_cost_vnd_per_base > 0),
  new_average_cost_vnd_per_base numeric(20,6) not null check (new_average_cost_vnd_per_base > 0),
  inventory_value_delta_vnd bigint not null,
  direct_cost_delta_vnd bigint not null,
  expense_delta_vnd bigint not null,
  reason text not null check (char_length(reason) between 3 and 500),
  operation_id uuid not null unique,
  recorded_by uuid not null references auth.users(id) on delete restrict,
  recorded_at timestamptz not null default now()
);
create index inventory_cost_corrections_position on public.inventory_cost_corrections(warehouse_id, material_id, recorded_at desc);
alter table public.inventory_cost_corrections enable row level security;
revoke all on public.inventory_cost_corrections from public, anon, authenticated;
grant select on public.inventory_cost_corrections to authenticated;
create policy inventory_cost_corrections_select on public.inventory_cost_corrections for select to authenticated
  using ((select private.has_permission(branch_id, 'inventory.cost.read')));
create trigger inventory_cost_corrections_immutable before update or delete on public.inventory_cost_corrections
  for each row execute function private.reject_r6_posted_mutation();
create trigger operational_posting_guard before insert or update or delete on public.inventory_cost_corrections
  for each row execute function private.enforce_operational_write();

-- Inventory ledger: a new source and movement type.
alter table public.inventory_movements
  add column source_cost_correction_id uuid references public.inventory_cost_corrections(id) on delete restrict;
alter table public.inventory_movements drop constraint inventory_movements_movement_type_check;
alter table public.inventory_movements add constraint inventory_movements_movement_type_check check (movement_type in (
  'PURCHASE_RECEIPT', 'DELIVERY_HANDOFF', 'DELIVERY_VERIFIED', 'STOCK_ADJUSTMENT', 'RETURN_TRANSFER', 'CUSTOMER_RETURN', 'TRANSIT_LOSS',
  'OPENING', 'WAREHOUSE_TRANSFER_DISPATCH', 'WAREHOUSE_TRANSFER_RECEIPT', 'WAREHOUSE_TRANSFER_LOSS', 'SUPPLIER_RETURN', 'COST_CORRECTION'));
alter table public.inventory_movements drop constraint inventory_movements_source_check;
alter table public.inventory_movements add constraint inventory_movements_source_check check (num_nonnulls(
  source_purchase_receipt_line_id, source_delivery_handoff_line_id, source_delivery_verification_line_id, source_stock_count_line_id,
  source_return_case_id, source_inventory_opening_id, source_warehouse_transfer_event_id, source_supplier_return_event_id,
  source_cost_correction_id) = 1);
alter table public.inventory_movements add constraint inventory_movements_cost_correction_kind check (
  (movement_type = 'COST_CORRECTION') = (source_cost_correction_id is not null)
  and (source_cost_correction_id is null or location_kind = 'WAREHOUSE'));
create index inventory_movements_cost_correction on public.inventory_movements(source_cost_correction_id) where source_cost_correction_id is not null;

-- Direct costs: a correction entry tied to the sales order and the correction.
alter table public.direct_cost_entries
  add column inventory_cost_correction_id uuid references public.inventory_cost_corrections(id) on delete restrict;
alter table public.direct_cost_entries drop constraint direct_cost_entries_cost_kind_check;
alter table public.direct_cost_entries add constraint direct_cost_entries_cost_kind_check
  check (cost_kind in ('WAREHOUSE_COGS', 'SUPPLIER_DIRECT', 'LOSS', 'RETURN_REVERSAL', 'COST_CORRECTION'));
alter table public.direct_cost_entries drop constraint direct_cost_entries_check;
alter table public.direct_cost_entries add constraint direct_cost_entries_check
  check (num_nonnulls(delivery_verification_id, supplier_fulfillment_id, return_case_id, inventory_cost_correction_id) = 1);
alter table public.direct_cost_entries add constraint direct_cost_entries_cost_correction_kind check (
  (cost_kind = 'COST_CORRECTION') = (inventory_cost_correction_id is not null)
  and (inventory_cost_correction_id is null or sales_order_id is not null));
create unique index direct_cost_entries_correction_order on public.direct_cost_entries(inventory_cost_correction_id, sales_order_id)
  where inventory_cost_correction_id is not null;

-- An approved expense stays immutable, except the amount of a count-loss expense inside this correction's transaction.
create table private.expense_cost_correction_runs (
  transaction_id xid8 not null,
  expense_id uuid not null,
  primary key (transaction_id, expense_id)
);
revoke all on private.expense_cost_correction_runs from public, anon, authenticated;

create or replace function private.guard_expense_mutation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.approval_state <> 'DRAFT' then
    if tg_op = 'UPDATE'
       and exists (select 1 from private.expense_cost_correction_runs r where r.transaction_id = pg_current_xact_id() and r.expense_id = old.id)
       and (to_jsonb(new) - array['amount_vnd', 'version']) = (to_jsonb(old) - array['amount_vnd', 'version'])
       and new.version = old.version + 1 then
      return new;
    end if;
    raise exception 'approved expense is immutable' using errcode = '55000';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

create function public.correct_inventory_inbound_cost(
  target_movement_id uuid, new_unit_cost_vnd_per_base numeric, correction_reason text, operation_id uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  anchor public.inventory_movements%rowtype;
  receipt public.command_receipts%rowtype;
  payload_hash text;
  note text := nullif(trim(correction_reason), '');
  actor uuid := (select auth.uid());
  new_anchor_value bigint;
  before_qty numeric; before_value bigint;
  new_average numeric;
  current_qty numeric; current_value bigint; target_value bigint;
  outbound record;
  correct_value bigint;
  cost_delta bigint := 0;
  expense_delta bigint := 0;
  correction_id uuid;
  affected record;
  loss record;
  order_deltas jsonb := '{}';
  expense_deltas jsonb := '{}';
  delta_key text;
begin
  select * into anchor from public.inventory_movements where id = target_movement_id;
  if anchor.id is null or not private.has_permission(anchor.branch_id, 'inventory.adjust')
     or not private.has_permission(anchor.branch_id, 'inventory.cost.read') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if operation_id is null or new_unit_cost_vnd_per_base is null or new_unit_cost_vnd_per_base <= 0
     or new_unit_cost_vnd_per_base <> round(new_unit_cost_vnd_per_base, 6)
     or note is null or char_length(note) not between 3 and 500 then
    raise exception 'invalid_cost_correction' using errcode = '22023';
  end if;
  payload_hash := private.command_payload_hash(jsonb_build_object('movement', target_movement_id,
    'unit_cost', new_unit_cost_vnd_per_base::text, 'reason', note));
  select * into receipt from public.command_receipts where command_receipts.operation_id = correct_inventory_inbound_cost.operation_id;
  if found then
    if receipt.command_name <> 'correct_inventory_inbound_cost' or receipt.payload_hash <> payload_hash then
      raise exception 'operation_payload_conflict' using errcode = '23505';
    end if;
    return receipt.result_entity_id;
  end if;

  if anchor.location_kind <> 'WAREHOUSE' or anchor.base_quantity_delta <= 0
     or anchor.movement_type not in ('PURCHASE_RECEIPT', 'STOCK_ADJUSTMENT') then
    raise exception 'cost_correction_source_invalid' using errcode = '22023';
  end if;
  perform 1 from public.warehouses where id = anchor.warehouse_id for update;
  if exists (select 1 from public.inventory_cost_corrections c where c.source_movement_id = anchor.id) then
    raise exception 'cost_correction_exists' using errcode = '23505';
  end if;

  -- Only a plain history after the entry can be re-priced.
  if exists (
    select 1 from public.inventory_movements m
    where m.warehouse_id = anchor.warehouse_id and m.material_id = anchor.material_id and m.id <> anchor.id
      and (m.created_at = anchor.created_at
        or (m.created_at > anchor.created_at and (m.base_quantity_delta > 0
          or m.movement_type not in ('DELIVERY_HANDOFF', 'STOCK_ADJUSTMENT'))))
  ) then
    raise exception 'cost_correction_history_unsupported' using errcode = '55000';
  end if;

  select coalesce(sum(m.base_quantity_delta), 0), coalesce(sum(m.inventory_value_delta_vnd), 0)::bigint
    into before_qty, before_value
  from public.inventory_movements m
  where m.warehouse_id = anchor.warehouse_id and m.material_id = anchor.material_id and m.created_at < anchor.created_at;
  if before_qty < 0 or before_value < 0 then raise exception 'cost_correction_history_unsupported' using errcode = '55000'; end if;
  new_anchor_value := round(anchor.base_quantity_delta * new_unit_cost_vnd_per_base)::bigint;
  new_average := (before_value + new_anchor_value)::numeric / (before_qty + anchor.base_quantity_delta);
  if new_average <= 0 or new_anchor_value = anchor.inventory_value_delta_vnd then
    raise exception 'invalid_cost_correction' using errcode = '22023';
  end if;

  -- Re-price every later outbound movement at the corrected average.
  for outbound in
    select m.* from public.inventory_movements m
    where m.warehouse_id = anchor.warehouse_id and m.material_id = anchor.material_id and m.created_at > anchor.created_at
    order by m.created_at, m.id
  loop
    correct_value := round(-outbound.base_quantity_delta * new_average)::bigint;
    if outbound.movement_type = 'DELIVERY_HANDOFF' then
      select d.id delivery_id, d.sales_order_id,
             (select vl.inventory_cost_vnd from public.delivery_verification_lines vl where vl.delivery_line_id = hl.delivery_line_id) verified_cost,
             (select count(*) from public.delivery_verification_lines vl where vl.delivery_line_id = hl.delivery_line_id) verified_lines,
             (select coalesce(sum(t.base_quantity_delta), 0) from public.inventory_movements t
               where t.delivery_id = d.id and t.material_id = anchor.material_id and t.location_kind = 'IN_TRANSIT') transit_qty,
             (select count(*) from public.delivery_handoff_lines other where other.delivery_line_id = hl.delivery_line_id and other.moved_base_quantity <> 0) handoffs,
             exists(select 1 from public.return_cases rc where rc.delivery_line_id = hl.delivery_line_id) returned
        into affected
      from public.delivery_handoff_lines hl
      join public.delivery_handoffs h on h.id = hl.delivery_handoff_id
      join public.deliveries d on d.id = h.delivery_id
      where hl.id = outbound.source_delivery_handoff_line_id;
      if affected.sales_order_id is null or affected.verified_lines <> 1 or affected.transit_qty <> 0 or affected.handoffs <> 1
         or affected.returned or affected.verified_cost is distinct from -outbound.inventory_value_delta_vnd
         or not exists (select 1 from public.direct_cost_entries dc join public.delivery_verifications dv on dv.id = dc.delivery_verification_id
                        where dv.delivery_id = affected.delivery_id and dc.cost_kind = 'WAREHOUSE_COGS') then
        raise exception 'cost_correction_delivery_unsupported' using errcode = '55000';
      end if;
      delta_key := affected.sales_order_id::text;
      order_deltas := order_deltas || jsonb_build_object(delta_key,
        coalesce((order_deltas->>delta_key)::bigint, 0) + correct_value + outbound.inventory_value_delta_vnd);
      cost_delta := cost_delta + correct_value + outbound.inventory_value_delta_vnd;
    else
      select e.id, e.settlement, exists(select 1 from public.payable_obligations p where p.expense_id = e.id) has_payable
        into loss
      from public.stock_count_lines l
      join public.expenses e on e.stock_count_id = l.stock_count_id and e.approval_state = 'APPROVED'
      where l.id = outbound.source_stock_count_line_id;
      if loss.id is null or loss.settlement <> 'NON_CASH' or loss.has_payable then
        raise exception 'cost_correction_loss_unsupported' using errcode = '55000';
      end if;
      delta_key := loss.id::text;
      expense_deltas := expense_deltas || jsonb_build_object(delta_key,
        coalesce((expense_deltas->>delta_key)::bigint, 0) + correct_value + outbound.inventory_value_delta_vnd);
      expense_delta := expense_delta + correct_value + outbound.inventory_value_delta_vnd;
    end if;
  end loop;

  -- The warehouse position is re-valued; its quantity does not change.
  select coalesce(sum(m.base_quantity_delta), 0), coalesce(sum(m.inventory_value_delta_vnd), 0)::bigint into current_qty, current_value
  from public.inventory_movements m where m.warehouse_id = anchor.warehouse_id and m.material_id = anchor.material_id;
  target_value := current_value + (new_anchor_value - anchor.inventory_value_delta_vnd) - cost_delta - expense_delta;
  if current_qty < 0 or (current_qty > 0 and (current_value <= 0 or target_value <= 0)) then
    raise exception 'cost_correction_history_unsupported' using errcode = '55000';
  end if;
  if current_qty = 0 then target_value := current_value; end if;

  insert into public.inventory_cost_corrections(branch_id, warehouse_id, material_id, source_movement_id, old_unit_cost_vnd_per_base,
    new_unit_cost_vnd_per_base, new_average_cost_vnd_per_base, inventory_value_delta_vnd, direct_cost_delta_vnd, expense_delta_vnd,
    reason, operation_id, recorded_by)
  values (anchor.branch_id, anchor.warehouse_id, anchor.material_id, anchor.id, anchor.unit_cost_vnd_per_base, new_unit_cost_vnd_per_base,
    round(new_average, 6), target_value - current_value, cost_delta, expense_delta, note, operation_id, actor)
  returning id into correction_id;

  if target_value <> current_value then
    insert into public.inventory_movements(branch_id, material_id, base_uom_id, location_kind, warehouse_id, movement_type, base_quantity_delta,
      inventory_value_delta_vnd, unit_cost_vnd_per_base, source_cost_correction_id, occurred_at, recorded_by)
    values
      (anchor.branch_id, anchor.material_id, anchor.base_uom_id, 'WAREHOUSE', anchor.warehouse_id, 'COST_CORRECTION', -current_qty,
       -current_value, round(current_value::numeric / current_qty, 6), correction_id, now(), actor),
      (anchor.branch_id, anchor.material_id, anchor.base_uom_id, 'WAREHOUSE', anchor.warehouse_id, 'COST_CORRECTION', current_qty,
       target_value, round(target_value::numeric / current_qty, 6), correction_id, now(), actor);
  end if;

  -- Cost of goods sold: one entry per sales order.
  insert into public.direct_cost_entries(branch_id, sales_order_id, inventory_cost_correction_id, amount_delta_vnd, cost_kind, recorded_by, recorded_at)
  select anchor.branch_id, x.key::uuid, correction_id, x.value::bigint, 'COST_CORRECTION', actor, now()
  from jsonb_each_text(order_deltas) x where x.value::bigint <> 0;

  -- Count-loss expenses take the corrected loss.
  for loss in select e.id, e.amount_vnd, e.expense_number, x.value::bigint delta from jsonb_each_text(expense_deltas) x
              join public.expenses e on e.id = x.key::uuid where x.value::bigint <> 0 order by e.id for update of e loop
    if loss.amount_vnd + loss.delta <= 0 then raise exception 'cost_correction_loss_unsupported' using errcode = '55000'; end if;
    insert into private.expense_cost_correction_runs values (pg_current_xact_id(), loss.id) on conflict do nothing;
    update public.expenses set amount_vnd = amount_vnd + loss.delta, version = version + 1 where id = loss.id;
    delete from private.expense_cost_correction_runs where transaction_id = pg_current_xact_id() and expense_id = loss.id;
    insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id, trace_id, changed_fields, reason)
    values (actor, anchor.branch_id, 'finance.expense.cost_corrected', 'expense', loss.id, operation_id, array['amount_vnd'],
      left(format('%s: %s → %s ₫. %s', loss.expense_number, loss.amount_vnd, loss.amount_vnd + loss.delta, note), 500));
  end loop;

  insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id, trace_id, changed_fields, reason)
  values (actor, anchor.branch_id, 'inventory.cost_corrected', 'inventory_cost_correction', correction_id, operation_id,
    array['inventory_value_delta_vnd', 'direct_cost_delta_vnd', 'expense_delta_vnd'],
    left(format('Giá nhập %s → %s ₫; tồn kho %s ₫; giá vốn %s ₫; hao hụt %s ₫. %s', anchor.unit_cost_vnd_per_base,
      new_unit_cost_vnd_per_base, target_value - current_value, cost_delta, expense_delta, note), 500));
  insert into public.command_receipts values (operation_id, actor, 'correct_inventory_inbound_cost', payload_hash,
    'inventory_cost_correction', correction_id, now());
  return correction_id;
end $$;
revoke all on function public.correct_inventory_inbound_cost(uuid, numeric, text, uuid) from public, anon;
grant execute on function public.correct_inventory_inbound_cost(uuid, numeric, text, uuid) to authenticated;
