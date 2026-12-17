-- Ghi công bổ sung (Owner 17/12/2026: "lấy luôn phần ghi công vào app"): tab "Ghi công" của Demo ver3 ghi công ngoài bán hàng
-- (dọn bãi, máy xúc, bẻ đai, khoán…) theo mã việc; mỗi người một dòng, công được hưởng đúng số tiền trên tab. Lưu chung bảng công theo sổ
-- với nguồn GHI_CONG, khóa là mã việc. Áp dụng như công theo sổ: vào bảng lương "Theo đơn giá công việc" theo ngày làm; kỳ lương đã chốt giữ nguyên.
-- Ghi công không thay cho đơn giá của phiếu giao: chỉ dòng sổ (nguồn SO) mới làm ngày đó trả theo sổ.
begin;

alter table public.sales_book_work_rows
  add column source text not null default 'SO' check (source in ('SO', 'GHI_CONG')),
  add column job_code text check (job_code is null or char_length(job_code) between 1 and 80),
  alter column book_tab drop not null,
  alter column book_row drop not null,
  add constraint sales_book_work_rows_source_key check (
    (source = 'SO' and book_tab is not null and book_row is not null and job_code is null)
    or (source = 'GHI_CONG' and book_tab is null and book_row is null and job_code is not null));
create unique index sales_book_work_rows_job_code on public.sales_book_work_rows(branch_id, job_code) where source = 'GHI_CONG';

-- Ghi (hoặc cập nhật) công bổ sung. `entries`: mảng {"code": mã việc, "date": "YYYY-MM-DD", "type": công việc,
-- "shares": [{"employee_id", "uom", "quantity", "rate_vnd", "amount_vnd"}]}. Cùng quy tắc với record_sales_book_work.
create or replace function public.record_extra_work(target_branch_id uuid, entries jsonb, operation_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare e jsonb; s jsonb; code text; d date; wtype text; existing public.sales_book_work_rows%rowtype; row_id uuid;
  wanted jsonb; current_shares jsonb; saved integer := 0; same integer := 0; locked jsonb := '[]'::jsonb;
begin
  if not private.has_permission(target_branch_id, 'compensation.manage') then raise exception 'forbidden' using errcode='42501'; end if;
  if operation_id is null or jsonb_typeof(entries) <> 'array' or jsonb_array_length(entries) > 2000 then
    raise exception 'invalid_book_work' using errcode='22023'; end if;
  for e in select value from jsonb_array_elements(entries) loop
    begin
      code := nullif(btrim(e->>'code'), ''); d := (e->>'date')::date; wtype := nullif(btrim(e->>'type'), '');
    exception when others then raise exception 'invalid_book_work' using errcode='22023'; end;
    if code is null or char_length(code) > 80 or d is null or wtype is null or char_length(wtype) > 200
      or jsonb_typeof(e->'shares') <> 'array' or jsonb_array_length(e->'shares') = 0 then
      raise exception 'invalid_book_work' using errcode='22023'; end if;
    wanted := '[]'::jsonb;
    for s in select value from jsonb_array_elements(e->'shares') loop
      if not exists (select 1 from public.employees x join public.employee_branch_access a on a.employee_id = x.id and a.branch_id = target_branch_id
          where x.id = (s->>'employee_id')::uuid)
        or nullif(btrim(s->>'uom'), '') is null or (s->>'quantity')::numeric <= 0 or (s->>'rate_vnd')::bigint < 0
        or (s->>'amount_vnd')::bigint <= 0 or (s->>'amount_vnd')::bigint > 1000000000
        or wanted @> jsonb_build_array(jsonb_build_object('employee_id', s->>'employee_id')) then
        raise exception 'invalid_book_work' using errcode='22023'; end if;
      wanted := wanted || jsonb_build_array(jsonb_build_object('employee_id', s->>'employee_id', 'uom', btrim(s->>'uom'),
        'quantity', trim_scale((s->>'quantity')::numeric)::text, 'rate_vnd', ((s->>'rate_vnd')::bigint)::text, 'amount_vnd', ((s->>'amount_vnd')::bigint)::text));
    end loop;
    existing := null;
    select * into existing from public.sales_book_work_rows r where r.branch_id = target_branch_id and r.source = 'GHI_CONG' and r.job_code = code for update;
    if existing.id is not null then
      select coalesce(jsonb_agg(jsonb_build_object('employee_id', x.employee_id::text, 'uom', x.uom, 'quantity', trim_scale(x.quantity)::text,
        'rate_vnd', x.rate_vnd::text, 'amount_vnd', x.amount_vnd::text)), '[]'::jsonb) into current_shares
      from public.sales_book_work_shares x where x.work_row_id = existing.id;
      if existing.work_date = d and existing.work_type = wtype and current_shares @> wanted and wanted @> current_shares
        and jsonb_array_length(current_shares) = jsonb_array_length(wanted) then
        same := same + 1; continue;
      end if;
    end if;
    if exists (select 1 from public.payroll_periods p where p.branch_id = target_branch_id and p.state = 'CLOSED'
        and (d between p.period_start and p.period_end or (existing.id is not null and existing.work_date between p.period_start and p.period_end))) then
      locked := locked || to_jsonb(code); continue;
    end if;
    if existing.id is null then
      insert into public.sales_book_work_rows(branch_id, source, job_code, work_date, work_type, recorded_by)
      values (target_branch_id, 'GHI_CONG', code, d, wtype, auth.uid()) returning id into row_id;
    else
      row_id := existing.id;
      update public.sales_book_work_rows set work_date = d, work_type = wtype, version = version + 1, recorded_by = auth.uid(), updated_at = now()
      where id = row_id;
      delete from public.sales_book_work_shares where work_row_id = row_id;
    end if;
    insert into public.sales_book_work_shares(work_row_id, employee_id, uom, quantity, rate_vnd, amount_vnd)
    select row_id, (x->>'employee_id')::uuid, x->>'uom', (x->>'quantity')::numeric, (x->>'rate_vnd')::bigint, (x->>'amount_vnd')::bigint
    from jsonb_array_elements(wanted) x;
    saved := saved + 1;
  end loop;
  if saved > 0 then
    insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id, trace_id, changed_fields)
    values (auth.uid(), target_branch_id, 'payroll.extra_work.recorded', 'sales_book_work', target_branch_id, record_extra_work.operation_id,
      array['work_type', 'shares']);
  end if;
  return jsonb_build_object('saved', saved, 'unchanged', same, 'locked', locked);
