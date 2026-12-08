-- D100: notification_feed vẫn trả đúng dạng {unread, items}, chỉ người có quyền mới gọi được và chỉ thấy thông báo của mình.
do $test$
declare a uuid := '20000000-0000-4000-8000-00000000000a'; b uuid := '20000000-0000-4000-8000-00000000000b'; r jsonb;
begin
  perform pg_temp.act_as('10000000-0000-4000-8000-000000000003');
  r := public.notification_feed(a, 20, null);
  assert r ? 'unread' and r ? 'items', 'feed has unread and items';
  assert jsonb_typeof(r->'items') = 'array', 'items is an array';
  begin
    perform public.notification_feed(b, 20, null);
    assert false, 'reader must not read branch B feed';
  exception when insufficient_privilege then null;
  end;
end
$test$;
