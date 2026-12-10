-- D105 (Owner 10/12/2026): tiền OT theo khung giờ trong ngày, mọi ngày như nhau:
-- 17h31–19h30 x1,25 · 19h31–21h30 x1,5 · 21h31–23h30 x1,75.
do $test$
declare w numeric;
begin
  -- 17:30 → 19:30 (120 phút) toàn khung 1
  w := private.overtime_weighted_minutes('2026-09-01 19:30+07', 120);
  assert w = 150, format('khung 1: %s', w);
  -- 17:30 → 21:30 (240 phút): 120 × 1,25 + 120 × 1,5 = 330
  w := private.overtime_weighted_minutes('2026-09-01 21:30+07', 240);
  assert w = 330, format('khung 1+2: %s', w);
  -- 17:30 → 23:30 (360 phút): 150 + 180 + 120 × 1,75 = 540
  w := private.overtime_weighted_minutes('2026-09-01 23:30+07', 360);
  assert w = 540, format('ba khung: %s', w);
  -- 19:00 → 20:00: 30 phút x1,25 + 30 phút x1,5 = 82,5
  w := private.overtime_weighted_minutes('2026-09-01 20:00+07', 60);
  assert w = 82.5, format('qua ranh giới 19h30: %s', w);
  -- Sau 23h30 và sau nửa đêm tiếp tục x1,75
  w := private.overtime_weighted_minutes('2026-09-02 00:30+07', 60);
  assert w = 105, format('sau 23h30: %s', w);
  -- Không có phút làm thêm
  assert private.overtime_weighted_minutes('2026-09-01 18:00+07', 0) = 0, 'khong co phut';
end
$test$;
