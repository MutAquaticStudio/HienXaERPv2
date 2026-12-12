-- D106 (Owner 12/12/2026): thợ chính tự điền hàng cho từng chuyến khi tách phiếu trên app.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
insert into public.units_of_measure(id, code, name, symbol) values ('7f441000-0000-4000-8000-000000000001', 'nt_kg441', 'Kilôgam thử 441', 'kg');
insert into public.material_groups(id, code, name) values ('7f441000-0000-4000-8000-000000000002', 'NT_G441', 'Nhóm thử 441');
insert into public.materials(id, group_id, code, name, base_uom_id) values
  ('7f441000-0000-4000-8000-000000000003', '7f441000-0000-4000-8000-000000000002', 'NT_XM441', 'Xi măng 441', '7f441000-0000-4000-8000-000000000001');
insert into public.warehouses(id, branch_id, code, name) values ('7f441000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-00000000000a', 'NT_K441', 'Kho 441');
insert into public.stock_counts(id, branch_id, warehouse_id, count_number, state, cutoff_at, created_by) values
  ('7f441000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-00000000000a', '7f441000-0000-4000-8000-000000000004', 'NT-KK-441', 'APPROVED', now(), '10000000-0000-4000-8000-000000000001');
insert into public.stock_count_lines(id, stock_count_id, material_id, expected_base_quantity, counted_base_quantity, adjustment_unit_cost_vnd, reason, recorded_by) values
  ('7f441000-0000-4000-8000-000000000006', '7f441000-0000-4000-8000-000000000005', '7f441000-0000-4000-8000-000000000003', 0, 10000, 1500, 'Tồn đầu thử', '10000000-0000-4000-8000-000000000001');
insert into public.inventory_movements(branch_id, material_id, base_uom_id, location_kind, warehouse_id, movement_type, base_quantity_delta,
  inventory_value_delta_vnd, unit_cost_vnd_per_base, source_stock_count_line_id, occurred_at, recorded_by) values
  ('20000000-0000-4000-8000-00000000000a', '7f441000-0000-4000-8000-000000000003', '7f441000-0000-4000-8000-000000000001', 'WAREHOUSE',
   '7f441000-0000-4000-8000-000000000004', 'STOCK_ADJUSTMENT', 10000, 15000000, 1500, '7f441000-0000-4000-8000-000000000006', now(), '10000000-0000-4000-8000-000000000001');
insert into public.customers(id, branch_id, code, display_name, customer_type, credit_limit_vnd) values
  ('7f441000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-00000000000a', 'NT_KH441', 'Khách 441', 'BUSINESS', 100000000);
insert into public.customer_sites(id, customer_id, code, name, address_text, receiver_name, receiver_phone) values
  ('7f441000-0000-4000-8000-000000000011', '7f441000-0000-4000-8000-000000000010', 'CT1', 'Nhà anh Bình 441', 'Ngõ 12 Đại Mỗ', 'Anh Bình', '0901441000');
insert into public.sales_orders(id, branch_id, order_number, customer_id, site_id, commercial_state, customer_name_snapshot, site_name_snapshot,
  delivery_address_snapshot, receiver_name_snapshot, receiver_phone_snapshot, created_by, confirmed_at) values
  ('7f441000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-00000000000a', 'NT-SO-441', '7f441000-0000-4000-8000-000000000010',
   '7f441000-0000-4000-8000-000000000011', 'CONFIRMED', 'Khách 441', 'Nhà anh Bình 441', 'Ngõ 12 Đại Mỗ', 'Anh Bình', '0901441000', '10000000-0000-4000-8000-000000000001', now());
insert into public.sales_order_lines(id, sales_order_id, line_number, material_id, material_name_snapshot, ordered_uom_id, base_uom_id, quantity,
  conversion_numerator, conversion_denominator, rounding_mode, unit_price_vnd, line_total_vnd, price_source_type, override_by, override_reason) values
  ('7f441000-0000-4000-8000-000000000013', '7f441000-0000-4000-8000-000000000012', 1, '7f441000-0000-4000-8000-000000000003', 'Xi măng 441',
   '7f441000-0000-4000-8000-000000000001', '7f441000-0000-4000-8000-000000000001', 5000, 1, 1, 'HALF_UP', 2000, 10000000, 'MANUAL_APPROVED',
   '10000000-0000-4000-8000-000000000001', 'Giá thử');
-- The lead (Tuấn), a second lead (Phong) and two workers (Hùng, Sơn), all "Thợ & tài xế" (work.claim + work.read); two trucks.
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000441'), ('10000000-0000-4000-8000-000000000442'), ('10000000-0000-4000-8000-000000000443'),
  ('10000000-0000-4000-8000-000000000444');
insert into public.employees(id, auth_user_id, code, display_name) values
  ('30000000-0000-4000-8000-000000000441', '10000000-0000-4000-8000-000000000441', 'NT_TC441', 'Tuấn'),
  ('30000000-0000-4000-8000-000000000442', '10000000-0000-4000-8000-000000000442', 'NT_TH442', 'Hùng'),
  ('30000000-0000-4000-8000-000000000443', '10000000-0000-4000-8000-000000000443', 'NT_TH443', 'Sơn'),
  ('30000000-0000-4000-8000-000000000444', '10000000-0000-4000-8000-000000000444', 'NT_TC444', 'Phong');
insert into public.roles(id, code, name) values ('40000000-0000-4000-8000-000000000441', 'nt_worker441', 'Thợ thử 441');
insert into public.role_permissions(role_id, permission_code) values
  ('40000000-0000-4000-8000-000000000441', 'work.claim'), ('40000000-0000-4000-8000-000000000441', 'work.read');
