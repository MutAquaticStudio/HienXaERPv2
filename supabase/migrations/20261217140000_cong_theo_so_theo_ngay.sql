-- Công theo sổ, ngày đã có bảng công (Owner 17/12/2026: "khớp với bảng công trên demo ver 3"). Đơn khách đặt trên cổng hoặc nhập tay
-- trùng với một dòng sổ thì dòng sổ bị bỏ qua khi nhập, nên đơn không mang dấu "Sổ <tab> dòng <TT> ·" mà bảng công vẫn trả công cho dòng sổ.
-- Để không trả hai lần: ngày nào đã có bảng công theo sổ thì mọi phiếu giao / việc dịch vụ xác nhận ngày đó trả theo sổ, không theo đơn giá.
begin;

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
          or b.work_date = (dv.verified_at at time zone 'Asia/Ho_Chi_Minh')::date))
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
          or b.work_date = (v.verified_at at time zone 'Asia/Ho_Chi_Minh')::date))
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
