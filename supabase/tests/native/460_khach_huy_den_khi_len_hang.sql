-- Cổng khách gọn: the customer cancels a portal order until the goods are loaded. An approved order is cancelled the way the
-- office cancels one (D94): its deliveries not run are cancelled and the stock they held is free again. The reason is optional.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
insert into auth.users(id, email) values ('7f460000-0000-4000-8000-0000000000a1', 'chu460@example.test');
insert into public.units_of_measure(id, code, name, symbol) values
  ('7f460000-0000-4000-8000-000000000001', 'nt_bao460', 'Bao thử 460', 'bao');
insert into public.material_groups(id, code, name) values ('7f460000-0000-4000-8000-000000000005', 'NT_G460', 'Nhóm thử 460');
insert into public.materials(id, group_id, code, name, base_uom_id) values
  ('7f460000-0000-4000-8000-000000000010', '7f460000-0000-4000-8000-000000000005', 'NT_XM460', 'Xi măng 460', '7f460000-0000-4000-8000-000000000001');
insert into public.customers(id, branch_id, code, display_name, customer_type, credit_limit_vnd) values
  ('7f460000-0000-4000-8000-000000000040', '20000000-0000-4000-8000-00000000000a', 'NT_KH460', 'Khách 460', 'BUSINESS', 100000000);
insert into public.customer_sites(id, customer_id, code, name, address_text, receiver_name, receiver_phone) values
  ('7f460000-0000-4000-8000-000000000041', '7f460000-0000-4000-8000-000000000040', 'CT1', 'Công trình 460', 'Địa chỉ 460', 'Anh Nhận', '0901460099');
insert into public.pricing_rules(branch_id, scope_type, customer_id, material_id, customer_tier_code, price_uom_id, unit_price_vnd, version, source_type, effective_from, created_by) values
  ('20000000-0000-4000-8000-00000000000a', 'DEFAULT', null, '7f460000-0000-4000-8000-000000000010', null, '7f460000-0000-4000-8000-000000000001', 90000, 1, 'LIST', now() - interval '1 day', '10000000-0000-4000-8000-000000000001');
-- One warehouse with 100 bags, so portal orders are approved at once (D79/D103).
insert into public.warehouses(id, branch_id, code, name) values ('7f460000-0000-4000-8000-000000000020', '20000000-0000-4000-8000-00000000000a', 'NT_K460', 'Kho 460');
insert into public.stock_counts(id, branch_id, warehouse_id, count_number, state, cutoff_at, created_by) values
  ('7f460000-0000-4000-8000-000000000070', '20000000-0000-4000-8000-00000000000a', '7f460000-0000-4000-8000-000000000020', 'NT-KK-460', 'APPROVED', now(), '10000000-0000-4000-8000-000000000001');
insert into public.stock_count_lines(id, stock_count_id, material_id, expected_base_quantity, counted_base_quantity, adjustment_unit_cost_vnd, reason, recorded_by) values
  ('7f460000-0000-4000-8000-000000000072', '7f460000-0000-4000-8000-000000000070', '7f460000-0000-4000-8000-000000000010', 0, 100, 70000, 'Tồn đầu thử', '10000000-0000-4000-8000-000000000001');
insert into public.inventory_movements(branch_id, material_id, base_uom_id, location_kind, warehouse_id, movement_type, base_quantity_delta,
  inventory_value_delta_vnd, unit_cost_vnd_per_base, source_stock_count_line_id, occurred_at, recorded_by) values
  ('20000000-0000-4000-8000-00000000000a', '7f460000-0000-4000-8000-000000000010', '7f460000-0000-4000-8000-000000000001', 'WAREHOUSE', '7f460000-0000-4000-8000-000000000020',
   'STOCK_ADJUSTMENT', 100, 7000000, 70000, '7f460000-0000-4000-8000-000000000072', now(), '10000000-0000-4000-8000-000000000001');
insert into public.customer_portal_memberships(auth_user_id, customer_id, membership_role) values
  ('7f460000-0000-4000-8000-0000000000a1', '7f460000-0000-4000-8000-000000000040', 'OWNER');

