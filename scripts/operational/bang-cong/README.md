# Ghi công theo bảng công Demo ver3 hằng ngày

Owner (17/12/2026): *"từ lần sau đã cập nhật lên thì chấm công luôn cho thợ sao cho khớp với bảng công trên demo ver 3"*, áp dụng **từ 01/12/2026**.
Chạy ngay sau bước nhập sổ bán hàng (`scripts/operational/so-ban-hang/README.md`), trên Production (`nbwynrwkdbtfsitafsxa`), không gì khác.

## Nguồn

- Bảng công: Google Sheets `1iG9OEJSY-J_7eaRb23QZy_Dp9n-OIzYRgQLvOjPVeNU` ("Demo ver3"), tab tháng (`12.26`…), dữ liệu từ dòng 8:
  A..R như sổ, V ngày làm, X loại công, Y SL công, Z/AB/AD người hưởng 1-3, AA/AC/AE tỷ lệ, AF ĐVT công, AG đơn giá,
  AI/AJ/AK công từng người, AL kiểm tra ("Đủ dữ liệu" / "Không tính công" / "Chưa chọn loại công").
- Sổ gốc: Google Sheets `1adr2lYu3udXAWvxWm-D8uruuyefWYrBKtN7gYuSTgxo`, cùng tab, `A8:R`. Demo ver3 có lúc lệch số TT với sổ gốc
  nên script ghép theo nội dung (ngày, khách, hàng, số lượng, người giao); TT dùng để ghi là TT của **sổ gốc** (`Sổ <tab> dòng <TT> ·`).

## Mỗi lần chạy

1. Tab: như bước nhập sổ (tab hôm qua và tab hôm nay nếu khác). Từ 01/12/2026 trở đi.
2. Đọc `'<tab>'!A8:AL1500` của Demo ver3 và `'<tab>'!A8:R1500` của sổ gốc (`get_values`; kết quả lớn được lưu thành file).
3. `python3 -I scripts/operational/bang-cong/tao-lenh-cong.py <file Demo ver3> <file sổ gốc> <tab> > lenh-cong.sql`
4. Gửi **nguyên** `lenh-cong.sql` bằng Supabase `execute_sql`. Kết quả `{"saved", "unchanged", "locked"}`.
5. Ghi công bổ sung (Owner 17/12/2026: "lấy luôn phần ghi công vào app"): đọc tab `'Ghi công'!A7:P2000` của Demo ver3,
   `python3 -I scripts/operational/bang-cong/tao-lenh-ghi-cong.py <file> > lenh-ghi-cong.sql`, gửi **nguyên** file bằng `execute_sql`.
   Mỗi mã việc (cột B) là một việc, mỗi người một dòng; công được hưởng (cột J) đúng số tiền trên tab. Chỉ lấy việc có ngày làm từ 01/12/2026.
   Công bổ sung cộng thêm, không thay đơn giá của phiếu giao. Dòng sổ chọn "Ghi riêng tại Ghi công" được ghi không người hưởng.
6. Báo Owner: số dòng ghi mới / sửa, tổng công từng thợ của tháng (script in ra), số việc ghi công bổ sung, dòng giữ lại kèm lý do.

## Quy tắc

- Mỗi dòng sổ: công từng người đúng số tiền Demo ver3; số lượng = SL công × tỷ lệ. "Không tính công" được ghi không người hưởng.
- Dòng sổ đã có công, và **mọi phiếu giao / việc dịch vụ xác nhận vào ngày đã có bảng công** (kể cả đơn khách đặt trên cổng trùng dòng sổ),
  không tính thêm theo đơn giá công của mặt hàng / dịch vụ: ngày đó trả đúng theo bảng công.
- Lệnh gửi dạng gọn (loại công, ĐVT, người hưởng thành số thứ tự) để vừa một lần `execute_sql`; SQL tự dựng lại dữ liệu đầy đủ.
- Gửi lại cả tab mỗi ngày: dòng không đổi bỏ qua, dòng Demo ver3 sửa thì cập nhật, dòng của kỳ lương đã chốt giữ nguyên (`locked`).
- Giữ lại (không ghi) và báo: dòng "Chưa chọn loại công", người hưởng không phải nhân viên, thiếu SL / đơn giá / ĐVT công,
  dòng Demo ver3 không ghép được với sổ gốc. Dòng có ngày từ hôm nay để lần sau.
