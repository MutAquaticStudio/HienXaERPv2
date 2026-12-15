-- Owner 15/12: trang Giá bán gán / bỏ khách khỏi một nhóm giá bằng save_customer_site_profile, chỉ gửi `active`
-- (không đổi) và `tier_code`; giá nhóm sau đó là giá khách thấy khi đặt trên app.
do $test$
declare
  branch constant uuid := '20000000-0000-4000-8000-00000000000a';
  customer constant uuid := '76000000-0000-4000-8000-000000000095';
  failed text;
begin
  perform pg_temp.act_as_admin();
  insert into public.customer_price_groups(branch_id, code, name) values (branch, 'NHOM_LAN_TOAN', 'Nhóm Lan Toản');
  insert into public.customers(id, branch_id, code, display_name, customer_type) values (customer, branch, 'NT_KH_LT', 'Lan Toản thử', 'INDIVIDUAL');

  perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
  perform public.save_customer_site_profile('customers', customer, branch, '{"active": true, "tier_code": "NHOM_LAN_TOAN"}'::jsonb,
    '{"active": true, "tier_code": null}'::jsonb, 'Gán khách vào bảng giá', '77000000-0000-4000-8000-000000000095');
  -- Bấm lại đúng thao tác: không lỗi, không ghi lần hai.
  perform public.save_customer_site_profile('customers', customer, branch, '{"active": true, "tier_code": "NHOM_LAN_TOAN"}'::jsonb,
    '{"active": true, "tier_code": null}'::jsonb, 'Gán khách vào bảng giá', '77000000-0000-4000-8000-000000000095');
  perform pg_temp.act_as_admin();
  assert (select tier_code from public.customers where id = customer) = 'NHOM_LAN_TOAN', 'customer joins the group';
  assert (select display_name from public.customers where id = customer) = 'Lan Toản thử', 'other fields untouched';

  -- Nhóm đã đổi ở nơi khác thì không ghi đè.
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
  failed := null;
  begin perform public.save_customer_site_profile('customers', customer, branch, '{"active": true, "tier_code": ""}'::jsonb,
    '{"active": true, "tier_code": null}'::jsonb, 'Bỏ khách khỏi bảng giá', '77000000-0000-4000-8000-000000000096');
  exception when others then failed := sqlstate; end;
  assert failed = 'PT409', format('stale group must be refused, got %s', failed);

  perform public.save_customer_site_profile('customers', customer, branch, '{"active": true, "tier_code": ""}'::jsonb,
    '{"active": true, "tier_code": "NHOM_LAN_TOAN"}'::jsonb, 'Bỏ khách khỏi bảng giá', '77000000-0000-4000-8000-000000000097');
  perform pg_temp.act_as_admin();
  assert (select tier_code from public.customers where id = customer) is null, 'customer back on the general price';

  -- Người chỉ đọc không gán được.
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000003');
  failed := null;
  begin perform public.save_customer_site_profile('customers', customer, branch, '{"active": true, "tier_code": "NHOM_LAN_TOAN"}'::jsonb,
    '{"active": true, "tier_code": null}'::jsonb, 'Gán khách vào bảng giá', '77000000-0000-4000-8000-000000000098');
  exception when others then failed := sqlstate; end;
  assert failed = '42501', format('reader must be refused, got %s', failed);
end $test$;
