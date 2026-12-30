-- Owner 30/12/2026: "nâng nợ quá hạn của khách hàng lên 100 triệu". Trước đây chỉ cần có 1 đồng quá hạn là không xác nhận được đơn mới.
-- Nay chỉ chặn khi TỔNG nợ quá hạn của khách lớn hơn 100.000.000 đ; đúng 100 triệu vẫn cho qua. Hạn mức tín dụng, ngày đến hạn,
-- nhắc nợ và quyền duyệt vượt không đổi. Mức cho phép chỉ khai báo ở một chỗ dưới đây.
create function private.overdue_credit_allowance_vnd() returns bigint language sql immutable set search_path to '' as $$ select 100000000::bigint $$;
revoke all on function private.overdue_credit_allowance_vnd() from public, anon, authenticated;

create or replace function private.reserve_sales_order_credit(target_order_id uuid, actor_auth_user_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare order_row public.sales_orders%rowtype; total bigint; limit_value bigint; exposure bigint; covered bigint; existing public.credit_commitments%rowtype; commitment_id uuid;
begin
  select * into order_row from public.sales_orders where id = target_order_id;
  if not found then raise exception 'sales_order_not_found' using errcode = '23503'; end if;
  select coalesce(sum(line_total_vnd), 0)::bigint into total from public.sales_order_lines where sales_order_id = target_order_id;
  select * into existing from public.credit_commitments where sales_order_id = target_order_id;
  if found then if existing.amount_vnd <> total then raise exception 'credit_commitment_payload_conflict' using errcode = '23505'; end if; return existing.id; end if;
  select credit_limit_vnd into limit_value from public.customers where id = order_row.customer_id and branch_id = order_row.branch_id and active for update;
  if not found then raise exception 'credit_limit_not_approved' using errcode = '23514'; end if;
  -- D96 (S3): money the customer already paid and that is not yet used (unallocated advances, e.g. "Trả trước đơn …") is
  -- not credit (SPEC-CRE-001: exposure minus eligible prepayment). Without an approved limit, the order is confirmed only
  -- when that money covers everything the customer would owe; with a limit, it is subtracted from the exposure.
  covered := private.customer_advance_available(order_row.customer_id);
  select coalesce(exposure_vnd, 0) into exposure from public.customer_credit_exposure where customer_id = order_row.customer_id;
  exposure := coalesce(exposure, 0);
  if limit_value is null and exposure + total > covered then raise exception 'credit_limit_not_approved' using errcode = '23514'; end if;
  if (
    select coalesce(sum(greatest(private.current_receivable_outstanding(o.id), 0)), 0) from public.receivable_obligations o
    where o.customer_id = order_row.customer_id and o.due_date < private.business_today()
  ) > private.overdue_credit_allowance_vnd() then
    raise exception 'overdue_receivable_blocks_credit' using errcode = '23514';
  end if;
  if limit_value is not null and exposure + total - covered > limit_value then raise exception 'credit_limit_exceeded' using errcode = '23514'; end if;
  insert into public.credit_commitments(branch_id, customer_id, source_type, source_key, sales_order_id, amount_vnd, created_by)
  values (order_row.branch_id, order_row.customer_id, 'SALES_ORDER', target_order_id::text, target_order_id, total, actor_auth_user_id)
  returning id into commitment_id;
  return commitment_id;
end
$$;

create or replace function private.sales_order_credit_snapshot(target_order_id uuid)
returns jsonb language plpgsql set search_path = '' as $$
declare o public.sales_orders%rowtype; amount bigint; exposure public.customer_credit_exposure%rowtype;
  overdue bigint; customer_active boolean;
begin
  select * into o from public.sales_orders where id = target_order_id;
  if not found then raise exception 'sales_order_not_found' using errcode = '23503'; end if;
  select coalesce(sum(line_total_vnd), 0)::bigint into amount
    from public.sales_order_lines where sales_order_id = o.id;
  select * into exposure from public.customer_credit_exposure where customer_id = o.customer_id;
  select active into customer_active from public.customers
    where id = o.customer_id and branch_id = o.branch_id;
  select coalesce(sum(greatest(private.current_receivable_outstanding(r.id), 0)), 0)::bigint
    into overdue from public.receivable_obligations r
    where r.customer_id = o.customer_id and r.due_date < private.business_today();
  return jsonb_build_object('order_id', o.id, 'branch_id', o.branch_id, 'customer_id', o.customer_id,
    'state', o.commercial_state, 'draft_version', o.draft_version,
    'customer_active', coalesce(customer_active, false), 'order_amount_vnd', amount::text,
    'approved_limit_vnd', exposure.credit_limit_vnd::text,
    'exposure_vnd', coalesce(exposure.exposure_vnd, 0)::text, 'overdue_vnd', overdue::text,
    'overdue_allowance_vnd', private.overdue_credit_allowance_vnd()::text);
end
$$;

create or replace function public.confirm_sales_order_with_credit_override(
  target_order_id uuid, override_reason text, expected_snapshot_hash text, operation_id uuid
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare o public.sales_orders%rowtype; snapshot jsonb; hash text; actor uuid := (select auth.uid());
  receipt public.command_receipts%rowtype; commitment uuid; amount bigint; exposure bigint;
  approved_limit bigint; overdue bigint; normalized_reason text := btrim(override_reason);
begin
  select * into o from public.sales_orders where id = target_order_id for update;
  if actor is null or not found or not private.has_permission(o.branch_id, 'orders.confirm')
    or not private.has_permission(o.branch_id, 'finance.ar.adjust') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if operation_id is null or normalized_reason is null
    or char_length(normalized_reason) not between 3 and 500
    or expected_snapshot_hash is null or expected_snapshot_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'credit_override_input_invalid' using errcode = '22023';
  end if;
  hash := private.command_payload_hash(jsonb_build_object('order_id', target_order_id,
    'reason', normalized_reason, 'snapshot_hash', expected_snapshot_hash, 'actor', actor));
  select * into receipt from public.command_receipts r
    where r.operation_id = confirm_sales_order_with_credit_override.operation_id;
  if found then
    if receipt.command_name <> 'confirm_sales_order_with_credit_override'
      or receipt.payload_hash <> hash or receipt.actor_auth_user_id <> actor then
      raise exception 'operation_payload_conflict' using errcode = '23505';
    end if;
    return receipt.result_entity_id;
  end if;
  if o.commercial_state <> 'DRAFT' then
    raise exception 'sales_order_not_confirmable' using errcode = '23514';
  end if;
  -- Same customer lock as ordinary confirmation. Recompute AFTER acquiring it.
  perform 1 from public.customers where id = o.customer_id and branch_id = o.branch_id and active for update;
  if not found then raise exception 'customer_not_active' using errcode = '23514'; end if;
  snapshot := private.sales_order_credit_snapshot(target_order_id);
  if private.command_payload_hash(snapshot) <> expected_snapshot_hash then
    raise exception 'credit_snapshot_changed' using errcode = '40001';
  end if;
  amount := (snapshot->>'order_amount_vnd')::bigint;
  exposure := (snapshot->>'exposure_vnd')::bigint;
  approved_limit := (snapshot->>'approved_limit_vnd')::bigint;
  overdue := (snapshot->>'overdue_vnd')::bigint;
  if amount <= 0 then raise exception 'sales_order_amount_invalid' using errcode = '23514'; end if;
  if approved_limit is not null and overdue <= private.overdue_credit_allowance_vnd() and exposure + amount <= approved_limit then
    raise exception 'credit_override_not_required' using errcode = '23514';
  end if;
  insert into public.credit_commitments(branch_id, customer_id, source_type, source_key,
    sales_order_id, amount_vnd, created_by)
  values (o.branch_id, o.customer_id, 'SALES_ORDER', o.id::text, o.id, amount, actor)
    returning id into commitment;
  update public.sales_orders set commercial_state = 'CONFIRMED', confirmed_at = now() where id = o.id;
  insert into public.command_receipts values (operation_id, actor,
    'confirm_sales_order_with_credit_override', hash, 'sales_order', o.id, now());
  insert into public.sales_order_credit_overrides(sales_order_id, branch_id, customer_id,
    commitment_id, operation_id, actor_auth_user_id, reason, approved_limit_vnd,
    exposure_before_vnd, order_amount_vnd, exposure_after_vnd, overdue_vnd, snapshot_hash)
  values (o.id, o.branch_id, o.customer_id, commitment, operation_id, actor, normalized_reason,
    approved_limit, exposure, amount, exposure + amount, overdue, expected_snapshot_hash);
  insert into public.audit_events(actor_auth_user_id, branch_id, action, entity_type, entity_id,
    trace_id, changed_fields, reason)
  values (actor, o.branch_id, 'sales_order.confirm_credit_override', 'sales_order', o.id,
    operation_id, array['commercial_state','credit_commitment','credit_override_snapshot'], normalized_reason);
  return o.id;
end
$$;
