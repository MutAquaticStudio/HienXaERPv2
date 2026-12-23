-- Công tạm tính từng ngày trên app thợ (23/12/2026): thợ chỉ đọc công của chính mình, ngày thuộc kỳ lương đã chốt không trả về.
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000613'), ('10000000-0000-4000-8000-000000000614');
insert into public.employees(id, auth_user_id, code, display_name) values
  ('30000000-0000-4000-8000-000000000613', '10000000-0000-4000-8000-000000000613', 'NT_W613', 'Thợ thử 613'),
  ('30000000-0000-4000-8000-000000000614', '10000000-0000-4000-8000-000000000614', 'NT_W614', 'Thợ khác 614');
insert into public.roles(id, code, name) values ('40000000-0000-4000-8000-000000000613', 'nt_worker613', 'Thợ thử 613');
insert into public.role_permissions(role_id, permission_code) values
  ('40000000-0000-4000-8000-000000000613', 'work.read'), ('40000000-0000-4000-8000-000000000613', 'work.claim');
insert into public.employee_branch_access(employee_id, branch_id, role_id) values
  ('30000000-0000-4000-8000-000000000613', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000613'),
  ('30000000-0000-4000-8000-000000000614', '20000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000613');
insert into public.customers(id, branch_id, code, display_name, customer_type) values
  ('7f613800-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'NT_KH613', 'Khách thử 613', 'BUSINESS');
insert into public.customer_sites(id, customer_id, code, name, address_text, receiver_name, receiver_phone) values
  ('7f613800-0000-4000-8000-000000000002', '7f613800-0000-4000-8000-000000000001', 'CT1', 'Công trình thử 613', 'Địa chỉ thử', 'Anh Nhận', '0901000613');
insert into public.sales_orders(id, branch_id, order_number, customer_id, site_id, commercial_state, customer_name_snapshot, site_name_snapshot,
  delivery_address_snapshot, receiver_name_snapshot, receiver_phone_snapshot, created_by, commercial_terms) values
  ('7f613800-0000-4000-8000-000000000010', '20000000-0000-4000-8000-00000000000a', 'NT-SO-6131', '7f613800-0000-4000-8000-000000000001',
   '7f613800-0000-4000-8000-000000000002', 'DRAFT', 'Khách thử 613', 'Công trình thử 613', 'Địa chỉ thử', 'Anh Nhận', '0901000613',
   '10000000-0000-4000-8000-000000000001', 'Sổ 12.26 dòng 7 · giao: Thợ thử');
-- Dòng sổ 7 (12/12): thợ 613 được 120 000, thợ 614 được 80 000. Ghi công XUC-1 (13/12): thợ 613 được 300 000.
-- Dòng sổ 8 (03/11, kỳ lương tháng 11 đã chốt): thợ 613 được 50 000 — không trả về.
insert into public.sales_book_work_rows(id, branch_id, source, book_tab, book_row, job_code, work_date, work_type, recorded_by) values
  ('7f613900-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'SO', '12.26', 7, null, '2026-12-12', 'Giao hàng', '10000000-0000-4000-8000-000000000001'),
  ('7f613900-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a', 'GHI_CONG', null, null, 'XUC-1', '2026-12-13', 'Máy xúc', '10000000-0000-4000-8000-000000000001'),
  ('7f613900-0000-4000-8000-000000000003', '20000000-0000-4000-8000-00000000000a', 'SO', '11.26', 8, null, '2026-11-03', 'Giao hàng', '10000000-0000-4000-8000-000000000001');
insert into public.sales_book_work_shares(work_row_id, employee_id, uom, quantity, rate_vnd, amount_vnd) values
  ('7f613900-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000613', 'Chuyến', 1, 120000, 120000),
  ('7f613900-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000614', 'Chuyến', 1, 80000, 80000),
  ('7f613900-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000613', 'Giờ', 2.5, 120000, 300000),
  ('7f613900-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000613', 'Chuyến', 1, 50000, 50000);
insert into public.payroll_periods(branch_id, code, name, period_start, period_end, state, created_by, closed_at, closed_by)
  values ('20000000-0000-4000-8000-00000000000a', 'NT_PR613', 'Tháng 11 thử 613', '2026-11-01', '2026-11-30', 'CLOSED', '10000000-0000-4000-8000-000000000001', now(), '10000000-0000-4000-8000-000000000001');

do $$
declare res jsonb;
begin
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000613');
  res := public.worker_book_work('2026-12-20');
  assert jsonb_array_length(res) = 2, 'thợ 613 thấy 2 khoản tháng 12: ' || res::text;
  assert res->0->>'date' = '2026-12-13' and res->0->>'amount_vnd' = '300000' and res->0->>'source' = 'GHI_CONG'
    and res->0->>'code' = 'XUC-1' and res->0->>'quantity' = '2.5', 'ghi công bổ sung mới nhất trước: ' || (res->0)::text;
  assert res->1->>'date' = '2026-12-12' and res->1->>'amount_vnd' = '120000' and (res->1->>'row')::int = 7
    and res->1->>'customer' = 'Khách thử 613', 'dòng sổ kèm tên khách: ' || (res->1)::text;
  assert jsonb_array_length(public.worker_book_work('2026-11-01')) = 0, 'kỳ lương đã chốt không trả về';

  perform pg_temp.act_as('10000000-0000-4000-8000-000000000614');
  res := public.worker_book_work('2026-12-01');
  assert jsonb_array_length(res) = 1 and res->0->>'amount_vnd' = '80000', 'thợ 614 chỉ thấy phần của mình: ' || res::text;

  perform pg_temp.act_as('10000000-0000-4000-8000-000000000003');
  begin
    perform public.worker_book_work('2026-12-01');
    raise exception 'người không có quyền nhận việc vẫn đọc được';
  exception when insufficient_privilege then null;
  end;
  perform pg_temp.act_as_admin();
end $$;

do $$
begin
  assert not has_function_privilege('anon', 'public.worker_book_work(date)', 'execute'), 'anon không gọi được';
end $$;
