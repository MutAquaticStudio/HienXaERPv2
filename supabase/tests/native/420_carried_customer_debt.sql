-- Nợ cũ chuyển sang: chỉ người có quyền finance.ar.adjust ghi được; tạo đúng một khoản phải thu "Số dư đầu kỳ"; idempotent;
-- không cho số âm/ngày tương lai; không cho ghi trực tiếp vào bảng nguồn đầu kỳ; thu tiền trừ được khoản này.
do $test$
declare a uuid := '20000000-0000-4000-8000-00000000000a'; b uuid := '20000000-0000-4000-8000-00000000000b';
  cust uuid := gen_random_uuid(); op uuid := gen_random_uuid(); ob uuid; ob2 uuid; n int; st text; outstanding bigint;
begin
  perform pg_temp.act_as_admin();
  insert into public.customers(id, branch_id, code, display_name) values (cust, a, 'NTC1', 'Khách nợ cũ');
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
  ob := public.record_carried_customer_debt(a, cust, 12345678, current_date - 30, 'Nợ cũ trước khi dùng phần mềm', op);
  assert ob is not null, 'creates the obligation';
  select outstanding_amount_vnd, source_type into outstanding, st from public.receivable_read where id = ob;
  assert outstanding = 12345678, 'outstanding equals the carried debt';
  assert st = 'OPENING_BALANCE', 'listed as opening balance source';
  -- idempotent: same operation, same payload -> same obligation, no duplicate
  assert public.record_carried_customer_debt(a, cust, 12345678, current_date - 30, 'Nợ cũ trước khi dùng phần mềm', op) = ob, 'replay returns same id';
  select count(*) into n from public.receivable_obligations where customer_id = cust;
  assert n = 1, 'no duplicate obligation';
  begin
    perform public.record_carried_customer_debt(a, cust, 999, current_date - 30, 'Nợ cũ trước khi dùng phần mềm', op);
    assert false, 'same operation with other payload must conflict';
  exception when unique_violation then null; end;
  -- validation
  begin perform public.record_carried_customer_debt(a, cust, 0, current_date, 'Nợ cũ', gen_random_uuid()); assert false, 'zero'; exception when invalid_parameter_value then null; end;
  begin perform public.record_carried_customer_debt(a, cust, -5, current_date, 'Nợ cũ', gen_random_uuid()); assert false, 'negative'; exception when invalid_parameter_value then null; end;
  begin perform public.record_carried_customer_debt(a, cust, 5, current_date + 3, 'Nợ cũ', gen_random_uuid()); assert false, 'future'; exception when invalid_parameter_value then null; end;
  begin perform public.record_carried_customer_debt(a, cust, 5, current_date, '  ', gen_random_uuid()); assert false, 'blank note'; exception when invalid_parameter_value then null; end;
  -- other branch customer / no permission
  begin perform public.record_carried_customer_debt(b, cust, 5, current_date, 'Nợ cũ', gen_random_uuid()); assert false, 'wrong branch'; exception when insufficient_privilege then null; end;
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000003');
  begin perform public.record_carried_customer_debt(a, cust, 5, current_date, 'Nợ cũ', gen_random_uuid()); assert false, 'reader'; exception when insufficient_privilege then null; end;
  -- direct writes to opening tables stay blocked, even after a carried-debt run in an earlier transaction id
  perform pg_temp.act_as_admin();
  begin
    insert into public.opening_balance_sources(branch_id, side, source_ref, note, import_payload, historical_original_amount_vnd, outstanding_at_cutover_vnd, cutover_at, source_document_ref, operation_id)
    values (a, 'RECEIVABLE', 'direct-x', 'Ghi trực tiếp', jsonb_build_object('kind','CARRIED_DEBT','x',1), 1, 1, now(), 'x', gen_random_uuid());
    assert false, 'direct insert must be blocked';
  exception when others then null; end;
  -- payment clears it
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
  declare acct uuid; pid uuid; begin
    perform pg_temp.act_as_admin();
    insert into public.finance_accounts(id, branch_id, code, name, account_kind, created_by) values (gen_random_uuid(), a, 'NTTM', 'Quỹ thử', 'CASH', '10000000-0000-4000-8000-000000000001') returning id into acct;
    perform pg_temp.act_as('10000000-0000-4000-8000-000000000001');
    pid := public.post_payment(a, 'RECEIPT', cust, null, acct, 12345678, now(), 'CASH', 'thu nợ cũ', jsonb_build_array(jsonb_build_object('obligation_id', ob, 'amount_vnd', '12345678')), 0, gen_random_uuid());
    select outstanding_amount_vnd into outstanding from public.receivable_read where id = ob;
    assert outstanding = 0, 'receipt settles the carried debt';
  end;
end
$test$;
