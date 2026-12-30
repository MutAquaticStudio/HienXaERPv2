-- Owner 30/12/2026: đơn mới chỉ bị chặn khi TỔNG nợ quá hạn của khách lớn hơn 100.000.000 đ (trước: có 1 đồng quá hạn là chặn).
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
insert into public.units_of_measure(id, code, name, symbol) values ('7f514000-0000-4000-8000-000000000031', 'nt_kg514', 'Kilôgam thử 514', 'kg');
insert into public.material_groups(id, code, name) values ('7f514000-0000-4000-8000-000000000041', 'NT_G514', 'Nhóm thử 514');
insert into public.materials(id, group_id, code, name, base_uom_id) values
  ('7f514000-0000-4000-8000-000000000051', '7f514000-0000-4000-8000-000000000041', 'NT_XM514', 'Xi măng thử 514', '7f514000-0000-4000-8000-000000000031');
-- A customer with a limit, an order to confirm, and a debt whose due date moves around "today" below.
insert into public.customers(id, branch_id, code, display_name, customer_type, credit_limit_vnd) values
  ('7f514000-0000-4000-8000-000000000071', '20000000-0000-4000-8000-00000000000a', 'NT_KH514', 'Khách 514', 'BUSINESS', 10000000000);
insert into public.customer_sites(id, customer_id, code, name, address_text, receiver_name, receiver_phone) values
  ('7f514000-0000-4000-8000-000000000072', '7f514000-0000-4000-8000-000000000071', 'CT514', 'Công trình 514', 'Thủ Đức', 'Anh Nhận', '0901514001');
insert into public.sales_orders(id, branch_id, order_number, customer_id, site_id, commercial_state, customer_name_snapshot, site_name_snapshot,
  delivery_address_snapshot, receiver_name_snapshot, receiver_phone_snapshot, created_by) values
  ('7f514000-0000-4000-8000-000000000081', '20000000-0000-4000-8000-00000000000a', 'NT-SO-514', '7f514000-0000-4000-8000-000000000071',
   '7f514000-0000-4000-8000-000000000072', 'DRAFT', 'Khách 514', 'Công trình 514', 'Thủ Đức', 'Anh Nhận', '0901514001', '10000000-0000-4000-8000-000000000001');
insert into public.sales_order_lines(id, sales_order_id, line_number, material_id, material_name_snapshot, ordered_uom_id, base_uom_id, quantity,
  conversion_numerator, conversion_denominator, rounding_mode, unit_price_vnd, line_total_vnd, price_source_type, override_by, override_reason) values
  ('7f514000-0000-4000-8000-000000000082', '7f514000-0000-4000-8000-000000000081', 1, '7f514000-0000-4000-8000-000000000051', 'Xi măng thử 514',
   '7f514000-0000-4000-8000-000000000031', '7f514000-0000-4000-8000-000000000031', 10, 1, 1, 'HALF_UP', 2000, 20000, 'MANUAL_APPROVED',
   '10000000-0000-4000-8000-000000000001', 'Giá thử');
set local session_replication_role = replica;
insert into public.receivable_obligations(id, branch_id, customer_id, original_amount_vnd, due_date, recorded_by, opening_source_id) values
  ('7f514000-0000-4000-8000-000000000091', '20000000-0000-4000-8000-00000000000a', '7f514000-0000-4000-8000-000000000071', 60000000,
   private.business_today() - 30, '10000000-0000-4000-8000-000000000001', gen_random_uuid()),
  ('7f514000-0000-4000-8000-000000000092', '20000000-0000-4000-8000-00000000000a', '7f514000-0000-4000-8000-000000000071', 40000001,
   private.business_today() - 1, '10000000-0000-4000-8000-000000000001', gen_random_uuid());
set local session_replication_role = origin;
select set_config('request.jwt.claim.sub', '', true);

do $test$
declare
  owner constant uuid := '10000000-0000-4000-8000-000000000001';
  so constant uuid := '7f514000-0000-4000-8000-000000000081';
  preview jsonb; failed text;
begin
  assert not has_function_privilege('authenticated', 'private.overdue_credit_allowance_vnd()', 'EXECUTE'), 'allowance is internal';

  -- Hai khoản quá hạn cộng lại 100.000.001 đ (mỗi khoản đều dưới mức): chặn, và duyệt vượt vẫn được mời.
  perform pg_temp.act_as(owner);
  begin perform public.confirm_sales_order(so, 1, '7f514000-0000-4000-8000-0000000000b1'); exception when others then failed := sqlerrm; end;
  assert failed = 'overdue_receivable_blocks_credit', format('tổng trên 100 triệu phải chặn, got %s', failed);
  preview := public.preview_sales_order_credit_override(so);
  assert preview->>'overdue_vnd' = '100000001' and preview->>'overdue_allowance_vnd' = '100000000', format('preview %s', preview);

  -- Đúng 100.000.000 đ: không cần duyệt vượt, xác nhận bình thường.
  perform pg_temp.act_as_admin();
  perform set_config('session_replication_role', 'replica', true);
  update public.receivable_obligations set original_amount_vnd = 40000000 where id = '7f514000-0000-4000-8000-000000000092';
  perform set_config('session_replication_role', 'origin', true);
  perform pg_temp.act_as(owner);
  preview := public.preview_sales_order_credit_override(so);
  failed := null;
  begin perform public.confirm_sales_order_with_credit_override(so, 'Thử duyệt vượt', preview->>'snapshot_hash', '7f514000-0000-4000-8000-0000000000b2');
  exception when others then failed := sqlerrm; end;
  assert failed = 'credit_override_not_required', format('trong mức cho phép thì không cần duyệt vượt, got %s', failed);
  perform public.confirm_sales_order(so, 1, '7f514000-0000-4000-8000-0000000000b3');
  perform pg_temp.act_as_admin();
  assert (select commercial_state from public.sales_orders where id = so) = 'CONFIRMED', 'đúng 100 triệu vẫn xác nhận được';

  -- Trên mức: người có quyền vẫn duyệt vượt được.
  perform set_config('session_replication_role', 'replica', true);
  update public.sales_orders set commercial_state = 'DRAFT', confirmed_at = null where id = so;
  delete from public.credit_commitments where sales_order_id = so;
  update public.receivable_obligations set original_amount_vnd = 40000001 where id = '7f514000-0000-4000-8000-000000000092';
  perform set_config('session_replication_role', 'origin', true);
  perform pg_temp.act_as(owner);
  preview := public.preview_sales_order_credit_override(so);
  perform public.confirm_sales_order_with_credit_override(so, 'Thử duyệt vượt', preview->>'snapshot_hash', '7f514000-0000-4000-8000-0000000000b4');
  perform pg_temp.act_as_admin();
  assert (select overdue_vnd from public.sales_order_credit_overrides where sales_order_id = so) = 100000001, 'lưu nợ quá hạn lúc duyệt';
end
$test$;
