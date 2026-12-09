-- D104 (Owner 09/12/2026): tách phiếu giao theo số chuyến — thợ chính chia 5 xe thành 5 phiếu nhỏ để giao cho nhiều người; tới 20 phiếu.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
insert into public.units_of_measure(id, code, name, symbol) values ('7f349000-0000-4000-8000-000000000001', 'nt_kg349', 'Kilôgam thử 349', 'kg');
insert into public.material_groups(id, code, name) values ('7f349000-0000-4000-8000-000000000002', 'NT_G349', 'Nhóm thử 349');
insert into public.materials(id, group_id, code, name, base_uom_id) values
  ('7f349000-0000-4000-8000-000000000003', '7f349000-0000-4000-8000-000000000002', 'NT_XM349', 'Xi măng 349', '7f349000-0000-4000-8000-000000000001');
insert into public.warehouses(id, branch_id, code, name) values ('7f349000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-00000000000a', 'NT_K349', 'Kho 349');
insert into public.stock_counts(id, branch_id, warehouse_id, count_number, state, cutoff_at, created_by) values
  ('7f349000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-00000000000a', '7f349000-0000-4000-8000-000000000004', 'NT-KK-349', 'APPROVED', now(), '10000000-0000-4000-8000-000000000001');
insert into public.stock_count_lines(id, stock_count_id, material_id, expected_base_quantity, counted_base_quantity, adjustment_unit_cost_vnd, reason, recorded_by) values
  ('7f349000-0000-4000-8000-000000000006', '7f349000-0000-4000-8000-000000000005', '7f349000-0000-4000-8000-000000000003', 0, 10000, 1500, 'Tồn đầu thử', '10000000-0000-4000-8000-000000000001');
insert into public.inventory_movements(branch_id, material_id, base_uom_id, location_kind, warehouse_id, movement_type, base_quantity_delta,
  inventory_value_delta_vnd, unit_cost_vnd_per_base, source_stock_count_line_id, occurred_at, recorded_by) values
  ('20000000-0000-4000-8000-00000000000a', '7f349000-0000-4000-8000-000000000003', '7f349000-0000-4000-8000-000000000001', 'WAREHOUSE',
   '7f349000-0000-4000-8000-000000000004', 'STOCK_ADJUSTMENT', 10000, 15000000, 1500, '7f349000-0000-4000-8000-000000000006', now(), '10000000-0000-4000-8000-000000000001');
insert into public.customers(id, branch_id, code, display_name, customer_type, credit_limit_vnd) values
  ('7f349000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-00000000000a', 'NT_KH349', 'Khách 349', 'BUSINESS', 100000000);
insert into public.customer_sites(id, customer_id, code, name, address_text, receiver_name, receiver_phone) values
  ('7f349000-0000-4000-8000-000000000011', '7f349000-0000-4000-8000-000000000010', 'CT1', 'Nhà anh Bình 349', 'Ngõ 12 Đại Mỗ', 'Anh Bình', '0901349000');
insert into public.sales_orders(id, branch_id, order_number, customer_id, site_id, commercial_state, customer_name_snapshot, site_name_snapshot,
  delivery_address_snapshot, receiver_name_snapshot, receiver_phone_snapshot, created_by, confirmed_at) values
  ('7f349000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-00000000000a', 'NT-SO-349', '7f349000-0000-4000-8000-000000000010',
   '7f349000-0000-4000-8000-000000000011', 'CONFIRMED', 'Khách 349', 'Nhà anh Bình 349', 'Ngõ 12 Đại Mỗ', 'Anh Bình', '0901349000', '10000000-0000-4000-8000-000000000001', now());
