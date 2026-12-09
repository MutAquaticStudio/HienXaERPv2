-- D103 (Owner 09/12/2026): "bây giờ đừng cho chờ duyệt mà tự động duyệt luôn đi" — "Duyệt luôn kể cả khi vượt hạn mức, nợ quá hạn".
-- Đơn khách đặt trên cổng (DRAFT, CUSTOMER_PORTAL) được duyệt ngay lúc khách gửi, không còn chờ văn phòng:
--  * Kho thiếu hàng: bù đúng phần thiếu bằng một phiếu kiểm kho duyệt luôn (giá vốn 85% giá bán, như nhập sổ bán hàng hằng ngày),
--    rồi xác nhận đơn + tự phân nguồn từ kho + tạo phiếu giao để thợ thấy trong "Kho việc".
--  * Vượt hạn mức nợ / nợ quá hạn / chưa có hạn mức: duyệt vượt hạn mức có ghi lý do (sales_order_credit_overrides) thay vì chờ duyệt tay.
--  * Vẫn chờ nếu không có tài khoản duyệt thay hoặc có lỗi khác; nhật ký ghi rõ "tự duyệt (D103)".
-- Forward-only. Thay private.portal_auto_approve(uuid, uuid, boolean) của D88; chữ ký và nơi gọi (D79 lúc gửi, D88 lúc kho có hàng) giữ nguyên.
begin;

