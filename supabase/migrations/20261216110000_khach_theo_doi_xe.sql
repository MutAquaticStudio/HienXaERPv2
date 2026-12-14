-- Cổng khách gọn — theo dõi đơn (14/12/2026, Owner: "không biết hàng tới chưa"). The approved concept "Khách · Theo dõi đơn"
-- shows the driver and the truck; the portal now returns them (UXUI: "dữ liệu cổng hiện chưa trả các trường này"), with
-- the time the goods were loaded. Only the name and plate — no phone number, no position.
begin;

create or replace function private.customer_delivery_payload(target_delivery_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', d.id,
    'number', d.delivery_number,
    'state', d.execution_state,
    'result', d.result_kind,
    'scheduled_at', d.scheduled_at,
    'delivered_at', d.verified_at,
    'site_name', d.site_name_snapshot,
    'address', d.delivery_address_snapshot,
    'receiver_name', d.receiver_name_snapshot,
    'receiver_phone', d.receiver_phone_snapshot,
    'loaded_at', (select h.handed_off_at from public.delivery_handoffs h where h.delivery_id = d.id),
    'driver_name', case when d.execution_state <> 'CANCELLED' then coalesce(e.display_name, a.external_carrier_name) end,
    'vehicle_plate', case when d.execution_state <> 'CANCELLED' then v.plate_number end
  ))
  from public.delivery_read d
  left join lateral (select x.* from public.delivery_assignments x where x.delivery_id = d.id and x.superseded_at is null
    order by x.assignment_version desc limit 1) a on true
  left join public.employees e on e.id = a.employee_id
  left join public.vehicles v on v.id = a.vehicle_id
  where d.id = target_delivery_id
$$;

commit;
