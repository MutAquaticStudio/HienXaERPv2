-- Công tạm tính từng ngày trên app thợ (Owner 23/12/2026: "vào app thợ mà chưa thấy nẩy tiền công hàng ngày").
-- Công theo bảng công (nguồn SO) và ghi công bổ sung (nguồn GHI_CONG) chỉ vào bảng lương khi chốt kỳ, nên trang "Thu nhập của tôi"
-- (chỉ đọc earning_events) chưa thấy. Hàm này cho người đang đăng nhập đọc phần công của CHÍNH MÌNH trong một tháng, chỉ đọc, không đổi gì.
-- Ngày nằm trong kỳ lương đã chốt không trả về (khi đó công đã nằm trong phiếu lương, tránh cộng hai lần).
begin;

create or replace function public.worker_book_work(target_month date)
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare worker uuid := private.current_employee_id(); first_day date; result jsonb;
begin
  if worker is null or not exists (select 1 from public.employee_branch_access a
      where a.employee_id = worker and a.active and private.has_permission(a.branch_id, 'work.claim')) then
    raise exception 'active_worker_access_required' using errcode = '42501';
  end if;
  if target_month is null then raise exception 'invalid_month' using errcode = '22023'; end if;
  first_day := date_trunc('month', target_month)::date;
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', s.id, 'date', r.work_date, 'source', r.source, 'row', r.book_row, 'code', r.job_code, 'type', r.work_type,
      'uom', s.uom, 'quantity', trim_scale(s.quantity)::text, 'rate_vnd', s.rate_vnd::text, 'amount_vnd', s.amount_vnd::text,
      'customer', coalesce(so.customer, sj.customer), 'item', coalesce(so.item, sj.item)))
    order by r.work_date desc, r.book_row nulls last, r.job_code), '[]'::jsonb)
  into result
  from public.sales_book_work_shares s
  join public.sales_book_work_rows r on r.id = s.work_row_id
  left join lateral (select o.customer_name_snapshot as customer,
      (select string_agg(l.material_name_snapshot, ', ' order by l.line_number) from public.sales_order_lines l where l.sales_order_id = o.id) as item
    from public.sales_orders o where r.source = 'SO' and o.branch_id = r.branch_id and o.commercial_terms like r.marker || '%'
    order by o.created_at limit 1) so on true
  left join lateral (select c.display_name as customer, j.service_type as item
    from public.service_jobs j join public.customers c on c.id = j.customer_id
    where r.source = 'SO' and so.customer is null and j.branch_id = r.branch_id and j.description like r.marker || '%'
    order by j.created_at limit 1) sj on true
  where s.employee_id = worker
    and r.work_date >= first_day and r.work_date < (first_day + interval '1 month')::date
    and exists (select 1 from public.employee_branch_access a
      where a.employee_id = worker and a.branch_id = r.branch_id and a.active and private.has_permission(a.branch_id, 'work.claim'))
    and not exists (select 1 from public.payroll_periods p
      where p.branch_id = r.branch_id and p.state = 'CLOSED' and r.work_date between p.period_start and p.period_end);
  return result;
end $function$;
revoke all on function public.worker_book_work(date) from public, anon;
grant execute on function public.worker_book_work(date) to authenticated;

commit;
