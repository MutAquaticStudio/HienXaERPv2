-- Công theo sổ (Owner 17/12/2026): "từ lần sau đã cập nhật lên thì chấm công luôn cho thợ sao cho khớp với bảng công trên demo ver 3",
-- áp dụng từ 01/12/2026. Mỗi dòng sổ bán hàng (tab tháng + TT) mang số công đã chia cho từng người như bảng công Demo ver3
-- (loại công, ĐVT công, số lượng, đơn giá, tiền công từng người). Khi một dòng sổ đã có công theo sổ, bảng lương "Theo đơn giá công việc"
-- trả đúng số đó cho dòng sổ ấy và không tính lại theo đơn giá công của mặt hàng / dịch vụ (đơn bán hoặc việc dịch vụ mang dấu
-- "Sổ <tab> dòng <TT> ·"). Dòng "Không tính công" được ghi không người hưởng: không ai được trả theo đơn giá cho dòng đó.
begin;

create table public.sales_book_work_rows (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches(id) on delete restrict,
  book_tab text not null check (book_tab ~ '^[0-9]{1,2}\.[0-9]{2}$'),
  book_row integer not null check (book_row > 0),
  marker text generated always as ('Sổ ' || book_tab || ' dòng ' || book_row || ' ·') stored,
  work_date date not null,
  work_type text not null check (char_length(work_type) between 1 and 200),
  version integer not null default 1 check (version > 0),
  recorded_by uuid not null references auth.users(id) on delete restrict,
  recorded_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (branch_id, book_tab, book_row)
);
create index sales_book_work_rows_marker on public.sales_book_work_rows(branch_id, marker);
create index sales_book_work_rows_date on public.sales_book_work_rows(branch_id, work_date);

