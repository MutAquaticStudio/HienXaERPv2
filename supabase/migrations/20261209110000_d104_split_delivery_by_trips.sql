-- D104 (Owner 09/12/2026): tách phiếu giao theo SỐ CHUYẾN để chia cho nhiều người — ví dụ đơn nhà Vang 132 có 5 xe cát đen
-- tách thành 5 phiếu 1 xe. (1) public.split_delivery cho tách tới 20 phiếu (trước: 5) và cho thợ chính (work.field_dispatch)
-- tách phiếu còn chờ người (PLANNED); phần phân người/xe trong lệnh tách vẫn chỉ dành cho người có quyền điều phối văn phòng.
-- (2) public.field_split_delivery(phiếu, số chuyến, version, operation): chia đều từng dòng cho N chuyến (làm tròn xuống 6 chữ số
-- thập phân, chuyến 1 giữ phần dư), rồi gọi split_delivery. Chia lại cùng lệnh trả cùng kết quả (idempotency).
-- Forward-only; thay split_delivery của D95.
begin;

create or replace function public.split_delivery(target_delivery_id uuid, expected_version integer, parts jsonb, operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  source public.deliveries%rowtype;
  receipt public.command_receipts%rowtype;
  hash text;
  part jsonb;
  item jsonb;
  part_count integer;
  new_ids uuid[] := '{}';
  former_employee uuid;
  numbers text;
  trial_state text;
  trial_detail text;
  trial_hint text;
begin
  if auth.uid() is null or split_delivery.operation_id is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into source from public.deliveries d where d.id = target_delivery_id;
  if source.id is null or not (
      (private.has_permission(source.branch_id, 'delivery.assign') and private.has_permission(source.branch_id, 'delivery.create'))
      -- D104: a lead worker (thợ chính) splits a delivery still waiting for a person into trips (CANCELLED = replaying a finished split; a new command on it fails the state check below).
      or (source.execution_state in ('PLANNED', 'CANCELLED') and private.has_permission(source.branch_id, 'work.field_dispatch'))) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  hash := private.command_payload_hash(jsonb_build_object('delivery_id', target_delivery_id, 'version', expected_version, 'parts', parts));
  select * into receipt from public.command_receipts r where r.operation_id = split_delivery.operation_id;
  if found then
    if receipt.command_name <> 'split_delivery' or receipt.payload_hash <> hash or receipt.actor_auth_user_id is distinct from auth.uid() then
      raise exception 'operation_payload_conflict' using errcode = '23505';
    end if;
    return private.delivery_split_view(receipt.result_entity_id);
  end if;

  -- The shape of the request.
  if jsonb_typeof(parts) is distinct from 'array' or jsonb_array_length(parts) not between 2 and 20 then
    raise exception 'delivery_split_parts_invalid' using errcode = '22023';
  end if;
  part_count := jsonb_array_length(parts);
  for part in select value from jsonb_array_elements(parts) loop
    if jsonb_typeof(part->'lines') is distinct from 'array' or jsonb_array_length(part->'lines') < 1 then
      raise exception 'delivery_split_part_empty' using errcode = '22023';
    end if;
    if (select count(*) from jsonb_array_elements(part->'lines') x) <> (select count(distinct x->>'delivery_line_id') from jsonb_array_elements(part->'lines') x) then
      raise exception 'delivery_split_line_duplicate' using errcode = '22023';
    end if;
    for item in select value from jsonb_array_elements(part->'lines') loop
      if coalesce(item->>'base_quantity', '') !~ '^[0-9]{1,12}(\.[0-9]{1,6})?$' or (item->>'base_quantity')::numeric <= 0 then
        raise exception 'delivery_split_quantity_invalid' using errcode = '22023';
      end if;
    end loop;
    if (nullif(part->>'employee_id', '') is null) <> (nullif(part->>'vehicle_id', '') is null)
      or (nullif(part->>'employee_id', '') is not null and nullif(part->>'scheduled_start', '') is null) then
      raise exception 'delivery_split_assignment_incomplete' using errcode = '22023';
    end if;
  end loop;

  -- The note itself: nothing has left the warehouse yet.
  select * into source from public.deliveries d where d.id = target_delivery_id for update;
  if source.execution_state not in ('PLANNED', 'ASSIGNED') or source.version is distinct from expected_version then
    raise exception 'delivery_split_version_conflict' using errcode = 'PT409';
  end if;
  if exists (select 1 from public.delivery_handoffs h where h.delivery_id = source.id)
    or exists (select 1 from public.delivery_results r where r.delivery_id = source.id)
    or exists (select 1 from public.delivery_verifications v where v.delivery_id = source.id) then
    raise exception 'delivery_split_already_loaded' using errcode = '23514';
  end if;
  perform 1 from public.work_items w where w.delivery_id = source.id for update;
  if exists (select 1 from public.work_items w where w.delivery_id = source.id
      and (w.started_at is not null or w.execution_state not in ('AVAILABLE', 'CLAIMED', 'CANCELLED'))) then
    raise exception 'delivery_split_after_work_started' using errcode = '23514';
  end if;

  -- Every line shared out exactly, only lines of this note.
  if exists (
    select 1 from jsonb_array_elements(parts) p cross join jsonb_array_elements(p->'lines') x
    where not exists (select 1 from public.delivery_lines l where l.delivery_id = source.id and l.id::text = x->>'delivery_line_id')
  ) then
    raise exception 'delivery_split_line_not_on_delivery' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.delivery_lines l
    where l.delivery_id = source.id and l.planned_base_quantity is distinct from (
      select coalesce(sum((x->>'base_quantity')::numeric), 0)
      from jsonb_array_elements(parts) p cross join jsonb_array_elements(p->'lines') x where x->>'delivery_line_id' = l.id::text)
  ) then
    raise exception 'delivery_split_quantity_mismatch' using errcode = '23514';
  end if;

  -- Withdraw the original: assignment, job, GPS and reservations; the note is kept as history.
  perform 1 from public.inventory_reservations r join public.delivery_lines l on l.id = r.delivery_line_id
    where l.delivery_id = source.id order by r.id for update of r;
  if exists (
    select 1 from public.delivery_lines l left join public.inventory_reservations r on r.delivery_line_id = l.id
    where l.delivery_id = source.id and (
      (l.source_mode in ('WAREHOUSE', 'SUPPLIER_TO_WAREHOUSE') and (r.id is null or r.state <> 'ACTIVE'))
      or (l.source_mode = 'SUPPLIER_DIRECT' and r.id is not null))
  ) then
    raise exception 'delivery_reservation_state_conflict' using errcode = '23514';
  end if;
  select a.employee_id into former_employee from public.delivery_assignments a where a.delivery_id = source.id and a.superseded_at is null;
  update public.gps_tracking_sessions set status = 'REVOKED', stopped_at = now(), stop_reason = 'assignment_superseded'
    where delivery_id = source.id and status = 'ACTIVE';
  update public.work_item_assignments wa set superseded_at = now()
    from public.work_items w where w.id = wa.work_item_id and w.delivery_id = source.id and wa.superseded_at is null
      and w.execution_state in ('AVAILABLE', 'CLAIMED');
  update public.delivery_assignments set superseded_at = now() where delivery_id = source.id and superseded_at is null;
  update public.inventory_reservations r set state = 'RELEASED', version = r.version + 1, finalized_at = now()
    from public.delivery_lines l where l.id = r.delivery_line_id and l.delivery_id = source.id and r.state = 'ACTIVE';
  update public.deliveries set execution_state = 'CANCELLED', version = version + 1 where id = source.id;
  -- D95: its unsent pushes (held ones too), dispatch proposals and draft route stops go with it.
  perform private.stop_cancelled_delivery_followups(array[source.id], 'Không gửi: phiếu giao đã tách');

  -- D46 numbering: a trial run with temporary numbers first, so a refused part (truck too small, clash…) never uses up a
  -- DL number; then the real notes, numbered one after another.
  begin
    perform set_config('hx.split_trial', 'on', true);
    perform private.split_delivery_create_parts(source, parts, split_delivery.operation_id, false);
    raise exception 'hx_split_trial_ok';
  exception when others then
    perform set_config('hx.split_trial', '', true);
    if sqlerrm <> 'hx_split_trial_ok' then
      get stacked diagnostics trial_state = returned_sqlstate, trial_detail = pg_exception_detail, trial_hint = pg_exception_hint;
      raise exception '%', sqlerrm using errcode = trial_state, detail = coalesce(trial_detail, ''), hint = coalesce(trial_hint, '');
    end if;
  end;
  new_ids := private.split_delivery_create_parts(source, parts, split_delivery.operation_id, true);

  select string_agg(d.delivery_number, ', ' order by d.delivery_number) into numbers from public.deliveries d where d.id = any (new_ids);
  insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id, trace_id, changed_fields, reason)
  values (auth.uid(), source.branch_id, 'delivery.split', 'delivery', source.id, split_delivery.operation_id,
    array['execution_state', 'delivery_assignment', 'inventory_reservations'], left('Tách thành ' || numbers, 500));
  if former_employee is not null then
    perform private.notify(source.branch_id, 'work.delivery_split', 'delivery', source.id, 'Phiếu ' || source.delivery_number || ' đã được tách',
      'Việc cũ đã hủy. Phiếu mới: ' || numbers || '. Xem lại việc được giao.', '/work', 'work.claim', former_employee,
      'work.delivery_split:' || split_delivery.operation_id);
  end if;
  insert into public.command_receipts values (split_delivery.operation_id, auth.uid(), 'split_delivery', hash, 'delivery', source.id, now());
  return private.delivery_split_view(source.id);
