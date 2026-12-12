-- D106 (Owner 12/12/2026): thợ chính "Tách chuyến" trên app tự điền hàng cho từng chuyến, ví dụ đơn 2 tấn xi, 1000 viên gạch đặc,
-- 3 xe cát: chuyến 2 = 1 tấn xi + 500 viên gạch, chuyến 3 = 2 xe cát + 500 viên gạch, chuyến 1 giữ phần còn lại (1 xe cát + 1 tấn xi).
-- (1) private.field_delivery_lines thêm 'id' (dòng phiếu giao) để app gửi số lượng theo từng dòng.
-- (2) public.field_split_delivery_lines(phiếu, takes, version, operation): takes = mảng các chuyến 2..n, mỗi chuyến là mảng
--     {delivery_line_id, quantity} theo đơn vị bán (như app hiện). Quy về đơn vị gốc (làm tròn xuống 6 chữ số), chuyến 1 giữ phần còn lại,
--     rồi gọi public.split_delivery (cùng kiểm tra quyền, tồn giữ chỗ, idempotency). Không đổi tiền, công nợ hay tồn kho.
begin;

create or replace function private.field_delivery_lines(target_delivery_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'material_name', sl.material_name_snapshot,
      'quantity', trim_scale(round(l.planned_base_quantity * sl.conversion_denominator / sl.conversion_numerator, 6))::text,
      'unit', coalesce(su.symbol, u.symbol)) order by sl.line_number, l.id), '[]'::jsonb)
  from public.delivery_lines l join public.sales_order_lines sl on sl.id = l.sales_order_line_id
    join public.units_of_measure u on u.id = l.base_uom_id left join public.units_of_measure su on su.id = sl.ordered_uom_id
  where l.delivery_id = target_delivery_id
$$;
revoke all on function private.field_delivery_lines(uuid) from public, anon, authenticated, service_role;

create or replace function public.field_split_delivery_lines(target_delivery_id uuid, takes jsonb, expected_version integer, operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d public.deliveries%rowtype;
  parts jsonb;
  trip jsonb;
  item jsonb;
  part_lines jsonb;
  l record;
  base numeric;
  taken numeric;
  first_lines jsonb := '[]';
begin
  if auth.uid() is null or operation_id is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into d from public.deliveries x where x.id = target_delivery_id;
  if d.id is null or not private.has_permission(d.branch_id, 'work.field_dispatch') then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(takes) is distinct from 'array' or jsonb_array_length(takes) not between 1 and 19 then
    raise exception 'delivery_split_parts_invalid' using errcode = '22023';
  end if;
  parts := '[]';
  for trip in select value from jsonb_array_elements(takes) loop
    if jsonb_typeof(trip) is distinct from 'array' then raise exception 'delivery_split_parts_invalid' using errcode = '22023'; end if;
    part_lines := '[]';
    for item in select value from jsonb_array_elements(trip) loop
      if coalesce(item->>'quantity', '') !~ '^[0-9]{1,12}(\.[0-9]{1,6})?$' then
        raise exception 'delivery_split_quantity_invalid' using errcode = '22023';
      end if;
      select dl.id, sl.conversion_numerator, sl.conversion_denominator into l
      from public.delivery_lines dl join public.sales_order_lines sl on sl.id = dl.sales_order_line_id
      where dl.delivery_id = d.id and dl.id::text = item->>'delivery_line_id';
      if l.id is null then raise exception 'delivery_split_line_not_on_delivery' using errcode = '22023'; end if;
      base := trunc((item->>'quantity')::numeric * l.conversion_numerator / l.conversion_denominator, 6);
      if base > 0 then
        part_lines := part_lines || jsonb_build_array(jsonb_build_object('delivery_line_id', l.id, 'base_quantity', trim_scale(base)::text));
      end if;
    end loop;
    parts := parts || jsonb_build_array(jsonb_build_object('lines', part_lines));
  end loop;
  -- Chuyến 1 giữ phần còn lại của từng dòng; chia quá số lượng là lỗi.
  for l in select dl.id, dl.planned_base_quantity from public.delivery_lines dl where dl.delivery_id = d.id order by dl.id loop
    select coalesce(sum((x->>'base_quantity')::numeric), 0) into taken
    from jsonb_array_elements(parts) p, jsonb_array_elements(p->'lines') x where x->>'delivery_line_id' = l.id::text;
    if taken > l.planned_base_quantity then raise exception 'delivery_split_quantity_mismatch' using errcode = '22023'; end if;
    if l.planned_base_quantity - taken > 0 then
      first_lines := first_lines || jsonb_build_array(jsonb_build_object('delivery_line_id', l.id, 'base_quantity', trim_scale(l.planned_base_quantity - taken)::text));
    end if;
  end loop;
  return public.split_delivery(target_delivery_id, expected_version, jsonb_build_array(jsonb_build_object('lines', first_lines)) || parts, operation_id);
end $$;
revoke all on function public.field_split_delivery_lines(uuid, jsonb, integer, uuid) from public, anon;
grant execute on function public.field_split_delivery_lines(uuid, jsonb, integer, uuid) to authenticated;

notify pgrst, 'reload schema';
commit;