create or replace function private.portal_auto_approve(target_sales_order_id uuid, trace uuid, later boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.sales_orders%rowtype;
  caller text := current_setting('request.jwt.claim.sub', true);
  actor uuid;
  status text := 'WAITING';
  why text;
  sourced jsonb;
  line_count integer;
  total bigint;
  wh uuid;
  wh_count integer;
  rec record;
  avail numeric;
  onhand numeric;
  lines jsonb := '[]';
  cnt uuid;
  cnt_version integer;
  res jsonb;
  overridden boolean := false;
  topped boolean := false;
begin
  select * into o from public.sales_orders x where x.id = target_sales_order_id;
  if o.id is null or o.commercial_state <> 'DRAFT' or o.order_channel <> 'CUSTOMER_PORTAL' then return jsonb_build_object('status', 'SKIPPED'); end if;
  actor := private.portal_auto_approve_actor(o.branch_id);
  if actor is null then
    why := 'chưa có tài khoản duyệt thay';
  else
    perform set_config('request.jwt.claim.sub', actor::text, true);
    begin
      select count(*), min(w.id::text)::uuid into wh_count, wh from public.warehouses w where w.branch_id = o.branch_id and w.active;
      if wh_count <> 1 then raise exception 'portal_auto_approve_warehouse'; end if;

      -- 1. Kho thiếu → bù đúng phần thiếu (một phiếu kiểm kho, duyệt luôn).
      for rec in
        select l.material_id,
               sum(round(l.quantity * l.conversion_numerator / l.conversion_denominator, 6)) as need,
               sum(l.line_total_vnd)::numeric as value
        from public.sales_order_lines l where l.sales_order_id = o.id group by l.material_id
      loop
        select coalesce(sum(i.base_quantity_delta), 0) into onhand from public.inventory_movements i
          where i.warehouse_id = wh and i.material_id = rec.material_id and i.occurred_at <= now();
        select coalesce(sum(r.available_base_quantity::numeric), 0) into avail from public.warehouse_inventory_read r
          where r.warehouse_id = wh and r.material_id = rec.material_id;
        if rec.need > avail then
          lines := lines || jsonb_build_object('material_id', rec.material_id, 'counted_base_quantity', onhand + (rec.need - avail),
            'adjustment_unit_cost_vnd', greatest(1, round(0.85 * rec.value / rec.need)),
            'reason', 'Bù tồn khi tự duyệt đơn khách ' || coalesce(o.order_number, o.id::text) || ' (giá vốn 85% giá bán)');
        end if;
      end loop;
      if jsonb_array_length(lines) > 0 then
        cnt := public.open_stock_count(o.branch_id, wh, now(), md5(trace::text || ':auto-topup-open')::uuid);
        select version into cnt_version from public.stock_counts where id = cnt;
        res := public.record_stock_count_lines_batch(cnt, lines, cnt_version, md5(trace::text || ':auto-topup-lines')::uuid);
        perform public.approve_stock_count(cnt, (res->>'version')::integer, md5(trace::text || ':auto-topup-approve')::uuid);
        topped := true;
      end if;

      -- 2. Xác nhận; hạn mức / nợ quá hạn thì duyệt vượt hạn mức có lý do.
      begin
        perform public.confirm_sales_order(o.id, md5(trace::text || ':auto-confirm')::uuid);
      exception when others then
        if sqlerrm not in ('credit_limit_exceeded', 'overdue_receivable_blocks_credit', 'credit_limit_not_approved') then raise; end if;
        perform public.confirm_sales_order_with_credit_override(o.id,
          'Tự duyệt đơn khách đặt theo lệnh Owner 09/12/2026 (duyệt luôn kể cả vượt hạn mức, nợ quá hạn): ' || sqlerrm,
          private.command_payload_hash(private.sales_order_credit_snapshot(o.id)), md5(trace::text || ':auto-override')::uuid);
        overridden := true;
      end;

      -- 3. Phân nguồn từ kho + phiếu giao tự điều phối (thợ thấy trong Kho việc).
      sourced := public.auto_source_sales_order(o.id, md5(trace::text || ':auto-source')::uuid);
      status := 'APPROVED';
    exception when others then
      why := case when sqlerrm = 'portal_auto_approve_warehouse' then 'chưa xác định được kho' else 'chưa tự duyệt được' end;
    end;
    perform set_config('request.jwt.claim.sub', coalesce(caller, ''), true);
  end if;
  -- The body ends " — chờ duyệt", " — chờ duyệt (<lý do>)" or " — đã tự duyệt…": only that ending is rewritten.
  if status = 'APPROVED' then
    insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id, trace_id, changed_fields, reason)
    values (actor, o.branch_id, 'sales_order.portal_auto_approved', 'sales_order', o.id, trace, array['commercial_state', 'credit_commitment', 'supply_allocations'],
      'Tự duyệt đơn khách đặt (D103, Owner 09/12/2026): duyệt luôn' || case when topped then '; kho thiếu đã bù tồn' else '' end
        || case when overridden then '; vượt hạn mức / nợ quá hạn vẫn duyệt' else '' end);
    update public.notifications n set title = 'Đơn mới từ khách (đã tự duyệt): ' || o.customer_name_snapshot,
      body = regexp_replace(coalesce(n.body, ''), ' — (chờ duyệt|đã tự duyệt)[^—]*$',
        case when later then ' — đã tự duyệt khi kho có hàng, đang điều phối giao' else ' — đã tự duyệt, đang điều phối giao' end)
    where n.branch_id = o.branch_id and n.dedupe_key = 'order.portal_submitted:' || o.id;
    if later then
      select count(*), coalesce(sum(l.line_total_vnd), 0)::bigint into line_count, total from public.sales_order_lines l where l.sales_order_id = o.id;
      perform private.notify(o.branch_id, 'order.portal_auto_approved', 'sales_order', o.id,
        'Đã tự duyệt đơn khách: ' || o.customer_name_snapshot,
        coalesce(o.order_number || ' · ', '') || line_count || ' mặt hàng · ' || replace(to_char(total, 'FM999,999,999,999,990'), ',', '.') || ' ₫ · '
          || coalesce(o.site_name_snapshot, '') || ' — kho đã có hàng, đã tự duyệt, đang điều phối giao',
        '/admin/orders/' || o.id, 'orders.read', null, 'order.portal_auto_approved:' || o.id);
    end if;
  else
    update public.notifications n set body = regexp_replace(coalesce(n.body, ''), ' — chờ duyệt[^—]*$', ' — chờ duyệt (' || why || ')')
    where n.branch_id = o.branch_id and n.dedupe_key = 'order.portal_submitted:' || o.id;
  end if;
  return jsonb_strip_nulls(jsonb_build_object('status', status, 'reason', why, 'deliveries', sourced->'deliveries'));
end $$;
revoke all on function private.portal_auto_approve(uuid, uuid, boolean) from public, anon, authenticated, service_role;

-- Đơn khách đã gửi nhưng đang chờ (gần đây, chưa ai hủy) được duyệt luôn theo lệnh mới.
do $$
declare w record;
begin
  for w in select o.id from public.sales_orders o
    where o.commercial_state = 'DRAFT' and o.order_channel = 'CUSTOMER_PORTAL' and o.created_at > now() - interval '3 days' order by o.created_at
  loop
    perform private.portal_auto_approve(w.id, gen_random_uuid(), false);
  end loop;
end $$;

notify pgrst, 'reload schema';
commit;
