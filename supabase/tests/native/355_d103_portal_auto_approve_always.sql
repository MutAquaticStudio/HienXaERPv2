-- D103 (Owner 09/12/2026, "đừng cho chờ duyệt mà tự động duyệt luôn", kể cả vượt hạn mức / nợ quá hạn): thay cho D88 "chờ rồi tự duyệt lại".
-- Đơn khách đặt trên cổng được duyệt ngay lúc gửi: kho thiếu thì bù đúng phần thiếu bằng phiếu kiểm kho duyệt luôn, vượt hạn mức thì
-- duyệt vượt hạn mức có lý do, rồi phân nguồn + tạo phiếu giao. Chỉ chờ khi không xác định được kho (nhiều kho) hoặc không có tài khoản duyệt thay.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
insert into public.units_of_measure(id, code, name, symbol) values ('7f355000-0000-4000-8000-000000000001', 'nt_m3_355', 'Khối thử 355', 'khối');
insert into public.material_groups(id, code, name) values ('7f355000-0000-4000-8000-000000000002', 'NT_G355', 'Nhóm thử 355');
insert into public.materials(id, group_id, code, name, base_uom_id) values
  ('7f355000-0000-4000-8000-000000000003', '7f355000-0000-4000-8000-000000000002', 'NT_CAT355', 'Cát đen 355', '7f355000-0000-4000-8000-000000000001'),
  ('7f355000-0000-4000-8000-000000000004', '7f355000-0000-4000-8000-000000000002', 'NT_DA355', 'Đá 355', '7f355000-0000-4000-8000-000000000001');
insert into public.warehouses(id, branch_id, code, name, address_text) values
  ('7f355000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-00000000000a', 'NT_K355', 'Kho 355', 'Địa chỉ kho 355');
insert into public.pricing_rules(branch_id, scope_type, material_id, price_uom_id, unit_price_vnd, version, source_type, effective_from, created_by) values
  ('20000000-0000-4000-8000-00000000000a', 'DEFAULT', '7f355000-0000-4000-8000-000000000003', '7f355000-0000-4000-8000-000000000001', 300000, 1, 'LIST',
   now() - interval '1 day', '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-00000000000a', 'DEFAULT', '7f355000-0000-4000-8000-000000000004', '7f355000-0000-4000-8000-000000000001', 400000, 1, 'LIST',
   now() - interval '1 day', '10000000-0000-4000-8000-000000000001');
insert into public.customers(id, branch_id, code, display_name, customer_type, credit_limit_vnd) values
  ('7f355000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-00000000000a', 'NT_KH3551', 'Khách 355 A', 'BUSINESS', 100000000),
  ('7f355000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-00000000000a', 'NT_KH3552', 'Khách 355 hạn mức nhỏ', 'BUSINESS', 1000),
  ('7f355000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-00000000000a', 'NT_KH3553', 'Khách 355 B', 'BUSINESS', 100000000);
insert into public.customer_sites(id, customer_id, code, name, address_text, receiver_name, receiver_phone) values
  ('7f355000-0000-4000-8000-000000000020', '7f355000-0000-4000-8000-000000000010', 'CT1', 'Công trình 355 A', 'Địa chỉ 355 A', 'Anh A', '0901355001'),
  ('7f355000-0000-4000-8000-000000000021', '7f355000-0000-4000-8000-000000000011', 'CT1', 'Công trình 355 X', 'Địa chỉ 355 X', 'Anh X', '0901355002'),
  ('7f355000-0000-4000-8000-000000000022', '7f355000-0000-4000-8000-000000000012', 'CT1', 'Công trình 355 B', 'Địa chỉ 355 B', 'Anh B', '0901355003');
insert into auth.users(id) values ('7f355000-0000-4000-8000-0000000000a1'), ('7f355000-0000-4000-8000-0000000000a2'), ('7f355000-0000-4000-8000-0000000000a3');
insert into public.customer_portal_memberships(auth_user_id, customer_id, membership_role) values
  ('7f355000-0000-4000-8000-0000000000a1', '7f355000-0000-4000-8000-000000000010', 'OWNER'),
  ('7f355000-0000-4000-8000-0000000000a2', '7f355000-0000-4000-8000-000000000011', 'OWNER'),
  ('7f355000-0000-4000-8000-0000000000a3', '7f355000-0000-4000-8000-000000000012', 'OWNER');
