-- Owner 17/12/2026: an inbound stock entry posted at a wrong unit cost is re-priced by correct_inventory_inbound_cost.
-- Quantity never changes; warehouse value, the cost of later verified deliveries and the later count loss follow the
-- corrected average; readers, a second correction and an unsupported history are refused.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
insert into public.units_of_measure(id, code, name, symbol) values
  ('7f510000-0000-4000-8000-000000000031', 'nt_kg510', 'Kilôgam thử 510', 'kg'),
  ('7f510000-0000-4000-8000-000000000032', 'nt_bao510', 'Bao thử 510', 'bao');
insert into public.material_groups(id, code, name) values ('7f511000-0000-4000-8000-000000000031', 'NT_G510', 'Nhóm thử 510');
insert into public.materials(id, group_id, code, name, base_uom_id) values
  ('7f512000-0000-4000-8000-000000000031', '7f511000-0000-4000-8000-000000000031', 'NT_XM510', 'Xi măng thử 510', '7f510000-0000-4000-8000-000000000031');
insert into public.customers(id, branch_id, code, display_name, customer_type) values
  ('7f518000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'NT_KH510', 'Khách thử 510', 'BUSINESS');
insert into public.customer_sites(id, customer_id, code, name, address_text, receiver_name, receiver_phone) values
  ('7f518000-0000-4000-8000-000000000002', '7f518000-0000-4000-8000-000000000001', 'CT1', 'Công trình thử 510', 'Địa chỉ thử', 'Anh Nhận', '0901000510');
insert into public.warehouses(id, branch_id, code, name) values
  ('7f518000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a', 'NT_K510', 'Kho thử 510');
insert into public.sales_orders(id, branch_id, order_number, customer_id, site_id, commercial_state, customer_name_snapshot, site_name_snapshot,
  delivery_address_snapshot, receiver_name_snapshot, receiver_phone_snapshot, created_by, confirmed_at) values
  ('7f518000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-00000000000a', 'NT-SO-5101', '7f518000-0000-4000-8000-000000000001',
   '7f518000-0000-4000-8000-000000000002', 'CONFIRMED', 'Khách thử 510', 'Công trình thử 510', 'Địa chỉ thử', 'Anh Nhận', '0901000510',
   '10000000-0000-4000-8000-000000000001', now());
insert into public.sales_order_lines(id, sales_order_id, line_number, material_id, material_name_snapshot, ordered_uom_id, base_uom_id, quantity,
  conversion_numerator, conversion_denominator, rounding_mode, unit_price_vnd, line_total_vnd, price_source_type, override_by, override_reason) values
  ('7f518000-0000-4000-8000-000000000020', '7f518000-0000-4000-8000-000000000010', 1, '7f512000-0000-4000-8000-000000000031', 'Xi măng thử 510',
   '7f510000-0000-4000-8000-000000000032', '7f510000-0000-4000-8000-000000000031', 10, 50, 1, 'HALF_UP', 90000, 900000, 'MANUAL_APPROVED',
   '10000000-0000-4000-8000-000000000001', 'Giá thử');
insert into public.credit_commitments(id, branch_id, customer_id, source_type, source_key, amount_vnd, created_by, sales_order_id) values
  ('7f518000-0000-4000-8000-000000000050', '20000000-0000-4000-8000-00000000000a', '7f518000-0000-4000-8000-000000000001', 'SALES_ORDER',
   '7f518000-0000-4000-8000-000000000010', 900000, '10000000-0000-4000-8000-000000000001', '7f518000-0000-4000-8000-000000000010');
-- Two hours ago 100 kg at 1 000 ₫/kg; an hour ago 900 kg entered at 10 000 ₫/kg by mistake (the right cost is 1 000 ₫/kg).
insert into public.stock_counts(id, branch_id, warehouse_id, count_number, state, cutoff_at, created_by) values
  ('7f518000-0000-4000-8000-000000000030', '20000000-0000-4000-8000-00000000000a', '7f518000-0000-4000-8000-000000000003', 'NT-KK-5101', 'APPROVED', now(), '10000000-0000-4000-8000-000000000001');
insert into public.stock_count_lines(id, stock_count_id, material_id, expected_base_quantity, counted_base_quantity, adjustment_unit_cost_vnd, reason, recorded_by) values
  ('7f518000-0000-4000-8000-000000000031', '7f518000-0000-4000-8000-000000000030', '7f512000-0000-4000-8000-000000000031', 0, 100, 1000, 'Tồn đầu thử', '10000000-0000-4000-8000-000000000001');
insert into public.stock_counts(id, branch_id, warehouse_id, count_number, state, cutoff_at, created_by) values
  ('7f518000-0000-4000-8000-000000000032', '20000000-0000-4000-8000-00000000000a', '7f518000-0000-4000-8000-000000000003', 'NT-KK-5102', 'APPROVED', now(), '10000000-0000-4000-8000-000000000001');
insert into public.stock_count_lines(id, stock_count_id, material_id, expected_base_quantity, counted_base_quantity, adjustment_unit_cost_vnd, reason, recorded_by) values
  ('7f518000-0000-4000-8000-000000000033', '7f518000-0000-4000-8000-000000000032', '7f512000-0000-4000-8000-000000000031', 100, 1000, 10000, 'Nhập khống thử', '10000000-0000-4000-8000-000000000001');
insert into public.inventory_movements(id, branch_id, material_id, base_uom_id, location_kind, warehouse_id, movement_type, base_quantity_delta,
  inventory_value_delta_vnd, unit_cost_vnd_per_base, source_stock_count_line_id, occurred_at, recorded_by, created_at) values
  ('7f518000-0000-4000-8000-000000000061', '20000000-0000-4000-8000-00000000000a', '7f512000-0000-4000-8000-000000000031', '7f510000-0000-4000-8000-000000000031', 'WAREHOUSE',
   '7f518000-0000-4000-8000-000000000003', 'STOCK_ADJUSTMENT', 100, 100000, 1000, '7f518000-0000-4000-8000-000000000031', now() - interval '2 hours', '10000000-0000-4000-8000-000000000001', now() - interval '2 hours'),
  ('7f518000-0000-4000-8000-000000000062', '20000000-0000-4000-8000-00000000000a', '7f512000-0000-4000-8000-000000000031', '7f510000-0000-4000-8000-000000000031', 'WAREHOUSE',
   '7f518000-0000-4000-8000-000000000003', 'STOCK_ADJUSTMENT', 900, 9000000, 10000, '7f518000-0000-4000-8000-000000000033', now() - interval '1 hour', '10000000-0000-4000-8000-000000000001', now() - interval '1 hour');
insert into public.vehicles(id, branch_id, code, plate_number, capacity_quantity, capacity_uom_id) values
  ('7f518000-0000-4000-8000-000000000040', '20000000-0000-4000-8000-00000000000a', 'NT_XE510', '99C-510.01', 1000, '7f510000-0000-4000-8000-000000000031');
select set_config('request.jwt.claim.sub', '', true);

create function pg_temp.position510() returns table(qty numeric, value_vnd bigint) language sql as $$
  select coalesce(sum(base_quantity_delta), 0), coalesce(sum(inventory_value_delta_vnd), 0)::bigint from public.inventory_movements
  where warehouse_id = '7f518000-0000-4000-8000-000000000003' and material_id = '7f512000-0000-4000-8000-000000000031';
$$;

do $test$
declare
  branch constant uuid := '20000000-0000-4000-8000-00000000000a';
  orders constant uuid := '7f518000-0000-4000-8000-000000000010';
  line constant uuid := '7f518000-0000-4000-8000-000000000020';
  w1 constant uuid := '7f518000-0000-4000-8000-000000000003';
  steel constant uuid := '7f512000-0000-4000-8000-000000000031';
  wrong_entry constant uuid := '7f518000-0000-4000-8000-000000000062';
  owner_login constant uuid := '10000000-0000-4000-8000-000000000001';
  op constant uuid := '7f519000-0000-4000-8000-0000000000c1';
  result jsonb; delivery uuid; delivery_line uuid; count_id uuid; version_now integer; failed text; correction uuid; again uuid;
  loss_expense uuid; loss_movement uuid; position record;
begin
  -- Deliver 2 bao (100 kg) and verify it: cost taken at the inflated average 9 100 ₫/kg.
  perform pg_temp.act_as(owner_login);
  result := public.create_delivery_for_order(orders, w1, jsonb_build_array(jsonb_build_object('sales_order_line_id', line, 'quantity', '2')), now(),
    jsonb_build_object('employee_id', '30000000-0000-4000-8000-000000000001', 'vehicle_id', '7f518000-0000-4000-8000-000000000040', 'schedule_mode', 'NOW'),
    '7f519000-0000-4000-8000-000000000001');
  delivery := (result->>'delivery_id')::uuid;
  delivery_line := (select id from public.delivery_lines where delivery_id = delivery);
  perform public.handoff_delivery_actual(delivery, (select version from public.deliveries where id = delivery), now(), '7f519000-0000-4000-8000-000000000002',
    jsonb_build_array(jsonb_build_object('delivery_line_id', delivery_line, 'loaded_base_quantity', '100')));
  perform public.submit_delivery_result(delivery, 'FULL',
    jsonb_build_array(jsonb_build_object('delivery_line_id', delivery_line, 'actual_base_quantity', '100')),
    'Anh Nhận', null, 'Giao đủ', null, (select version from public.deliveries where id = delivery), '7f519000-0000-4000-8000-000000000003');
  perform public.verify_delivery((select id from public.delivery_results where delivery_id = delivery),
    jsonb_build_array(jsonb_build_object('delivery_line_id', delivery_line, 'accepted_base_quantity', '100', 'billable_base_quantity', '100')),
    (select version from public.deliveries where id = delivery), '7f519000-0000-4000-8000-000000000004');

  -- Count 10 kg missing: the loss expense is valued at the inflated average.
  count_id := public.open_stock_count(branch, w1, now(), '7f519000-0000-4000-8000-000000000005');
  select version into version_now from public.stock_counts where id = count_id;
  perform public.record_stock_count_lines_batch(count_id,
    jsonb_build_array(jsonb_build_object('material_id', steel, 'counted_base_quantity', '890', 'reason', 'Rách bao')), version_now,
    '7f519000-0000-4000-8000-000000000006');
  perform public.approve_stock_count(count_id, (select version from public.stock_counts where id = count_id), '7f519000-0000-4000-8000-000000000007');
  perform pg_temp.act_as_admin();
  select id into loss_expense from public.expenses where stock_count_id = count_id;
  select id into loss_movement from public.inventory_movements where source_stock_count_line_id in
    (select id from public.stock_count_lines where stock_count_id = count_id);
  assert (select amount_vnd from public.expenses where id = loss_expense) = 91000, 'loss valued at 9 100 ₫/kg before the correction';
  assert (select sum(amount_delta_vnd) from public.direct_cost_entries where sales_order_id = orders) = 910000, 'cost at 9 100 ₫/kg before';
  select * into position from pg_temp.position510();
  assert position.qty = 890 and position.value_vnd = 8099000, format('position before %s', position);

  -- A reader cannot correct; bad input is refused.
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000003');
  failed := null;
  begin perform public.correct_inventory_inbound_cost(wrong_entry, 1000, 'Nhập sai giá', op); exception when others then failed := sqlstate; end;
  assert failed = '42501', format('reader must be refused, got %s', failed);
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000002');
  failed := null;
  begin perform public.correct_inventory_inbound_cost(wrong_entry, 1000, 'Nhập sai giá', op); exception when others then failed := sqlstate; end;
  assert failed = '42501', format('other branch must be refused, got %s', failed);
  perform pg_temp.act_as(owner_login);
  failed := null;
  begin perform public.correct_inventory_inbound_cost(wrong_entry, 0, 'Nhập sai giá', op); exception when others then failed := sqlerrm; end;
  assert failed = 'invalid_cost_correction', format('zero cost, got %s', failed);
  failed := null;
  begin perform public.correct_inventory_inbound_cost(wrong_entry, 1000, ' ', op); exception when others then failed := sqlerrm; end;
  assert failed = 'invalid_cost_correction', format('reason required, got %s', failed);
  failed := null;
  begin perform public.correct_inventory_inbound_cost(loss_movement, 1000, 'Nhập sai giá', op);
  exception when others then failed := sqlerrm; end;
  assert failed = 'cost_correction_source_invalid', format('an outbound entry is not a source, got %s', failed);
  failed := null;
  begin perform public.correct_inventory_inbound_cost('7f518000-0000-4000-8000-000000000061', 900, 'Nhập sai giá', op);
  exception when others then failed := sqlerrm; end;
  assert failed = 'cost_correction_history_unsupported', format('a later inbound entry blocks re-pricing, got %s', failed);

  -- Re-price 900 kg to 1 000 ₫/kg: the average becomes 1 000 ₫/kg everywhere.
  correction := public.correct_inventory_inbound_cost(wrong_entry, 1000, 'Nhập khống thử, giá đúng 1.000 ₫/kg', op);
  again := public.correct_inventory_inbound_cost(wrong_entry, 1000, 'Nhập khống thử, giá đúng 1.000 ₫/kg', op);
  assert again = correction, 'the same operation replays';
  failed := null;
  begin perform public.correct_inventory_inbound_cost(wrong_entry, 1000, 'Lần hai', '7f519000-0000-4000-8000-0000000000c2');
  exception when others then failed := sqlerrm; end;
  assert failed = 'cost_correction_exists', format('one correction per entry, got %s', failed);

  perform pg_temp.act_as_admin();
  select * into position from pg_temp.position510();
  assert position.qty = 890 and position.value_vnd = 890000, format('890 kg now worth 890 000 ₫, got %s', position);
  assert (select count(*) from public.inventory_movements where source_cost_correction_id = correction and movement_type = 'COST_CORRECTION') = 2,
    'one out/in pair on the warehouse';
  assert (select sum(amount_delta_vnd) from public.direct_cost_entries where sales_order_id = orders) = 100000, 'cost of 100 kg is 100 000 ₫';
  assert (select amount_delta_vnd from public.direct_cost_entries where inventory_cost_correction_id = correction) = -810000, 'cost lowered by 810 000 ₫';
  assert (select amount_vnd from public.expenses where id = loss_expense) = 10000, 'loss of 10 kg is 10 000 ₫';
  assert (select inventory_value_delta_vnd = -7209000 and direct_cost_delta_vnd = -810000 and expense_delta_vnd = -81000
          and new_average_cost_vnd_per_base = 1000 from public.inventory_cost_corrections where id = correction), 'totals recorded';
  assert (select count(*) from public.audit_events where trace_id = op) = 2, 'correction and expense change are audited';
  assert (select count(*) from public.command_receipts where operation_id = op) = 1, 'one receipt';

  -- Everything stays immutable afterwards.
  failed := null;
  begin update public.expenses set amount_vnd = 1, version = version + 1 where id = loss_expense; exception when others then failed := sqlstate; end;
  assert failed = '55000', format('approved expense stays immutable, got %s', failed);
  failed := null;
  begin update public.inventory_cost_corrections set reason = 'Sửa' where id = correction; exception when others then failed := sqlstate; end;
  assert failed is not null, 'a correction cannot be edited';

  -- The cost reader sees the correction; a plain reader does not.
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000003');
  assert (select count(*) from public.inventory_cost_corrections) = 0, 'reader without cost permission sees nothing';
  perform pg_temp.act_as(owner_login);
  assert (select count(*) from public.inventory_cost_corrections where id = correction) = 1, 'cost reader sees it';
  perform pg_temp.act_as_admin();
end
$test$;
