-- Giao diện gọn (Owner 14/12/2026): "Khách lấy luôn" — hand_over_order_now gives the order's waiting warehouse delivery to
-- "Khách tự lấy", takes the goods out of the warehouse and verifies it (receivable + cost) in one command.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
insert into public.units_of_measure(id, code, name, symbol) values
  ('7f450000-0000-4000-8000-000000000031', 'nt_kg450', 'Kilôgam thử 450', 'kg'),
  ('7f450000-0000-4000-8000-000000000032', 'nt_bao450', 'Bao thử 450', 'bao');
insert into public.material_groups(id, code, name) values ('7f451000-0000-4000-8000-000000000031', 'NT_G450', 'Nhóm thử 450');
insert into public.materials(id, group_id, code, name, base_uom_id) values
  ('7f452000-0000-4000-8000-000000000031', '7f451000-0000-4000-8000-000000000031', 'NT_XM450', 'Xi măng thử 450', '7f450000-0000-4000-8000-000000000031');
insert into public.customers(id, branch_id, code, display_name, customer_type) values
  ('7f458000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'NT_KH450', 'Khách thử 450', 'BUSINESS');
insert into public.customer_sites(id, customer_id, code, name, address_text) values
  ('7f458000-0000-4000-8000-000000000002', '7f458000-0000-4000-8000-000000000001', 'CT1', 'Công trình thử', 'Địa chỉ thử');
insert into public.warehouses(id, branch_id, code, name) values
  ('7f458000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a', 'NT_K4501', 'Kho thử 450');
insert into public.sales_orders(id, branch_id, order_number, customer_id, site_id, commercial_state, customer_name_snapshot, site_name_snapshot,
  delivery_address_snapshot, created_by, confirmed_at) values
  ('7f458000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-00000000000a', 'NT-SO-4501', '7f458000-0000-4000-8000-000000000001',
   '7f458000-0000-4000-8000-000000000002', 'CONFIRMED', 'Khách thử 450', 'Công trình thử', 'Địa chỉ thử', '10000000-0000-4000-8000-000000000001', now()),
  ('7f458000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-00000000000a', 'NT-SO-4502', '7f458000-0000-4000-8000-000000000001',
   '7f458000-0000-4000-8000-000000000002', 'DRAFT', 'Khách thử 450', 'Công trình thử', 'Địa chỉ thử', '10000000-0000-4000-8000-000000000001', null);
-- 2 bao of 50 kg (= 100 kg) at 90 000 ₫ a bao.
insert into public.sales_order_lines(id, sales_order_id, line_number, material_id, material_name_snapshot, ordered_uom_id, base_uom_id, quantity,
  conversion_numerator, conversion_denominator, rounding_mode, unit_price_vnd, line_total_vnd, price_source_type, override_by, override_reason) values
  ('7f458000-0000-4000-8000-000000000020', '7f458000-0000-4000-8000-000000000010', 1, '7f452000-0000-4000-8000-000000000031', 'Xi măng thử 450',
   '7f450000-0000-4000-8000-000000000032', '7f450000-0000-4000-8000-000000000031', 2, 50, 1, 'HALF_UP', 90000, 180000, 'MANUAL_APPROVED',
   '10000000-0000-4000-8000-000000000001', 'Giá thử');
-- 400 kg on hand at 1 500 ₫/kg.
insert into public.stock_counts(id, branch_id, warehouse_id, count_number, state, cutoff_at, created_by) values
  ('7f458000-0000-4000-8000-000000000030', '20000000-0000-4000-8000-00000000000a', '7f458000-0000-4000-8000-000000000003', 'NT-KK-4501', 'APPROVED', now(), '10000000-0000-4000-8000-000000000001');
insert into public.stock_count_lines(id, stock_count_id, material_id, expected_base_quantity, counted_base_quantity, adjustment_unit_cost_vnd, reason, recorded_by) values
  ('7f458000-0000-4000-8000-000000000031', '7f458000-0000-4000-8000-000000000030', '7f452000-0000-4000-8000-000000000031', 0, 400, 1500, 'Tồn đầu thử', '10000000-0000-4000-8000-000000000001');
insert into public.inventory_movements(branch_id, material_id, base_uom_id, location_kind, warehouse_id, movement_type, base_quantity_delta,
  inventory_value_delta_vnd, unit_cost_vnd_per_base, source_stock_count_line_id, occurred_at, recorded_by) values
  ('20000000-0000-4000-8000-00000000000a', '7f452000-0000-4000-8000-000000000031', '7f450000-0000-4000-8000-000000000031', 'WAREHOUSE',
   '7f458000-0000-4000-8000-000000000003', 'STOCK_ADJUSTMENT', 400, 600000, 1500, '7f458000-0000-4000-8000-000000000031', now(), '10000000-0000-4000-8000-000000000001');
-- Confirming the order reserves the customer's credit for it; here too little at first.
insert into public.credit_commitments(id, branch_id, customer_id, source_type, source_key, amount_vnd, created_by, sales_order_id) values
  ('7f458000-0000-4000-8000-000000000050', '20000000-0000-4000-8000-00000000000a', '7f458000-0000-4000-8000-000000000001', 'SALES_ORDER',
   '7f458000-0000-4000-8000-000000000010', 1000, '10000000-0000-4000-8000-000000000001', '7f458000-0000-4000-8000-000000000010');
select set_config('request.jwt.claim.sub', '', true);

create function pg_temp.warehouse450() returns numeric language sql as $$
  select coalesce(sum(base_quantity_delta), 0) from public.inventory_movements
  where warehouse_id = '7f458000-0000-4000-8000-000000000003' and material_id = '7f452000-0000-4000-8000-000000000031';
$$;

do $test$
declare
  orders constant uuid := '7f458000-0000-4000-8000-000000000010';
  draft_order constant uuid := '7f458000-0000-4000-8000-000000000011';
  line constant uuid := '7f458000-0000-4000-8000-000000000020';
  w1 constant uuid := '7f458000-0000-4000-8000-000000000003';
  op constant uuid := '7f459000-0000-4000-8000-000000000001';
  delivery uuid;
  failed text;
begin
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
  -- Nothing waiting yet: refused, nothing written.
  failed := null;
  begin perform public.hand_over_order_now(orders, '7f459000-0000-4000-8000-0000000000a1'); exception when others then failed := sqlerrm; end;
  assert failed = 'no_delivery_to_hand_over', format('no delivery yet, got %s', failed);
  failed := null;
  begin perform public.hand_over_order_now(draft_order, '7f459000-0000-4000-8000-0000000000a2'); exception when others then failed := sqlerrm; end;
  assert failed = 'order_not_confirmed', format('draft order refused, got %s', failed);

  delivery := (public.create_delivery_for_order(orders, w1, jsonb_build_array(jsonb_build_object('sales_order_line_id', line, 'quantity', '2')), now(), null,
    '7f459000-0000-4000-8000-0000000000b1')->>'delivery_id')::uuid;

  -- Readers and other branches cannot hand goods over.
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000003');
  failed := null;
  begin perform public.hand_over_order_now(orders, '7f459000-0000-4000-8000-0000000000a3'); exception when others then failed := sqlstate; end;
  assert failed = '42501', format('reader refused, got %s', failed);
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000002');
  failed := null;
  begin perform public.hand_over_order_now(orders, '7f459000-0000-4000-8000-0000000000a4'); exception when others then failed := sqlstate; end;
  assert failed = '42501', format('other branch refused, got %s', failed);

  -- Verification refused (credit): no step is kept, the delivery still waits.
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
  failed := null;
  begin perform public.hand_over_order_now(orders, '7f459000-0000-4000-8000-0000000000a6'); exception when others then failed := sqlerrm; end;
  assert failed = 'credit_commitment_insufficient', format('credit refusal, got %s', failed);
  perform pg_temp.act_as_admin();
  assert (select execution_state from public.deliveries where id = delivery) = 'PLANNED', 'delivery untouched';
  assert pg_temp.warehouse450() = 400, 'stock untouched';
  perform set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
  update public.credit_commitments set amount_vnd = 900000 where id = '7f458000-0000-4000-8000-000000000050';

  perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
  assert public.hand_over_order_now(orders, op) = orders, 'returns the order';
  perform pg_temp.act_as_admin();
  assert (select execution_state || ':' || result_kind from public.deliveries where id = delivery) = 'VERIFIED:FULL', 'delivery verified in full';
  assert (select external_carrier_name from public.delivery_assignments where delivery_id = delivery and superseded_at is null) = 'Khách tự lấy', 'given to the customer';
  assert pg_temp.warehouse450() = 300, format('100 kg left the warehouse, %s left', pg_temp.warehouse450());
  assert (select r.original_amount_vnd from public.receivable_obligations r join public.delivery_verifications v on v.id = r.delivery_verification_id
    where v.delivery_id = delivery) = 180000, 'receivable for 2 bao';
  assert (select amount_delta_vnd from public.direct_cost_entries c join public.delivery_verifications v on v.id = c.delivery_verification_id
    where v.delivery_id = delivery) = 150000, 'cost of 100 kg';
  assert not exists (select 1 from public.notifications where entity_id = delivery and title like '%chờ xác minh%'), 'office not asked to verify';

  -- A retry replays; the same operation for another order is a conflict.
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
  assert public.hand_over_order_now(orders, op) = orders, 'replay';
  perform pg_temp.act_as_admin();
  assert pg_temp.warehouse450() = 300, 'replay moves nothing';
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
  failed := null;
  begin perform public.hand_over_order_now(draft_order, op); exception when others then failed := sqlstate; end;
  assert failed = '23505', format('payload conflict, got %s', failed);
  -- Nothing left waiting afterwards.
  failed := null;
  begin perform public.hand_over_order_now(orders, '7f459000-0000-4000-8000-0000000000a5'); exception when others then failed := sqlerrm; end;
  assert failed = 'no_delivery_to_hand_over', format('nothing left, got %s', failed);
end
$test$;
