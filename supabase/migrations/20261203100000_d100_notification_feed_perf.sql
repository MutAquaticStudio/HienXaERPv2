-- D100 (Owner 03/12/2026): cân bằng tải DB. notification_feed (9.690 lần gọi, ~875 ms mỗi lần) kiểm quyền từng thông báo
-- và gọi private.current_employee_id() cho từng hàng; đọc notification_reads lặp lại. Giữ nguyên quyết định hiển thị:
--   * lấy mã nhân viên hiện tại một lần;
--   * lọc người nhận trước, rồi mới kiểm quyền (đã có bộ nhớ đệm D99);
--   * đọc "đã đọc" của người dùng một lần.
-- Không đổi chữ ký, quyền hay kết quả trả về.
begin;
create or replace function public.notification_feed(target_branch_id uuid, page_limit integer default 20, before_at timestamp with time zone default null)
 returns jsonb language plpgsql stable security definer set search_path to '' as $fn$
declare
  me uuid := (select auth.uid());
  me_emp uuid := private.current_employee_id();
  result jsonb;
begin
  if me is null or not private.has_branch_access(target_branch_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  with visible as materialized (
    select n.* from public.notifications n
    where n.branch_id = target_branch_id
      and (n.recipient_employee_id is null or n.recipient_employee_id = me_emp)
      and private.has_permission(n.branch_id, n.required_permission)
  ), seen as (
    select r.notification_id from public.notification_reads r where r.auth_user_id = me
  )
  select jsonb_build_object(
    'unread', (select count(*) from visible v where not exists (select 1 from seen s where s.notification_id = v.id)),
    'items', coalesce((select jsonb_agg(item order by item->>'created_at' desc, item->>'id' desc) from (
      select jsonb_build_object('id', v.id, 'kind', v.kind, 'title', v.title, 'body', v.body, 'link', v.link, 'created_at', v.created_at,
        'read', exists (select 1 from seen s where s.notification_id = v.id)) as item
      from visible v
      where before_at is null or v.created_at < before_at
      order by v.created_at desc, v.id desc
      limit least(greatest(coalesce(page_limit, 20), 1), 100)) page), '[]'::jsonb))
  into result;
  return result;
end
$fn$;
commit;
