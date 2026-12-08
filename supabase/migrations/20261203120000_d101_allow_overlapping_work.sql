-- D101 (Owner 03/12/2026: "Thợ được nhận nhiều việc trong cùng 1 khung giờ"; chọn "Bỏ chặn hoàn toàn" và "Mọi đường").
-- A worker, a vehicle or a machine may now hold several jobs in the same time window, on every way a job is taken or given
-- (the worker's own pick in "Kho việc", an office assignment, auto-dispatch, "Điều phối" by a lead).
-- Dropped: the clash checks that raised work_resource_schedule_collision / field_dispatch_busy and the "next free time" push.
--   * private.next_free_start        — no longer moves a start past other jobs (every caller then keeps the time asked for).
--   * private.field_work_free_start  — same for service jobs.
--   * private.assert_work_resources_available — keeps the eligibility checks (person active in the branch, vehicle/machine
--     active in the branch, schedule window) and no longer refuses a time that overlaps another job.
--   * private.assert_delivery_resources — keeps the window, who-may-report-work and the work-resource checks; no clash check.
-- Kept: the working-day window (private.within_work_day), the vehicle lock while loading, declined-worker exclusions and every
-- eligibility rule. Nothing about money, stock or earnings changes.
begin;

create or replace function private.next_free_start(target_branch_id uuid, target_employee_id uuid, target_vehicle_id uuid,
  desired_start timestamptz, length interval, skip_delivery_id uuid) returns timestamptz
language sql stable security definer set search_path = '' as $function$
  select desired_start
$function$;
revoke all on function private.next_free_start(uuid, uuid, uuid, timestamptz, interval, uuid) from public, anon, authenticated, service_role;

create or replace function private.field_work_free_start(target_work_item_id uuid, target_employee_id uuid, desired timestamptz)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select desired
$$;
revoke all on function private.field_work_free_start(uuid, uuid, timestamptz) from public, anon, authenticated, service_role;

create or replace function private.assert_work_resources_available(target_work_item_id uuid, target_branch_id uuid, target_employee_id uuid, target_vehicle_id uuid, target_machine_id uuid, target_start timestamptz, target_end timestamptz)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  perform 1 from public.employees e
  where e.id = target_employee_id and e.active
    and exists (select 1 from public.employee_branch_access a where a.employee_id = e.id and a.branch_id = target_branch_id and a.active)
  for update;
  if not found then raise exception 'employee_not_eligible' using errcode = '23503'; end if;
  if target_vehicle_id is not null then
    perform 1 from public.vehicles where id = target_vehicle_id and branch_id = target_branch_id and active for update;
    if not found then raise exception 'vehicle_not_available' using errcode = '23503'; end if;
  end if;
  if target_machine_id is not null then
    perform 1 from public.machines where id = target_machine_id and branch_id = target_branch_id and active for update;
    if not found then raise exception 'machine_not_available' using errcode = '23503'; end if;
  end if;
  if target_start is null or target_end is null or target_end <= target_start then raise exception 'work_schedule_window_required' using errcode = '22023'; end if;
  -- D101: no clash check against other deliveries or jobs.
end
$function$;
revoke all on function private.assert_work_resources_available(uuid, uuid, uuid, uuid, uuid, timestamptz, timestamptz) from public, anon, authenticated, service_role;

create or replace function private.assert_delivery_resources(target_delivery_id uuid, target_employee_id uuid, target_vehicle_id uuid, target_start timestamptz, target_end timestamptz)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare d public.deliveries%rowtype; work_id uuid;
begin
  select * into d from public.deliveries where id = target_delivery_id;
  if target_start is null or target_end is null or target_end <= target_start
  then raise exception 'delivery_schedule_window_required' using errcode = '22023'; end if;
  if not private.employee_can_report_work(target_employee_id, d.branch_id) then raise exception 'delivery_employee_cannot_report_work' using errcode = '23503'; end if;
  select id into work_id from public.work_items where delivery_id = d.id;
  perform private.assert_work_resources_available(coalesce(work_id, d.id), d.branch_id, target_employee_id, target_vehicle_id, null, target_start, target_end);
  -- D101: no clash check against the person's or the vehicle's other deliveries.
end $function$;
revoke all on function private.assert_delivery_resources(uuid, uuid, uuid, timestamptz, timestamptz) from public, anon, authenticated, service_role;

-- Auto-dispatch used to spread parallel deliveries because a busy truck/worker was skipped. With overlaps allowed every pair is
-- "free", so the least-loaded pair (the worker's plus the vehicle's other deliveries that day) now comes before the vehicle's default driver; the default
-- driver still wins a tie. The reason text no longer says "rảnh lúc" (nobody is blocked any more).
create or replace function private.auto_dispatch_delivery(target_delivery_id uuid, trace uuid, forced_mode text default null) returns jsonb
language plpgsql security definer set search_path = '' as $function$
declare
  d public.deliveries%rowtype;
  mode text;
  c record;
  refusal text;
  last_refusal text;
  tried integer := 0;
  reason text;
begin
  select * into d from public.deliveries x where x.id = target_delivery_id for update;
  if d.id is null then return jsonb_build_object('status', 'MISSING'); end if;
  mode := coalesce(forced_mode, (private.branch_settings(d.branch_id)).dispatch_mode);
  if mode = 'OFF' then return jsonb_build_object('status', 'OFF'); end if;
  if d.execution_state <> 'PLANNED' or exists (select 1 from public.delivery_assignments a where a.delivery_id = d.id and a.superseded_at is null)
    or not exists (select 1 from public.delivery_lines l where l.delivery_id = d.id)
    or exists (select 1 from public.delivery_lines l where l.delivery_id = d.id and l.source_mode = 'SUPPLIER_DIRECT') then
    return jsonb_build_object('status', 'NOT_PLANNED');
  end if;
  for c in select * from private.dispatch_pairs(d.id) x
    order by x.start_at,
      x.day_count + (select count(*) from public.delivery_assignments va join public.deliveries vo on vo.id = va.delivery_id
        where va.superseded_at is null and va.vehicle_id = x.vehicle_id and vo.id <> d.id
          and vo.execution_state in ('ASSIGNED', 'DISPATCHED', 'ARRIVED', 'RESULT_SUBMITTED')
          and (vo.scheduled_at at time zone 'Asia/Ho_Chi_Minh')::date = (x.start_at at time zone 'Asia/Ho_Chi_Minh')::date),
      x.default_driver desc, x.same_site desc, x.vehicle_code, x.employee_name, x.vehicle_id, x.employee_id limit 60 loop
    tried := tried + 1;
    refusal := private.try_dispatch_assignment(d.id, c.employee_id, c.vehicle_id, c.start_at, c.end_at, trace, mode = 'SUGGEST');
    if refusal is null then
      reason := c.vehicle_code || ' / ' || c.employee_name || ' — lúc ' || to_char(c.start_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM')
        || ', ' || c.day_count || ' phiếu khác trong ngày' || case when c.same_site then ', cùng công trình' else '' end;
      if mode = 'SUGGEST' then
        insert into public.delivery_dispatch_proposals(delivery_id, employee_id, vehicle_id, scheduled_start, scheduled_end, reason, created_by)
        values (d.id, c.employee_id, c.vehicle_id, c.start_at, c.end_at, reason, (select auth.uid()))
        on conflict (delivery_id) do update set employee_id = excluded.employee_id, vehicle_id = excluded.vehicle_id,
          scheduled_start = excluded.scheduled_start, scheduled_end = excluded.scheduled_end, reason = excluded.reason,
          created_by = excluded.created_by, created_at = now();
        perform private.notify(d.branch_id, 'delivery.dispatch_suggested', 'delivery', d.id, 'Gợi ý điều phối ' || d.delivery_number,
          reason, '/admin/dispatch', 'delivery.assign', null, 'delivery.dispatch_suggested:' || d.id || ':' || trace);
        return jsonb_build_object('status', 'SUGGESTED', 'vehicle_id', c.vehicle_id, 'employee_id', c.employee_id, 'start_at', c.start_at, 'reason', reason);
      end if;
      delete from public.delivery_dispatch_proposals p where p.delivery_id = d.id;
      insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id, trace_id, changed_fields, reason)
      values ((select auth.uid()), d.branch_id, 'delivery.auto_dispatched', 'delivery', d.id, trace, array['delivery_assignment'], left('Tự điều phối: ' || reason, 500));
      return jsonb_build_object('status', 'ASSIGNED', 'vehicle_id', c.vehicle_id, 'employee_id', c.employee_id, 'start_at', c.start_at, 'reason', reason);
    end if;
    last_refusal := refusal;
  end loop;
  reason := case when tried = 0 then 'Chưa có xe đang dùng hoặc thợ có tài khoản nhận việc giao hàng. Kiểm tra danh sách xe và thợ.'
    when last_refusal like '%collision%' or last_refusal like '%schedule%' then 'Không xe/thợ nào nhận được phiếu này. Phân xe tay trên phiếu.'
    else 'Không xe/thợ nào nhận được phiếu này. Phân xe tay trên phiếu.' end;
  perform private.notify(d.branch_id, 'delivery.waiting_dispatch', 'delivery', d.id, d.delivery_number || ' chờ điều phối',
    reason, '/admin/deliveries/' || d.id, 'delivery.assign', null, 'delivery.waiting_dispatch:' || d.id || ':' || trace);
  return jsonb_build_object('status', 'WAITING', 'tried', tried, 'reason', reason);
end
$function$;
revoke all on function private.auto_dispatch_delivery(uuid, uuid, text) from public, anon, authenticated, service_role;

notify pgrst, 'reload schema';
commit;