end $function$;
revoke all on function public.record_extra_work(uuid, jsonb, uuid) from public, anon;
grant execute on function public.record_extra_work(uuid, jsonb, uuid) to authenticated;

-- Bảng lương "Theo đơn giá công việc": công theo sổ thay cho đơn giá ở các dòng sổ đã có công.
create or replace function private.payroll_work_rates(target_period_id uuid, target_employee_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $function$
declare per public.payroll_periods%rowtype; goods jsonb; goods_open jsonb; goods_total numeric; svc jsonb; svc_open jsonb; svc_total numeric;
  book jsonb; book_total numeric;
begin
  select * into per from public.payroll_periods where id = target_period_id;
  -- Goods: what was accepted on the verified deliveries the person delivers (current assignment), in the unit the order sold it in.
  with delivered as (
    select dl.material_id, sol.ordered_uom_id as uom_id, sum(dvl.accepted_base_quantity * dl.conversion_denominator / dl.conversion_numerator) as qty
    from public.delivery_verifications dv
    join public.deliveries d on d.id = dv.delivery_id and d.branch_id = per.branch_id
    join public.delivery_assignments a on a.delivery_id = d.id and a.superseded_at is null and a.employee_id = target_employee_id
    join public.delivery_verification_lines dvl on dvl.delivery_verification_id = dv.id
    join public.delivery_lines dl on dl.id = dvl.delivery_line_id
    join public.sales_order_lines sol on sol.id = dl.sales_order_line_id
    join public.sales_orders o on o.id = sol.sales_order_id
    where (dv.verified_at at time zone 'Asia/Ho_Chi_Minh')::date between per.period_start and per.period_end
      -- Work already paid by an old rule (before D35) is never paid again.
      and not exists (select 1 from public.work_items w join public.work_item_verifications v on v.work_item_id = w.id
        join public.earning_events e on e.work_item_verification_id = v.id where w.delivery_id = d.id)
      -- Công theo sổ: dòng sổ đã có công, hoặc ngày đã có bảng công, thì trả theo sổ.
      and not exists (select 1 from public.sales_book_work_rows b where b.branch_id = per.branch_id
        and (b.marker = substring(o.commercial_terms from '^(Sổ [0-9]{1,2}\.[0-9]{2} dòng [0-9]+ ·)')
          or (b.source = 'SO' and b.work_date = (dv.verified_at at time zone 'Asia/Ho_Chi_Minh')::date)))
    group by dl.material_id, sol.ordered_uom_id
    having sum(dvl.accepted_base_quantity) > 0
  ), priced as (
    select m.name as label, u.symbol as uom, round(x.qty, 6) as qty, t.rate_vnd, round(x.qty * t.rate_vnd) as amount
    from delivered x join public.materials m on m.id = x.material_id join public.units_of_measure u on u.id = x.uom_id
    left join public.transport_pay_rates t on t.branch_id = per.branch_id and t.material_id = x.material_id and t.uom_id = x.uom_id and t.active
  )
  select coalesce(jsonb_agg(jsonb_build_object('kind', 'GOODS', 'label', label, 'uom', uom, 'quantity', trim_scale(qty)::text, 'rate_vnd', rate_vnd::text,
           'amount_vnd', amount::bigint::text) order by label, uom) filter (where rate_vnd is not null), '[]'::jsonb),
         coalesce(jsonb_agg(jsonb_build_object('kind', 'GOODS', 'label', label, 'uom', uom, 'quantity', trim_scale(qty)::text) order by label, uom) filter (where rate_vnd is null), '[]'::jsonb),
         coalesce(sum(amount) filter (where rate_vnd is not null), 0)
  into goods, goods_open, goods_total from priced;
  -- Services: the compensable quantity of the verified jobs the person did, by the rate of the job's type.
  with done as (
    select coalesce(st.name, 'Dịch vụ khác') as label, coalesce(st.unit_label, j.unit_label) as uom, sum(sv.compensable_quantity) as qty, sum(sv.billable_amount_vnd) as billed,
      sp.rate_vnd, sp.rate_bps
    from public.work_items w
    join public.work_item_verifications v on v.work_item_id = w.id
    join public.work_item_results r on r.id = v.result_id
    join public.work_item_assignments wa on wa.id = r.assignment_id and wa.work_item_id = w.id
    join public.service_verifications sv on sv.work_item_id = w.id
    join public.service_jobs j on j.id = sv.service_job_id
    left join public.service_types st on st.id = j.service_type_id
    left join public.service_pay_rates sp on sp.service_type_id = j.service_type_id and sp.active
    where w.branch_id = per.branch_id and w.execution_state = 'VERIFIED' and w.service_job_id is not null and wa.employee_id = target_employee_id
      and (v.verified_at at time zone 'Asia/Ho_Chi_Minh')::date between per.period_start and per.period_end
      and not exists (select 1 from public.earning_events e where e.work_item_verification_id = v.id)
      and not exists (select 1 from public.sales_book_work_rows b where b.branch_id = per.branch_id
        and (b.marker = substring(j.description from '^(Sổ [0-9]{1,2}\.[0-9]{2} dòng [0-9]+ ·)')
          or (b.source = 'SO' and b.work_date = (v.verified_at at time zone 'Asia/Ho_Chi_Minh')::date)))
    group by st.name, st.unit_label, j.unit_label, sp.rate_vnd, sp.rate_bps
  ), priced as (
    select label, uom, round(qty, 6) as qty, rate_vnd, rate_bps,
      case when rate_vnd is not null then round(qty * rate_vnd) when rate_bps is not null then round(billed * rate_bps / 10000.0) end as amount
    from done
  )
  select coalesce(jsonb_agg(jsonb_build_object('kind', 'SERVICE', 'label', label, 'uom', uom, 'quantity', trim_scale(qty)::text, 'rate_vnd', rate_vnd::text,
           'rate_bps', rate_bps, 'amount_vnd', amount::bigint::text) order by label, uom) filter (where amount is not null), '[]'::jsonb),
         coalesce(jsonb_agg(jsonb_build_object('kind', 'SERVICE', 'label', label, 'uom', uom, 'quantity', trim_scale(qty)::text) order by label, uom) filter (where amount is null), '[]'::jsonb),
         coalesce(sum(amount), 0)
  into svc, svc_open, svc_total from priced;
  -- Công theo sổ của người này trong kỳ (theo ngày làm trên sổ), gộp theo loại công + ĐVT + đơn giá.
  with mine as (
    select b.work_type as label, x.uom, x.rate_vnd, sum(x.quantity) as qty, sum(x.amount_vnd) as amount
    from public.sales_book_work_rows b join public.sales_book_work_shares x on x.work_row_id = b.id
    where b.branch_id = per.branch_id and x.employee_id = target_employee_id and b.work_date between per.period_start and per.period_end
    group by b.work_type, x.uom, x.rate_vnd
  )
  select coalesce(jsonb_agg(jsonb_build_object('kind', 'BOOK', 'label', label, 'uom', uom, 'quantity', trim_scale(qty)::text, 'rate_vnd', rate_vnd::text,
           'amount_vnd', amount::text) order by label, uom, rate_vnd), '[]'::jsonb), coalesce(sum(amount), 0)
  into book, book_total from mine;
  return jsonb_build_object('total', (goods_total + svc_total + book_total)::bigint, 'items', book || goods || svc, 'unpriced', goods_open || svc_open);
end $function$;
revoke all on function private.payroll_work_rates(uuid, uuid) from public, anon, authenticated, service_role;

notify pgrst, 'reload schema';
commit;