insert into public.employee_branch_access(employee_id, branch_id, role_id) values
  ('30000000-0000-4000-8000-000000000441', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000441'),
  ('30000000-0000-4000-8000-000000000442', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000441'),
  ('30000000-0000-4000-8000-000000000443', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000441'),
  ('30000000-0000-4000-8000-000000000444', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000441');
insert into public.vehicles(id, branch_id, code, plate_number) values
  ('7f441000-0000-4000-8000-000000000020', '20000000-0000-4000-8000-00000000000a', 'NT_V4411', '99C-441.01'),
  ('7f441000-0000-4000-8000-000000000021', '20000000-0000-4000-8000-00000000000a', 'NT_V4412', '99C-441.02');
-- Tuấn and Hùng switched notifications on; Hùng has clocked in, Sơn not yet.
insert into public.push_subscriptions(id, auth_user_id, endpoint, p256dh, auth_secret) values
  ('7f441000-0000-4000-8000-0000000000f1', '10000000-0000-4000-8000-000000000441', 'https://push.example.test/lead', repeat('a', 30), repeat('k', 10)),
  ('7f441000-0000-4000-8000-0000000000f2', '10000000-0000-4000-8000-000000000442', 'https://push.example.test/hung', repeat('b', 30), repeat('k', 10));
insert into public.attendance_records(branch_id, employee_id, work_date, clock_in_at, source, created_by) values
  ('20000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-000000000442', (now() at time zone 'Asia/Ho_Chi_Minh')::date, now() - interval '1 hour',
   'WORKER', '10000000-0000-4000-8000-000000000442');
select set_config('request.jwt.claim.sub', '', true);
do $test$
declare
  branch constant uuid := '20000000-0000-4000-8000-00000000000a';
  sale constant uuid := '7f441000-0000-4000-8000-000000000012';
  line constant uuid := '7f441000-0000-4000-8000-000000000013';
  wh constant uuid := '7f441000-0000-4000-8000-000000000004';
  lead constant uuid := '30000000-0000-4000-8000-000000000441';
  lead_user constant uuid := '10000000-0000-4000-8000-000000000441';
  hung_user constant uuid := '10000000-0000-4000-8000-000000000442';
  office constant uuid := '10000000-0000-4000-8000-000000000001';
  nine constant timestamptz := ((now() at time zone 'Asia/Ho_Chi_Minh')::date + 2 + time '09:00') at time zone 'Asia/Ho_Chi_Minh';
  result jsonb; d1 uuid; dl uuid; v integer; failed text;
begin
  perform pg_temp.act_as(office);
  perform public.save_branch_operation_settings(branch, '{"dispatch_mode":"SUGGEST"}', null, '7f441000-0000-4000-8000-0000000000c1');
  perform public.set_employee_explicit_permissions(lead, branch, array['work.field_dispatch'], 'Thợ chính chi nhánh', '7f441000-0000-4000-8000-0000000000c2');
  result := public.create_delivery_for_order(sale, wh, jsonb_build_array(jsonb_build_object('sales_order_line_id', line, 'quantity', '1000')), nine, null,
    '7f441000-0000-4000-8000-0000000000b1');
  d1 := (result->>'delivery_id')::uuid;
  perform pg_temp.act_as_admin();
  select version into v from public.deliveries where id = d1;
  select id into dl from public.delivery_lines where delivery_id = d1;
  assert (private.field_delivery_lines(d1)->0->>'id')::uuid = dl, 'app sees the delivery line id';

  perform pg_temp.act_as(hung_user);
  failed := '';
  begin perform public.field_split_delivery_lines(d1, jsonb_build_array(jsonb_build_array(jsonb_build_object('delivery_line_id', dl, 'quantity', '300'))), v,
    '7f441000-0000-4000-8000-0000000000d1'); exception when insufficient_privilege then failed := 'denied'; end;
  assert failed = 'denied', 'a plain worker cannot split';

  perform pg_temp.act_as(lead_user);
  failed := '';
  begin perform public.field_split_delivery_lines(d1, jsonb_build_array(jsonb_build_array(jsonb_build_object('delivery_line_id', dl, 'quantity', '700')),
    jsonb_build_array(jsonb_build_object('delivery_line_id', dl, 'quantity', '400'))), v, '7f441000-0000-4000-8000-0000000000d2');
  exception when others then failed := sqlerrm; end;
  assert failed = 'delivery_split_quantity_mismatch', format('more than planned refused: %s', failed);
  failed := '';
  begin perform public.field_split_delivery_lines(d1, jsonb_build_array(jsonb_build_array(jsonb_build_object('delivery_line_id', dl, 'quantity', '1000'))), v,
    '7f441000-0000-4000-8000-0000000000d3'); exception when others then failed := sqlerrm; end;
  assert failed = 'delivery_split_part_empty', format('trip 1 left empty refused: %s', failed);

  -- Chuyến 2 = 300, chuyến 3 = 200, chuyến 1 giữ 500.
  result := public.field_split_delivery_lines(d1, jsonb_build_array(jsonb_build_array(jsonb_build_object('delivery_line_id', dl, 'quantity', '300')),
    jsonb_build_array(jsonb_build_object('delivery_line_id', dl, 'quantity', '200'))), v, '7f441000-0000-4000-8000-0000000000d4');
  assert jsonb_array_length(result->'deliveries') = 3, format('three notes %s', result);
  perform pg_temp.act_as_admin();
  assert (select execution_state from public.deliveries where id = d1) = 'CANCELLED', 'original cancelled';
  assert (select array_agg(l.planned_base_quantity::numeric order by l.planned_base_quantity) from public.delivery_lines l join public.deliveries x on x.id = l.delivery_id
    where x.split_from_delivery_id = d1) = array[200, 300, 500]::numeric[], 'quantities as typed, trip 1 keeps the rest';
end
$test$;