insert into public.sales_order_lines(id, sales_order_id, line_number, material_id, material_name_snapshot, ordered_uom_id, base_uom_id, quantity,
  conversion_numerator, conversion_denominator, rounding_mode, unit_price_vnd, line_total_vnd, price_source_type, override_by, override_reason) values
  ('7f349000-0000-4000-8000-000000000013', '7f349000-0000-4000-8000-000000000012', 1, '7f349000-0000-4000-8000-000000000003', 'Xi măng 349',
   '7f349000-0000-4000-8000-000000000001', '7f349000-0000-4000-8000-000000000001', 5000, 1, 1, 'HALF_UP', 2000, 10000000, 'MANUAL_APPROVED',
   '10000000-0000-4000-8000-000000000001', 'Giá thử');
-- The lead (Tuấn), a second lead (Phong) and two workers (Hùng, Sơn), all "Thợ & tài xế" (work.claim + work.read); two trucks.
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000349'), ('10000000-0000-4000-8000-000000000350'), ('10000000-0000-4000-8000-000000000351'),
  ('10000000-0000-4000-8000-000000000352');
insert into public.employees(id, auth_user_id, code, display_name) values
  ('30000000-0000-4000-8000-000000000349', '10000000-0000-4000-8000-000000000349', 'NT_TC349', 'Tuấn'),
  ('30000000-0000-4000-8000-000000000350', '10000000-0000-4000-8000-000000000350', 'NT_TH350', 'Hùng'),
  ('30000000-0000-4000-8000-000000000351', '10000000-0000-4000-8000-000000000351', 'NT_TH351', 'Sơn'),
  ('30000000-0000-4000-8000-000000000352', '10000000-0000-4000-8000-000000000352', 'NT_TC352', 'Phong');
insert into public.roles(id, code, name) values ('40000000-0000-4000-8000-000000000349', 'nt_worker349', 'Thợ thử 349');
insert into public.role_permissions(role_id, permission_code) values
  ('40000000-0000-4000-8000-000000000349', 'work.claim'), ('40000000-0000-4000-8000-000000000349', 'work.read');
