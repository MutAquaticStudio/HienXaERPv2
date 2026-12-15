-- Cổng khách gọn — công nợ dễ hiểu: the customer sees the money the shop received lately (newest first, at most five),
-- not reversed ones, not another customer's; a receiver and anonymous callers see nothing.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
insert into auth.users(id, email) values
  ('7f480000-0000-4000-8000-0000000000a1', 'chu480@example.test'),
  ('7f480000-0000-4000-8000-0000000000a2', 'nhan480@example.test');
insert into public.finance_accounts(id, branch_id, code, name, account_kind, created_by) values
  ('7f480000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'NT_TM480', 'Tiền mặt 480', 'CASH', '10000000-0000-4000-8000-000000000001');
insert into public.customers(id, branch_id, code, display_name, customer_type) values
  ('7f480000-0000-4000-8000-000000000040', '20000000-0000-4000-8000-00000000000a', 'NT_KH480', 'Khách 480', 'BUSINESS'),
  ('7f480000-0000-4000-8000-000000000042', '20000000-0000-4000-8000-00000000000a', 'NT_KH481', 'Khách khác 480', 'BUSINESS');
insert into public.customer_portal_memberships(auth_user_id, customer_id, membership_role) values
  ('7f480000-0000-4000-8000-0000000000a1', '7f480000-0000-4000-8000-000000000040', 'OWNER'),
  ('7f480000-0000-4000-8000-0000000000a2', '7f480000-0000-4000-8000-000000000040', 'RECEIVER');
insert into public.payments(id, branch_id, payment_number, direction, customer_id, supplier_id, account_id, amount_vnd, method, effective_at, posted_by)
select ('7f480000-0000-4000-8000-0000000001' || lpad(n::text, 2, '0'))::uuid, '20000000-0000-4000-8000-00000000000a', 'NT-PT-480-' || n, 'RECEIPT',
  '7f480000-0000-4000-8000-000000000040', null, '7f480000-0000-4000-8000-000000000001', n * 1000000, 'CASH',
  '2026-12-01T09:00:00+07'::timestamptz + make_interval(days => n), '10000000-0000-4000-8000-000000000001'
from generate_series(1, 6) n;
insert into public.payments(id, branch_id, payment_number, direction, customer_id, supplier_id, account_id, amount_vnd, method, effective_at, posted_by) values
  ('7f480000-0000-4000-8000-000000000199', '20000000-0000-4000-8000-00000000000a', 'NT-PT-480-X', 'RECEIPT', '7f480000-0000-4000-8000-000000000042', null,
   '7f480000-0000-4000-8000-000000000001', 9000000, 'CASH', '2026-12-13T09:00:00+07', '10000000-0000-4000-8000-000000000001');

do $test$
declare
  shown jsonb;
  failed boolean;
begin
  perform pg_temp.act_as('7f480000-0000-4000-8000-0000000000a1');
  shown := public.customer_portal_recent_payments(null);
  assert jsonb_array_length(shown) = 5, format('five newest %s', shown);
  assert shown->0->>'amount_vnd' = '6000000' and shown->4->>'amount_vnd' = '2000000' and shown->0->>'method' = 'CASH', format('newest first %s', shown);
  assert not (shown::text like '%9000000%'), 'not another customer';
  assert not (shown->0 ? 'payment_number') and not (shown->0 ? 'account_name'), 'no internal fields';

  perform pg_temp.act_as('7f480000-0000-4000-8000-0000000000a2');
  failed := false;
  begin perform public.customer_portal_recent_payments(null); exception when insufficient_privilege then failed := true; end;
  assert failed, 'receiver sees no money';

  perform pg_temp.act_as_admin();
  set local role anon;
  failed := false;
  begin perform public.customer_portal_recent_payments(null); exception when insufficient_privilege then failed := true; end;
  assert failed, 'anon';
  reset role;
end
$test$;