create table public.sales_book_work_shares (
  id uuid primary key default gen_random_uuid(),
  work_row_id uuid not null references public.sales_book_work_rows(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete restrict,
  uom text not null check (char_length(uom) between 1 and 40),
  quantity numeric(20,6) not null check (quantity > 0),
  rate_vnd bigint not null check (rate_vnd >= 0),
  amount_vnd bigint not null check (amount_vnd > 0 and amount_vnd <= 1000000000),
  unique (work_row_id, employee_id)
);
create index sales_book_work_shares_employee on public.sales_book_work_shares(employee_id);

alter table public.sales_book_work_rows enable row level security;
alter table public.sales_book_work_shares enable row level security;
create policy sales_book_work_rows_read on public.sales_book_work_rows for select to authenticated
  using (private.has_permission(branch_id, 'compensation.read'));
create policy sales_book_work_shares_read on public.sales_book_work_shares for select to authenticated
  using (exists (select 1 from public.sales_book_work_rows r where r.id = work_row_id and private.has_permission(r.branch_id, 'compensation.read')));
revoke all on public.sales_book_work_rows, public.sales_book_work_shares from anon, authenticated;
grant select on public.sales_book_work_rows, public.sales_book_work_shares to authenticated;

-- Ghi (hoặc cập nhật) công của các dòng một tab sổ. `entries`: mảng {"row": TT, "date": "YYYY-MM-DD", "type": loại công,
-- "shares": [{"employee_id", "uom", "quantity", "rate_vnd", "amount_vnd"}]} (shares rỗng = không tính công).
-- Dòng nằm trong kỳ lương đã chốt thì không đổi (báo "locked"); gửi lại cùng dữ liệu không đổi gì ("unchanged").
create or replace function public.record_sales_book_work(target_branch_id uuid, book_tab text, entries jsonb, operation_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare e jsonb; s jsonb; tt integer; d date; wtype text; existing public.sales_book_work_rows%rowtype; row_id uuid;
  wanted jsonb; current_shares jsonb; saved integer := 0; same integer := 0; locked jsonb := '[]'::jsonb;
begin
  if not private.has_permission(target_branch_id, 'compensation.manage') then raise exception 'forbidden' using errcode='42501'; end if;
  if operation_id is null or book_tab is null or book_tab !~ '^[0-9]{1,2}\.[0-9]{2}$' or jsonb_typeof(entries) <> 'array'
    or jsonb_array_length(entries) > 2000 then
    raise exception 'invalid_book_work' using errcode='22023'; end if;
  for e in select value from jsonb_array_elements(entries) loop
    begin
      tt := (e->>'row')::integer; d := (e->>'date')::date; wtype := nullif(btrim(e->>'type'), '');
    exception when others then raise exception 'invalid_book_work' using errcode='22023'; end;
    if tt is null or tt <= 0 or d is null or wtype is null or char_length(wtype) > 200 or jsonb_typeof(coalesce(e->'shares', '[]'::jsonb)) <> 'array' then
      raise exception 'invalid_book_work' using errcode='22023'; end if;
    -- Từng người hưởng: nhân viên của chi nhánh, số dương, không trùng người trong một dòng.
    wanted := '[]'::jsonb;
    for s in select value from jsonb_array_elements(coalesce(e->'shares', '[]'::jsonb)) loop
      if not exists (select 1 from public.employees x join public.employee_branch_access a on a.employee_id = x.id and a.branch_id = target_branch_id
          where x.id = (s->>'employee_id')::uuid)
        or nullif(btrim(s->>'uom'), '') is null or (s->>'quantity')::numeric <= 0 or (s->>'rate_vnd')::bigint < 0
        or (s->>'amount_vnd')::bigint <= 0 or (s->>'amount_vnd')::bigint > 1000000000
        or wanted @> jsonb_build_array(jsonb_build_object('employee_id', s->>'employee_id')) then
        raise exception 'invalid_book_work' using errcode='22023'; end if;
      wanted := wanted || jsonb_build_array(jsonb_build_object('employee_id', s->>'employee_id', 'uom', btrim(s->>'uom'),
        'quantity', trim_scale((s->>'quantity')::numeric)::text, 'rate_vnd', ((s->>'rate_vnd')::bigint)::text, 'amount_vnd', ((s->>'amount_vnd')::bigint)::text));
    end loop;
    select * into existing from public.sales_book_work_rows r where r.branch_id = target_branch_id and r.book_tab = record_sales_book_work.book_tab
      and r.book_row = tt for update;
    if existing.id is not null then
      select coalesce(jsonb_agg(jsonb_build_object('employee_id', x.employee_id::text, 'uom', x.uom, 'quantity', trim_scale(x.quantity)::text,
        'rate_vnd', x.rate_vnd::text, 'amount_vnd', x.amount_vnd::text)), '[]'::jsonb) into current_shares
      from public.sales_book_work_shares x where x.work_row_id = existing.id;
      if existing.work_date = d and existing.work_type = wtype and current_shares @> wanted and wanted @> current_shares
        and jsonb_array_length(current_shares) = jsonb_array_length(wanted) then
        same := same + 1; continue;
      end if;
    end if;
    -- Kỳ lương đã chốt giữ nguyên số đã trả.
    if exists (select 1 from public.payroll_periods p where p.branch_id = target_branch_id and p.state = 'CLOSED'
        and (d between p.period_start and p.period_end or (existing.id is not null and existing.work_date between p.period_start and p.period_end))) then
      locked := locked || to_jsonb(tt); continue;
    end if;
    if existing.id is null then
      insert into public.sales_book_work_rows(branch_id, book_tab, book_row, work_date, work_type, recorded_by)
      values (target_branch_id, record_sales_book_work.book_tab, tt, d, wtype, auth.uid()) returning id into row_id;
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
    values (auth.uid(), target_branch_id, 'payroll.book_work.recorded', 'sales_book_work', target_branch_id, record_sales_book_work.operation_id,
      array['work_type', 'shares']);
  end if;
  return jsonb_build_object('saved', saved, 'unchanged', same, 'locked', locked);
end $function$;
revoke all on function public.record_sales_book_work(uuid, text, jsonb, uuid) from public, anon;
grant execute on function public.record_sales_book_work(uuid, text, jsonb, uuid) to authenticated;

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
      -- Công theo sổ (17/12/2026): dòng sổ đã có công thì trả theo sổ.
      and not exists (select 1 from public.sales_book_work_rows b where b.branch_id = per.branch_id
        and b.marker = substring(o.commercial_terms from '^(Sổ [0-9]{1,2}\.[0-9]{2} dòng [0-9]+ ·)'))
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
        and b.marker = substring(j.description from '^(Sổ [0-9]{1,2}\.[0-9]{2} dòng [0-9]+ ·)'))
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
