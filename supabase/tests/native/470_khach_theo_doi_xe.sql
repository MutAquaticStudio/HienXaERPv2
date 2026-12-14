-- Cổng khách gọn — theo dõi đơn: the customer sees the driver, the truck and when the goods were loaded; nothing before.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
insert into auth.users(id, email) values ('7f470000-0000-4000-8000-0000000000a1', 'chu470@example.test');
insert into public.units_of_measure(id, code, name, symbol) values
  ('7f470000-0000-4000-8000-000000000001', 'nt_bao470', 'Bao thử 470', 'bao');
insert into public.material_groups(id, code, name) values ('7f470000-0000-4000-8000-000000000005', 'NT_G470', 'Nhóm thử 470');
insert into public.materials(id, group_id, code, name, base_uom_id) values
  ('7f470000-0000-4000-8000-000000000010', '7f470000-0000-4000-8000-000000000005', 'NT_XM470', 'Xi măng 470', '7f470000-0000-4000-8000-000000000001');
insert into public.customers(id, branch_id, code, display_name, customer_type, credit_limit_vnd) values
  ('7f470000-0000-4000-8000-000000000040', '20000000-0000-4000-8000-00000000000a', 'NT_KH470', 'Khách 470', 'BUSINESS', 100000000);
insert into public.customer_sites(id, customer_id, code, name, address_text, receiver_name, receiver_phone) values
  ('7f470000-0000-4000-8000-000000000041', '7f470000-0000-4000-8000-000000000040', 'CT1', 'Công trình 470', 'Địa chỉ 470', 'Anh Nhận', '0901470099');
insert into public.pricing_rules(branch_id, scope_type, customer_id, material_id, customer_tier_code, price_uom_id, unit_price_vnd, version, source_type, effective_from, created_by) values
  ('20000000-0000-4000-8000-00000000000a', 'DEFAULT', null, '7f470000-0000-4000-8000-000000000010', null, '7f470000-0000-4000-8000-000000000001', 90000, 1, 'LIST', now() - interval '1 day', '10000000-0000-4000-8000-000000000001');
-- One warehouse with 100 bags, so portal orders are approved at once (D79/D103).
insert into public.warehouses(id, branch_id, code, name) values ('7f470000-0000-4000-8000-000000000020', '20000000-0000-4000-8000-00000000000a', 'NT_K470', 'Kho 470');
insert into public.stock_counts(id, branch_id, warehouse_id, count_number, state, cutoff_at, created_by) values
  ('7f470000-0000-4000-8000-000000000070', '20000000-0000-4000-8000-00000000000a', '7f470000-0000-4000-8000-000000000020', 'NT-KK-470', 'APPROVED', now(), '10000000-0000-4000-8000-000000000001');
insert into public.stock_count_lines(id, stock_count_id, material_id, expected_base_quantity, counted_base_quantity, adjustment_unit_cost_vnd, reason, recorded_by) values
  ('7f470000-0000-4000-8000-000000000072', '7f470000-0000-4000-8000-000000000070', '7f470000-0000-4000-8000-000000000010', 0, 100, 70000, 'Tồn đầu thử', '10000000-0000-4000-8000-000000000001');
insert into public.inventory_movements(branch_id, material_id, base_uom_id, location_kind, warehouse_id, movement_type, base_quantity_delta,
  inventory_value_delta_vnd, unit_cost_vnd_per_base, source_stock_count_line_id, occurred_at, recorded_by) values
  ('20000000-0000-4000-8000-00000000000a', '7f470000-0000-4000-8000-000000000010', '7f470000-0000-4000-8000-000000000001', 'WAREHOUSE', '7f470000-0000-4000-8000-000000000020',
   'STOCK_ADJUSTMENT', 100, 7000000, 70000, '7f470000-0000-4000-8000-000000000072', now(), '10000000-0000-4000-8000-000000000001');
insert into public.customer_portal_memberships(auth_user_id, customer_id, membership_role) values
  ('7f470000-0000-4000-8000-0000000000a1', '7f470000-0000-4000-8000-000000000040', 'OWNER');

insert into public.vehicles(id, branch_id, code, plate_number) values
  ('7f470000-0000-4000-8000-000000000060', '20000000-0000-4000-8000-00000000000a', 'NT_XE470', '29C-470.01');

do $test$
declare
  customer uuid := '7f470000-0000-4000-8000-000000000040';
  site uuid := '7f470000-0000-4000-8000-000000000041';
  lines jsonb := jsonb_build_array(jsonb_build_object('material_id', '7f470000-0000-4000-8000-000000000010',
    'ordered_uom_id', '7f470000-0000-4000-8000-000000000001', 'quantity', '10'));
  ordered uuid;
  delivery uuid;
  assignment uuid;
  shown jsonb;
begin
  perform pg_temp.act_as('7f470000-0000-4000-8000-0000000000a1');
  ordered := public.submit_portal_order(customer, site, null, null, lines, null, '7f470000-0000-4000-8000-0000000000b1');
  shown := public.customer_portal_order(ordered)->'deliveries'->0;
  assert shown->>'state' = 'PLANNED' and not (shown ? 'driver_name') and not (shown ? 'vehicle_plate') and not (shown ? 'loaded_at'),
    format('no truck yet %s', shown);

  -- The office assigns a driver and a truck, the goods are loaded.
  perform pg_temp.act_as_admin();
  perform set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
  select id into delivery from public.deliveries where sales_order_id = ordered;
  insert into public.delivery_assignments(delivery_id, assignment_version, employee_id, vehicle_id, assigned_by)
  values (delivery, 1, '30000000-0000-4000-8000-000000000001', '7f470000-0000-4000-8000-000000000060', '10000000-0000-4000-8000-000000000001')
  returning id into assignment;
  insert into public.delivery_handoffs(delivery_id, assignment_id, handed_off_at, handed_off_by)
  values (delivery, assignment, '2026-12-14 08:10:00+07', '10000000-0000-4000-8000-000000000001');

  perform pg_temp.act_as('7f470000-0000-4000-8000-0000000000a1');
  shown := public.customer_portal_order(ordered)->'deliveries'->0;
  assert shown->>'driver_name' = 'Nhân viên thử 1' and shown->>'vehicle_plate' = '29C-470.01', format('driver and truck %s', shown);
  assert (shown->>'loaded_at')::timestamptz = '2026-12-14 08:10:00+07', format('loaded at %s', shown);
  assert not (shown ? 'driver_phone') and not (shown ? 'position'), 'no driver phone, no position';
  assert (select o->'deliveries'->0->>'vehicle_plate' from jsonb_array_elements(public.customer_portal_snapshot(null)->'orders') o
    where o->>'id' = ordered::text) = '29C-470.01', 'on the home page too';
end
$test$;