-- A staff draft (not from the portal) for the same sand: never approved by D88.
insert into public.sales_orders(id, branch_id, order_number, customer_id, site_id, commercial_state, customer_name_snapshot, site_name_snapshot,
  delivery_address_snapshot, receiver_name_snapshot, receiver_phone_snapshot, created_by, created_at) values
  ('7f355000-0000-4000-8000-000000000030', '20000000-0000-4000-8000-00000000000a', 'NT-SO-355', '7f355000-0000-4000-8000-000000000010',
   '7f355000-0000-4000-8000-000000000020', 'DRAFT', 'Khách 355 A', 'Công trình 355 A', 'Địa chỉ 355 A', 'Anh A', '0901355001',
   '10000000-0000-4000-8000-000000000001', now() - interval '3 hours');
insert into public.sales_order_lines(id, sales_order_id, line_number, material_id, material_name_snapshot, ordered_uom_id, base_uom_id, quantity,
  conversion_numerator, conversion_denominator, rounding_mode, unit_price_vnd, line_total_vnd, price_source_type, override_by, override_reason) values
  ('7f355000-0000-4000-8000-000000000031', '7f355000-0000-4000-8000-000000000030', 1, '7f355000-0000-4000-8000-000000000003', 'Cát đen 355',
   '7f355000-0000-4000-8000-000000000001', '7f355000-0000-4000-8000-000000000001', 0.2, 1, 1, 'HALF_UP', 300000, 60000, 'MANUAL_APPROVED',
   '10000000-0000-4000-8000-000000000001', 'Giá thử');
-- A staff order (confirmed) holding 0,6 khối of the warehouse's sand: cancelling it frees stock without a stock movement.
insert into public.sales_orders(id, branch_id, order_number, customer_id, site_id, commercial_state, customer_name_snapshot, site_name_snapshot,
  delivery_address_snapshot, receiver_name_snapshot, receiver_phone_snapshot, created_by, confirmed_at) values
  ('7f355000-0000-4000-8000-000000000032', '20000000-0000-4000-8000-00000000000a', 'NT-SO-3552', '7f355000-0000-4000-8000-000000000010',
   '7f355000-0000-4000-8000-000000000020', 'CONFIRMED', 'Khách 355 A', 'Công trình 355 A', 'Địa chỉ 355 A', 'Anh A', '0901355001',
   '10000000-0000-4000-8000-000000000001', now());
insert into public.sales_order_lines(id, sales_order_id, line_number, material_id, material_name_snapshot, ordered_uom_id, base_uom_id, quantity,
  conversion_numerator, conversion_denominator, rounding_mode, unit_price_vnd, line_total_vnd, price_source_type, override_by, override_reason) values
  ('7f355000-0000-4000-8000-000000000033', '7f355000-0000-4000-8000-000000000032', 1, '7f355000-0000-4000-8000-000000000003', 'Cát đen 355',
   '7f355000-0000-4000-8000-000000000001', '7f355000-0000-4000-8000-000000000001', 0.6, 1, 1, 'HALF_UP', 300000, 180000, 'MANUAL_APPROVED',
   '10000000-0000-4000-8000-000000000001', 'Giá thử');
insert into public.supply_allocations(branch_id, sales_order_line_id, supply_mode, warehouse_id, allocated_base_quantity, created_by) values
  ('20000000-0000-4000-8000-00000000000a', '7f355000-0000-4000-8000-000000000033', 'WAREHOUSE', '7f355000-0000-4000-8000-000000000005', 0.6,
   '10000000-0000-4000-8000-000000000001');
-- Stone comes in through a purchase receipt (the second stock-in path).
insert into public.suppliers(id, branch_id, code, name, phone) values
  ('7f355000-0000-4000-8000-000000000040', '20000000-0000-4000-8000-00000000000a', 'NT_NCC355', 'NCC 355', '0901355009');
insert into public.purchase_orders(id, branch_id, purchase_order_number, supplier_id, destination_type, warehouse_id, state, supplier_name_snapshot,
  destination_name_snapshot, destination_address_snapshot, created_by) values
  ('7f355000-0000-4000-8000-000000000041', '20000000-0000-4000-8000-00000000000a', 'NT-PO-355', '7f355000-0000-4000-8000-000000000040', 'WAREHOUSE',
   '7f355000-0000-4000-8000-000000000005', 'DRAFT', 'NCC 355', 'Kho 355', 'Địa chỉ kho 355', '10000000-0000-4000-8000-000000000001');
insert into public.purchase_order_lines(id, purchase_order_id, line_number, material_id, material_name_snapshot, ordered_uom_id, base_uom_id, quantity,
  conversion_numerator, conversion_denominator, rounding_mode, unit_cost_vnd, line_total_cost_vnd, price_source_type, override_by, override_reason) values
  ('7f355000-0000-4000-8000-000000000042', '7f355000-0000-4000-8000-000000000041', 1, '7f355000-0000-4000-8000-000000000004', 'Đá 355',
   '7f355000-0000-4000-8000-000000000001', '7f355000-0000-4000-8000-000000000001', 5, 1, 1, 'HALF_UP', 250000, 1250000, 'MANUAL_APPROVED',
   '10000000-0000-4000-8000-000000000001', 'Giá thử');