do $test$
declare
  customer uuid := '7f460000-0000-4000-8000-000000000040';
  site uuid := '7f460000-0000-4000-8000-000000000041';
  lines jsonb := jsonb_build_array(jsonb_build_object('material_id', '7f460000-0000-4000-8000-000000000010',
    'ordered_uom_id', '7f460000-0000-4000-8000-000000000001', 'quantity', '10'));
  first_order uuid;
  second_order uuid;
  detail jsonb;
  failed boolean;
begin
  perform pg_temp.act_as('7f460000-0000-4000-8000-0000000000a1');
  first_order := public.submit_portal_order(customer, site, null, null, lines, null, '7f460000-0000-4000-8000-0000000000b1');
  second_order := public.submit_portal_order(customer, site, null, null, lines, null, '7f460000-0000-4000-8000-0000000000b2');
  perform pg_temp.act_as_admin();
  assert (select commercial_state from public.sales_orders where id = first_order) = 'CONFIRMED', 'approved at once';
  assert exists (select 1 from public.deliveries where sales_order_id = first_order and execution_state <> 'CANCELLED'), 'has a delivery';
  assert exists (select 1 from public.inventory_reservations r join public.sales_order_lines l on l.id = r.sales_order_line_id
    where l.sales_order_id = first_order and r.state = 'ACTIVE'), 'stock held';

  -- Approved, not loaded: the customer may cancel, without a reason.
  perform pg_temp.act_as('7f460000-0000-4000-8000-0000000000a1');
  detail := public.customer_portal_order(first_order);
  assert (detail->>'can_cancel')::boolean, format('can cancel %s', detail);
  perform public.cancel_portal_order(first_order, null, '7f460000-0000-4000-8000-0000000000c1');
  assert public.cancel_portal_order(first_order, '  ', '7f460000-0000-4000-8000-0000000000c1') = first_order, 'replay';
  detail := public.customer_portal_order(first_order);
  assert detail->>'state' = 'CANCELLED' and detail->>'cancel_reason' = 'Khách hủy đơn' and not (detail->>'can_cancel')::boolean, format('cancelled %s', detail);
  perform pg_temp.act_as_admin();
  assert not exists (select 1 from public.deliveries where sales_order_id = first_order and execution_state <> 'CANCELLED'), 'deliveries cancelled';
  assert not exists (select 1 from public.inventory_reservations r join public.sales_order_lines l on l.id = r.sales_order_line_id
    where l.sales_order_id = first_order and r.state = 'ACTIVE'), 'stock free again';
  assert not exists (select 1 from public.work_items w join public.deliveries d on d.id = w.delivery_id
    where d.sales_order_id = first_order and w.execution_state in ('AVAILABLE', 'CLAIMED')), 'jobs left Nhận việc';
  assert exists (select 1 from public.notifications n where n.kind = 'order.portal_cancelled' and n.entity_id = first_order), 'office told';

  -- Once the goods are on the truck the order stays; the button is gone.
  update public.deliveries set execution_state = 'DISPATCHED' where sales_order_id = second_order;
  perform pg_temp.act_as('7f460000-0000-4000-8000-0000000000a1');
  assert not (public.customer_portal_order(second_order)->>'can_cancel')::boolean, 'loaded: no cancel';
  failed := false;
  begin perform public.cancel_portal_order(second_order, 'Đặt nhầm', '7f460000-0000-4000-8000-0000000000c2');
  exception when check_violation then failed := sqlerrm like 'sales_order_cancel_delivery_started%'; end;
  assert failed, 'loaded order is not cancelled';
  perform pg_temp.act_as_admin();
  assert (select commercial_state from public.sales_orders where id = second_order) = 'CONFIRMED', 'still approved';

  -- A quick reason is kept as the customer chose it; too long is refused.
  update public.deliveries set execution_state = 'PLANNED' where sales_order_id = second_order;
  perform pg_temp.act_as('7f460000-0000-4000-8000-0000000000a1');
  failed := false;
  begin perform public.cancel_portal_order(second_order, repeat('x', 301), '7f460000-0000-4000-8000-0000000000c3');
  exception when invalid_parameter_value then failed := true; end;
  assert failed, 'reason too long';
  perform public.cancel_portal_order(second_order, 'Đặt nhầm', '7f460000-0000-4000-8000-0000000000c4');
  assert public.customer_portal_order(second_order)->>'cancel_reason' = 'Khách hủy: Đặt nhầm', 'quick reason';
end
$test$;
