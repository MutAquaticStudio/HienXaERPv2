-- Công theo sổ (17/12/2026): công của một dòng sổ ghi theo bảng công Demo ver3 thay cho đơn giá công của dòng đó trong bảng lương.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000511'), ('10000000-0000-4000-8000-000000000512');
insert into public.employees(id, auth_user_id, code, display_name) values
  ('30000000-0000-4000-8000-000000000511', '10000000-0000-4000-8000-000000000511', 'NT_W511', 'Tài xế thử 511'),
  ('30000000-0000-4000-8000-000000000512', '10000000-0000-4000-8000-000000000512', 'NT_W512', 'Thợ khác 511');
insert into public.roles(id, code, name) values ('40000000-0000-4000-8000-000000000511', 'nt_worker511', 'Thợ thử 511');
insert into public.role_permissions(role_id, permission_code) values
  ('40000000-0000-4000-8000-000000000511', 'work.read'), ('40000000-0000-4000-8000-000000000511', 'work.claim');
insert into public.employee_branch_access(employee_id, branch_id, role_id) values
  ('30000000-0000-4000-8000-000000000511', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000511'),
  ('30000000-0000-4000-8000-000000000512', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000511');
insert into public.units_of_measure(id, code, name, symbol) values
  ('7f511000-0000-4000-8000-000000000031', 'nt_kg511', 'Kilôgam thử 511', 'kg'),
  ('7f511000-0000-4000-8000-000000000032', 'nt_bao511', 'Bao thử 511', 'bao'),
  ('7f511000-0000-4000-8000-000000000033', 'nt_cay511', 'Cây thử 511', 'cây');
insert into public.material_groups(id, code, name) values ('7f511100-0000-4000-8000-000000000031', 'NT_G511', 'Nhóm thử 511');
insert into public.materials(id, group_id, code, name, base_uom_id) values
  ('7f511200-0000-4000-8000-000000000031', '7f511100-0000-4000-8000-000000000031', 'NT_XM511', 'Xi măng thử 511', '7f511000-0000-4000-8000-000000000031'),
  ('7f511200-0000-4000-8000-000000000032', '7f511100-0000-4000-8000-000000000031', 'NT_TH511', 'Thép thử 511', '7f511000-0000-4000-8000-000000000031');
insert into public.material_uom_conversions(material_id, from_uom_id, to_uom_id, numerator, denominator, conversion_type) values
  ('7f511200-0000-4000-8000-000000000031', '7f511000-0000-4000-8000-000000000032', '7f511000-0000-4000-8000-000000000031', 50, 1, 'PACKAGING');
insert into public.customers(id, branch_id, code, display_name, customer_type) values
  ('7f511800-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'NT_KH511', 'Khách thử 511', 'BUSINESS');
insert into public.customer_sites(id, customer_id, code, name, address_text, receiver_name, receiver_phone) values
  ('7f511800-0000-4000-8000-000000000002', '7f511800-0000-4000-8000-000000000001', 'CT1', 'Công trình thử 511', 'Địa chỉ thử', 'Anh Nhận', '0901000511');
insert into public.warehouses(id, branch_id, code, name) values
  ('7f511800-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a', 'NT_K5111', 'Kho thử 511');
insert into public.sales_orders(id, branch_id, order_number, customer_id, site_id, commercial_state, customer_name_snapshot, site_name_snapshot,
  delivery_address_snapshot, receiver_name_snapshot, receiver_phone_snapshot, created_by, confirmed_at, commercial_terms) values
  ('7f511800-0000-4000-8000-000000000010', '20000000-0000-4000-8000-00000000000a', 'NT-SO-5111', '7f511800-0000-4000-8000-000000000001',
   '7f511800-0000-4000-8000-000000000002', 'CONFIRMED', 'Khách thử 511', 'Công trình thử 511', 'Địa chỉ thử', 'Anh Nhận', '0901000511',
   '10000000-0000-4000-8000-000000000001', now(), 'Sổ 12.26 dòng 5 · giao: Tài xế thử');
-- 10 bao of cement (50 kg a bao) at 90 000 ₫, and 100 kg of steel at 20 000 ₫.
insert into public.sales_order_lines(id, sales_order_id, line_number, material_id, material_name_snapshot, ordered_uom_id, base_uom_id, quantity,
  conversion_numerator, conversion_denominator, rounding_mode, unit_price_vnd, line_total_vnd, price_source_type, override_by, override_reason) values
  ('7f511800-0000-4000-8000-000000000020', '7f511800-0000-4000-8000-000000000010', 1, '7f511200-0000-4000-8000-000000000031', 'Xi măng thử 511',
   '7f511000-0000-4000-8000-000000000032', '7f511000-0000-4000-8000-000000000031', 10, 50, 1, 'HALF_UP', 90000, 900000, 'MANUAL_APPROVED',
   '10000000-0000-4000-8000-000000000001', 'Giá thử'),
  ('7f511800-0000-4000-8000-000000000021', '7f511800-0000-4000-8000-000000000010', 2, '7f511200-0000-4000-8000-000000000032', 'Thép thử 511',
   '7f511000-0000-4000-8000-000000000031', '7f511000-0000-4000-8000-000000000031', 100, 1, 1, 'HALF_UP', 20000, 2000000, 'MANUAL_APPROVED',
   '10000000-0000-4000-8000-000000000001', 'Giá thử');
insert into public.credit_commitments(id, branch_id, customer_id, source_type, source_key, amount_vnd, created_by, sales_order_id) values
  ('7f511800-0000-4000-8000-000000000050', '20000000-0000-4000-8000-00000000000a', '7f511800-0000-4000-8000-000000000001', 'SALES_ORDER',
   '7f511800-0000-4000-8000-000000000010', 2900000, '10000000-0000-4000-8000-000000000001', '7f511800-0000-4000-8000-000000000010');
insert into public.stock_counts(id, branch_id, warehouse_id, count_number, state, cutoff_at, created_by) values
  ('7f511800-0000-4000-8000-000000000030', '20000000-0000-4000-8000-00000000000a', '7f511800-0000-4000-8000-000000000003', 'NT-KK-5111', 'APPROVED', now(), '10000000-0000-4000-8000-000000000001');
insert into public.stock_count_lines(id, stock_count_id, material_id, expected_base_quantity, counted_base_quantity, adjustment_unit_cost_vnd, reason, recorded_by) values
  ('7f511800-0000-4000-8000-000000000031', '7f511800-0000-4000-8000-000000000030', '7f511200-0000-4000-8000-000000000031', 0, 500, 1500, 'Tồn đầu thử', '10000000-0000-4000-8000-000000000001'),
  ('7f511800-0000-4000-8000-000000000032', '7f511800-0000-4000-8000-000000000030', '7f511200-0000-4000-8000-000000000032', 0, 500, 15000, 'Tồn đầu thử', '10000000-0000-4000-8000-000000000001');
insert into public.inventory_movements(branch_id, material_id, base_uom_id, location_kind, warehouse_id, movement_type, base_quantity_delta,
  inventory_value_delta_vnd, unit_cost_vnd_per_base, source_stock_count_line_id, occurred_at, recorded_by) values
  ('20000000-0000-4000-8000-00000000000a', '7f511200-0000-4000-8000-000000000031', '7f511000-0000-4000-8000-000000000031', 'WAREHOUSE',
   '7f511800-0000-4000-8000-000000000003', 'STOCK_ADJUSTMENT', 500, 750000, 1500, '7f511800-0000-4000-8000-000000000031', now(), '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-00000000000a', '7f511200-0000-4000-8000-000000000032', '7f511000-0000-4000-8000-000000000031', 'WAREHOUSE',
   '7f511800-0000-4000-8000-000000000003', 'STOCK_ADJUSTMENT', 500, 7500000, 15000, '7f511800-0000-4000-8000-000000000032', now(), '10000000-0000-4000-8000-000000000001');
insert into public.vehicles(id, branch_id, code, plate_number, capacity_quantity, capacity_uom_id) values
  ('7f511800-0000-4000-8000-000000000040', '20000000-0000-4000-8000-00000000000a', 'NT_XE511', '99C-511.01', 1000, '7f511000-0000-4000-8000-000000000031');
select set_config('request.jwt.claim.sub', '', true);


-- One verified delivery of a line of the order, done from the office (no photo): assigned to the worker with the vehicle, loaded, reported and verified.
create function pg_temp.trip511(line_id uuid, qty text, worker uuid, vehicle uuid) returns uuid language plpgsql as $$
declare res jsonb; delivery uuid; dline uuid; v integer; base text; result uuid;
begin
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
  res := public.create_delivery_for_order('7f511800-0000-4000-8000-000000000010', '7f511800-0000-4000-8000-000000000003',
    jsonb_build_array(jsonb_build_object('sales_order_line_id', line_id, 'quantity', qty)), now(),
    jsonb_build_object('employee_id', worker, 'vehicle_id', vehicle, 'schedule_mode', 'NOW'), gen_random_uuid());
  delivery := (res->>'delivery_id')::uuid;
  select l.id, trim_scale(l.planned_base_quantity)::text into dline, base from public.delivery_lines l where l.delivery_id = delivery;
  select version into v from public.deliveries where id = delivery;
  perform public.handoff_delivery_actual(delivery, v, now() - interval '1 minute', gen_random_uuid(), jsonb_build_array(jsonb_build_object('delivery_line_id', dline, 'loaded_base_quantity', base)));
  select version into v from public.deliveries where id = delivery;
  result := public.submit_delivery_result(delivery, 'FULL', jsonb_build_array(jsonb_build_object('delivery_line_id', dline, 'actual_base_quantity', base)),
    'Anh Nhận', 'Giao thử', 'Nhập bù thử', null, v, gen_random_uuid());
  select version into v from public.deliveries where id = delivery;
  perform public.verify_delivery(result, jsonb_build_array(jsonb_build_object('delivery_line_id', dline, 'accepted_base_quantity', base, 'billable_base_quantity', base)), v, gen_random_uuid());
  perform pg_temp.act_as_admin();
  assert (select execution_state from public.deliveries where id = delivery) = 'VERIFIED', 'delivery verified from the office';
  return delivery;
end $$;

do $test$
declare
  branch constant uuid := '20000000-0000-4000-8000-00000000000a';
  driver constant uuid := '30000000-0000-4000-8000-000000000511';
  helper constant uuid := '30000000-0000-4000-8000-000000000512';
  small constant uuid := '7f511800-0000-4000-8000-000000000040';
  cement constant uuid := '7f511200-0000-4000-8000-000000000031';
  bao constant uuid := '7f511000-0000-4000-8000-000000000032';
  owner_login constant uuid := '10000000-0000-4000-8000-000000000001';
  today constant date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  failed text; period uuid; line public.payroll_lines%rowtype; res jsonb; book_entry jsonb;
begin
  -- 4 bao delivered by the driver on the order of sổ 12.26 dòng 5; the rate for cement is 2 000 ₫ a bao.
  perform pg_temp.trip511('7f511800-0000-4000-8000-000000000020', '4', driver, small);
  perform pg_temp.act_as(owner_login);
  perform public.save_salary_profile(branch, driver, 'FIXED', 0, false, null, 150, 200, 300, 7, true, gen_random_uuid());
  perform public.save_salary_profile(branch, helper, 'FIXED', 0, false, null, 150, 200, 300, 7, true, gen_random_uuid());
  perform public.save_transport_pay_rate(branch, cement, bao, 2000, true, gen_random_uuid());
  perform public.save_payroll_component(branch, null, 'CONG-VIEC', 'Tiền công theo đơn giá', 'BONUS', 'WORK_RATE', null, null, null, true, gen_random_uuid());
  period := public.create_payroll(branch, date_trunc('month', today)::date, (date_trunc('month', today) + interval '1 month - 1 day')::date, 'Lương thử 511', gen_random_uuid());
  select * into line from public.payroll_lines where payroll_period_id = period and employee_id = driver;
  assert line.bonus_vnd = 8000, format('before the book: by the rate %s', row_to_json(line));

  -- 0. A day with a book (any row) pays that day's deliveries by the book only, even an order that has no sổ marker of its own.
  res := public.record_sales_book_work(branch, '12.26', jsonb_build_array(jsonb_build_object('row', 99, 'date', today, 'type', 'Không tính công', 'shares', '[]'::jsonb)), gen_random_uuid());
  perform public.recalculate_payroll(period, (select version from public.payroll_periods where id = period), gen_random_uuid());
  assert coalesce((select bonus_vnd from public.payroll_lines where payroll_period_id = period and employee_id = driver), 0) = 0, 'day covered by the book';

  -- 1. Only compensation managers record; bad input is refused.
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000003');
  begin perform public.record_sales_book_work(branch, '12.26', '[]', gen_random_uuid()); failed := null;
  exception when others then failed := sqlerrm; end;
  assert failed = 'forbidden', format('reader refused %s', failed);
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000002');
  begin perform public.record_sales_book_work(branch, '12.26', '[]', gen_random_uuid()); failed := null;
  exception when others then failed := sqlerrm; end;
  assert failed = 'forbidden', format('other branch refused %s', failed);
  perform pg_temp.act_as(owner_login);
  begin perform public.record_sales_book_work(branch, '12/26', '[]', gen_random_uuid()); failed := null;
  exception when others then failed := sqlerrm; end;
  assert failed = 'invalid_book_work', format('bad tab %s', failed);
  begin perform public.record_sales_book_work(branch, '12.26', jsonb_build_array(jsonb_build_object('row', 5, 'date', today, 'type', 'X',
    'shares', jsonb_build_array(jsonb_build_object('employee_id', '30000000-0000-4000-8000-000000000999', 'uom', 'Bao', 'quantity', 1, 'rate_vnd', 1, 'amount_vnd', 1)))), gen_random_uuid());
    failed := null;
  exception when others then failed := sqlerrm; end;
  assert failed = 'invalid_book_work', format('unknown person %s', failed);
  begin perform public.record_sales_book_work(branch, '12.26', jsonb_build_array(jsonb_build_object('row', 5, 'date', today, 'type', 'X',
    'shares', jsonb_build_array(jsonb_build_object('employee_id', driver, 'uom', 'Bao', 'quantity', 1, 'rate_vnd', 1, 'amount_vnd', 0)))), gen_random_uuid());
    failed := null;
  exception when others then failed := sqlerrm; end;
  assert failed = 'invalid_book_work', format('zero amount %s', failed);

  -- 2. The book splits the row 50/50 between the driver and a helper at 2 050 ₫ a bao: the driver's rate pay for the row is replaced.
  book_entry := jsonb_build_object('row', 5, 'date', today, 'type', 'T11 | Xi trên 5 bao', 'shares', jsonb_build_array(
    jsonb_build_object('employee_id', driver, 'uom', 'Bao', 'quantity', '2', 'rate_vnd', 2050, 'amount_vnd', 4100),
    jsonb_build_object('employee_id', helper, 'uom', 'Bao', 'quantity', '2', 'rate_vnd', 2050, 'amount_vnd', 4100)));
  res := public.record_sales_book_work(branch, '12.26', jsonb_build_array(book_entry,
    jsonb_build_object('row', 6, 'date', today, 'type', 'Không tính công', 'shares', '[]'::jsonb)), gen_random_uuid());
  assert res = '{"saved": 2, "unchanged": 0, "locked": []}'::jsonb, format('saved %s', res);
  perform public.recalculate_payroll(period, (select version from public.payroll_periods where id = period), gen_random_uuid());
  select * into line from public.payroll_lines where payroll_period_id = period and employee_id = driver;
  assert line.bonus_vnd = 4100 and line.details->0->'items' = '[{"kind": "BOOK", "label": "T11 | Xi trên 5 bao", "uom": "Bao", "quantity": "2", "rate_vnd": "2050", "amount_vnd": "4100"}]'::jsonb,
    format('driver paid by the book %s', row_to_json(line));
  select * into line from public.payroll_lines where payroll_period_id = period and employee_id = helper;
  assert line.bonus_vnd = 4100, format('helper paid by the book %s', row_to_json(line));

  -- 3. Sending the same again changes nothing; a change replaces the shares.
  res := public.record_sales_book_work(branch, '12.26', jsonb_build_array(book_entry), gen_random_uuid());
  assert res = '{"saved": 0, "unchanged": 1, "locked": []}'::jsonb, format('replay %s', res);
  res := public.record_sales_book_work(branch, '12.26', jsonb_build_array(jsonb_build_object('row', 5, 'date', today, 'type', 'T11 | Xi trên 5 bao',
    'shares', jsonb_build_array(jsonb_build_object('employee_id', driver, 'uom', 'Bao', 'quantity', '4', 'rate_vnd', 2050, 'amount_vnd', 8200)))), gen_random_uuid());
  assert res->>'saved' = '1', format('changed %s', res);
  assert (select count(*) from public.sales_book_work_shares x join public.sales_book_work_rows r on r.id = x.work_row_id where r.book_row = 5) = 1, 'shares replaced';
  perform public.recalculate_payroll(period, (select version from public.payroll_periods where id = period), gen_random_uuid());
  assert (select bonus_vnd from public.payroll_lines where payroll_period_id = period and employee_id = driver) = 8200, 'driver gets the whole row';
  assert coalesce((select bonus_vnd from public.payroll_lines where payroll_period_id = period and employee_id = helper), 0) = 0, 'helper no longer paid';

  -- 4. A row marked "Không tính công" pays nobody.
  res := public.record_sales_book_work(branch, '12.26', jsonb_build_array(jsonb_build_object('row', 5, 'date', today, 'type', 'Không tính công', 'shares', '[]'::jsonb)), gen_random_uuid());
  perform public.recalculate_payroll(period, (select version from public.payroll_periods where id = period), gen_random_uuid());
  assert coalesce((select bonus_vnd from public.payroll_lines where payroll_period_id = period and employee_id = driver), 0) = 0, 'no pay for the row';

  -- 5. Rows of a closed payroll are kept as paid.
  perform public.record_sales_book_work(branch, '12.26', jsonb_build_array(book_entry), gen_random_uuid());
  perform public.recalculate_payroll(period, (select version from public.payroll_periods where id = period), gen_random_uuid());
  -- (closing needs the month's attendance closed; the state is set directly for this check)
  perform pg_temp.act_as_admin();
  update public.payroll_periods set state = 'CLOSED', closed_by = owner_login, closed_at = now() where id = period;
  perform pg_temp.act_as(owner_login);
  res := public.record_sales_book_work(branch, '12.26', jsonb_build_array(jsonb_build_object('row', 5, 'date', today, 'type', 'Không tính công', 'shares', '[]'::jsonb)), gen_random_uuid());
  assert res = '{"saved": 0, "unchanged": 0, "locked": [5]}'::jsonb, format('locked %s', res);

  -- 6. Readers without compensation access see nothing; the tables cannot be written directly.
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000002');
  assert (select count(*) from public.sales_book_work_rows) = 0 and (select count(*) from public.sales_book_work_shares) = 0, 'other branch sees nothing';
  perform pg_temp.act_as(owner_login);
  assert (select count(*) from public.sales_book_work_rows where branch_id = branch) = 3, 'manager sees the rows';
  begin delete from public.sales_book_work_shares; failed := null;
  exception when others then failed := sqlerrm; end;
  assert failed like 'permission denied%', format('no direct writes %s', failed);
  perform pg_temp.act_as_admin();
end $test$;