select set_config('request.jwt.claim.sub', '', true);

do $test$
declare
  branch constant uuid := '20000000-0000-4000-8000-00000000000a';
  sand constant uuid := '7f355000-0000-4000-8000-000000000003';
  stone constant uuid := '7f355000-0000-4000-8000-000000000004';
  m3 constant uuid := '7f355000-0000-4000-8000-000000000001';
  office constant uuid := '10000000-0000-4000-8000-000000000001';
  staff_draft constant uuid := '7f355000-0000-4000-8000-000000000030';
  order_a uuid; order_x uuid; order_p uuid;
begin
  -- Kho chưa có cát (đang bị đơn nhân viên giữ 0,6): đơn A cần 0,7 khối → bù tồn rồi duyệt.
  perform pg_temp.act_as('7f355000-0000-4000-8000-0000000000a1');
  order_a := public.submit_portal_order('7f355000-0000-4000-8000-000000000010', '7f355000-0000-4000-8000-000000000020', null, null,
    jsonb_build_array(jsonb_build_object('material_id', sand, 'ordered_uom_id', m3, 'quantity', '0.7')), null, '7f355000-0000-4000-8000-0000000000e2');
  assert current_setting('request.jwt.claim.sub', true) = '7f355000-0000-4000-8000-0000000000a1', 'caller restored';
  perform pg_temp.act_as_admin();
  assert (select commercial_state from public.sales_orders where id = order_a) = 'CONFIRMED', 'A approved at submit';
  assert exists (select 1 from public.stock_counts where branch_id = branch and state = 'APPROVED' and warehouse_id = '7f355000-0000-4000-8000-000000000005'),
    'shortage topped up with an approved count';
  assert (select count(*) from public.deliveries where sales_order_id = order_a and execution_state = 'PLANNED') >= 1, 'delivery planned for the worker pool';
  assert exists (select 1 from public.audit_events where entity_id = order_a and action = 'sales_order.portal_auto_approved' and reason like '%kho thiếu đã bù tồn%'),
    'audited, with the top-up';
  assert (select title like 'Đơn mới từ khách (đã tự duyệt)%' and body like '%— đã tự duyệt, đang điều phối giao' from public.notifications
    where kind = 'order.portal_submitted' and entity_id = order_a), 'office notification says approved';

  -- Khách hạn mức nhỏ (1.000 đ): vẫn duyệt, ghi duyệt vượt hạn mức.
  perform pg_temp.act_as('7f355000-0000-4000-8000-0000000000a2');
  order_x := public.submit_portal_order('7f355000-0000-4000-8000-000000000011', '7f355000-0000-4000-8000-000000000021', null, null,
    jsonb_build_array(jsonb_build_object('material_id', sand, 'ordered_uom_id', m3, 'quantity', '0.5')), null, '7f355000-0000-4000-8000-0000000000e1');
  perform pg_temp.act_as_admin();
  assert (select commercial_state from public.sales_orders where id = order_x) = 'CONFIRMED', 'X approved over its limit';
  assert exists (select 1 from public.sales_order_credit_overrides where sales_order_id = order_x), 'credit override recorded';
  assert exists (select 1 from public.audit_events where entity_id = order_x and action = 'sales_order.portal_auto_approved' and reason like '%vượt hạn mức%'),
    'override audited';

  -- Đơn nhân viên (không qua cổng) không bị đụng tới.
  assert (select commercial_state from public.sales_orders where id = staff_draft) = 'DRAFT', 'staff draft untouched';

  -- Có hai kho hoạt động → không xác định được kho → vẫn chờ, kèm lý do.
  insert into public.warehouses(id, branch_id, code, name, address_text) values
    ('7f355000-0000-4000-8000-000000000006', branch, 'NT_K355B', 'Kho 355 phụ', 'Địa chỉ kho 355 phụ');
  perform pg_temp.act_as('7f355000-0000-4000-8000-0000000000a1');
  order_p := public.submit_portal_order('7f355000-0000-4000-8000-000000000010', '7f355000-0000-4000-8000-000000000020', null, null,
    jsonb_build_array(jsonb_build_object('material_id', stone, 'ordered_uom_id', m3, 'quantity', '2')), null, '7f355000-0000-4000-8000-0000000000e4');
  perform pg_temp.act_as_admin();
  assert (select commercial_state from public.sales_orders where id = order_p) = 'DRAFT', 'two warehouses: waits';
  assert (select body like '%— chờ duyệt (chưa xác định được kho)' from public.notifications where kind = 'order.portal_submitted' and entity_id = order_p),
    'reason shown';
end
$test$;
