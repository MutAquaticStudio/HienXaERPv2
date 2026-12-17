-- Ghi công bổ sung (17/12/2026): công ngoài bán hàng theo mã việc vào bảng lương, không thay đơn giá của phiếu giao.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000513'), ('10000000-0000-4000-8000-000000000512');
insert into public.employees(id, auth_user_id, code, display_name) values
  ('30000000-0000-4000-8000-000000000513', '10000000-0000-4000-8000-000000000513', 'NT_W513', 'Tài xế thử 513'),
  ('30000000-0000-4000-8000-000000000512', '10000000-0000-4000-8000-000000000512', 'NT_W512', 'Thợ khác 513');
insert into public.roles(id, code, name) values ('40000000-0000-4000-8000-000000000513', 'nt_worker513', 'Thợ thử 513');
insert into public.role_permissions(role_id, permission_code) values
  ('40000000-0000-4000-8000-000000000513', 'work.read'), ('40000000-0000-4000-8000-000000000513', 'work.claim');
insert into public.employee_branch_access(employee_id, branch_id, role_id) values
  ('30000000-0000-4000-8000-000000000513', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000513'),
  ('30000000-0000-4000-8000-000000000512', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000513');
insert into public.units_of_measure(id, code, name, symbol) values
  ('7f512000-0000-4000-8000-000000000031', 'nt_kg513', 'Kilôgam thử 513', 'kg'),
  ('7f512000-0000-4000-8000-000000000032', 'nt_bao513', 'Bao thử 513', 'bao'),
  ('7f512000-0000-4000-8000-000000000033', 'nt_cay513', 'Cây thử 513', 'cây');
insert into public.material_groups(id, code, name) values ('7f512100-0000-4000-8000-000000000031', 'NT_G513', 'Nhóm thử 513');
insert into public.materials(id, group_id, code, name, base_uom_id) values
  ('7f512200-0000-4000-8000-000000000031', '7f512100-0000-4000-8000-000000000031', 'NT_XM513', 'Xi măng thử 513', '7f512000-0000-4000-8000-000000000031'),
  ('7f512200-0000-4000-8000-000000000032', '7f512100-0000-4000-8000-000000000031', 'NT_TH513', 'Thép thử 513', '7f512000-0000-4000-8000-000000000031');
insert into public.material_uom_conversions(material_id, from_uom_id, to_uom_id, numerator, denominator, conversion_type) values
  ('7f512200-0000-4000-8000-000000000031', '7f512000-0000-4000-8000-000000000032', '7f512000-0000-4000-8000-000000000031', 50, 1, 'PACKAGING');
insert into public.customers(id, branch_id, code, display_name, customer_type) values
  ('7f512800-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'NT_KH513', 'Khách thử 513', 'BUSINESS');
insert into public.customer_sites(id, customer_id, code, name, address_text, receiver_name, receiver_phone) values
  ('7f512800-0000-4000-8000-000000000002', '7f512800-0000-4000-8000-000000000001', 'CT1', 'Công trình thử 513', 'Địa chỉ thử', 'Anh Nhận', '0901000513');
insert into public.warehouses(id, branch_id, code, name) values
  ('7f512800-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a', 'NT_K5131', 'Kho thử 513');
insert into public.sales_orders(id, branch_id, order_number, customer_id, site_id, commercial_state, customer_name_snapshot, site_name_snapshot,
  delivery_address_snapshot, receiver_name_snapshot, receiver_phone_snapshot, created_by, confirmed_at, commercial_terms) values
  ('7f512800-0000-4000-8000-000000000010', '20000000-0000-4000-8000-00000000000a', 'NT-SO-5131', '7f512800-0000-4000-8000-000000000001',
   '7f512800-0000-4000-8000-000000000002', 'CONFIRMED', 'Khách thử 513', 'Công trình thử 513', 'Địa chỉ thử', 'Anh Nhận', '0901000513',
   '10000000-0000-4000-8000-000000000001', now(), 'Sổ 12.26 dòng 5 · giao: Tài xế thử');
-- 10 bao of cement (50 kg a bao) at 90 000 ₫, and 100 kg of steel at 20 000 ₫.
insert into public.sales_order_lines(id, sales_order_id, line_number, material_id, material_name_snapshot, ordered_uom_id, base_uom_id, quantity,
  conversion_numerator, conversion_denominator, rounding_mode, unit_price_vnd, line_total_vnd, price_source_type, override_by, override_reason) values
  ('7f512800-0000-4000-8000-000000000020', '7f512800-0000-4000-8000-000000000010', 1, '7f512200-0000-4000-8000-000000000031', 'Xi măng thử 513',
   '7f512000-0000-4000-8000-000000000032', '7f512000-0000-4000-8000-000000000031', 10, 50, 1, 'HALF_UP', 90000, 900000, 'MANUAL_APPROVED',
   '10000000-0000-4000-8000-000000000001', 'Giá thử'),
  ('7f512800-0000-4000-8000-000000000021', '7f512800-0000-4000-8000-000000000010', 2, '7f512200-0000-4000-8000-000000000032', 'Thép thử 513',
   '7f512000-0000-4000-8000-000000000031', '7f512000-0000-4000-8000-000000000031', 100, 1, 1, 'HALF_UP', 20000, 2000000, 'MANUAL_APPROVED',
   '10000000-0000-4000-8000-000000000001', 'Giá thử');
insert into public.credit_commitments(id, branch_id, customer_id, source_type, source_key, amount_vnd, created_by, sales_order_id) values
  ('7f512800-0000-4000-8000-000000000050', '20000000-0000-4000-8000-00000000000a', '7f512800-0000-4000-8000-000000000001', 'SALES_ORDER',
   '7f512800-0000-4000-8000-000000000010', 2900000, '10000000-0000-4000-8000-000000000001', '7f512800-0000-4000-8000-000000000010');
insert into public.stock_counts(id, branch_id, warehouse_id, count_number, state, cutoff_at, created_by) values
  ('7f512800-0000-4000-8000-000000000030', '20000000-0000-4000-8000-00000000000a', '7f512800-0000-4000-8000-000000000003', 'NT-KK-5131', 'APPROVED', now(), '10000000-0000-4000-8000-000000000001');
insert into public.stock_count_lines(id, stock_count_id, material_id, expected_base_quantity, counted_base_quantity, adjustment_unit_cost_vnd, reason, recorded_by) values
  ('7f512800-0000-4000-8000-000000000031', '7f512800-0000-4000-8000-000000000030', '7f512200-0000-4000-8000-000000000031', 0, 500, 1500, 'Tồn đầu thử', '10000000-0000-4000-8000-000000000001'),
  ('7f512800-0000-4000-8000-000000000032', '7f512800-0000-4000-8000-000000000030', '7f512200-0000-4000-8000-000000000032', 0, 500, 15000, 'Tồn đầu thử', '10000000-0000-4000-8000-000000000001');
insert into public.inventory_movements(branch_id, material_id, base_uom_id, location_kind, warehouse_id, movement_type, base_quantity_delta,
  inventory_value_delta_vnd, unit_cost_vnd_per_base, source_stock_count_line_id, occurred_at, recorded_by) values
  ('20000000-0000-4000-8000-00000000000a', '7f512200-0000-4000-8000-000000000031', '7f512000-0000-4000-8000-000000000031', 'WAREHOUSE',
   '7f512800-0000-4000-8000-000000000003', 'STOCK_ADJUSTMENT', 500, 750000, 1500, '7f512800-0000-4000-8000-000000000031', now(), '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-00000000000a', '7f512200-0000-4000-8000-000000000032', '7f512000-0000-4000-8000-000000000031', 'WAREHOUSE',
   '7f512800-0000-4000-8000-000000000003', 'STOCK_ADJUSTMENT', 500, 7500000, 15000, '7f512800-0000-4000-8000-000000000032', now(), '10000000-0000-4000-8000-000000000001');
insert into public.vehicles(id, branch_id, code, plate_number, capacity_quantity, capacity_uom_id) values
  ('7f512800-0000-4000-8000-000000000040', '20000000-0000-4000-8000-00000000000a', 'NT_XE513', '99C-513.01', 1000, '7f512000-0000-4000-8000-000000000031');
select set_config('request.jwt.claim.sub', '', true);


-- One verified delivery of a line of the order, done from the office (no photo): assigned to the worker with the vehicle, loaded, reported and verified.
create function pg_temp.trip513(line_id uuid, qty text, worker uuid, vehicle uuid) returns uuid language plpgsql as $$
declare res jsonb; delivery uuid; dline uuid; v integer; base text; result uuid;
begin
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
  res := public.create_delivery_for_order('7f512800-0000-4000-8000-000000000010', '7f512800-0000-4000-8000-000000000003',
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
  driver constant uuid := '30000000-0000-4000-8000-000000000513';
  helper constant uuid := '30000000-0000-4000-8000-000000000512';
  small constant uuid := '7f512800-0000-4000-8000-000000000040';
  cement constant uuid := '7f512200-0000-4000-8000-000000000031';
  bao constant uuid := '7f512000-0000-4000-8000-000000000032';
  owner_login constant uuid := '10000000-0000-4000-8000-000000000001';
  today constant date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  failed text; period uuid; res jsonb; job jsonb;
begin
  perform pg_temp.trip513('7f512800-0000-4000-8000-000000000020', '4', driver, small);
  perform pg_temp.act_as(owner_login);
  perform public.save_salary_profile(branch, driver, 'FIXED', 0, false, null, 150, 200, 300, 7, true, gen_random_uuid());
  perform public.save_salary_profile(branch, helper, 'FIXED', 0, false, null, 150, 200, 300, 7, true, gen_random_uuid());
  perform public.save_transport_pay_rate(branch, cement, bao, 2000, true, gen_random_uuid());
  perform public.save_payroll_component(branch, null, 'CONG-VIEC', 'Tiền công theo đơn giá', 'BONUS', 'WORK_RATE', null, null, null, true, gen_random_uuid());
  period := public.create_payroll(branch, date_trunc('month', today)::date, (date_trunc('month', today) + interval '1 month - 1 day')::date, 'Lương thử 512', gen_random_uuid());

  -- 1. Refused: reader, other branch, no person, unknown person.
  job := jsonb_build_object('code', 'UON-12.26-5', 'date', today, 'type', 'CT19 | Bẻ đai', 'shares', jsonb_build_array(
    jsonb_build_object('employee_id', driver, 'uom', 'Kg', 'quantity', '41.5', 'rate_vnd', 1050, 'amount_vnd', 43575),
    jsonb_build_object('employee_id', helper, 'uom', 'Kg', 'quantity', '41.5', 'rate_vnd', 1050, 'amount_vnd', 43575)));
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000003');
  begin perform public.record_extra_work(branch, jsonb_build_array(job), gen_random_uuid()); failed := null;
  exception when others then failed := sqlerrm; end;
  assert failed = 'forbidden', format('reader refused %s', failed);
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000002');
  begin perform public.record_extra_work(branch, jsonb_build_array(job), gen_random_uuid()); failed := null;
  exception when others then failed := sqlerrm; end;
  assert failed = 'forbidden', format('other branch refused %s', failed);
  perform pg_temp.act_as(owner_login);
  begin perform public.record_extra_work(branch, jsonb_build_array(job || jsonb_build_object('shares', '[]'::jsonb)), gen_random_uuid()); failed := null;
  exception when others then failed := sqlerrm; end;
  assert failed = 'invalid_book_work', format('no person %s', failed);
  begin perform public.record_extra_work(branch, jsonb_build_array(job || jsonb_build_object('code', '')), gen_random_uuid()); failed := null;
  exception when others then failed := sqlerrm; end;
  assert failed = 'invalid_book_work', format('no code %s', failed);

  -- 2. Extra work is paid on top of the rate pay of the day's delivery (it does not replace it).
  res := public.record_extra_work(branch, jsonb_build_array(job), gen_random_uuid());
  assert res = '{"saved": 1, "unchanged": 0, "locked": []}'::jsonb, format('saved %s', res);
  perform public.recalculate_payroll(period, (select version from public.payroll_periods where id = period), gen_random_uuid());
  assert (select bonus_vnd from public.payroll_lines where payroll_period_id = period and employee_id = driver) = 8000 + 43575, 'rate pay + extra work';
  assert (select bonus_vnd from public.payroll_lines where payroll_period_id = period and employee_id = helper) = 43575, 'helper share';
  assert (select details->0->'items' from public.payroll_lines where payroll_period_id = period and employee_id = helper)
    = '[{"kind": "BOOK", "label": "CT19 | Bẻ đai", "uom": "Kg", "quantity": "41.5", "rate_vnd": "1050", "amount_vnd": "43575"}]'::jsonb, 'item shown';

  -- 3. Replay changes nothing; an edit replaces the people.
  res := public.record_extra_work(branch, jsonb_build_array(job), gen_random_uuid());
  assert res = '{"saved": 0, "unchanged": 1, "locked": []}'::jsonb, format('replay %s', res);
  res := public.record_extra_work(branch, jsonb_build_array(job || jsonb_build_object('shares', jsonb_build_array(
    jsonb_build_object('employee_id', helper, 'uom', 'Kg', 'quantity', '83', 'rate_vnd', 1050, 'amount_vnd', 87150)))), gen_random_uuid());
  assert res->>'saved' = '1', format('edit %s', res);
  perform public.recalculate_payroll(period, (select version from public.payroll_periods where id = period), gen_random_uuid());
  assert (select bonus_vnd from public.payroll_lines where payroll_period_id = period and employee_id = driver) = 8000, 'driver back to rate pay';
  assert (select bonus_vnd from public.payroll_lines where payroll_period_id = period and employee_id = helper) = 87150, 'helper whole job';

  -- 4. Sales-book rows and extra work keep their own keys; a closed payroll keeps extra work as paid.
  perform public.record_sales_book_work(branch, '12.26', jsonb_build_array(jsonb_build_object('row', 5, 'date', today, 'type', 'Không tính công', 'shares', '[]'::jsonb)), gen_random_uuid());
  assert (select count(*) from public.sales_book_work_rows where branch_id = branch) = 2, 'two rows';
  perform pg_temp.act_as_admin();
  update public.payroll_periods set state = 'CLOSED', closed_by = owner_login, closed_at = now() where id = period;
  begin
    insert into public.sales_book_work_rows(branch_id, source, job_code, book_tab, book_row, work_date, work_type, recorded_by)
    values (branch, 'GHI_CONG', 'X', '12.26', 1, today, 'X', owner_login); failed := null;
  exception when others then failed := sqlerrm; end;
  assert failed like '%sales_book_work_rows_source_key%', format('one key per source %s', failed);
  perform pg_temp.act_as(owner_login);
  res := public.record_extra_work(branch, jsonb_build_array(job), gen_random_uuid());
  assert res = '{"saved": 0, "unchanged": 0, "locked": ["UON-12.26-5"]}'::jsonb, format('locked %s', res);
  perform pg_temp.act_as_admin();
end $test$;
