-- Cổng khách gọn (14/12/2026, Owner): the customer can cancel a portal order until the goods are loaded, not only while it
-- waits for approval. An approved order is cancelled the way "Hủy đơn" in the office does (D94/D95): its deliveries that have
-- not run are cancelled, the stock they held is available again, the jobs leave "Nhận việc" and Điều phối, and the office is
-- notified. The reason is optional (quick choices on the portal); none given reads "Khách hủy đơn".
-- The cancelling itself moves to private.cancel_sales_order_core, shared by cancel_sales_order and cancel_portal_order.
begin;

-- D95 (S1): a purchase for the order that has gone out (sent, confirmed, received, shipped by the supplier) keeps the order.
create or replace function private.sales_order_purchase_blocks_cancel(target_order_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  purchase_ids uuid[] := private.sales_order_purchase_ids(target_order_id);
begin
  return
    exists (select 1 from public.purchase_orders p where p.id = any(purchase_ids)
          and (p.state in ('CONFIRMED', 'CLOSED')
            or (p.state = 'DRAFT' and exists (select 1 from public.purchase_order_dispatches x where x.purchase_order_id = p.id))
            -- a draft that also buys for something else is not this order's to cancel
            or (p.state = 'DRAFT' and p.source_sales_order_id is distinct from target_order_id and exists (
              select 1 from public.purchase_order_lines pol where pol.purchase_order_id = p.id and (pol.linked_sales_order_line_id is null
                or pol.linked_sales_order_line_id not in (select l.id from public.sales_order_lines l where l.sales_order_id = target_order_id))))))
       or exists (select 1 from public.purchase_receipts r where r.purchase_order_id = any(purchase_ids))
       or exists (select 1 from public.supplier_fulfillments f where f.purchase_order_id = any(purchase_ids))
       or exists (select 1 from public.supplier_fulfillment_lines sfl join public.sales_order_lines sol on sol.id = sfl.sales_order_line_id
         where sol.sales_order_id = target_order_id);
end
$$;
revoke all on function private.sales_order_purchase_blocks_cancel(uuid) from public, anon, authenticated, service_role;

-- The cancelling shared by the office and the portal; the caller has checked who may cancel and locked the order.
create or replace function private.cancel_sales_order_core(target_order_id uuid, cancel_reason text, trace_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_row public.sales_orders%rowtype;
  delivery_ids uuid[];
  open_ids uuid[];
  started_number text;
  delivery_numbers text;
  released_lines integer := 0;
  purchase_ids uuid[];
  draft_purchase_ids uuid[] := '{}';
begin
  select * into order_row from public.sales_orders where id = target_order_id for update;
  if order_row.commercial_state not in ('DRAFT','CONFIRMED') then raise exception 'sales_order_not_cancellable' using errcode = '23514'; end if;

  -- D94: the order's deliveries and their jobs are locked so nobody loads or starts one while the order is being cancelled.
  select coalesce(array_agg(d.id order by d.delivery_number), '{}') into delivery_ids
  from (select id, delivery_number from public.deliveries where sales_order_id = target_order_id for update) d;
  perform 1 from public.work_items where delivery_id = any(delivery_ids) order by id for update;
  -- A delivery that has really happened keeps the order: the message names the first one.
  started_number := private.sales_order_started_delivery_number(target_order_id);
  if started_number is not null then
    raise exception 'sales_order_cancel_delivery_started: %', started_number using errcode = '23514';
  end if;

  -- D95 (S1): the purchase orders buying for the order, locked so nobody confirms or receives one meanwhile.
  purchase_ids := private.sales_order_purchase_ids(target_order_id);
  perform 1 from public.purchase_orders where id = any(purchase_ids) order by id for update;
  if private.sales_order_purchase_blocks_cancel(target_order_id) then
    raise exception 'sales_order_cancel_has_purchase' using errcode = '23514';
  end if;
  select coalesce(array_agg(p.id order by p.purchase_order_number), '{}') into draft_purchase_ids
  from public.purchase_orders p where p.id = any(purchase_ids) and p.state = 'DRAFT';

  perform 1 from public.customers where id = order_row.customer_id for update;
  update public.credit_commitments set released_vnd = amount_vnd - consumed_vnd where sales_order_id = target_order_id;

  -- D94: the deliveries not cancelled yet are cancelled as cancel_planned_delivery does, with their plan cleared.
  select coalesce(array_agg(id order by delivery_number), '{}') into open_ids
  from public.deliveries where id = any(delivery_ids) and execution_state <> 'CANCELLED';
  if cardinality(open_ids) > 0 then
    -- The job leaves the worker: its assignment is closed (kept as history), as a decline or a reassignment does.
    perform set_config('hx.cancel_sales_order', target_order_id::text, true);
    update public.work_item_assignments set superseded_at = now()
      where work_item_id in (select id from public.work_items where delivery_id = any(open_ids)) and superseded_at is null;
    perform set_config('hx.cancel_sales_order', '', true);
    update public.delivery_assignments set superseded_at = now() where delivery_id = any(open_ids) and superseded_at is null;
    -- The stock they held is available again.
    update public.inventory_reservations reservation
      set state = 'RELEASED', version = reservation.version + 1, finalized_at = now()
      from public.delivery_lines line
      where line.id = reservation.delivery_line_id and line.delivery_id = any(open_ids) and reservation.state = 'ACTIVE';
    -- deliveries_sync_work_item cancels the unstarted job with it, so it leaves "Nhận việc" and Điều phối.
    update public.deliveries set execution_state = 'CANCELLED', version = version + 1 where id = any(open_ids);
    update public.work_items set execution_state = 'CANCELLED', version = version + 1
      where delivery_id = any(open_ids) and execution_state in ('AVAILABLE', 'CLAIMED');
    -- Dispatch proposals dropped, unsent pushes stopped (D95: held ones too), draft route plans left (D95).
    perform private.stop_cancelled_delivery_followups(open_ids, 'Không gửi: đơn đã hủy');
    insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id, trace_id, changed_fields, reason)
    select (select auth.uid()), d.branch_id, 'delivery.cancel', 'delivery', d.id, cancel_sales_order_core.trace_id,
      array['execution_state', 'inventory_reservations', 'delivery_assignment', 'work_items'],
      left('Hủy theo đơn ' || order_row.order_number || ': ' || cancel_reason, 500)
    from public.deliveries d where d.id = any(open_ids);
    select string_agg(delivery_number, ', ' order by delivery_number) into delivery_numbers from public.deliveries where id = any(open_ids);
    if char_length(delivery_numbers) > 250 then delivery_numbers := left(delivery_numbers, 240) || '…'; end if;
  end if;

  -- D95 (S1): the order's draft purchase orders are cancelled with it, as cancel_purchase_order does.
  if cardinality(draft_purchase_ids) > 0 then
    -- A source still named by a (cancelled) delivery line stays as history; the others go.
    delete from public.supply_allocations a using public.purchase_order_lines l
      where a.purchase_order_line_id = l.id and l.purchase_order_id = any(draft_purchase_ids)
        and not exists (select 1 from public.delivery_lines dl where dl.supply_allocation_id = a.id);
    update public.purchase_orders set state = 'CANCELLED', cancelled_at = now() where id = any(draft_purchase_ids);
    update public.outbound_jobs set state = 'DEAD', lease_until = null, last_error_safe = 'Không gửi: đơn mua đã hủy'
      where state in ('PENDING', 'FAILED', 'HELD') and notification_id in (
        select n.id from public.notifications n where n.entity_type = 'purchase_order' and n.entity_id = any(draft_purchase_ids));
    insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id, trace_id, changed_fields, reason)
    select (select auth.uid()), p.branch_id, 'purchase_order.cancel', 'purchase_order', p.id, cancel_sales_order_core.trace_id,
      array['state', 'supply_allocation'], left('Hủy theo đơn bán ' || order_row.order_number || ': ' || cancel_reason, 500)
    from public.purchase_orders p where p.id = any(draft_purchase_ids);
  end if;

  -- Owner (6): stock held for the order's lines without a delivery is available again too.
  update public.inventory_reservations reservation
    set state = 'RELEASED', version = reservation.version + 1, finalized_at = now()
    where reservation.delivery_line_id is null and reservation.state = 'ACTIVE'
      and reservation.sales_order_line_id in (select l.id from public.sales_order_lines l where l.sales_order_id = target_order_id);
  get diagnostics released_lines = row_count;

  update public.sales_orders set commercial_state = 'CANCELLED', cancelled_at = now() where id = target_order_id;
  -- Owner (5): the reason the customer sees stays plain; the deliveries cancelled with it are an internal audit event of their own.
  insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id, trace_id, changed_fields, reason)
  values ((select auth.uid()), order_row.branch_id, 'sales_order.cancel', 'sales_order', target_order_id, cancel_sales_order_core.trace_id,
    array['commercial_state','credit_commitment']
      || case when cardinality(open_ids) > 0 then array['deliveries', 'inventory_reservations', 'work_items']
              when released_lines > 0 then array['inventory_reservations'] else '{}'::text[] end
      || case when cardinality(draft_purchase_ids) > 0 then array['purchase_orders'] else '{}'::text[] end,
    left(cancel_reason, 500));
  if cardinality(open_ids) > 0 then
    insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id, trace_id, changed_fields, reason)
    values ((select auth.uid()), order_row.branch_id, 'sales_order.cancel_deliveries', 'sales_order', target_order_id, cancel_sales_order_core.trace_id,
      array['deliveries'], format('Hủy kèm %s phiếu giao chưa chạy: %s', cardinality(open_ids), delivery_numbers));
  end if;
