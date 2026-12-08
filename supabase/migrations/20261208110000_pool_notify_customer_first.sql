-- Thông báo "Phiếu giao chờ người nhận" / "Việc chờ người": tên khách lên đầu tiêu đề (tên công trình nhiều nhà chỉ là "Hà Nội"),
-- tên công trình đứng sau khi khác tên khách. Địa chỉ giữ ở phần nội dung. Không đổi khóa chống trùng hay người nhận.
create or replace function private.notify_delivery_pool(target_delivery_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  d public.deliveries%rowtype;
  worker record;
  goods text;
  sent integer := 0;
begin
  select * into d from public.deliveries x where x.id = target_delivery_id;
  if d.id is null or not private.delivery_pool_open(d.id) then return 0; end if;
  select string_agg(sl.material_name_snapshot || ' ' || trim_scale(round(l.planned_base_quantity * sl.conversion_denominator / sl.conversion_numerator, 6))::text
      || ' ' || coalesce(su.symbol, u.symbol), ', ' order by sl.line_number, l.id)
  into goods from public.delivery_lines l join public.sales_order_lines sl on sl.id = l.sales_order_line_id
    join public.units_of_measure u on u.id = l.base_uom_id left join public.units_of_measure su on su.id = sl.ordered_uom_id
  where l.delivery_id = d.id;
  for worker in select distinct e.id from public.employees e
      join public.employee_branch_access a on a.employee_id = e.id and a.active and a.branch_id = d.branch_id
    where e.active and e.auth_user_id is not null order by e.id
  loop
    continue when not exists (select 1 from private.worker_pool_deliveries(worker.id) x where x = d.id);
    continue when jsonb_array_length(private.delivery_pool_options(d.id, worker.id)->'vehicles') = 0;
    perform private.notify(d.branch_id, 'delivery.pool_open', 'delivery', d.id,
      'Phiếu giao chờ người nhận: ' || coalesce(d.customer_name_snapshot, d.site_name_snapshot, d.delivery_number),
      concat_ws(' · ', d.delivery_number, nullif(d.delivery_address_snapshot, ''), left(goods, 300)),
      '/work/pool', 'work.claim', worker.id, 'delivery.pool_open:' || d.id || ':' || worker.id || ':' || d.version);
    sent := sent + 1;
  end loop;
  return sent;
end $$;
revoke all on function private.notify_delivery_pool(uuid) from public, anon, authenticated, service_role;

create or replace function private.notify_field_dispatch_delivery(target_delivery_id uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare d public.deliveries%rowtype; lead uuid; goods text; sent integer := 0;
begin
  select * into d from public.deliveries x where x.id = target_delivery_id;
  if d.id is null or not private.delivery_pool_open(d.id) then return 0; end if;
  select string_agg(x->>'material_name' || ' ' || (x->>'quantity') || ' ' || (x->>'unit'), ', ') into goods
  from jsonb_array_elements(private.field_delivery_lines(d.id)) x;
  for lead in select x from private.field_dispatch_leads(d.branch_id) x
    where not exists (select 1 from public.delivery_dispatch_exclusions ex where ex.delivery_id = d.id and ex.employee_id = x) loop
    perform private.notify(d.branch_id, 'delivery.pool_open', 'delivery', d.id,
      'Việc chờ người: ' || coalesce(d.customer_name_snapshot, d.site_name_snapshot, d.delivery_number),
      concat_ws(' · ', d.delivery_number, nullif(d.delivery_address_snapshot, ''), left(goods, 300)),
      '/work/dispatch', 'work.field_dispatch', lead, 'delivery.pool_open:' || d.id || ':' || lead || ':' || d.version);
    sent := sent + 1;
  end loop;
  return sent;
end $$;
revoke all on function private.notify_field_dispatch_delivery(uuid) from public, anon, authenticated, service_role;
