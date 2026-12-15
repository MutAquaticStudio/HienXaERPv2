-- Cổng khách gọn — công nợ dễ hiểu (14/12/2026, Owner: "công nợ khó hiểu"): the customer sees the money the shop has
-- received from them lately, so a payment shows as "đã nhận" next to what is still owed. Owner / Kế toán only (same rule
-- as the debt in customer_portal_snapshot); never "Người nhận hàng". Reversed payments and their reversals are left out.
begin;

create or replace function public.customer_portal_recent_payments(target_customer_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  selected_customer_id uuid;
  member_role text;
  result jsonb;
begin
  select m.customer_id, m.membership_role::text into selected_customer_id, member_role
  from public.customer_portal_memberships m
  where m.auth_user_id = (select auth.uid()) and m.active
    and (target_customer_id is null or m.customer_id = target_customer_id)
  order by m.customer_id
  limit 1;
  if selected_customer_id is null or member_role not in ('OWNER', 'FINANCE_CONTACT') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'amount_vnd', p.amount_vnd::text, 'effective_at', p.effective_at,
      'method', p.method) order by p.effective_at desc, p.id), '[]'::jsonb)
  into result
  from (
    select x.id, x.amount_vnd, x.effective_at, x.method
    from public.payment_read x
    where x.customer_id = selected_customer_id and x.direction = 'RECEIPT'
      and x.posting_state = 'POSTED' and x.reversal_of_payment_id is null
    order by x.effective_at desc, x.id
    limit 5
  ) p;
  return result;
end
$$;
revoke all on function public.customer_portal_recent_payments(uuid) from public, anon;
grant execute on function public.customer_portal_recent_payments(uuid) to authenticated;

commit;