end
$$;
revoke all on function private.cancel_sales_order_core(uuid, text, uuid) from public, anon, authenticated, service_role;

create or replace function public.cancel_sales_order(target_order_id uuid, cancel_reason text, operation_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_row public.sales_orders%rowtype;
  hash text;
  receipt public.command_receipts%rowtype;
begin
  select * into order_row from public.sales_orders where id = target_order_id for update;
  if not private.has_permission(order_row.branch_id, 'orders.cancel') then raise exception 'forbidden' using errcode = '42501'; end if;
  if cancel_reason is null or char_length(cancel_reason) < 3 then raise exception 'cancel_reason_required' using errcode = '22023'; end if;
  hash := private.command_payload_hash(jsonb_build_object('order_id', target_order_id, 'reason', cancel_reason));
  select * into receipt from public.command_receipts where command_receipts.operation_id = cancel_sales_order.operation_id;
  if found then if receipt.command_name <> 'cancel_sales_order' or receipt.payload_hash <> hash then raise exception 'operation_payload_conflict' using errcode = '23505'; end if; return receipt.result_entity_id; end if;
  perform private.cancel_sales_order_core(target_order_id, cancel_reason, cancel_sales_order.operation_id);
  insert into public.command_receipts values (cancel_sales_order.operation_id, (select auth.uid()), 'cancel_sales_order', hash, 'sales_order', target_order_id, now());
  return target_order_id;
end
$$;
revoke all on function public.cancel_sales_order(uuid, text, uuid) from public, anon;
grant execute on function public.cancel_sales_order(uuid, text, uuid) to authenticated;

-- The office account that cancels on the customer's behalf, as private.portal_auto_approve_actor approves on it (D79):
-- the deliveries, stock and credit of an approved order are the business's records, written by someone of the branch.
create or replace function private.portal_cancel_actor(target_branch_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select e.auth_user_id from public.employees e
  join public.employee_branch_access a on a.employee_id = e.id and a.active and a.branch_id = target_branch_id
  where e.active and e.auth_user_id is not null
    and private.login_has_permission(e.auth_user_id, target_branch_id, 'orders.cancel')
  order by private.login_has_permission(e.auth_user_id, target_branch_id, 'roles.manage') desc, e.created_at, e.id
  limit 1
$$;
revoke all on function private.portal_cancel_actor(uuid) from public, anon, authenticated, service_role;

-- The customer: a portal order, waiting or approved, while no delivery of it has been loaded and no purchase has gone out.
create or replace function public.cancel_portal_order(target_order_id uuid, reason text, operation_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $function$
declare
  me uuid := (select auth.uid());
  order_row public.sales_orders%rowtype;
  hash text;
  receipt public.command_receipts%rowtype;
  clean_reason text := nullif(trim(coalesce(reason, '')), '');
  actor uuid;
begin
  select * into order_row from public.sales_orders o where o.id = target_order_id for update;
  if me is null or order_row.id is null or cancel_portal_order.operation_id is null
    or private.portal_ordering_customer(order_row.customer_id) is distinct from order_row.customer_id then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(clean_reason) > 300 then raise exception 'cancel_reason_required' using errcode = '22023'; end if;
  clean_reason := coalesce(clean_reason, 'Khách hủy đơn');
  hash := private.command_payload_hash(jsonb_build_object('order_id', order_row.id, 'reason', clean_reason));
  select * into receipt from public.command_receipts r where r.operation_id = cancel_portal_order.operation_id;
  if found then
    if receipt.command_name <> 'cancel_portal_order' or receipt.payload_hash <> hash or receipt.actor_auth_user_id is distinct from me then
      raise exception 'operation_payload_conflict' using errcode = '23505';
    end if;
    return receipt.result_entity_id;
  end if;
  if order_row.order_channel <> 'CUSTOMER_PORTAL' or order_row.commercial_state not in ('DRAFT', 'CONFIRMED') then
    raise exception 'portal_order_not_cancellable' using errcode = '23514';
  end if;
  actor := private.portal_cancel_actor(order_row.branch_id);
  if actor is not null then perform set_config('request.jwt.claim.sub', actor::text, true); end if;
  perform private.cancel_sales_order_core(order_row.id,
    case when clean_reason = 'Khách hủy đơn' then clean_reason else 'Khách hủy: ' || clean_reason end, cancel_portal_order.operation_id);
  perform set_config('request.jwt.claim.sub', me::text, true);
  insert into public.command_receipts values (cancel_portal_order.operation_id, me, 'cancel_portal_order', hash, 'sales_order', order_row.id, now());
  perform private.notify(order_row.branch_id, 'order.portal_cancelled', 'sales_order', order_row.id, 'Khách hủy đơn ' || order_row.order_number,
    order_row.customer_name_snapshot || ' · ' || clean_reason, '/admin/orders/' || order_row.id, 'orders.read', null, 'order.portal_cancelled:' || order_row.id);
  return order_row.id;
end
$function$;
revoke all on function public.cancel_portal_order(uuid, text, uuid) from public, anon;
grant execute on function public.cancel_portal_order(uuid, text, uuid) to authenticated;

-- Whether the customer may still cancel: the same rule as cancel_portal_order.
create or replace function private.customer_order_extras(target_order_id uuid, member_role text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'delivery_address', o.delivery_address_snapshot,
    'receiver_name', o.receiver_name_snapshot,
    'receiver_phone', o.receiver_phone_snapshot,
    'portal_note', o.portal_note,
    'can_cancel', o.order_channel = 'CUSTOMER_PORTAL' and o.commercial_state in ('DRAFT', 'CONFIRMED')
      and member_role in ('OWNER', 'FINANCE_CONTACT')
      and private.sales_order_started_delivery_number(o.id) is null
      and not private.sales_order_purchase_blocks_cancel(o.id),
    'cancel_reason', case when o.commercial_state = 'CANCELLED' then (select e.reason from public.audit_events e
      where e.entity_type = 'sales_order' and e.entity_id = o.id and e.action = 'sales_order.cancel' order by e.occurred_at desc, e.id desc limit 1) end,
    'lines', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', l.id, 'material_name', l.material_name_snapshot, 'quantity', l.quantity::text, 'uom_symbol', u.symbol,
      'unit_price_vnd', case when member_role in ('OWNER', 'FINANCE_CONTACT') then l.unit_price_vnd::text end,
      'line_total_vnd', case when member_role in ('OWNER', 'FINANCE_CONTACT') then l.line_total_vnd::text end)) order by l.line_number)
      from public.sales_order_lines l join public.units_of_measure u on u.id = l.ordered_uom_id where l.sales_order_id = o.id), '[]'::jsonb)))
  from public.sales_orders o where o.id = target_order_id
$$;

commit;