end $$;

create or replace function public.field_split_delivery(target_delivery_id uuid, trips integer, expected_version integer, operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d public.deliveries%rowtype;
  parts jsonb := '[]';
  i integer;
  part_lines jsonb;
  l record;
  each_qty numeric;
begin
  if auth.uid() is null or operation_id is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into d from public.deliveries x where x.id = target_delivery_id;
  if d.id is null or not private.has_permission(d.branch_id, 'work.field_dispatch') then raise exception 'forbidden' using errcode = '42501'; end if;
  if trips is null or trips not between 2 and 20 then raise exception 'delivery_split_parts_invalid' using errcode = '22023'; end if;
  for i in 1..trips loop
    part_lines := '[]';
    for l in select dl.id, dl.planned_base_quantity from public.delivery_lines dl where dl.delivery_id = d.id order by dl.id loop
      each_qty := trunc(l.planned_base_quantity / trips, 6);
      -- Chuyến 1 giữ phần dư; một dòng quá nhỏ để chia thì chỉ chuyến 1 có dòng đó.
      if i = 1 then each_qty := l.planned_base_quantity - each_qty * (trips - 1); end if;
      if each_qty > 0 then
        part_lines := part_lines || jsonb_build_array(jsonb_build_object('delivery_line_id', l.id, 'base_quantity', trim_scale(each_qty)::text));
      end if;
    end loop;
    parts := parts || jsonb_build_array(jsonb_build_object('lines', part_lines));
  end loop;
  return public.split_delivery(target_delivery_id, expected_version, parts, operation_id);
end $$;
revoke all on function public.field_split_delivery(uuid, integer, integer, uuid) from public, anon;
grant execute on function public.field_split_delivery(uuid, integer, integer, uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
