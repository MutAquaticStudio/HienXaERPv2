-- Giao diện gọn (Owner 14/12/2026): "Khách lấy luôn" — khách lấy hàng tại kho ngay khi chốt đơn. Một lệnh làm hết các bước
-- của phiếu giao từ kho đang chờ của đơn: giao cho "Khách tự lấy", hàng ra khỏi kho đúng như kế hoạch, ghi đã giao đủ và
-- xác minh (ghi nợ, doanh thu, giá vốn) — như thợ bấm "Đã lấy hàng" rồi "Đã giao". Lỗi ở bất kỳ bước nào thì không bước nào
-- được ghi; đơn vẫn đã xác nhận và phiếu vẫn chờ để làm tay.
begin;

create or replace function public.hand_over_order_now(target_sales_order_id uuid, operation_id uuid)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  sales_order public.sales_orders%rowtype; delivery public.deliveries%rowtype; receipt public.command_receipts%rowtype;
  hash text; loaded jsonb; result_id uuid; verify_lines jsonb; handed integer := 0;
  step_id uuid;
begin
  if hand_over_order_now.operation_id is null then raise exception 'operation_id_required' using errcode = '22023'; end if;
  select * into sales_order from public.sales_orders o where o.id = target_sales_order_id;
  if sales_order.id is null or not private.has_permission(sales_order.branch_id, 'delivery.assign')
    or not private.has_permission(sales_order.branch_id, 'delivery.handoff')
    or not private.has_permission(sales_order.branch_id, 'delivery.verify') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(hand_over_order_now.operation_id::text, 0));
  hash := private.command_payload_hash(jsonb_build_object('order', target_sales_order_id));
  select * into receipt from public.command_receipts r where r.operation_id = hand_over_order_now.operation_id;
  if found then
    if receipt.command_name <> 'hand_over_order_now' or receipt.payload_hash <> hash then
      raise exception 'operation_payload_conflict' using errcode = '23505';
    end if;
    return receipt.result_entity_id;
  end if;
  select * into sales_order from public.sales_orders o where o.id = target_sales_order_id for update;
  if sales_order.commercial_state <> 'CONFIRMED' then raise exception 'order_not_confirmed' using errcode = '55000'; end if;

  -- Only deliveries nobody has started: from a warehouse, not yet given to anyone.
  for delivery in select * from public.deliveries d where d.sales_order_id = sales_order.id and d.execution_state = 'PLANNED'
      and not exists (select 1 from public.delivery_lines l where l.delivery_id = d.id and l.source_mode = 'SUPPLIER_DIRECT')
      order by d.id for update loop
    step_id := md5(hand_over_order_now.operation_id::text || ':assign:' || delivery.id::text)::uuid;
    perform public.assign_delivery(delivery.id, null, null, 'Khách tự lấy', null, delivery.version, step_id);
    select * into delivery from public.deliveries d where d.id = delivery.id;
    select coalesce(jsonb_agg(jsonb_build_object('delivery_line_id', l.id, 'loaded_base_quantity', trim_scale(l.planned_base_quantity)::text) order by l.id), '[]')
      into loaded from public.delivery_lines l where l.delivery_id = delivery.id;
    step_id := md5(hand_over_order_now.operation_id::text || ':handoff:' || delivery.id::text)::uuid;
    perform private.handoff_delivery_core(delivery.id, delivery.version, now(), step_id, loaded);
    select * into delivery from public.deliveries d where d.id = delivery.id;

    insert into public.delivery_results(delivery_id, result_kind, receiver_name, note, missing_arrival_reason, submitted_by)
    values (delivery.id, 'FULL', 'Khách tự lấy', 'Khách lấy luôn tại kho', null, (select auth.uid())) returning id into result_id;
    insert into public.delivery_result_lines(delivery_result_id, delivery_line_id, actual_base_quantity)
    select result_id, l.id, coalesce(private.delivery_loaded_quantity(l.id), 0) from public.delivery_lines l where l.delivery_id = delivery.id;
    -- The office is not asked to verify: the delivery is verified right below.
    perform set_config('hx.delivery_auto_verify', 'on', true);
    update public.deliveries set execution_state = 'RESULT_SUBMITTED', result_kind = 'FULL', version = version + 1 where id = delivery.id;
    perform set_config('hx.delivery_auto_verify', '', true);
    select jsonb_agg(jsonb_build_object('delivery_line_id', rl.delivery_line_id,
        'accepted_base_quantity', trim_scale(rl.actual_base_quantity)::text,
        'billable_base_quantity', trim_scale(rl.actual_base_quantity)::text) order by rl.delivery_line_id)
      into verify_lines from public.delivery_result_lines rl where rl.delivery_result_id = result_id;
    step_id := md5(hand_over_order_now.operation_id::text || ':verify:' || delivery.id::text)::uuid;
    perform private.verify_delivery_core(result_id, verify_lines, delivery.version + 1, step_id);
    insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id, trace_id, changed_fields, reason)
    values ((select auth.uid()), delivery.branch_id, 'delivery.result.submitted', 'delivery_result', result_id, hand_over_order_now.operation_id,
      array['actual_base_quantity'], 'Khách lấy luôn tại kho');
    handed := handed + 1;
  end loop;
  if handed = 0 then raise exception 'no_delivery_to_hand_over' using errcode = '55000'; end if;
  insert into public.command_receipts values (hand_over_order_now.operation_id, (select auth.uid()), 'hand_over_order_now', hash, 'sales_order', sales_order.id, now());
  return sales_order.id;
end
$function$;

revoke all on function public.hand_over_order_now(uuid, uuid) from public, anon;
grant execute on function public.hand_over_order_now(uuid, uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