insert into public.employee_branch_access(employee_id, branch_id, role_id) values
  ('30000000-0000-4000-8000-000000000349', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000349'),
  ('30000000-0000-4000-8000-000000000350', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000349'),
  ('30000000-0000-4000-8000-000000000351', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000349'),
  ('30000000-0000-4000-8000-000000000352', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000349');
insert into public.vehicles(id, branch_id, code, plate_number) values
  ('7f349000-0000-4000-8000-000000000020', '20000000-0000-4000-8000-00000000000a', 'NT_V3491', '99C-349.01'),
  ('7f349000-0000-4000-8000-000000000021', '20000000-0000-4000-8000-00000000000a', 'NT_V3492', '99C-349.02');
-- Tuấn and Hùng switched notifications on; Hùng has clocked in, Sơn not yet.
insert into public.push_subscriptions(id, auth_user_id, endpoint, p256dh, auth_secret) values
  ('7f349000-0000-4000-8000-0000000000f1', '10000000-0000-4000-8000-000000000349', 'https://push.example.test/lead', repeat('a', 30), repeat('k', 10)),
  ('7f349000-0000-4000-8000-0000000000f2', '10000000-0000-4000-8000-000000000350', 'https://push.example.test/hung', repeat('b', 30), repeat('k', 10));
insert into public.attendance_records(branch_id, employee_id, work_date, clock_in_at, source, created_by) values
  ('20000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-000000000350', (now() at time zone 'Asia/Ho_Chi_Minh')::date, now() - interval '1 hour',
   'WORKER', '10000000-0000-4000-8000-000000000350');
select set_config('request.jwt.claim.sub', '', true);
-- Current versions, read past RLS (what the screen would hold).
create function pg_temp.dv(target uuid) returns integer language sql security definer as $$ select version from public.deliveries where id = target $$;
do $test$
declare
  branch constant uuid := '20000000-0000-4000-8000-00000000000a';
  sale constant uuid := '7f349000-0000-4000-8000-000000000012';
  line constant uuid := '7f349000-0000-4000-8000-000000000013';
  wh constant uuid := '7f349000-0000-4000-8000-000000000004';
  lead constant uuid := '30000000-0000-4000-8000-000000000349';
  lead_user constant uuid := '10000000-0000-4000-8000-000000000349';
  hung_user constant uuid := '10000000-0000-4000-8000-000000000350';
  office constant uuid := '10000000-0000-4000-8000-000000000001';
  nine constant timestamptz := ((now() at time zone 'Asia/Ho_Chi_Minh')::date + 2 + time '09:00') at time zone 'Asia/Ho_Chi_Minh';
  result jsonb; d1 uuid; v integer; failed text;
begin
  perform pg_temp.act_as(office);
  perform public.save_branch_operation_settings(branch, '{"dispatch_mode":"SUGGEST"}', null, '7f349000-0000-4000-8000-0000000000c1');
  perform public.set_employee_explicit_permissions(lead, branch, array['work.field_dispatch'], 'Thợ chính chi nhánh', '7f349000-0000-4000-8000-0000000000c2');
  result := public.create_delivery_for_order(sale, wh, jsonb_build_array(jsonb_build_object('sales_order_line_id', line, 'quantity', '1000')), nine, null,
    '7f349000-0000-4000-8000-0000000000b1');
  d1 := (result->>'delivery_id')::uuid;
  perform pg_temp.act_as_admin();
  select version into v from public.deliveries where id = d1;

  -- Một thợ thường không tách được.
  perform pg_temp.act_as(hung_user);
  failed := '';
  begin perform public.field_split_delivery(d1, 5, v, '7f349000-0000-4000-8000-0000000000d1'); exception when insufficient_privilege then failed := 'denied'; end;
  assert failed = 'denied', 'a plain worker cannot split';
  -- Số chuyến ngoài 2..20 bị từ chối.
  perform pg_temp.act_as(lead_user);
  failed := '';
  begin perform public.field_split_delivery(d1, 1, v, '7f349000-0000-4000-8000-0000000000d2'); exception when others then failed := sqlerrm; end;
  assert failed = 'delivery_split_parts_invalid', 'one trip is not a split';
  begin perform public.field_split_delivery(d1, 21, v, '7f349000-0000-4000-8000-0000000000d3'); exception when others then failed := sqlerrm; end;
  assert failed = 'delivery_split_parts_invalid', 'more than 20 trips refused';

  -- Thợ chính tách 1.000 thành 7 chuyến: 142,857142 × 6 + phần dư ở chuyến 1.
  result := public.field_split_delivery(d1, 7, v, '7f349000-0000-4000-8000-0000000000d4');
  assert jsonb_array_length(result->'deliveries') = 7, format('seven notes %s', result);
  assert public.field_split_delivery(d1, 7, v, '7f349000-0000-4000-8000-0000000000d4') = result, 'same operation, same notes';
  perform pg_temp.act_as_admin();
  assert (select execution_state from public.deliveries where id = d1) = 'CANCELLED', 'original cancelled';
  assert (select count(*) from public.deliveries where split_from_delivery_id = d1 and execution_state = 'PLANNED') = 7, 'seven new waiting notes';
  assert (select sum(l.planned_base_quantity) from public.delivery_lines l join public.deliveries x on x.id = l.delivery_id where x.split_from_delivery_id = d1) = 1000,
    'quantities add up exactly';
  assert (select count(distinct l.planned_base_quantity) from public.delivery_lines l join public.deliveries x on x.id = l.delivery_id where x.split_from_delivery_id = d1) = 2,
    'six equal trips, the first keeps the remainder';
  assert exists (select 1 from public.audit_events where entity_id = d1 and action = 'delivery.split' and actor_auth_user_id = lead_user), 'audited as the lead';

  -- Thợ chính chia tiếp một chuyến thành 2.
  select x.id, x.version into d1, v from public.deliveries x where x.split_from_delivery_id = d1 order by x.delivery_number limit 1;
  perform pg_temp.act_as(lead_user);
  result := public.field_split_delivery(d1, 2, v, '7f349000-0000-4000-8000-0000000000d5');
  assert jsonb_array_length(result->'deliveries') = 2, 'split again';
end
$test$;
