> Quy tắc hiện hành 12/10/2026: bỏ opening pending và kích hoạt thủ công khỏi vận hành. Thông tin đối chiếu lịch sử chỉ mô tả chất lượng dữ liệu, không khóa giao dịch mới. Các bằng chứng trạng thái/gate cũ bên dưới là lịch sử, không phải điều kiện đang áp dụng.

> Quyết định Owner 15/10/2026 (đợt góp ý khách `FB-KIOTVIET-20261015`): **D1** tắt hẳn Báo giá ở nội bộ và cổng khách — mọi chỗ nhắc tới báo giá trong tài liệu này tạm không áp dụng (SPEC-140); **D2** KPI Tổng quan dùng lợi nhuận ròng thay lợi nhuận gộp (SPEC-DASH-001); **D3** biểu đồ Tổng quan là đường Thu / Chi / Lợi nhuận theo đúng bộ lọc (SPEC-DASH-009); **D4** thiết lập giá chung hàng loạt, lưu một lần nguyên tử (SPEC-PRI-005).
>
> Quyết định Owner 16/10/2026 (đợt tinh chỉnh 2 `FB2-20261016`, giữ nguyên nghiệp vụ): **D5** tạo/sửa danh mục và tạo nhanh mở trong popup (UX-160); **D6** nút chính khi tạo đơn bán là "Xác nhận đơn" qua popup kiểm tra, "Lưu nháp" là lối phụ; **D7** giữ mô hình quy đổi đơn vị (SPEC-UOM), giao diện "Đơn vị tính" kiểu KiotViet; **D8** tắt hẳn Báo chuyển khoản như cách tắt Báo giá, không xóa dữ liệu; **D9** Dịch vụ giữ là chứng từ riêng, tạo nhanh từ đơn/khách, không gộp vào dòng đơn bán; **D10** Cài đặt thêm Thông tin doanh nghiệp in trên chứng từ và Giao diện theo máy (sáng/tối, cỡ chữ, font); **D11** biến thể vật tư (mỗi biến thể là một vật tư đủ mã/tồn/giá) và gợi ý giá lẻ chia theo quy đổi (giá lưu vẫn là số VND tuyệt đối từng đơn vị); nhóm giá khách tự đặt theo `CUSTOMER_TIER`; **D12** vai trò tùy biến chỉ người có `roles.manage` (Owner) tạo/sửa, không gán được `roles.manage` vào vai trò tùy biến. Kế hoạch theo đợt: `tasks.md` mục FB2-20261016.
>
> Quyết định Owner 17/10/2026: **D13** tên miền — tạm dùng tên miền mặc định Vercel của dự án; sau bàn giao và thanh toán gói chuyển sang `app.hienxavlxd.com`. Link mời nhân viên/quên mật khẩu lấy theo tên miền đang mở; Supabase Auth (Site URL, Redirect URLs) phải khai báo đúng tên miền đang dùng. Logo doanh nghiệp tải lên trong Cài đặt (SPEC-CONFIG-003).
>
> Quyết định Owner 17/10/2026 (đợt `FB3-20261017`): **D14** tài khoản cổng khách — doanh nghiệp tạo tài khoản (email + mật khẩu, bắt đổi mật khẩu lần đầu) đồng bộ với hồ sơ khách, và khách mới tự đăng ký tạo hồ sơ khách "Tự đăng ký"; **D15** khách tự đặt hàng, thấy giá theo nhóm giá của mình, đơn chờ doanh nghiệp duyệt; **D16** khi duyệt đơn khách: dòng kho đủ → phiếu giao từ kho, dòng thiếu → đơn mua NCC giao thẳng công trình; **D17** báo NCC qua Zalo (nút gửi thủ công; Zalo tự động khi có Zalo OA); **D18** danh mục có nút Xóa (chỉ khi chưa phát sinh chứng từ, SPEC-CAT-003), ô tiền tự phân cách hàng nghìn khi gõ, ô chọn vật tư tự xổ danh sách, giảm giá đơn bán theo VND hoặc % từng dòng và cả đơn (SPEC-PRI-007). D18 làm trước và phát hành riêng (R1); D14–D17 triển khai ở đợt R3 + B (18/10/2026): SPEC-CUSTPORTAL-004/005, SPEC-PUR-003.

> Quyết định Owner 17/10/2026 tối (đợt `FB4-20261017`): **D19** tự phân nguồn khi xác nhận đơn — hệ thống tự giải cho cả đơn (ưu tiên kho; phần thiếu thành đơn mua NCC giao thẳng **nháp, chờ duyệt**; kho đủ một phần thì tự quyết tách hay mua cả dòng theo chi phí), người dùng chỉ xem kết quả và đổi khi cần; **D20** hai luồng phiếu giao giữ như hiện có và làm rõ trên giao diện: *giao từ kho* (xe nhà, tài xế/thợ, cổng thợ, ảnh "Đã giao") và *NCC giao thẳng* (phiếu riêng theo đơn mua, đầu mối là NCC); **D21** một thợ/tài xế nhận nhiều phiếu: mỗi điểm giao chiếm "thời gian mỗi điểm giao" (Cài đặt, mặc định 60 phút) thay mặc định 4 giờ, "Giao ngay" cho người đang bận được xếp nối tiếp, hẹn giờ trùng thì báo giờ trống gần nhất (SPEC-DEL-007); **D22** tự điều phối mức "Tự động, sửa được" (Cài đặt Tắt / Gợi ý / Tự động, mặc định Tự động); **D23** danh mục loại dịch vụ có đơn vị tính, đơn giá mặc định và loại cần xe/máy (SPEC-SRV-003). Cùng đợt (FB3 Phần A): điều phối lập phiếu giao từ kho không cần quyền mua hàng, phân xe là việc tự sang cổng thợ, cổng thợ "Đã giao" kèm ảnh (SPEC-DEL-007, SPEC-WORKPORTAL-004). D21, D23 và Phần A ở đợt R2; D19, D22 ở đợt R3 (SPEC-SRC-004, SPEC-DEL-008).

> Quyết định Owner 17/10/2026 (FB3 Phần C và F5, "cũng cần làm cùng"): **C1** đăng nhập bằng số điện thoại (không cần SMS); **C2** thợ từ chối việc chưa bắt đầu; **F5** tự động hóa không tốn phí dịch vụ ngoài (không n8n/Make/Zapier): thông báo trong ứng dụng, quy tắc tự động, thông báo đẩy về điện thoại, Telegram, email, webhook (SPEC-SEC-006). Zalo ZNS (trả phí theo tin) và trợ lý AI chỉ làm khi Owner yêu cầu.

> Quyết định Owner 17/10/2026 tối (P0): **D24** mời nhân viên không phụ thuộc email — mặc định hệ thống tạo **link kích hoạt dùng một lần** để quản lý sao chép gửi qua Zalo/tin nhắn (vẫn chọn được gửi thư mời; thư không gửi được thì tự tạo link); danh sách Nhân viên & quyền có nút "Link kích hoạt" tạo link mới cho người chưa đặt mật khẩu hoặc quên mật khẩu (link mới thay link cũ; không tạo cho chính mình, chỉ trong chi nhánh đang quản lý, không vượt quyền người tạo). Link mở thẳng trang đặt mật khẩu của ứng dụng và được xác minh trong trình duyệt, nên không phụ thuộc danh sách chuyển hướng của Supabase và không bị bản xem trước của ứng dụng chat dùng mất.

> Quyết định Owner 18/10/2026 (góp ý sau bản Production, đợt `FB5-20261018`, giữ nguyên nghiệp vụ ghi sổ): **D25** (a) quy đổi đơn vị nhập được hai chiều ("1 Tấn = 20 Bao" hoặc "1 Bao = 0,05 Tấn") và luôn hiện bằng câu "1 A = x B", không hiện "A → B 20 / 1" (SPEC-UOM-004); (b) giá mua nhập theo một đơn vị tự tính giá cho các đơn vị khác của vật tư theo quy đổi, lưu nguyên tử (SPEC-PRI-008); (c) xe không bắt ghi căn cứ sức chở; sức chở tự quy đổi sang đơn vị của hàng qua quy đổi đã duyệt, hai chiều, tối đa 3 bước (SPEC-DEL-009); (d) đơn bán mới có ô "Khách trả trước" (số tiền, phương thức, quỹ) ghi thành phiếu thu ứng trước của khách trong Sổ quỹ (SPEC-FIN-007); (e) xác nhận xong đơn bán/đơn mua hiện "bước tiếp theo" để giảm thao tác, không bỏ bước nghiệp vụ nào (SPEC-DEL-009, SPEC-PUR-003).

> Quyết định Owner 18/10/2026 tối (đợt `FB6`): **D26** màn "Đặt hàng" của cổng khách đồng nhất với "Tạo đơn bán" nội bộ và chọn được hàng cùng loại (variant) trên từng dòng (SPEC-CUSTPORTAL-005).

> Quyết định Owner 22/10/2026 (đợt `FB7`, Owner tự QA sau phát hành): **D27** (a) giao hàng: điều phối chỉ phân người + xe; **thợ** xác nhận "Đã lấy hàng lên xe" kèm 1–5 ảnh (trừ kho) và "Đã giao" kèm ảnh; báo "Đã giao" **là xác minh** (kể cả giao thiếu / không giao được), phần chưa giao tự nhập lại kho xuất; bỏ bước "Tới nơi"; ảnh hiện ở phiếu giao; khách thấy đơn **Hoàn tất** — thay luật cũ "xác minh do người có quyền `delivery.verify` sau khi thợ báo" (SPEC-FB7 §1); (b) "bước tiếp theo" của đơn bán/đơn mua hiện thường trực, không chỉ ngay sau xác nhận (§2); (c) cổng khách có trang **Tài khoản** (§3); (d) trang chủ chọn một trong ba cổng (Khối vận hành / Thợ & tài xế / Khách hàng + Đăng ký) (§4); (e) kiểm kho lệch âm → chi phí **"Hao hụt kiểm kho"** không dùng tiền: trừ lợi nhuận, hiện ở Chi phí và Sổ quỹ, không trừ số dư quỹ (§5); (f) công trình bỏ vĩ độ, kinh độ, khung giờ nhận trên form (§6); (g) **bỏ "Lý do" bắt buộc ở mọi nơi**: danh mục/giá/cài đặt/quyền bỏ hẳn ô; thao tác tiền/hàng có ô "Ghi chú (không bắt buộc)"; hệ thống tự ghi câu mặc định vào nhật ký (§7); (h) chi phí kiểu KiotViet: người nhận bất kỳ (Khác / NCC / Nhân viên), trả ngay từ quỹ hoặc ghi nợ NCC, mua tài sản có thể không tính lợi nhuận — thay luật cũ "chi phí luôn gắn NCC và qua duyệt + công nợ phải trả" (§8); (i) form lỗi không còn nút "Bắt đầu thao tác mới": giữ dữ liệu, đánh dấu ô lỗi, gửi lại được ngay (§9).

> Quyết định Owner 23/10/2026 (đợt `FB8`, Owner tự QA sau phát hành): **D28** (a) đơn dịch vụ: **số lượng dự kiến không bắt buộc** (để trống = "Theo thực tế", vd chở theo chuyến chưa biết bao nhiêu chuyến), mô tả không bắt buộc; thợ **chỉ nhập số lượng một lần khi bấm Hoàn tất**, bằng nút **+ / −** (vẫn gõ được); văn phòng xác minh số tính khách / tính công cũng bằng + / −; giao diện đơn dịch vụ làm lại (SPEC-FB8 §1); (b) xác nhận đơn bán bị chặn vì công nợ / hạn mức → **popup** (không còn dòng lỗi đỏ): người có quyền duyệt xem số liệu và duyệt trong popup, người khác thấy danh sách người duyệt được; người duyệt hiện **tên, mã, vai trò** thay cho UID (§2).

> Quyết định Owner 23/10/2026 (đợt `UI-R1`, làm lại giao diện): **D29** giữ bố cục kiểu KiotViet nhưng đẹp và chuyên nghiệp hơn, có chuyển động; chỉ đổi phần **trình bày** (không đổi DB, RPC, quyền, route, server action, nghiệp vụ). (a) khối vận hành dùng **thanh tiện ích trắng + thanh menu xanh ngang** có menu thả xuống, thay sidebar dọc; (b) mật độ **gọn kiểu KiotViet**: Be Vietnam Pro mặc định, chữ 14–15 px, vẫn chọn được cỡ "Lớn" và font Noto Sans; (c) phạm vi **làm hết**: khung + màu + chuyển động, danh sách bộ lọc trái + xem nhanh dòng, màn tạo đơn kiểu bán hàng + popup tín dụng, cổng thợ & cổng khách điện thoại; (d) phát hành **một lần khi xong hết**, Owner duyệt bản preview (dữ liệu QA) trước khi lên Production (SPEC-UI-R1). Ô tìm nhanh toàn hệ thống (Ctrl K), khung "Hàng hay bán", phím F9 trong ảnh concept **không** thuộc D29.

> Quyết định Owner 23/10/2026 (sau UI-R1): **D30** trang cổng vào `/` làm lại cho đúng ERP nội bộ — bỏ khối giới thiệu "Một nguồn dữ liệu. Ba không gian làm việc."; Owner chọn **hướng A**: mở trang là thấy ngay thẻ **Đăng nhập** với 3 tab Vận hành / Thợ & tài xế / Khách hàng, máy tự nhớ tab dùng lần trước (chỉ lưu trên trình duyệt), "Đăng ký" chỉ ở tab Khách hàng. Các trang `/login`, `/work/login`, `/customer/login` dùng cùng thẻ, mở sẵn tab của cổng đó; đăng ký, đổi mật khẩu, khôi phục mật khẩu, chọn chi nhánh dùng chung khung gọn. Chỉ trình bày: route, form đăng nhập (`surface`), quyền và điều hướng sau đăng nhập giữ nguyên.
> Quyết định Owner 23/10/2026 (trước khi đưa D30 lên Production): **D31** thợ và tài xế là một; giao xong một chuyến hàng (vd chở đơn xi măng) thì **tự tính tiền chuyến vào Thu nhập của thợ** theo quy tắc tính công đã có. Quy tắc **toàn chi nhánh** (không chọn nhân viên, vd `CHUYEN` 30.000 ₫/chuyến, căn cứ "Theo chuyến" hoặc "Theo việc") nay được phê duyệt "Ghi nhận tự động — việc của thợ được xác minh": mỗi **phiếu giao** xác minh sau thời điểm hiệu lực (thợ báo "Đã giao" tự xác minh, hoặc văn phòng xác minh) ghi **một** khoản thu nhập đã duyệt + khoản phải trả cho **thợ được giao phiếu**. Thợ có quy tắc riêng đã duyệt thì tính theo quy tắc riêng; đơn dịch vụ vẫn cần quy tắc riêng; quy tắc toàn chi nhánh không dùng cho hoa hồng. Phê duyệt chỉ thêm (không sửa/xóa); phiên bản quy tắc toàn chi nhánh phê duyệt sau thay cho phiên bản trước. Không tính bù chuyến đã giao trước khi phê duyệt.
> Sửa lỗi 23/10/2026 (**HOTFIX-EVIDENCE**): ảnh thợ chụp khi lấy hàng / giao hàng không lưu được ("Lỗi tải") từ 12/10 vì bộ kiểm tra tài khoản đầu mỗi yêu cầu Data API chặn cả lệnh máy chủ hoàn tất ảnh; nay chỉ kiểm tra người dùng đăng nhập (tài khoản bị khóa vẫn bị chặn).
> Quyết định Owner 23/10/2026 (sau QA mục 0–3, đợt `FB9`): **D32** (a) **Đăng xuất** về trang đăng nhập `/`, mở sẵn tab của cổng vừa rời; (b) "Ngừng dùng / Dùng lại" vật tư đã có giao dịch phải làm được (đơn vị gốc vẫn không đổi được); (c) ô **"Nhân viên kinh doanh phụ trách"** (khách, công trình, đơn dịch vụ) chỉ liệt kê nhân viên bán hàng = người đang hoạt động ở chi nhánh có quyền **tạo đơn bán** (theo vai trò hoặc quyền bổ sung); thợ không hiện; người đã gán trước giữ nguyên, hiện "(ngừng)"; (d) đơn **nháp** ở "Nguồn hàng" hiển thị dự kiến từ tồn kho (đủ / thiếu bao nhiêu, phần thiếu đặt NCC khi xác nhận) thay vì báo "Thiếu" mọi dòng; (e) ô "đã duyệt vượt hạn mức" trình bày lại dạng thẻ đã xử lý; (f) **thợ và tài xế là một vai trò** "Thợ & tài xế" (vai trò "Tài xế" ngừng dùng, người đang giữ chuyển sang); (g) **mỗi tài khoản chỉ đăng nhập đúng cổng**: thợ và khách không vào được tab "Vận hành" (đăng xuất ngay và báo đúng tab), khách không vào tab thợ, nhân viên vận hành không vào tab khách; vào thẳng `/admin` thì thợ về `/work`, khách về `/customer`.
> Quyết định Owner 23/10/2026 (sau QA mục 4–12, đợt `FB10`): **D33** (a) **Nhận hàng là xác nhận đơn mua**: bỏ nút "Xác nhận đơn mua"; nhận hàng / NCC giao thẳng trên đơn nháp tự xác nhận (cùng kiểm tra) rồi ghi nhận; nhãn Nháp → "Chờ nhận hàng"; (b) **Trả hàng nhập một bước** kiểu KiotViet: chọn phiếu nhập, số lượng theo **đơn vị đã mua**, "Hoàn thành" = xuất kho + NCC chấp nhận + giảm phải trả trong một giao dịch; đã trả tiền thì chọn quỹ để NCC hoàn ngay; hồ sơ nhiều bước giữ cho hàng NCC giao thẳng; (c) **Đối chiếu hóa đơn NCC** hiện SL đặt / đã nhận / hóa đơn, giá đơn mua kèm nguồn giá, tô dòng lệch, tên thay mã (so sánh trong DB không đổi); (d) Tồn kho: "Đang giữ" đổi tên **"Chờ xuất giao"** (đã lên phiếu giao, chưa lấy lên xe), thêm **"Đã hứa cho đơn"** (đơn đã xác nhận lấy từ kho, chưa lập phiếu giao); **Có thể bán = Tồn − Chờ xuất giao − Đã hứa** (cùng công thức tự phân nguồn); (e) **Chuyển kho** kiểu KiotViet: một phiếu nhiều dòng, đơn vị quen dùng, "Xuất kho ngay", một chạm **Xuất kho / Nhận đủ**, mã xanh; (f) Kiểm kho chấp nhận giờ chốt lệch đồng hồ máy tới 5 phút; (g) **Tự chia việc** dùng mọi thợ đang hoạt động có quyền nhận việc (vai trò hoặc quyền bổ sung) với mọi xe có sức chở — không cần tài xế mặc định (ưu tiên tài xế mặc định khi rảnh cùng lúc); nhân viên quản lý vai trò không bị gửi đi giao; xe có sức chở luôn có ghi chú sức chở mặc định "Sức chở khai báo trên xe"; (h) Quy đổi chuẩn dùng chung kg / yến / tạ / tấn và lít / khối để tính sức chở; ô chọn xe hiện sức chở và **Rảnh / Đang giao PG-… đến HH:MM**; (i) Phiếu giao thiếu: xác minh ở văn phòng trả phần còn lại về kho như luồng thợ; số lượng hiển thị theo đơn vị bán; phiếu xong rời bảng điều phối; phiếu đã từ chối hủy được; (j) **GPS**: bật chia sẻ vị trí khi thợ mở trang việc, ~15 giây/lần (trình duyệt không gửi khi tắt màn hình); trang Lộ trình có bản đồ **OpenStreetMap** tự làm mới 15 giây và vệt đường chuyến đã chọn; (k) Cổng khách: chỉ **Chủ tài khoản** đặt / hủy đơn; Kế toán chỉ xem đơn, công nợ, thanh toán; (l) **Thu tiền** tự trừ khoản nợ cũ nhất trước (sửa được), phần dư phải chọn rõ "tiền ứng trước", lưu xong đóng popup và cập nhật; (m) Ghi chi phí: bỏ ô "Đơn bán liên quan", gợi ý loại chi (lương thưởng, đồ dùng công ty, marketing…), "Tính vào lợi nhuận" để trong "Thêm"; (n) **Thu nhập**: quy tắc Theo chuyến / Theo việc tự áp dụng khi việc được xác minh, không còn bước phê duyệt (người duyệt ghi là người tạo quy tắc; quy tắc riêng của thợ trước, rồi quy tắc chung, phiên bản mới nhất); nút **"Tính lương tháng"** tạo khoản lương đã duyệt + phải trả cho người có quy tắc Lương tháng, mỗi tháng một lần; phê duyệt tự động chỉ còn cho hoa hồng; (o) **Báo cáo** thành trung tâm kiểu KiotViet: Cuối ngày, Bán hàng (thời gian / khách / nhân viên), Hàng bán ra, Xuất nhập tồn, Công nợ & tuổi nợ, NCC, Giao hàng, Lãi lỗ — kỳ chọn nhanh, số liệu chính, biểu đồ, bảng, CSV; báo cáo tài chính chi tiết cũ giữ nguyên.
> Quyết định Owner 29/10/2026 (đợt `FB11` + `FB12`): **D34** (FB11) "NCC đã giao" tự xác minh phiếu NCC giao thẳng và ghi nhận vào đơn mua (công nợ NCC, chi phí trực tiếp, đóng đơn khi đủ); đơn bán / phiếu giao / đơn mua xem được ảnh bằng chứng; (a) **Chấm công** kiểu KiotViet: ca làm việc, xếp lịch theo ngày trong tuần, **thợ tự bấm Vào ca / Ra ca** trên cổng nhân sự (ghi vị trí nếu cho phép, không bắt buộc), **văn phòng duyệt**: xem bảng chấm công người × ngày, chấm hộ / sửa công / nghỉ có phép / không phép / vắng, rồi **chốt kỳ** (khóa ngày công, mở lại phải ghi lý do). Mặc định: 26 ngày công chuẩn / tháng, cho phép muộn 10 phút, vào sớm tối đa 60 phút; (b) **Bảng lương đầy đủ kiểu KiotViet**: thiết lập lương từng người (theo ngày công chuẩn / theo ca / theo giờ / cố định; làm thêm 150% ngày thường · 200% ngày nghỉ tuần · 300% ngày lễ), **thu nhập khác tự đặt quy tắc** (phụ cấp theo kỳ / theo ngày công, thưởng % doanh thu theo bậc, giảm trừ mỗi lần / mỗi phút đi muộn, mỗi ngày nghỉ không phép), ngày lễ; bảng lương theo kỳ **Tạm tính → Chốt** (cần chốt chấm công đủ các ngày; cộng / trừ tay giữ khi tính lại); chốt ghi mỗi phiếu lương thành khoản phải trả nhân viên, chi trả ở Thu nhập; tiền chuyến / việc / hoa hồng đã có phải trả riêng, phiếu lương chỉ hiển thị, không trả hai lần; nút "Tính lương tháng" thay bằng Bảng lương; thợ xem phiếu lương đã chốt ở cổng nhân sự; (c) **Tài chính** giữ nghiệp vụ, nâng giao diện Sổ quỹ: tab theo quỹ (Tổng quỹ / Tiền mặt / từng ngân hàng), chọn nhanh kỳ, xuất file; (d) **Trợ lý AI** (Claude Sonnet, khóa API của chủ cửa hàng, ngân sách theo tháng — hết thì nạp thêm, hệ thống không đặt giới hạn riêng mà báo "hết hạn mức"): hỏi đáp theo từng mảng, **chỉ đọc theo quyền của người hỏi**; việc ghi sổ chỉ thành **đề xuất chờ duyệt** (người có `ai.manage` đánh dấu đã làm / bỏ qua); mỗi lượt hỏi ghi số token, trang AI hiện chi phí ước tính tháng; quyền mới `ai.use`, `ai.manage` (vai trò quản lý vai trò có sẵn cả hai); (e) **Xóa nhân viên**: chưa phát sinh chứng từ thì xóa hẳn (cả tài khoản đăng nhập), đã phát sinh thì chuyển **Ngừng làm việc** (khóa đăng nhập, thu hồi quyền chi nhánh, giữ tên trên chứng từ cũ), có nút "Dùng lại".

> Quyết định Owner 29/10/2026 (đợt `FB13`): **D35** — **chuyển hẳn quy tắc thu nhập sang Bảng lương**. Tiền chuyến (mỗi phiếu giao của người đó được xác minh trong kỳ), tiền việc (mỗi việc dịch vụ được xác minh trong kỳ) và hoa hồng (% doanh thu theo bậc, một bậc = % cố định) là các khoản **thu nhập khác** của Bảng lương, tính theo ngày xác minh / ngày ghi doanh thu trong kỳ và trả cùng phiếu lương; việc xác minh và tiền khách trả **không còn tự ghi khoản thu nhập** theo quy tắc cũ (bỏ cả "Hoa hồng tự động"); khoản đã ghi trước đây giữ nguyên, vẫn chi trả được, và việc / đơn đã có khoản thu nhập cũ không được tính lại trong bảng lương; đảo hoa hồng cũ khi khách hoàn tiền vẫn chạy như trước. Người chỉ trả theo chuyến / việc: thiết lập lương Cố định, mức 0. Bảng lương đã chốt có nút **Chi trả** trên từng phiếu lương (ghi Sổ quỹ). Mục menu "Thu nhập" bỏ khỏi menu; trang "Thu nhập đã ghi" (mở từ Bảng lương) chỉ còn lịch sử khoản đã ghi, đối chiếu hoa hồng cũ và chi trả phần còn nợ — không còn tạo quy tắc, ghi căn cứ tay hay tính thu nhập từ việc đã xác minh.

> Quyết định Owner 30/10/2026 (đợt `FB14`): **D36** — (a) **Trợ lý AI thành một chatbot cho toàn hệ thống**: bỏ chia theo mảng; trợ lý tự chọn nguồn dữ liệu cần đọc trong các nguồn mà **người hỏi có quyền xem màn hình tương ứng** (vẫn đọc bằng phiên của người hỏi, RLS quyết định), việc ghi sổ vẫn chỉ thành đề xuất chờ duyệt; công cụ của trợ lý là một danh mục mở rộng được. Trợ lý có ở **hai chỗ dùng chung một cuộc trò chuyện**: liên hệ "Trợ lý AI" ghim đầu Tin nhắn và **bong bóng nổi** góc phải mọi trang quản trị (nút "Trợ lý AI" trên thanh trên cùng mở bong bóng). Cuộc trò chuyện lưu theo từng người (chỉ người đó xem), "Cuộc trò chuyện mới" lưu trữ phần cũ, không xóa. Chỉ nhân viên nội bộ có quyền `ai.use` dùng trợ lý. (b) **Tin nhắn kiểu Messenger, chỉ chat 1-1**: danh bạ bên phải như Facebook (tìm theo tên, tin cuối, giờ, số chưa đọc), khung chat bên trái dạng bong bóng (tin của mình bên phải), tự cập nhật thời gian thực, mở hội thoại là đã đọc; mỗi cặp người một hội thoại. **Danh bạ theo vai trò**: nhân viên nội bộ thấy mọi đồng nghiệp đang làm của chi nhánh; **chủ doanh nghiệp** (quyền `roles.manage`) thấy thêm tài khoản cổng của khách hàng; **khách hàng chỉ thấy chủ doanh nghiệp và nhân viên phụ trách mình** (nhân viên kinh doanh của khách). Hội thoại có tiêu đề cũ vẫn xem được ở mục "Hội thoại khác"; bỏ form "Hội thoại mới" có tiêu đề. **Như Facebook** (Owner 30/10): trên màn hình rộng, **danh bạ "Người liên hệ" luôn nằm bên phải mọi trang** (quản trị, cổng nhân sự, cổng khách), **ô tìm người nằm dưới danh bạ**; bấm một người mở **cửa sổ chat nhỏ ở góc dưới** (mở được nhiều cuộc chat: tối đa 3 cửa sổ cùng lúc, các cuộc khác và cửa sổ thu nhỏ thành bong bóng ảnh đại diện ở góc dưới; thu nhỏ / đóng được); danh bạ **thu gọn / mở** được (thu gọn còn dải ảnh đại diện, nhớ theo máy) mà không rời trang đang làm; "Trợ lý AI" là một dòng trong danh bạ này (bong bóng AI chỉ còn trên màn hình hẹp); điện thoại dùng trang Tin nhắn.

> Quyết định Owner 30/10/2026 (đợt `FB15`): **D37** — (a) **Đơn bán hàng loạt từ file Excel mẫu**: trang Đơn bán có nút "Nhập từ Excel" (`/admin/orders/import`, cần `orders.create`); "Tải file mẫu" cho file .xlsx gồm sheet **Đơn hàng** (mỗi dòng một dòng hàng: Nhóm đơn, Mã khách hàng, Mã công trình, Ngày giao, Mã hàng, Đơn vị, Số lượng, Đơn giá, Ghi chú đơn; các dòng cùng "Nhóm đơn" gộp thành một đơn), sheet **Hướng dẫn** và hai sheet tra mã **Khách hàng** (kèm công trình) và **Hàng hóa** (kèm đơn vị bán) của chi nhánh. **Nhận diện khách / hàng** (Owner 30/10): ô mã khách và mã hàng trong file mẫu có **danh sách chọn**, cột "Tên khách" / "Tên hàng" **tự hiện** cạnh mã để kiểm tra; khi tải lên, hệ thống nhận theo **mã, tên (không cần dấu, không phân biệt hoa thường, bỏ khoảng trắng / gạch) hoặc số điện thoại khách** (so 9 số cuối), công trình theo mã hoặc tên, đơn vị theo ký hiệu / mã / tên; chỉ nhận khi khớp **đúng một** bản ghi, khớp nhiều thì báo "Có thể là: …" để ghi rõ mã; dòng nhận theo tên / SĐT được ghi chú trong bảng xem trước; lỗi giá / quy đổi chỉ đúng số dòng Excel. **Sửa ngay trên bảng xem trước** (Owner 30/10): khách, công trình, hàng hoặc đơn vị không nhận ra (hoặc khớp nhiều) hiện **ô chọn lại** (gợi ý "Có thể là…" lên đầu, gõ để tìm cả danh mục; đơn vị chỉ gồm đơn vị hàng đó bán được); **một lựa chọn áp dụng cho mọi dòng gõ giống nhau** trong file, đơn được tính lại giá ngay, không phải sửa file tải lại. Khách chưa có: ô chọn khách có **"+ Tạo khách mới"** — đúng popup "Thêm khách hàng" của màn đơn bán (điền sẵn tên hoặc SĐT từ file; cần quyền quản lý khách), tạo xong mở tiếp "Thêm công trình" vì đơn cần công trình. Tạo khách ở đây là **hồ sơ khách hàng** để bán; **tài khoản đăng nhập cổng khách** không tạo tại đây (mời sau ở "Tài khoản khách"). Lựa chọn chỉ dùng cho lần nhập này (không ghi nhớ cho lần sau). Có thể tạo trước các đơn đã sẵn sàng, sửa tiếp đơn còn lỗi rồi tạo thêm. Tải file lên → **xem trước** từng đơn (khách, công trình, ngày giao, dòng hàng, giá theo bảng giá, tổng tiền, lỗi từng dòng) → "Tạo N đơn nháp" tạo các đơn hợp lệ ở trạng thái **nháp** bằng đúng lệnh tạo đơn của màn đơn bán (giá theo bảng giá; đơn giá riêng cần quyền quản lý giá); đơn lỗi không tạo, bấm lại không tạo trùng. Người có quyền xác nhận đơn được chọn **"Xác nhận luôn"**: mỗi đơn được xác nhận **đúng như bấm Xác nhận ở màn đơn bán** — kiểm hạn mức công nợ, rồi tự phân nguồn (D19): **giữ hàng trong kho trước** ("Đã hứa cho đơn", trừ vào "Có thể bán"), phần thiếu **tự tạo đơn mua nháp nhà cung cấp giao thẳng**; tồn kho thực trừ khi hàng được lấy lên xe; phiếu giao kho vẫn lập ở đơn / Điều phối như thường. Đơn vượt hạn mức giữ ở nháp kèm lý do; kết quả từng đơn ghi rõ lấy từ kho bao nhiêu dòng, đơn mua nào, còn thiếu gì. Tối đa 100 đơn, 50 dòng mỗi đơn, 2.000 dòng mỗi file. (b) **Tác nhân AI soạn sẵn, người bấm Xác nhận**: trợ lý AI (chatbot D36) được **soạn mọi thao tác** mà người đang trò chuyện có quyền làm trong 4 mảng — **Bán hàng** (tạo khách hàng + công trình đầu tiên, tạo đơn bán (tùy chọn xác nhận luôn), xác nhận đơn bán, lập phiếu giao phần còn lại), **Mua hàng & kho** (tạo đơn mua nhập kho, nhận đủ hàng đơn mua, chuyển kho), **Tài chính** (thu tiền khách — trừ nợ cũ nhất trước, phần dư ghi trả trước; ghi chi phí đã trả từ quỹ), **Nhân sự** (chấm công hộ một ngày, cộng / trừ tay trên phiếu lương tạm tính gần nhất) và nhắn tin cho người trong danh bạ. Trợ lý **không tự ghi sổ**: mỗi thao tác hiện thành **thẻ** trong khung chat (tiêu đề, khách / hàng / số lượng / giá theo bảng giá / tổng tiền…) với nút **Xác nhận** và **Bỏ qua**; chỉ khi người dùng bấm Xác nhận hệ thống mới chạy **đúng lệnh ghi sổ của màn hình tương ứng, bằng phiên và quyền của chính người đó** (database kiểm quyền lại), bấm nhiều lần chỉ ghi một lần. Trợ lý không đặt giá (giá theo bảng giá), hỏi lại khi thiếu thông tin hoặc tên khớp nhiều bản ghi; việc ngoài danh mục hoặc người dùng không có quyền vẫn thành đề xuất chờ duyệt (D34). Thẻ chờ xác nhận là riêng của từng người, tối đa 50 thẻ chờ.

> Quyết định Owner 30/10/2026 (đợt `FB16`): **D38** — **Người bán của đơn (NV bán hàng) để tính hoa hồng.** Mỗi đơn bán thuộc **một** NV bán (`sales_orders.sales_owner_employee_id`); khoản "Doanh số theo bậc" của Bảng lương tính theo trường này (doanh thu ghi nhận khi giao hàng được xác minh, như D35). **Nhân viên tự tạo đơn** (màn đơn bán, nhập Excel, trợ lý AI) thì đơn **luôn là của chính họ**, không có ô chọn; **nhân viên không được tạo hộ và không được đổi người bán** (chống giành đơn). **Chủ doanh nghiệp** (quyền `roles.manage`) khi tạo đơn có ô **"NV bán hàng"** (mặc định "Theo NV phụ trách khách / công trình": NV phụ trách công trình, nếu không có thì NV phụ trách khách, nếu không có thì chính chủ), cột "NV bán" trong file Excel và tham số của trợ lý AI; chủ **đổi được người bán sau khi tạo** ở chi tiết đơn — database kiểm quyền (`set_sales_order_seller`), chỉ nhận nhân viên đang bán hàng của chi nhánh, ghi nhật ký (người đổi, từ ai sang ai) và **khóa đổi khi doanh thu của đơn đã nằm trong bảng lương đã chốt**. Đơn khách tự đặt ở cổng khách vẫn thuộc NV phụ trách công trình. Giao diện thay đổi tối thiểu: danh sách đơn hiện "NV: …" dưới mã đơn và bộ lọc "NV bán hàng" (Tất cả / Đơn của tôi / từng người); chi tiết đơn có dòng "NV bán hàng" (+ "Đổi" cho chủ). Giữ nguyên: mọi nhân viên có quyền xem đơn vẫn xem mọi đơn của chi nhánh; không chia hoa hồng một đơn cho nhiều người; không điền bù người bán cho đơn cũ.

> Quyết định Owner 30/10/2026 (đợt `FB18`): **D39** — (a) **Số tài khoản chuyển khoản cho khách lấy từ Sổ quỹ**: quỹ loại **Ngân hàng** có thêm Ngân hàng, Số tài khoản, Chủ tài khoản và ô **"Hiện cho khách"** (người có quyền `finance.account.manage` sửa ở Sổ quỹ → "Sửa thông tin chuyển khoản"); mỗi chi nhánh hiện cho khách **tối đa một** tài khoản, chọn tài khoản khác thì tài khoản cũ tự bỏ chọn; tài khoản hiện cho khách phải đủ ba thông tin. Cổng khách → **Công nợ** hiện khung "Chuyển khoản cho cửa hàng" (ngân hàng, số TK, chủ TK, nội dung "{mã khách} thanh toan", nút Sao chép) chỉ cho **Chủ tài khoản / Kế toán** của khách (database kiểm, `portal_payment_account`); chưa chọn tài khoản nào thì không hiện khung. Không đổi cách ghi nhận tiền: tiền khách chuyển vẫn do cửa hàng ghi thu ở Sổ quỹ. (b) **Cổng thợ & cổng khách theo concept đã duyệt**: thợ — menu dưới Hôm nay / Nhận việc / Thu nhập / Tôi (Chấm công, Vị trí, Tin nhắn vào "Tôi"), trang Hôm nay có ca làm (Vào/Ra ca), việc đang làm với các bước Nhận việc → Lấy hàng → Đang giao → Đã giao và nút Gọi / Chỉ đường / Mở việc, việc tiếp theo theo giờ; khách — menu dưới Trang chủ / Đơn hàng / **Đặt hàng** (nút nổi) / Công nợ / Tôi, trang chủ có đơn đang giao kèm thanh tiến độ, **Đặt lại nhanh** (điền sẵn hàng, đơn vị, công trình của đơn cũ theo bảng giá hiện tại; hàng không còn bán được báo riêng), công nợ và quá hạn. Không thêm trạng thái hay quyền mới. (c) **Định tuyến**: khi chưa cấu hình `HX_OSRM_BASE_URL` thì dùng máy chủ OSRM công cộng (`router.project-osrm.org`); đặt `off` để tắt. Tọa độ công trình **giữ nguyên D27(f)** cho tới khi Owner quyết định khác.

> Quyết định Owner 30/10/2026 (đợt `FB18`): **D40** — **Vị trí thợ theo ca làm, xem trên bản đồ Điều phối.** Owner: "chả cần tọa độ công trình… tôi muốn bản đồ hoạt động để xem vị trí thợ". Từ lúc thợ **Vào ca tới Ra ca**, khi cổng nhân sự đang mở trên điện thoại, máy **tự gửi vị trí** khoảng 15 giây một lần (trình duyệt hỏi quyền vị trí một lần); ngoài ca database từ chối mọi điểm. Không cần bấm "Bật chia sẻ vị trí" trong từng phiếu giao nữa (bỏ nút ở việc và trang Vị trí; trang Vị trí chỉ hiện trạng thái). Trang **Điều phối** (và Lộ trình) có bản đồ OpenStreetMap "Vị trí thợ trong ca": chấm mỗi người đang trong ca (xám khi quá thời gian mất tín hiệu của cài đặt lộ trình), kèm chuyến đang giao nếu có, tự làm mới 15 giây, bấm một người xem đường đi trong ca; xem cần quyền `delivery.read` cùng chi nhánh. Không hiện vị trí lúc Vào ca / Ra ca trên bản đồ. Vị trí chỉ là telemetry (SPEC-GPS-001), không đổi trạng thái giao hàng, chấm công hay lương. Thay phần "chỉ trong lần giao active" của SPEC-DATA-004 cho việc xem vị trí thợ; trình duyệt vẫn chỉ gửi khi trang đang mở (tắt màn hình là tạm dừng). Tọa độ công trình không làm (giữ D27f).

> Quyết định Owner 30/10/2026: **D41** — **Tạm ngừng module Hóa đơn** ("Module này tạm ngừng hoạt động tới khi chúng ta hoàn tất nghiên cứu về luật mới về kê khai thuế, hóa đơn điện tử"). Mục menu Tài chính đổi tên **"Hóa đơn điện tử (tạm ngừng)"**; mọi màn hình bên dưới (Hóa đơn bán ra, Chứng từ mua vào, Đối chiếu chứng từ NCC) chỉ hiện thông báo tạm ngừng; các lệnh lập hồ sơ hóa đơn / ghi, rà soát chứng từ NCC bị từ chối. Dữ liệu, RPC, quyền giữ nguyên (cờ `E_INVOICES_ENABLED`), mở lại khi Owner quyết định. Bán hàng, công nợ, thu chi, Sổ quỹ, in phiếu thu / chi không đổi.

> Quyết định Owner 30/10/2026: **D42** — **Khách tự thanh toán công nợ bằng QR, ngân hàng xác nhận qua SePay, tự ghi Sổ quỹ.** Owner: "Khách hàng vào cổng công nợ xem công nợ, có nút thanh toán, bấm vào đó sẽ có cửa sổ mới với QR khớp tiền, nội dung theo mã hàng + mã KH, tự xác nhận thanh toán đơn đó, ghi sổ quỹ"; chọn: nội dung **mã đơn + mã khách**; chuyển **thiếu** → trừ phần đã trả, **dư** → trừ nợ cũ khác, hết nợ thành **tiền ứng trước**; có nút **"Thanh toán tất cả"**; thông báo Telegram Owner tự cài trong SePay. Quy tắc: (a) quỹ **Ngân hàng** ở Sổ quỹ có công tắc **"Tự ghi tiền về (SePay)"** — người bật cần `finance.account.manage` + `finance.payment.post` và là người đứng tên mọi phiếu thu tự động (người này nghỉ / mất quyền → tiền chờ kế toán); tùy chọn tiền tố nội dung (SEVQR, TKP…) theo yêu cầu ngân hàng. (b) Cổng khách → Công nợ (chỉ Chủ tài khoản / Kế toán của khách, như D39) chỉ hiện nút khi quỹ "Hiện cho khách" đã bật tự ghi; mỗi lần bấm, số tiền QR = **số còn nợ tính ngay lúc đó** của đơn (tổng các khoản phải thu của đơn) hoặc tổng nợ; nội dung `SO2026000101 KH01` (mã đơn / mã dịch vụ viết liền + mã khách viết liền), "Thanh toán tất cả" là `TT KH01`; ảnh VietQR của SePay (`vietqr.app`); cửa sổ tự báo "Đã nhận thanh toán" khi phiếu thu xuất hiện. (c) SePay gửi webhook tới `/api/payments/sepay`; **cơ sở dữ liệu kiểm chữ ký HMAC-SHA256** (`X-SePay-Signature` = `sha256=` HMAC(`{X-SePay-Timestamp}.{body}`), lệch quá 5 phút bị từ chối) bằng khóa trong **Supabase Vault** tên `hx_sepay_webhook_secret`; webhook không có người đăng nhập nên route dùng `SUPABASE_SECRET_KEY` (Owner duyệt trong kế hoạch D42, **chỉ** route này, chỉ gọi đúng RPC `ingest_sepay_webhook` mà chỉ `service_role` được chạy). (d) Mỗi mã giao dịch SePay ghi **đúng một lần** (`bank_transactions` UNIQUE); gửi lại / replay chỉ trả kết quả cũ. Tiền vào có mã đơn → trả khoản của đơn trước, rồi nợ cũ nhất, còn dư = ứng trước; chỉ có mã khách → nợ cũ nhất trước; phiếu thu `BANK_TRANSFER` vào đúng quỹ, **tự đối soát** theo mã giao dịch; thông báo trong ERP cho người có `finance.ar.read`. (e) Tiền ra, tài khoản không bật, số tiền 0 → lưu, không ghi sổ. Không nhận ra khách (không mã, mã đơn và mã khách lệch nhau, mã khách trùng, khách ngừng) → **"Giao dịch ngân hàng chờ xử lý"** ở Sổ quỹ: kế toán (`finance.payment.post`) chọn khách để ghi (nợ cũ nhất trước) hoặc **Bỏ qua, không ghi sổ**. Báo chuyển khoản do khách tự khai (D8) vẫn tắt.

> Quyết định Owner 01/11/2026: **D43** — **Bán hàng không xem Sổ quỹ và Báo cáo; Kế toán không xem Giao hàng, Mua hàng và Báo cáo.** Owner: "Hiện tại sale đọc được sổ quỹ, báo cáo. Kế toán đọc được giao hàng, mua hàng, báo cáo" → chọn "Ẩn hết". Quy tắc: (a) **Sổ quỹ** (menu, trang, nút "Mở sổ tiền" ở Tổng quan) chỉ cho người có `finance.payment.post` hoặc `finance.profit.read`; Bán hàng vẫn xem **Công nợ** (`finance.ar.read`) và vẫn chọn quỹ khi ghi "Khách trả trước". (b) **Báo cáo** chỉ hiện cho người có `dashboard.read`, đúng với điều kiện của trang. (c) Vai trò hệ thống **Kế toán** (`builtin_accountant`) bỏ `delivery.read`, `purchasing.read`, `purchasing.price.read` (migration `20261101090000`); vẫn giữ `suppliers.read` để Công nợ phải trả / Sổ quỹ / Chi phí hiện tên NCC. Menu **Nhà cung cấp** (nhóm Mua hàng) hiện cho người có `purchasing.read` (hoặc `suppliers.manage` → trang quản lý NCC). Vai trò tự tạo và quyền bổ sung riêng không đổi.

> Quyết định Owner 01/11/2026: **D44** — **Thanh toán nhiều khoản nợ bằng một QR ("Phiếu yêu cầu thanh toán"), mở rộng D42.** Owner: "khách hàng chọn nhiều đơn → một QR một mã; sổ quỹ ghi một phiếu thu phân bổ cho từng đơn"; yêu cầu kế hoạch chi tiết "vì nếu không sẽ nhầm về sổ sách" (`docs/handoff/ke-hoach-qr-nhieu-don.md`), chọn: trả **dư** như D42; chuyển **lần 2** cho yêu cầu đã trả đủ → **chờ kế toán**; trả **thiếu** → **hạn sớm nhất trước**; **nhân viên tạo QR thay khách làm luôn**. Quy tắc: (a) Cổng khách → Công nợ (Chủ tài khoản / Kế toán của khách, như D39): mỗi khoản có ô chọn ("Chọn tất cả", "Chọn các khoản quá hạn"), thanh tổng "Đã chọn N khoản · tiền" và nút **"Thanh toán N khoản đã chọn"**; nút "Thanh toán" từng khoản và "Thanh toán tất cả" của D42 giữ nguyên. Hồ sơ khách → **Công nợ & thanh toán** → **"Thu nợ bằng QR"** cho nhân viên có `finance.ar.read` (cùng chi nhánh): chọn khoản → **"Tạo QR thu nợ"** → QR + **"Sao chép tin nhắn gửi khách"** (các khoản, ngân hàng, nội dung, link ảnh QR); danh sách 10 yêu cầu gần nhất, **"Hủy"** khi còn chờ. Chỉ dùng được khi quỹ ngân hàng bật "Hiện cho khách" và "Tự ghi tiền về (SePay)". (b) `create_payment_request` (database tự tính số còn nợ lúc tạo, không tin số từ trình duyệt; tối đa 50 khoản; idempotent theo `operation_id`) lưu **phiếu yêu cầu** `payment_requests` + từng **khoản phải thu** `payment_request_lines` với số nợ lúc tạo; **mã `YC` + 5 ký tự** không dùng 0/O/1/I/L, duy nhất, không dùng lại; nội dung chuyển khoản `[tiền tố] TT <mã khách> <mã YC>` (≤ 25 ký tự). Trạng thái **Chờ thanh toán / Đã trả một phần / Đã thanh toán / Đã hủy**; QR chỉ hiện 7 ngày nhưng mã **được nhận ra mãi**; yêu cầu đã hủy vẫn được nhận ra (giữ trạng thái Đã hủy, ghi số đã nhận); không hủy được yêu cầu đã thanh toán. (c) SePay báo tiền về: tìm mã YC như một từ riêng, hoặc trong chuỗi liền khi ngân hàng bỏ dấu cách **kèm mã khách của yêu cầu**; mã YC ưu tiên hơn mã đơn và mã khách. **Một phiếu thu** `BANK_TRANSFER` cho cả số tiền: trả **các khoản của yêu cầu trước, hạn sớm nhất trước, mỗi khoản tối đa số còn nợ lúc tiền về**, rồi nợ cũ nhất khác, còn dư = **ứng trước** (như D42); tham chiếu phiếu thu ghi `· <mã YC>`; giao dịch ngân hàng lưu `payment_request_id`. (d) **Chờ kế toán** ("Giao dịch ngân hàng chờ xử lý"): mã YC của khách này nhưng nội dung có mã khách hoặc mã đơn của khách khác (`customer_mismatch`); yêu cầu **đã trả đủ** hoặc các khoản của nó **đã hết nợ** (`request_already_paid`, thông báo "Khách chuyển lại cho yêu cầu đã trả", để kế toán gọi khách trước khi ghi hoặc bỏ qua). Kế toán xử lý như D42 (chọn khách/đơn, hoặc Bỏ qua). Mã YC không tồn tại → bỏ qua mã, xử lý như D42.

> Quyết định Owner 01/11/2026: **D45** — **Trả tiền mặt cho nhiều khoản đã chọn, kế toán xác nhận bằng tay** (mở rộng D44). Owner: "khách có thể chọn nhiều đơn rồi tạo mã thanh toán… giờ áp dụng cho tiền mặt", chọn: **kế toán thu tại cửa hàng** (tài xế/NV thu ngoài công trình chưa làm); khách trả thiếu/làm tròn → **phần lẻ vẫn là nợ** (không xóa nợ làm tròn); **luồng kế toán xác nhận bằng tay**. Quy tắc: (a) Cổng khách → Công nợ: sau khi chọn khoản có hai nút **"Chuyển khoản N khoản"** (khi QR bật, D44) và **"Trả tiền mặt tại cửa hàng"** → phiếu yêu cầu `method = CASH` (mã YC, nội dung `TT <mã khách> <mã YC>`, không cần SePay) và màn hình "Vui lòng mang <số tiền> và mã <YC…> tới cửa hàng". **Không ghi sổ gì** cho tới khi kế toán xác nhận. Danh sách khoản nợ trên cổng khách hiện cả khi chưa bật SePay (`portal_debt_payment_options` trả `qr_enabled`); nút QR từng khoản / "Thanh toán tất cả" chỉ hiện khi QR bật. (b) Nhân viên: hồ sơ khách → Công nợ & thanh toán → **"Thu nợ"**: chọn khoản → **"Thu tiền mặt"** (cần `finance.payment.post`) tạo yêu cầu CASH rồi mở ngay **"Xác nhận đã thu"**; danh sách yêu cầu có cột Cách trả và nút "Xác nhận đã thu" cho yêu cầu tiền mặt đang chờ. **Sổ quỹ → "Chờ thu tiền mặt"**: yêu cầu CASH đang chờ (ẩn sau 7 ngày) kèm "Xác nhận đã thu". (c) `confirm_cash_payment_request(yêu cầu, số tiền thực nhận, quỹ, op)`: chỉ `finance.payment.post` cùng chi nhánh; quỹ phải là **quỹ tiền mặt** đang dùng; không xác nhận yêu cầu **đã hủy** hoặc **đã thanh toán**; xác nhận được cả yêu cầu QR (khách đổi ý trả tiền mặt). Ghi **một phiếu thu CASH** qua `post_payment` (cùng kiểm tra, idempotent theo `op`), tham chiếu `Tiền mặt · <mã YC>`, người ghi = người xác nhận: khoản của yêu cầu trước (hạn sớm nhất trước, tối đa số còn nợ lúc thu) → nợ cũ nhất khác → ứng trước; thu thiếu thì phần còn lại vẫn nợ. (d) Số đã nhận và trạng thái yêu cầu tính lại từ các phiếu thu của nó (chuyển khoản + tiền mặt, trừ phiếu đã đảo): **đảo phiếu thu** → yêu cầu quay lại Chờ thanh toán / Đã trả một phần. Sau khi đã thu đủ bằng tiền mặt, khách chuyển khoản bằng mã đó → "chờ kế toán" (`request_already_paid`, D44).
> Quyết định Owner 02/11/2026: **D46** — **Tách phiếu giao theo dòng hàng cho nhiều người/xe** (phương án A). Owner: "đôi khi 5 dòng được chia cho 3 người", "có thể chọn số lượng phiếu giao sẽ tách", chọn: tách khi **chưa lấy hàng lên xe**; chia **nguyên dòng và chia số lượng** một dòng; **chọn người/xe/giờ ngay trong hộp tách**. Quy tắc: (a) Trang phiếu giao (và dòng mở rộng ở Danh sách phiếu giao) → **"Tách phiếu giao"** cho phiếu `PLANNED`, hoặc `ASSIGNED` mà việc của thợ chưa bắt đầu; cần `delivery.assign` + `delivery.create`. Không tách khi đã bàn giao/lấy hàng, đã có kết quả hoặc xác minh. (b) Chọn **2–5 phiếu**; bảng mỗi dòng hàng × mỗi phiếu: nhập số lượng (đơn vị gốc, tối đa 6 chữ số lẻ, không làm tròn) cho Phiếu 2 trở đi, **Phiếu 1 tự giữ phần còn lại**; tổng mỗi dòng phải đúng bằng lượng kế hoạch, mỗi phiếu ít nhất một dòng. (c) Dòng phiếu giao là chỉ-thêm (R6) nên **phiếu gốc chuyển "Đã hủy"** (giữ lịch sử, ghi "Phiếu đã hủy để tách thành …") và mỗi phần là **phiếu mới mã mới** ghi "Tách từ DL-…" (`deliveries.split_from_delivery_id`), cùng khách, địa chỉ, người nhận; giữ chỗ tồn của phiếu gốc được trả rồi giữ lại đúng số lượng trên phiếu mới; phân công, việc thợ và GPS của phiếu gốc bị gỡ, **thợ cũ nhận thông báo**; thợ đã từ chối phiếu gốc không được gợi ý lại cho các phiếu mới. (d) Mỗi phiếu mới có thể chọn **người giao + xe + giờ** (kiểm tra như phân giao tay: sức chở, trùng lịch…); để trống → đi theo chế độ tự điều phối của chi nhánh như phiếu mới tạo. Một phiếu không phân được → **cả lệnh bị từ chối**, không đổi gì. Tất cả trong **một transaction** `split_delivery` (idempotent theo `operation_id`). (e) Đơn bán, hạn mức, công nợ, doanh thu, QR/yêu cầu thanh toán không đổi: công nợ phát sinh theo từng phiếu khi xác minh. Phiếu NCC giao thẳng tách được nhưng phân đầu mối ngoài trên từng phiếu mới sau khi tách.
> Quyết định Owner 02/11/2026: **D47** — **Zalo OA giai đoạn 1: tin Zalo một chiều cho khách qua số điện thoại** (ZBS Template Message, trước là ZNS; mở rộng F5, chấp nhận phí theo tin). Owner chọn: gửi **4 sự kiện** — đơn được xác nhận, đã giao hàng (khi xác minh giao, không gửi khi giao thất bại), đã nhận tiền (mọi phiếu thu khách, chuyển khoản lẫn tiền mặt), **nhắc công nợ mỗi ngày 08:30** cho khách có khoản đến hạn/quá hạn; gửi tới **SĐT chính của khách**; **mặc định bật cho mọi khách**, tắt được ở hồ sơ khách (`customers.manage`) hoặc trên cổng khách (chủ/kế toán của khách); **làm code trước**, Owner chuẩn bị Zalo App/ZBS/mẫu tin sau. Quy tắc: (a) Zalo là kênh `ZALO` của hàng đợi `outbound_jobs` (F5): một tin mỗi chứng từ + sự kiện (dedupe), ghi khi giao dịch nghiệp vụ chốt (constraint trigger deferred), pg_net gửi, pg_cron thử lại; Zalo trả HTTP 200 kèm `error` → đọc nội dung: 0 đã gửi (lưu `msg_id`, hạn mức), −124 làm mới token rồi gửi lại, −118/−108 bỏ (số không dùng Zalo/sai), −131/−109/−1122/−133 bỏ + báo Owner (mẫu chưa duyệt/sai tham số), −115/−120 chờ + báo Owner (hết tiền ví/OA chưa có gói). (b) Kết nối OAuth v4 + PKCE ở **Cài đặt → Zalo OA** (`roles.manage`): App ID nhập trên trang, **Secret Key của Zalo App do Owner lưu trong Supabase Vault (`hx_zalo_app_secret`)**, token (`hx_zalo_access_token`, `hx_zalo_refresh_token`) do database giữ trong Vault, tự làm mới khi còn < 6 giờ (refresh token dùng 1 lần, khóa hàng, lưu cùng transaction); bị từ chối → "Cần kết nối lại" + thông báo Owner. App không bao giờ thấy token. (c) Chế độ gửi mặc định **thử nghiệm** (`mode=development`, Zalo chỉ gửi tới quản trị OA/App); Owner chuyển **Khách thật** khi mẫu đã duyệt; QA giữ thử nghiệm. (d) Mỗi sự kiện bật riêng khi đã nhập mã mẫu tin; tham số cố định: ORDER_CONFIRMED (order_code, order_date, total, site), DELIVERY_DONE (delivery_code, site, delivered_at, receiver), PAYMENT_RECEIVED (amount, customer, paid_at, balance), DEBT_REMINDER (customer, balance, due_date). Có nút **Gửi thử** và số liệu 24 giờ. (e) **Chưa làm ở giai đoạn 1:** webhook Zalo ("khách đã nhận tin", khách nhắn lại) vì cần lối vào không đăng nhập — quyết ở giai đoạn 2 (như webhook SePay D42).
> Quyết định Owner 02/11/2026: **D48** — **Cổng khách dùng một nhãn "Đã duyệt"** cho mọi đơn đã xác nhận chưa giao, dù khách tự đặt hay doanh nghiệp lập (trước: đơn doanh nghiệp lập hiện "Đã xác nhận"). Owner: "2 nhãn kia gộp nhé". Chỉ đổi chữ hiển thị trên cổng khách; trạng thái, quyền và màn nội bộ không đổi.
> Quyết định Owner 02/11/2026: **D49** — **Logo công ty trên màn đăng nhập.** Các màn đăng nhập / đăng ký / khôi phục mật khẩu (khung D30, UX-AUTH-002) hiện logo đã cài ở Cài đặt → Thông tin doanh nghiệp thay chữ "HX" (chưa cài thì giữ "HX"). Owner chọn "công khai riêng logo": `anon` chỉ được đọc 3 cột `logo_mime`, `logo_base64`, `logo_sha256` của `company_profile` (grant theo cột + policy select cho anon); tên, MST, địa chỉ, điện thoại, email, tài khoản ngân hàng vẫn chỉ người đã đăng nhập đọc; anon không ghi, không có quyền cả bảng. `/api/company/logo` phục vụ cả khi chưa đăng nhập. Cùng đợt: nền dải xanh màn đăng nhập là họa tiết gạch xếp so le (Owner chọn phương án A).
> Quyết định Owner 03/11/2026: **D50** — **Trợ lý AI: chọn mô hình, đính kèm tệp, khóa API trong Cài đặt.** (a) **Chọn mô hình ngay trong khung chat**, ai dùng trợ lý cũng chọn được: Claude Sonnet 5.5 (mặc định), Opus 5.5, Haiku 5.5; thiết bị nhớ lựa chọn; chi phí tháng ở trang Trợ lý AI tính theo giá niêm yết của mô hình từng lượt hỏi. Cạnh ô mô hình có ô **"Mức suy nghĩ"** (Owner 03/11): Thấp / Vừa (mặc định, như trước) / Cao / Rất cao / Tối đa — mức càng cao trả lời càng kỹ nhưng chậm và tốn token hơn; ai cũng chọn được, thiết bị nhớ; câu trả lời vượt giới hạn độ dài thì giữ phần đã viết và báo hỏi hẹp hơn hoặc giảm mức. (b) **Đính kèm tệp ngay trong khung chat**: ảnh (JPG, PNG, WEBP, GIF), PDF, Excel (.xlsx — máy chủ đổi thành bảng chữ), CSV, TXT; tối đa 5 tệp, tổng 3,5 MB mỗi câu hỏi; tệp chỉ gửi kèm câu hỏi đó, không lưu — lịch sử chỉ ghi "📎 tên tệp". (c) **Khóa API Claude nhập ở Cài đặt → Trợ lý AI** (người có `ai.manage`): nhập / thay / gỡ; hệ thống thử khóa với Claude trước khi lưu; khóa cất trong Supabase Vault (`hx_anthropic_api_key`), không bao giờ hiện lại (chỉ 4 ký tự cuối, người đổi, lúc đổi), mỗi lần đổi ghi nhật ký. Owner cho phép máy chủ đọc khóa này bằng `SUPABASE_SECRET_KEY` (chỉ `src/modules/ai/api-key.ts`, qua hàm `ai_api_key_for_server` chỉ service role gọi được); không phiên đăng nhập nào đọc được khóa. Chưa nhập khóa trong ứng dụng thì vẫn dùng `ANTHROPIC_API_KEY` của Vercel. (d) **Sổ tay nghiệp vụ cho trợ lý** (Owner 03/11: "dạy trợ lý AI biết về mọi nghiệp vụ của hệ thống", "hiểu được cách tạo đơn, cách tạo phiếu giao và gán phiếu giao…"): hướng dẫn của trợ lý kèm sổ tay mô tả mọi quy trình (bán hàng, giao hàng và điều phối, mua hàng, kho, danh mục và giá, tài chính, dịch vụ, nhân sự, cổng khách, cài đặt, báo cáo) — màn hình, nút bấm, quyền cần có, mỗi bước ghi gì vào sổ — và giá trị trạng thái của các nguồn dữ liệu kèm nhãn tiếng Việt (`src/modules/ai/handbook.ts`); trợ lý hướng dẫn theo bước và đề nghị soạn sẵn khi có công cụ. Thêm thao tác soạn sẵn **"Gán phiếu giao"** (quyền `delivery.assign`): người + xe + khung giờ, hoặc đơn vị vận chuyển ngoài; bấm Xác nhận chạy đúng lệnh "Gán nhanh" của Điều phối. Cùng đợt (sửa lỗi): bỏ chế độ `strict` ở các công cụ soạn thao tác D37 vì API từ chối khi người dùng có đủ quyền ("grammar quá lớn"); dữ liệu vẫn được kiểm bằng zod trước khi soạn.
> Quyết định Owner 03/11/2026: **D51** — **Báo khách qua Zalo do nhân viên bấm gửi (miễn phí), thay cho tin mẫu ZBS tốn phí.** Zalo không có cách miễn phí để OA nhắn một số điện thoại: gửi theo SĐT chỉ qua ZBS Template Message (tính phí mỗi tin, cần OA xác thực + gói trả phí); tin Tư vấn miễn phí chỉ trong 48 giờ sau khi khách nhắn OA và cần UID. Owner chọn: trên chứng từ có nút **"Gửi qua Zalo"** — hệ thống soạn sẵn nội dung theo mẫu của cửa hàng, trên điện thoại mở bảng chia sẻ (văn bản + PDF chứng từ), trên máy tính chép nội dung, tải PDF và mở Zalo tới số di động của khách (zalo.me); nhân viên dán và bấm gửi, ứng dụng không tự gửi, không ghi nhận đã gửi. Bốn chỗ: đơn bán **đã xác nhận** ("Gửi xác nhận đơn qua Zalo": dòng hàng, tổng tiền, trả trước, nơi giao, ngày giao dự kiến), phiếu giao **đã xác minh** ("Báo khách đã giao qua Zalo": nơi, giờ, người nhận, lượng khách nhận theo đơn vị bán; giao thiếu thì báo phần còn lại giao sau), hồ sơ khách → Công nợ & thanh toán: **"Nhắc nợ qua Zalo"** (tổng nợ, phần quá hạn, các khoản theo hạn sớm nhất, tối đa 10 dòng; tài khoản ngân hàng "Hiện cho khách" kèm nội dung "TT <mã khách>" để SePay tự trừ nợ) và **"Gửi Zalo"** trên từng phiếu thu đã ghi sổ (số tiền, ngày, công nợ hiện tại). Tin mẫu ZBS tự động của D47 vẫn giữ trong code nhưng không cần kết nối.
> Quyết định Owner 03/11/2026: **D52** — **Thiết kế lại mẫu giấy tờ in, kiểu hóa đơn bán hàng quen thuộc (Owner chọn "giống KiotViet").** Một khuôn in chung (`src/lib/pdf/print-document.ts`): đầu trang logo + tên cửa hàng (chữ đậm) + địa chỉ / điện thoại / MST; tên phiếu giữa trang kèm "Số" và ngày; khối thông tin khách ("Khách hàng: …"); bảng kẻ ô (STT, Tên hàng, ĐVT, SL, Đơn giá, Thành tiền); khối tổng tiền bên phải, mã QR chuyển khoản bên trái; chỗ ký "(Ký, ghi rõ họ tên)"; lời cảm ơn; chữ đen trên nền trắng để in một màu. Khổ giấy: **A4** cho đơn bán, phiếu giao, đơn đặt hàng NCC, bảng đối chiếu công nợ; **A5 ngang** cho phiếu thu / phiếu chi; thêm **bản in nhiệt K80** (80 mm, dài theo nội dung) cho đơn bán và phiếu thu/chi (nút "In K80" / "K80"). Giấy tờ bán hàng in thêm **nợ cũ và tổng nợ** (đơn bán: Tổng thanh toán, Khách đã trả, Còn phải trả, Nợ cũ = các khoản nợ khác của khách lúc in, Tổng nợ; chỉ in khi người in có quyền xem công nợ) và **mã QR VietQR** của tài khoản "Hiện cho khách" với nội dung chuyển khoản SePay tự khớp (`[tiền tố] SO… KH…` cho đơn, `[tiền tố] TT KH…` cho đối chiếu công nợ); đơn nháp không có QR. Phiếu thu/chi và đối chiếu công nợ ghi tên chứng từ thật ("Giao hàng DL-041 · Đơn SO-…", "Nợ đầu kỳ") thay mã kỹ thuật; phiếu giao để trống cột "Khách nhận" và "Ghi chú" cho khách ghi tay đến khi xác minh. Không in số tiền bằng chữ, giữ tiêu đề "ĐƠN BÁN HÀNG".
> Quyết định Owner 03/11/2026: **D53** — **Xe giao hàng không cần sức chở.** Gán xe (phân tay, "Gán nhanh", tự điều phối, lộ trình, tách phiếu D46) và lấy hàng lên xe không còn đòi xe có sức chở, không kiểm quy đổi sang đơn vị sức chở, không chặn khi hàng nhiều hơn sức chở; tự điều phối dùng mọi xe đang hoạt động (vẫn ưu tiên tài xế mặc định). Sức chở trong danh mục Xe trở thành **không bắt buộc, chỉ để tham khảo**: hộp Lập phiếu giao và Lộ trình chỉ nhắc khi hàng nhiều hơn sức chở đã ghi, không khóa nút. Giữ nguyên: kiểm trùng lịch người / xe, người giao phải có tài khoản nhận việc, khóa xe khi lấy hàng, không đổi sức chở / ngừng dùng xe đang có phiếu hoặc hàng trên xe. Migration `20261103120000_d53_vehicle_capacity_optional`.

> Quyết định Owner 03/11/2026: **D54** — **Xe giao hàng không cần biển số.** Danh mục Xe chỉ còn "Tên xe" (mã, ví dụ Xe điện / Xe cn nhỏ / Xe cn to / Ô tô), sức chở và tài xế mặc định (tham khảo); ô Biển số bỏ khỏi biểu mẫu. Cột `vehicles.plate_number` thành không bắt buộc (giữ biển cũ nếu có; chuỗi trống không được tính là biển số). Mọi chỗ hiển thị xe (điều phối, lộ trình, bản đồ GPS, báo cáo chuyến, phiếu in, trợ lý AI) dùng biển số nếu có, nếu không thì dùng tên xe. Migration `20261103140000_d54_vehicle_plate_optional`.

> Quyết định Owner 04/11/2026: **D55** — **Danh bạ "Người liên hệ" tự thu gọn trên màn hình hẹp.** Sau đợt soát giao diện (Impeccable critique + audit), Owner chọn: khi người dùng chưa tự chọn mở/thu, màn hình dưới 1600 px mở danh bạ ở dạng dải 64 px (ảnh đại diện + số chưa đọc), từ 1600 px mở cột 280 px như UXUI.md mục danh bạ; bấm thu/mở vẫn được nhớ trên máy và ưu tiên hơn mặc định. Mục đích: bảng dữ liệu ở 1280–1599 px không bị mất cột (UX-040.1 "không bó hẹp data table"). Không migration.

> Quyết định Owner 04/11/2026: **D56** — **Tổng quan mới, ô tìm chung, bỏ nhãn nhỏ trên tiêu đề** (theo concept Owner duyệt). (1) Tổng quan: khung **"Cần xử lý hôm nay"** cạnh hàng số chính (UX-910: trang đích ưu tiên việc cần hành động) — phiếu giao chờ phân xe, chuyển khoản chưa nhận ra khách, khách hẹn trả tiền mặt, đơn khách tự đặt chờ duyệt, đơn mua nháp, giao dịch chưa đối soát, thợ chưa ra ca từ hôm trước, vật tư dưới ngưỡng; mỗi dòng một nút làm ngay, chỉ việc người dùng có quyền. Hàng số chính: doanh thu, lợi nhuận gộp, chi phí vận hành, lợi nhuận ròng, so với kỳ trước cùng độ dài. Biểu đồ **cột Thu / Chi** theo Ngày / Tuần (12 tuần) / Tháng (12 tháng), Lợi nhuận ở chú thích và bảng. Thêm: giao hàng hôm nay theo trạng thái, doanh thu theo nhóm hàng, khách đang nợ theo tuổi nợ, quỹ tiền. Bộ lọc gọn: Hôm nay / Tuần này / Tháng này / Năm nay + nút "Lọc · khách, công trình, NV". Thứ tự này thay UX-DASH-001/002 (các khối cũ vẫn có, chỉ đổi chỗ). (2) **Ô tìm chung** trên thanh trên cùng (Ctrl K, kính lúp trên điện thoại): khách, công trình, đơn bán, phiếu giao, đơn mua, nhà cung cấp, vật tư; không dấu, theo SĐT; gõ đúng số chứng từ mở thẳng; RPC `global_search` (SECURITY DEFINER, kiểm từng quyền đọc) — migration `20261104100000_d56_global_search`. (3) Bỏ nhãn nhỏ in hoa trên tiêu đề trang; trang chi tiết dùng đường dẫn "Danh sách › mã"; khung thông báo bỏ vạch màu dày bên trái, dùng viền mảnh + biểu tượng.

> Quyết định Owner 04/11/2026: **D57** — **Báo cáo: một khung chung, xuất Excel và CSV đúng số** (sau đợt soát giao diện báo cáo, Owner chọn "Thêm Excel, giữ CSV", "Tất cả vấn đề", "Vào chung trung tâm"). (1) **Phải thu chi tiết, Phải trả chi tiết, Chi phí vận hành** nằm trong cùng khung báo cáo: cùng cột danh sách (nhóm "Tài chính chi tiết"), cùng chọn nhanh kỳ, cùng nút "Xem báo cáo"; chuyển báo cáo giữ nguyên kỳ đang chọn. "Đến ngày" luôn **gồm cả ngày đó** (Chi phí vận hành trước đây là "đến trước ngày"); Phải thu / Phải trả là số dư "đến hết ngày" nên chỉ có một ngày (chọn nhanh: Hôm nay, Cuối tháng trước); Công nợ & tuổi nợ tính đến hôm nay nên không hiện ô kỳ. Từ ngày sau Đến ngày thì đảo lại và báo. (2) Trên điện thoại danh sách báo cáo thu vào ô **"Đổi báo cáo"**, số liệu lên trước; chọn nhanh kỳ cuộn ngang, nút cao 44 px; bảng nhiều cột có dòng "Kéo ngang bảng để xem thêm cột". (3) Bảng: cột số căn phải; dòng **Tổng cộng** cho cột tiền và cột đếm, cột số lượng chỉ cộng khi mọi dòng cùng đơn vị (Cuối ngày và Lãi lỗ không có dòng tổng); Lãi lỗ in đậm Lợi nhuận gộp / Lợi nhuận, số âm màu đỏ; ô số chính ghi "Tăng / Giảm x% so với kỳ trước" (kỳ cùng độ dài ngay trước, ghi rõ ngày), không so khi kỳ trước không có số. (4) Biểu đồ chỉ hiện khi có từ 3 dòng: Theo thời gian là cột theo ngày, Công nợ & tuổi nợ là thanh chia theo tuổi nợ, còn lại thanh ngang tối đa 10 dòng cao nhất. (5) **Xuất file**: nút **"Xuất Excel"** (.xlsx — số tiền / số lượng là số thật, ngày giờ theo giờ Việt Nam, dòng tiêu đề cố định có lọc, dòng Tổng cộng in đậm) và **"Xuất CSV"** (UTF-8, dấu phẩy, số không dấu ngăn nghìn, số lượng bỏ số 0 thừa, ngày YYYY-MM-DD). Cả hai có: tên báo cáo, kỳ (hoặc "Tính đến" / "Số dư đến hết"), kho (Xuất nhập tồn), chi nhánh, giờ xuất, số chính, tiêu đề cột tiếng Việt, cột **ĐVT** riêng trước cột số lượng, dòng Tổng cộng; không xuất mã nội bộ; chữ bắt đầu bằng = + − @ được chặn để không chạy thành công thức. Tên file tiếng Việt theo báo cáo và kỳ ("Hàng hóa - Xuất nhập tồn 01-10-2026 đến 04-11-2026.xlsx"). Nút xuất báo "Đang tạo file…", "Đã tải file …", lỗi bằng lời; Phải thu / Phải trả trên 1.000 dòng vẫn chạy tác vụ tiếp tục được như cũ. (6) Tab trình duyệt mang tên báo cáo; link "Bỏ qua menu" đọc được ở nền tối. Không đổi dữ liệu, quyền hay cách tính số liệu.

> Quyết định Owner 04/11/2026: **D58** — **Khách tự đăng ký không kẹt "có đăng nhập, không có hồ sơ"** (sau khi soát luồng tự đăng ký: Production có 2 chi nhánh hoạt động mà chưa chọn chi nhánh nhận khách nên mọi đăng ký bị từ chối âm thầm). (1) **Cài đặt → "Khách tự đăng ký"**: chọn **chi nhánh nhận khách tự đăng ký** (`set_portal_branch`, cần `roles.manage` ở chi nhánh đó, ghi nhật ký `company.portal_branch_set`); chưa chọn thì có cảnh báo. Production đặt **Hiền Xa** mặc định. (2) Cửa hàng **mở tự đăng ký khi đã chọn chi nhánh nhận khách**; chưa chọn thì trang Đăng ký không hiện form mà báo gọi cửa hàng, và lệnh đăng ký bị từ chối **trước khi** tạo đăng nhập (trang đăng ký chỉ đọc được đúng cột chi nhánh nhận khách của hồ sơ doanh nghiệp). (3) Form đăng ký nhập sai thì **giữ lại** tên, SĐT, địa chỉ, email (không giữ mật khẩu) và **báo đúng ô sai**. (4) Lần đăng nhập đầu sau khi xác nhận email: lập hồ sơ thành công thì vào cổng với lời chào "Đã tạo tài khoản…"; cửa hàng chưa mở thì báo rõ và giữ thông tin để lần sau tự hoàn tất, không còn câu "chưa được cấp quyền". Đã xóa tài khoản test `kh03@hienxavlxd.com` trên Production theo lệnh Owner (kh01, kh02 không còn).

> Quyết định Owner 04/11/2026: **D59** — **Cài đặt: mục lục theo nhóm, cài đặt rủi ro có cảnh báo** (sau đợt soát Impeccable trang Cài đặt; Owner chọn "Tất cả vấn đề" + "Mục lục theo nhóm"). (1) Trang Cài đặt mở bằng **mục lục 6 nhóm**: Doanh nghiệp & in ấn (Thông tin doanh nghiệp, Chi nhánh) · Bán hàng & giá (Chính sách giá, Khách tự đăng ký) · Giao hàng & kho (Vận hành giao hàng, Kho, Xe & tài xế) · Kết nối & tự động (Zalo OA, Trợ lý AI, Quy tắc tự động) · Nhân viên, quyền & dữ liệu (Nhân viên & phân quyền, Nhật ký hoạt động, Phạm vi dữ liệu) · Thiết bị này (Giao diện); mỗi mục một dòng mô tả và nhãn trạng thái (ví dụ "Chưa kết nối", "Đã có logo", "Mở · <chi nhánh>"); các form của trang nằm bên dưới. Mọi trang con có đường dẫn "Cài đặt › …" và tên tab riêng. (2) **Cài đặt tự làm việc** (UX-500): bật tự phân nguồn hoặc chuyển tự điều phối sang Tự động thì hiện cảnh báo nói rõ hệ thống sẽ làm gì trước khi lưu; Vận hành giao hàng và Khách tự đăng ký ghi "Đổi lần cuối: giờ · người" (từ nhật ký); gửi Zalo cho khách thật, gửi thử, ngắt kết nối, xóa quy tắc, gỡ khóa AI hỏi lại bằng hộp thoại của ứng dụng. (3) Nút Lưu chỉ sáng khi có thay đổi, kèm "Có thay đổi chưa lưu"; lỗi được đọc ngay (thông báo khẩn cho trình đọc màn hình); Zalo từng mẫu tin có "Chưa lưu"; chưa kết nối Zalo thì mẫu tin thu gọn và ẩn số liệu 24 giờ. (4) Chữ: bỏ thuật ngữ kỹ thuật khỏi phần chủ cửa hàng đọc (pg_cron, Vault, HMAC, Token…), phần kỹ thuật để trong "Dành cho kỹ thuật". (5) Thông tin doanh nghiệp: ô email / điện thoại đúng loại, tự điền; nhóm "Thông tin chuyển khoản"; logo nhỏ hơn 200×60 px có cảnh báo in mờ. (6) Giờ ngày làm chọn theo 24 giờ (mỗi 30 phút); điện thoại: menu bên có "Giao diện", nút hàng trong bảng cao 44 px, nút Trợ lý AI không che nội dung; nền tối đọc được dòng "đã bật".

> Quyết định Owner 04/11/2026: **D60** — **Nhật ký hoạt động không hiện mã nội bộ.** Mỗi dòng ghi người làm và việc đã làm bằng lời ("Owner Hiền Xa đã xác nhận đơn bán", "đã tự điều phối phiếu giao", "đã lưu vật tư"), bên dưới là **đối tượng theo số chứng từ / tên** ("SO-2026-000079 · Công ty An Phát", "DL-…", mã + tên khách, vật tư, NCC, kho…) và bấm mở thẳng trang đó; đối tượng đã xóa ghi "(đã xóa)". Người làm là khách trên cổng khách thì ghi "Khách <tên khách> (cổng khách)", không ghi mã đăng nhập. Ô lọc "Loại đối tượng" và "Việc đã làm" chọn từ danh sách tiếng Việt thay vì gõ mã. Mã nội bộ (loại, mã đối tượng, mã truy vết) chỉ còn trong "Xem dữ liệu kỹ thuật".
>
> Quyết định Owner 04/11/2026: **D61** — **Bảng giá mua theo nhà cung cấp** (Owner duyệt concept; "không ảnh hưởng nghiệp vụ"). (1) **Gán vật tư cho nhà cung cấp**: bảng mới `supplier_materials` (một dòng cho mỗi cặp NCC × vật tư, kèm đơn vị mua — đơn vị cơ bản hoặc đơn vị có quy đổi dùng để quyết toán). Gán ở mục "Nhà cung cấp" của trang vật tư hoặc "+ Gán vật tư cho NCC này" trong bảng giá mua; bỏ gán chỉ ẩn khỏi bảng giá, không xóa giá hay đơn mua. Cần quyền `purchasing.price.manage`; xem cần `purchasing.read` hoặc `purchasing.price.read`. Khi cài, mọi cặp đang có giá mua còn hiệu lực được gán sẵn. (2) **"Giá mua"** (`/admin/suppliers/pricing`) mở như Giá bán: lọc theo **Nhà cung cấp** (chỉ vật tư đã gán), tìm, nhóm, "Chỉ dòng chưa có giá"; không chọn NCC là **tổng quan**, mỗi dòng một cặp vật tư × NCC, NCC rẻ nhất cùng đơn vị có nhãn "Rẻ nhất". Cột: giá bán (nếu có quyền xem), giá mua hiện tại kèm "từ dd/mm", giá mới, chênh lệch, lãi gộp; điều chỉnh hàng loạt như Giá bán. (3) **"Lưu bảng giá mua"** lưu mọi giá đã sửa một lần, áp dụng từ 00:00 của ngày chọn (không trước hôm nay), **tất cả hoặc không**; mỗi giá vẫn đi qua `save_purchase_price_rule` (phiên bản mới thay phiên bản cũ, khóa phiên bản, nguồn giá giữ như cũ); lưu giá cho cặp chưa gán thì tự gán. Không đổi cách đơn mua lấy giá và cách tự phân nguồn chọn NCC. (4) Danh sách phiên bản cũ chuyển sang **"Lịch sử giá mua"** (`/admin/suppliers/pricing/history`), giữ nguyên chức năng; người chỉ có quyền nhập giá (không có quyền xem) nhập giá ở đó. (5) Menu **Mua hàng** có mục **Giá mua** ngay sau Nhà cung cấp, hiện cho người có quyền xem hoặc sửa giá mua. (6) **Gán nhanh nhà cung cấp** ở danh sách Vật tư: chọn nhiều vật tư → Thao tác "Gán nhà cung cấp" → chọn NCC → xác nhận (cần `purchasing.price.manage`, tối đa 200 vật tư một lần). Đơn vị mua lấy theo đơn vị NCC khác đang mua vật tư đó, không có thì đơn vị cơ bản; vật tư đã gán cho NCC đó giữ nguyên; vật tư ngừng dùng / không cho phép mua được bỏ qua và liệt kê.
>
> Quyết định Owner 04/11/2026: **D62** — **Email theo thương hiệu Hiền Xa** (Owner duyệt concept). (1) Bốn mẫu email của Supabase Auth bằng tiếng Việt, khung chung (logo, màu xanh than / vàng đồng của logo, chân thư tên công ty + Info@hienxavlxd.com): **Xác nhận đăng ký**, **Đặt lại mật khẩu**, thông báo bảo mật **Đã đổi mật khẩu** và **Đã đổi email** (gửi tới email cũ). Nguồn ở `src/lib/email/auth-templates.ts` → `supabase/templates/*.html`; trên Supabase hosted, Owner dán vào Authentication → Emails. Nút vẫn là link của Supabase (`{{ .ConfirmationURL }}`), không đổi luồng xác nhận / đặt lại mật khẩu; mẫu không chèn chữ người dùng tự nhập. (2) **Email chào mừng "Đăng ký thành công"** do phần mềm gửi **một lần**, khi hồ sơ khách tự đăng ký vừa được lập (đăng nhập lần đầu sau khi xác nhận email, hoặc ngay lúc đăng ký nếu không cần xác nhận): tên khách, ba việc làm được (đặt hàng, theo dõi đơn, công nợ / QR), nút "Vào tài khoản". Gửi qua SMTP của phần mềm (`SMTP_HOST/PORT/USER/PASSWORD/FROM`) sau khi trả trang, nên không làm chậm đăng nhập; chưa cấu hình hoặc gửi lỗi thì khách không bị ảnh hưởng, chỉ ghi log máy chủ. Tài khoản đăng nhập bằng số điện thoại không nhận email.
>
> Quyết định Owner 04/11/2026: **D63** — **Trợ lý AI: xem lại ảnh, đọc ảnh, tạo nhiều khách một lần** (Owner chọn "Lưu ảnh, xem lại được", "Trợ lý AI soạn cả danh sách", "Bỏ qua, báo dòng trùng"). (1) **Đổi D50(b):** tệp gửi kèm câu hỏi (ảnh, PDF, Excel, CSV, TXT) được **lưu riêng** ở kho private `ai-attachments`, thư mục của chính người gửi (chỉ người đó xem, không sửa / xóa qua API); câu hỏi trong lịch sử ghi danh sách tệp. Khung chat hiện **ảnh thu nhỏ**, bấm xem lớn; PDF / Excel hiện thẻ tên tệp (PDF có "Mở"); link ảnh có hạn 1 giờ, tạo lại mỗi lần mở chat. Không lưu được tệp thì câu hỏi vẫn ghi tên tệp như trước. (2) Trợ lý **đọc chữ trong ảnh (OCR)**: hóa đơn, phiếu, bảng giá, danh sách viết tay; chỗ mờ phải nói rõ. .xls / .docx chưa đọc được (bảo người dùng lưu thành .xlsx / CSV). (3) **"Tạo N khách hàng"** (`soan_tao_nhieu_khach_hang`, cần `customers.manage`, tối đa 100 dòng một thẻ): từ file Excel / CSV hoặc ảnh danh sách, trợ lý soạn MỘT thẻ bảng; mỗi dòng "Tạo" hoặc "Bỏ qua" kèm lý do — trùng điện thoại (so 9 số cuối) hoặc trùng mã với khách đã có ("Đã có: KH0012 · Anh Tư"), trùng dòng trong danh sách, thiếu tên, email sai. Người dùng bỏ chọn dòng rồi "Xác nhận tạo N khách"; mỗi khách (và công trình CT1 nếu có địa chỉ) lưu qua lệnh lưu khách thường với mã thao tác riêng, nên xác nhận lại sau lỗi chỉ làm tiếp dòng còn thiếu. Khách không có mã thì tự đặt "KH" + mã ngắn. Một khách lẻ vẫn dùng "Tạo khách hàng" như cũ.
>
> Quyết định Owner 05/11/2026: **D64** — **Trợ lý AI soạn nhiều dòng một thẻ cho 5 trường hợp nữa** (Owner: "làm hết các trường hợp kia"). Cùng cách của D63: thẻ bảng, mỗi dòng "Làm" hoặc "Bỏ qua" kèm lý do, bỏ chọn dòng rồi xác nhận một lần; mỗi dòng ghi qua lệnh thường của hệ thống với mã thao tác riêng, nên xác nhận lại sau lỗi chỉ làm tiếp dòng còn thiếu. (1) **`soan_cap_nhat_gia_mua`** (cần `purchasing.price.manage` + `purchasing.price.read`, tối đa 150 dòng): bảng giá một nhà cung cấp từ ảnh / PDF / Excel; vật tư dò theo mã hoặc tên không dấu, đơn vị mua theo đơn vị đã gán (hoặc gốc); hiện "giá hiện tại → mới"; dòng giá không đổi, vật tư lạ, đơn vị sai, trùng dòng, hoặc đã có giá hiệu lực sau ngày áp dụng bị bỏ qua; giá mới lưu như phiên bản mới đè giá cũ (cùng đường với bảng Giá mua), áp dụng từ 00:00 ngày chọn, không trước hôm nay. (2) **`soan_tao_nhieu_vat_tu`** (`catalog.manage`, 150 dòng): cần tên, nhóm vật tư và đơn vị gốc có sẵn (không tự tạo nhóm / đơn vị), bỏ qua trùng mã hoặc trùng tên; có thể gán luôn một nhà cung cấp (cần quyền giá mua). **`soan_tao_nhieu_nha_cung_cap`** (`suppliers.manage`, 150 dòng): bỏ qua trùng tên, điện thoại hoặc mã. (3) **`soan_don_mua_tu_chung_tu`** (`purchasing.create`, 40 dòng): hóa đơn / phiếu giao một nhà cung cấp → đơn mua nhập kho; giá theo bảng giá mua; giá in trên chứng từ khác bảng giá chỉ dùng khi có quyền quản lý giá mua (lưu là giá nhập tay đã duyệt, ghi số chứng từ), nếu không thì dòng bị bỏ qua và nhắc cập nhật Giá mua trước; `nhan_hang` nhận luôn vào kho (cần `inventory.receive`), nhận lỗi thì giữ thẻ, xác nhận lại không tạo đơn trùng. (4) **`soan_thu_tien_tu_bien_lai`** (`finance.payment.post` + `finance.ar.read`, 50 dòng): mỗi dòng một khoản chuyển; khách dò theo mã, tên hoặc số điện thoại; trừ nợ cũ nhất trước, dư ghi trả trước; ngày giờ theo biên lai (giờ Việt Nam, không ở tương lai); **bỏ qua khoản có vẻ đã ghi** — cùng khách, số tiền và ngày (± 1 ngày; cùng mã giao dịch nếu có) hoặc ngân hàng đã tự ghi / đang chờ xử lý (SePay) — kèm số phiếu để xử lý bằng tay. (5) **`soan_don_ban_tu_danh_sach`** (`orders.create`, 40 đơn × 30 dòng): mỗi dòng của thẻ là một đơn; khách, công trình, hàng, đơn vị và giá đọc bằng đúng cách của "Nhập đơn bán từ Excel" (không dấu, số điện thoại); giá riêng cần `pricing.manage`; `xac_nhan` xác nhận và tự phân nguồn luôn (cần `orders.confirm`), vượt hạn mức thì để nháp và báo.
>
> Quyết định Owner 05/11/2026: **D65** — **Thẻ Trợ lý AI mở form điền sẵn để xác nhận** (Owner: "để xác nhận giống như khi tôi thêm nhà cung cấp, nhưng làm cho các module khác"; chọn "Mở đúng form thêm, điền sẵn" và "Mọi loại Trợ lý đang soạn được"). Thẻ đang chờ có nút chính **"Xem và sửa"**, nút "Xác nhận" (lưu ngay như cũ) và "Bỏ qua" giữ nguyên. (1) **Bản ghi danh mục** (khách, nhà cung cấp, vật tư — thêm công cụ lẻ **`soan_tao_nha_cung_cap`** [`suppliers.manage`] và **`soan_tao_vat_tu`** [`catalog.manage`]): mở đúng form "Thêm …" của màn hình (`CatalogEditor`) trong popup, đã điền sẵn; mã thao tác chính là mã thẻ nên mở lại hay bấm lại không tạo trùng; lưu xong server tự kiểm bản ghi `id = mã thẻ` có thật (theo RLS) rồi mới đánh dấu thẻ "Đã thực hiện"; khách có địa chỉ thì mở tiếp form công trình đầu tiên (mã thao tác riêng suy ra từ thẻ). (2) **Việc khác** (đơn bán, phiếu giao, gán phiếu giao, đơn mua, chuyển kho, thu tiền, chi phí, chấm công, cộng / trừ lương, nhắn tin): form tự sinh từ mô tả đầu vào của công cụ với nhãn tiếng Việt, đã điền theo yêu cầu gốc (lưu trong `payload.__input`); "Lưu" chạy **lại `prepare` của đúng hành động** với giá trị vừa sửa rồi `execute` với mã thẻ làm mã thao tác, nên mọi kiểm tra cũ (quyền, dò khách / hàng không dấu, bảng giá, hạn mức) vẫn áp dụng; lỗi nghiệp vụ hiện ngay dưới form, form giữ nguyên để sửa tiếp. Ô khách / hàng / nhà cung cấp là ô chữ có gợi ý, chưa phải ô chọn có tìm kiếm như màn đơn bán đầy đủ. Xác nhận đơn và nhận hàng (một ô) chỉ có nút Xác nhận. (3) Thẻ nhiều dòng (D63, D64) giữ cách bỏ chọn dòng. (4) Popup nằm trên bong bóng chat. Không migration.
>
> Quyết định Owner 05/11/2026: **D66** — **Đề xuất của Trợ lý AI nằm ngay trong khung chat, bỏ trang riêng** (Owner: "đề xuất này nên trong ô chat luôn chứ? và chat với trợ lý nên trong tin nhắn? không cần phải sang route mới đâu?"). (1) "Đề xuất chờ duyệt" (công cụ `tao_de_xuat`) hiện thành **thẻ trong cuộc trò chuyện**, cùng kiểu thẻ việc soạn sẵn, ở mọi nơi có chat (Tin nhắn, bong bóng, dock): tiêu đề, ngày, nội dung (dài thì thu gọn, "Xem đầy đủ"), "Mở màn hình thực hiện"; người có `ai.manage` có thêm "Đã làm" / "Bỏ qua" (vẫn qua RPC `decide_ai_proposal`, DB quyết định quyền); hiện 3 đề xuất mới nhất, còn lại "Xem thêm N đề xuất"; đề xuất mới ghi trong lượt hỏi hiện ngay. (2) Chat với Trợ lý chỉ còn ở **Tin nhắn** (mục "Trợ lý AI" đầu danh bạ), bong bóng và dock; route `/admin/ai` không còn trang riêng, **chuyển hướng** sang `/admin/messages?ai=1` để liên kết cũ vẫn dùng được. (3) Thẻ "Chi phí AI tháng này" chuyển sang **Cài đặt → Trợ lý AI** (cần `ai.manage`). Không migration.
>
> Quyết định Owner 05/11/2026: **D67** — **Link trong email xác nhận đăng ký và đặt lại mật khẩu dùng tên miền Hiền Xa, không hiện link Supabase** (Owner: "phần cuối email còn link Supabase"; chọn "Link bằng tên miền Hiền Xa"). Nút và dòng dự phòng của mẫu **Xác nhận đăng ký** trỏ `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup`; mẫu **Đặt lại mật khẩu** trỏ trang đặt mật khẩu có sẵn (`{{ .RedirectTo }}` — đã có `surface` — kèm `token_hash` và `type=recovery`, dự phòng `/recovery/confirm`). Trang mới **`/auth/confirm`** dùng token một lần **trong trình duyệt** (ứng dụng chat xem trước link không dùng hết token), xác nhận email rồi đăng xuất phiên tạm và chuyển `/customer/login?confirmed=1`, nên hồ sơ khách vẫn lập ở lần đăng nhập như trước; link hết hạn / đã dùng báo bằng tiếng Việt kèm nút Đăng nhập. Hai mẫu thông báo bảo mật không đổi. Không migration. Triển khai: deploy trang `/auth/confirm` trước, rồi Owner dán lại hai mẫu vào Supabase → Authentication → Emails → Templates.
>
> Quyết định Owner 08/11/2026: **D68** — **Lịch tuần của thợ hiện giờ chấm thực tế; ca quên "Ra ca" được hệ thống khép và báo văn phòng** (Owner: thợ 01 đã chấm công và ra nhưng lịch báo nghỉ). Nguyên nhân: "Lịch tuần này" chỉ đọc lịch xếp ca nên ngày không xếp ca luôn ghi "Nghỉ"; và ca bị quên "Ra ca" từ 01/11 nằm mở, lần "Ra ca" ngày 07/11 đóng ca cũ đó (tính hơn 8.900 phút) mà không tạo ngày công 07/11. (1) **Lịch tuần** (cổng thợ): mỗi ngày hiện ca đã xếp kèm giờ vào / ra thực tế; ngày chấm ngoài ca hiện "Ngoài ca · giờ vào – giờ ra"; nghỉ phép / không phép / vắng đã ghi hiện đúng nhãn; ngày không xếp ca và không chấm hiện **"Chưa xếp ca"**, không còn "Nghỉ". (2) **Ca quên "Ra ca"**: ca mở quá **20 giờ** (đúng ngưỡng "Vào ca" đã dùng) được hệ thống khép tự động khi thợ "Vào ca" mới hoặc bấm "Ra ca": giờ ra = giờ kết thúc ca (không nhỏ hơn giờ vào), ca không theo ca = giờ vào + 8 giờ; phút làm, muộn, sớm, làm thêm tính lại; gắn cờ `auto_closed_at` và ghi nhật ký `attendance.auto_closed`; "Ra ca" không còn cộng dồn nhiều ngày vào một ca. Kỳ đã chốt lương không bị đụng. (3) **Báo người**: cổng thợ nói ca ngày nào đã được khép lúc mấy giờ và văn phòng sẽ kiểm tra; bảng Chấm công văn phòng đánh dấu ô "!" ("Quên ra ca") và nhắc trong popup; văn phòng sửa giờ rồi lưu thì cờ tự tắt. Migration `20261108100000_d68_attendance_close_stale_shift.sql` (forward-only) kèm test SQL native 330. Dữ liệu đã sai trước đó (ví dụ ca 01/11 của Thợ 01) do văn phòng sửa ở Chấm công.
>
> Quyết định Owner 08/11/2026: **D69** — **Audit toàn hệ thống rồi tối ưu code và database** (Owner: "audit lại", "audit xong thì optimize code, optimize database"). **Audit:** (1) `pnpm audit` báo 39 lỗ hổng gói chạy thật, trong đó 3 nghiêm trọng (Next.js 16.3.4: thực thi mã từ xa qua Image Optimization, `use cache`, `next/og`) và 12 cao (Next SSRF / DoS Server Actions, nodemailer, zod, sharp, brace-expansion, source-map-js). (2) Supabase Production: 0 bảng `public` thiếu RLS, 0 hàm SECURITY DEFINER thiếu `search_path`, `anon` không có quyền bảng; 1 hàm cho `anon` (`require_active_api_actor`, theo thiết kế). Cảnh báo còn lại là thiết kế đã biết: 27 view không `security_invoker` và 276 RPC SECURITY DEFINER cho `authenticated` (mỗi RPC tự kiểm quyền bên trong), chưa bật chặn mật khẩu lộ (cần gói Pro). **Đã sửa:** nâng Next 16.4.5 (+ `eslint-config-next`), nodemailer 10.4.0 (+ `@types/nodemailer` 8.0.2), zod 4.6.7; ép bản vá cho `uuid`, `brace-expansion`, `source-map-js` bằng `overrides` ở `pnpm-workspace.yaml`: `pnpm audit --prod` còn **0** lỗ hổng. **Tối ưu database** (migration `20261108200000_d69_db_optimize.sql`, forward-only, không đổi dữ liệu): 4 policy AI dùng `(select auth.uid())` (một lần mỗi truy vấn thay vì mỗi dòng) và 28 index cho khóa ngoại dùng để tra cứu (khách, nhà cung cấp, vật tư, kho, đơn, ca); cột audit (`created_by`…) cố ý không đánh index để khỏi chậm ghi. Dữ liệu Production nhỏ (62 MB) nên chưa có điểm nghẽn hiện tại; các index chuẩn bị cho khi dữ liệu lớn. **Tối ưu code:** ESLint không còn cảnh báo cho biến cố ý loại khỏi `...rest` và tham số đặt tên `_x` (14 → 2 cảnh báo, còn lại là hook `pricing/editor.tsx` chạy một lần theo thiết kế). Test SQL native 331.
> Quyết định Owner 09/11/2026: **D70** — **Lương thợ theo chuyến, đơn giá khác nhau theo xe chở** (Owner: "chủ phần mềm tính lương một cách khác, theo chuyến + chở xe gì"). **Quy tắc:** (1) mỗi **phiếu giao đã xác minh = 1 chuyến** (giữ cách đếm D35: theo ngày xác minh, giờ Việt Nam; việc đã có khoản `earning_events` cũ không trả lại); (2) mỗi chuyến trả theo **xe thực tế đã chở** (xe của lần phân công lúc thợ nộp kết quả); các xe được đặt tên theo loại (Xe điện, Xe cn nhỏ, Xe cn to, Ô tô — D54) nên **một xe = một loại, một đơn giá**; (3) thợ chỉ trả theo chuyến đặt Thiết lập lương **Cố định, 0 đ**. **Cách làm:** `payroll_components.vehicle_id` (chỉ cho cách tính `PER_TRIP`, áp dụng cho mọi nhân viên, mỗi xe một đơn giá đang áp dụng); khoản `PER_TRIP` không gắn xe chỉ trả các chuyến của xe **chưa có đơn giá riêng** (xe không có đơn giá riêng và không có khoản chung thì không có tiền chuyến); `private.payroll_trips` đếm chuyến theo xe; dòng phiếu lương ghi `vehicle_id` / `vehicle_name` / số chuyến; `save_payroll_component` thêm tham số `component_vehicle_id` (từ chối khi khác cách tính, gắn riêng một nhân viên, hoặc xe không thuộc chi nhánh). **Giao diện:** Bảng lương → Thu nhập khác có thẻ "Đơn giá chuyến theo xe" (mỗi xe một dòng, nhập đơn giá), form khoản thu nhập có ô "Áp dụng cho xe"; phiếu lương (văn phòng và cổng thợ) hiện số chuyến từng khoản. Không đụng kỳ lương đã chốt. Ngoài phạm vi: phụ xe / bốc xếp, tính theo cự ly hoặc khối lượng, gom nhiều điểm giao thành một chuyến, đơn giá riêng từng thợ cho từng xe. Migration `20261109100000_d70_trip_pay_by_vehicle.sql`, test SQL native 332.
> Quyết định Owner 10/11/2026: **D71** — **Tạo tài khoản cổng khách hàng loạt bằng số điện thoại** (Owner: "tạo giúp hàng loạt tài khoản khách hàng, bằng SĐT"). Trang Khách hàng có nút **"Tạo tài khoản hàng loạt"** (quyền `customers.manage`): xem trước số khách sẽ có tài khoản và danh sách khách bị bỏ qua kèm lý do, rồi tạo theo lô 10 khách mỗi lượt (không chạm giới hạn thời gian máy chủ). **Điều kiện được tạo:** khách đang hoạt động, có số điện thoại hợp lệ của riêng mình (không khách nào khác dùng cùng số), chưa có tài khoản cổng khách đang hoạt động. Bỏ qua: thiếu số điện thoại, số sai định dạng, **số dùng chung nhiều khách (bỏ qua tất cả khách của số đó, chủ xử lý tay)**, đã có tài khoản, ngừng hoạt động, số đã là tên đăng nhập khác. **Tài khoản:** tên đăng nhập là số điện thoại (`<số>@sdt.hienxavlxd.com`, C1), vai trò OWNER, mật khẩu tạm ngẫu nhiên 10 ký tự riêng từng khách (không ký tự dễ nhầm), bắt buộc đổi ở lần đăng nhập đầu (`hx_must_change_password`); không gửi email. Gắn khách bằng `grant_customer_portal_access` như tạo từng khách; gắn lỗi thì hủy tài khoản vừa tạo. **Mật khẩu chỉ trả về trình duyệt người quản lý một lần và không lưu ở đâu**; cuối cùng tải file Excel (CSV) gồm mã khách, tên, số điện thoại, mật khẩu tạm và tin nhắn Zalo soạn sẵn. Dùng `SUPABASE_SECRET_KEY` trong `src/lib/auth/actions.ts` (chỗ đã có, như tạo từng tài khoản). Không migration.
> Quyết định Owner 13/11/2026: **D72** — **Nút "Xóa đơn bán" trong chi tiết đơn** (Owner: "thêm nút xoá đơn bán ở trong chi tiết đơn hàng"; chọn xóa hẳn cả đơn đã xác nhận chưa giao, chưa thu). **Quy tắc:** (1) quyền `orders.cancel` có sẵn, không thêm quyền mới; nút hiện ở **mọi đơn, mọi trạng thái** (Owner 13/11 lần hai: "tất cả đơn hàng dù ở trạng thái nào đều phải có nút xóa"); đơn đã có phiếu giao hoặc đã đóng hiện kèm lời báo trước và database vẫn từ chối (Owner chọn: báo rõ lý do, không xóa sổ sách đã ghi); đặt cạnh "Hủy đơn" ("Hủy đơn" vẫn giữ lịch sử); (2) người dùng nhập lý do (3 đến 300 ký tự) và gõ đúng mã đơn để xác nhận; server và database kiểm lại; (3) xóa hẳn đơn, dòng đơn, hạn mức đã giữ, giữ hàng và phân nguồn của đơn, một giao dịch, chống ghi trùng bằng `operation_id`; (4) database chặn khi đơn có phiếu giao (kể cả phiếu đã hủy: dòng phiếu giao chỉ ghi thêm, không xóa), có ngoại lệ tín dụng (lịch sử bất biến), có đơn mua hay phiếu NCC liên quan, có khoản khách trả trước chưa đảo, có doanh thu, chi phí, tiền hay hoa hồng gắn đơn, hoặc đơn Đã đóng; (5) mỗi lần xóa ghi nhật ký (`sales_order.delete`: số đơn, khách, số dòng, tổng tiền, lý do) và biên nhận lệnh `delete_sales_order`; (6) giới hạn đã báo Owner: đơn đã có phiếu giao (kể cả phiếu lập tự động khi phân nguồn từ kho) không xóa được, muốn xóa phải đổi nguyên tắc append-only của dòng phiếu giao, chưa làm. Sửa kèm: hàm chặn ghi nghiệp vụ trả `NEW` khi xóa đơn Nháp/Đã hủy nên lệnh xóa bị bỏ qua không báo lỗi; nay trả `OLD`, các điều kiện khác giữ nguyên.
> Quyết định Owner 14/11/2026: **D74** — **Danh sách đơn bán có cột "Ngày giao" và hai bộ lọc ngày** (Owner: "thêm cột Ngày giao cạnh cột Ngày tạo, thêm bộ lọc ngày giao và bộ lọc ngày tạo"). **Quy tắc:** (1) cột **Ngày giao** nằm ngay sau **Ngày tạo**, là ngày giao yêu cầu của đơn (`requested_delivery_at`); đơn chưa hẹn hiện "Chưa hẹn"; (2) hai bộ lọc ngày độc lập, mỗi bộ có "từ ngày" và "đến ngày" (cả hai đầu đều tính): **Ngày tạo** (`created_at`) và **Ngày giao** (`requested_delivery_at`); để trống một đầu là không giới hạn đầu đó; (3) ngày tính theo giờ Việt Nam (từ 00:00 đến trước 00:00 hôm sau); ngày sai định dạng hoặc không có trong lịch bị bỏ qua, không báo lỗi; (4) bộ lọc áp cho cả danh sách và số đếm cạnh từng trạng thái, giữ trên URL, giữ khi sang trang, và "Xóa lọc" xóa cả hai bộ lọc ngày; đơn chưa hẹn ngày giao không lọt vào khi đã đặt bộ lọc Ngày giao.

> Quyết định Owner 14/11/2026: **D75** — **"Đặt dịch vụ" trên cổng khách hàng** (Owner duyệt concept 7 màn, "ổn"; thiết kế ở `/customer/services/*`, `/customer/orders?kind=services`, `/admin/service-jobs/requests`). **Quy tắc:** (1) **Khách không tự tạo Việc dịch vụ** (`service_jobs` cần người bán, lịch, xe/máy): chủ tài khoản (`membership_role = OWNER`, như đặt hàng FB10) gửi một **yêu cầu dịch vụ** — bảng mới `service_requests`, số `YC-YYYYMM-nnnnnn`; kế toán và người nhận chỉ theo dõi (không thấy nút "Đặt", RPC từ chối phía cơ sở dữ liệu; người nhận không thấy số tiền nào). Chưa tính tiền lúc gửi (SPEC-SRV-002: giá cuối theo khối lượng đã xác minh); "Tạm tính" chỉ là đơn giá mặc định của loại × số lượng (làm tròn nửa đồng lên), loại không có giá hiện "Cửa hàng báo giá" và không có tạm tính. (2) **Loại dịch vụ nào khách thấy**: thêm hai cột vào `service_types` — `portal_visible` (mặc định **false**) và `portal_group` (tên nhóm khách thấy, tối đa 60 ký tự, trống thì nhóm "Khác"); bật / tắt ở Dịch vụ → Loại dịch vụ, ô "Hiện cho khách đặt trên cổng khách" (lưu qua `save_catalog_record`, quyền `service.manage`, có nhật ký). Chạc, Máy xúc, Máy nâng, Vận chuyển, Công nhật, Dọn bãi, San móng là loại dịch vụ (không tồn kho), tách nhiều loại, **mỗi loại một đơn vị tính**. Lý do chỉ thêm hai cột, không thêm cột "tên hiển thị" hay "nhãn lựa chọn": khách thấy **gộp theo tên** trong nhóm và chọn theo **đơn vị tính** của loại (Chạc gạch → "xe cn nhỏ" / "xe cn to"; cổng chọn đúng loại bên dưới), tên và đơn vị đã có sẵn; chỉ mục duy nhất `(chi nhánh, tên, đơn vị)` cho loại đang dùng và đang hiện cho khách để khách không bao giờ thấy hai lựa chọn giống hệt (đổi đơn vị hoặc tắt hiển thị một loại). Quy ước Owner: đơn vị chỉ ghi "Xe" là **"Xe cn nhỏ"** (ERP không có đơn vị "Xe" riêng và không thêm); cổng chỉ hiện đúng đơn vị đã nhập ở loại dịch vụ. **Đơn giá vận chuyển trong bảng của Owner là tiền công trả thợ: không hiện cho khách và không đưa vào Đơn giá mặc định của loại đang hiện cho khách** (ô bật hiển thị nhắc điều này). (3) **Nội dung yêu cầu**: loại cụ thể, số lượng (≤ 6 chữ số thập phân), công trình có sẵn hoặc mới (công trình mới tạo cùng giao dịch, người nhận lấy từ người liên hệ), **ngày + buổi MONG MUỐN** (Sáng 7–11h, Chiều 13–17h hoặc giờ cụ thể; từ hôm nay đến 120 ngày tới, giờ Asia/Ho_Chi_Minh; cửa hàng xác nhận lại), người liên hệ (tên, số điện thoại), ghi chú ≤ 1000 ký tự. Tên, đơn vị và đơn giá của loại được chụp vào yêu cầu lúc gửi. **v1 không đính kèm ảnh hiện trường** (việc sau, cần kho lưu ảnh riêng). (4) **Trạng thái**: yêu cầu có `SUBMITTED` (Chờ xác nhận) → `SCHEDULED` (đã nối với Việc dịch vụ) hoặc `CANCELLED` (khách hủy) hoặc `REJECTED` (cửa hàng từ chối, kèm lý do khách đọc được); khách thấy thêm tiến trình lấy từ việc nối với yêu cầu: Đã xếp lịch → Đang thực hiện → Chờ xác nhận khối lượng → Hoàn tất (số tiền cuối = khối lượng đã xác minh, đã ghi công nợ) hoặc "Cửa hàng đã hủy lịch" khi việc bị hủy (kết thúc, khách đặt lại). Năm bước hiện cho khách: Đã gửi → Cửa hàng xác nhận lịch → Thợ thực hiện → Xác nhận khối lượng → Hoàn tất và ghi công nợ. (5) **RPC** (SECURITY DEFINER, kiểm quyền thành viên cổng, `operation_id` qua `command_receipts`, có `audit_events`, không dùng khóa service-role): `customer_portal_service_catalog`, `submit_service_request`, `cancel_service_request` (chỉ chủ tài khoản, chỉ khi `SUBMITTED`, lỗi `service_request_not_cancellable` được báo rõ vì sao không hủy được), `customer_portal_service_requests` / `customer_portal_service_request` (đọc, mọi vai trò), `schedule_service_request` và `reject_service_request` (nhân viên `service.manage`, kiểm `expected_version`, `service_request_not_open` / `stale_service_request`). Bảng bật RLS, nhân viên đọc khi có `service.read` / `service.manage`, khách và `anon` không đọc trực tiếp. (6) **Nhân viên duyệt** ở Dịch vụ → "Yêu cầu từ khách" (`/admin/service-jobs/requests`, chuông thông báo cho `service.manage`): "Xếp lịch" gọi đúng `schedule_service_job` hiện có trong cùng một giao dịch (nhân viên được đổi loại, số lượng, giờ, xe hoặc máy, người phụ trách; ghi chú của khách là mô tả mặc định) và nối yêu cầu ↔ việc một-một (trang việc có liên kết "Từ yêu cầu của khách"); "Từ chối" bắt buộc lý do. Từ chối là phần bổ sung để yêu cầu không tồn đọng — Owner có thể bỏ. (7) **Giao diện cổng** (bằng `portal.module.css` và token hiện có, không sao chép CSS của concept): thanh dưới giữ 5 mục, nút xanh giữa nhãn "Đặt" mở tờ "Bạn muốn đặt gì?" với hai lựa chọn cùng kiểu Hàng hóa / Dịch vụ (không tô sẵn lựa chọn nào); trang chủ có thẻ yêu cầu dịch vụ đang xử lý, hai nút tắt Đặt hàng / Đặt dịch vụ và "Đặt lại nhanh" gồm cả dịch vụ; tab Đơn hàng có bộ chuyển Hàng hóa / Dịch vụ và lọc Đang xử lý / Hoàn tất / Tất cả; luồng 3 bước chọn dịch vụ → chi tiết → xem lại và gửi; đủ trạng thái (đang gửi, lỗi mạng hoặc kết quả không rõ dùng cùng `operationId` nên gửi lại không tạo trùng, chưa có dịch vụ nào mở, chưa có công trình, số lượng không hợp lệ, hủy khi đã xếp lịch). Lỗi cơ sở dữ liệu luôn đổi sang tiếng Việt, không hiện mã kỹ thuật. (8) **Sửa lỗi audit concept** (đo trên trình duyệt): ô "Số điện thoại" không tràn mép ở 360 và 320px (cột `minmax(0, 1fr)`, một cột khi hẹp); danh sách chọn dịch vụ cuộn đủ, thanh "Tiếp tục" dính đáy không che dòng cuối; chip ngày và buổi là lưới 3 cột đều; chữ tab không chọn đủ tương phản (≥ 4,5:1); "Đổi", "Sửa", "Tất cả đơn" và nút "Đặt lại" tối thiểu 44px; thẻ "Đặt lại nhanh" cao không đều thì nút nằm ở đáy thẻ. (9) **Chưa làm / việc sau**: ảnh hiện trường; báo khách khi cửa hàng xếp lịch qua Zalo hoặc thông báo (hiện khách xem trong cổng); giờ cụ thể chỉ là mong muốn, chưa chặn trùng lịch; yêu cầu bị cửa hàng hủy lịch không tự quay về "Chờ xác nhận". Migration `20261115100000_d75_service_types_portal.sql`, `20261115100100_d75_service_requests.sql` (chỉ thêm, chưa áp lên Production / QA), test `supabase/tests/native/340_d75_*.sql`.

> Quyết định Owner 14/11/2026: **D76** — **Lương thợ theo đơn giá công việc** (Owner: bảng “Thong tin” có đơn giá vận chuyển theo đơn vị tính là tiền công trả thợ, không phải giá khách; thợ không có lương cứng, thu nhập tính theo rule này). **Quy tắc:** (1) bảng **đơn giá vận chuyển** (`transport_pay_rates`) cho mỗi chi nhánh: số tiền thợ nhận cho **mỗi đơn vị** của một vật tư **đúng theo đơn vị đơn đã bán** (bao, viên, kg, cây, khối, xe cn nhỏ…); đơn vị phải là đơn vị gốc của vật tư hoặc đơn vị có quy đổi sang đơn vị gốc; không hiện cho khách; (2) bảng **đơn giá dịch vụ** (`service_pay_rates`) cho mỗi loại dịch vụ: **số tiền mỗi đơn vị** (nhân với khối lượng tính công đã xác minh) hoặc **% số tiền tính khách** (1–100), đúng một trong hai; (3) cách tính thu nhập khác mới **“Theo đơn giá công việc”** (`WORK_RATE`): chỉ **một** khoản đang áp dụng cho mỗi chi nhánh, áp dụng cho mọi nhân viên có thiết lập lương, là phụ cấp hoặc thưởng (không giảm trừ), không nhập số tiền; (4) phiếu lương trả cho người **đang là người giao của phiếu giao** (phân giao hiện hành) trên các phiếu giao **đã xác minh** trong kỳ (theo ngày xác minh, giờ Việt Nam): **số lượng đã nhận (`accepted_base_quantity`) quy về đơn vị đơn bán × đơn giá**, làm tròn nửa lên tới đồng cho từng vật tư và đơn vị; đọc từ phiếu giao đã xác minh chứ không từ công việc của thợ, nên phiếu văn phòng nhập bù cũng được trả; (5) với việc dịch vụ đã xác minh của người đó trong kỳ: khối lượng tính công × đơn giá của loại dịch vụ, hoặc % × số tiền tính khách; (6) hàng hoặc dịch vụ **chưa có đơn giá không được tính tiền và không bị đoán**: liệt kê trên phiếu lương (“Chưa có đơn giá, chưa tính tiền”) để bổ sung rồi tính lại; phiếu vẫn hiện khoản này dù tổng bằng 0; (7) công việc đã có thu nhập ghi theo rule cũ (trước D35) không trả lại; chuyến tính theo D70 (“Mỗi chuyến giao đã xác minh”) vẫn dùng được riêng và **cộng thêm** nếu bật cùng lúc, nên người trả theo hàng đã giao không nên bật thêm tiền chuyến cho cùng chuyến; (8) quyền `compensation.manage` để lưu đơn giá, `compensation.read` để xem; lệnh có `operation_id`, có nhật ký; phiếu lương đã chốt giữ nguyên chi tiết từng dòng; (9) giao diện: Bảng lương → tab **“Đơn giá công việc”** (hai bảng đơn giá, thêm / sửa / ngừng), cách tính mới trong **Thu nhập khác**, và chi tiết từng dòng trên phiếu lương ở trang quản trị và cổng thợ.

> Quyết định Owner 14/11/2026: **D77** — **Ghi nhớ đăng nhập, đăng nhập nhiều thiết bị** (Owner: "Thêm phần lưu thông tin đăng nhập, cho phép đăng nhập nhiều thiết bị"). Form đăng nhập của cả ba cổng có ô **"Ghi nhớ đăng nhập trên thiết bị này"**, mặc định bật. **Bật:** phiên giữ lâu như trước (cookie 400 ngày, tự làm mới) và thiết bị nhớ tên đăng nhập (email hoặc số điện thoại) riêng từng cổng để lần sau điền sẵn; trình duyệt vẫn tự đề nghị lưu mật khẩu (`autocomplete`), hệ thống không lưu mật khẩu ở đâu. **Tắt** (máy chung): cookie đăng nhập không có hạn nên đóng trình duyệt là thoát, kể cả khi phiên được làm mới ở máy chủ, proxy hay trình duyệt (cờ `hx_session_only`, chỉ sống trong phiên trình duyệt); thiết bị quên tên đã nhớ và nhớ lựa chọn tắt. **Nhiều thiết bị:** đăng nhập ở thiết bị mới không làm thoát thiết bị khác; "Đăng xuất" chỉ thoát thiết bị đang dùng (`signOut` scope local). Đăng xuất ở thiết bị đã ghi nhớ chỉ xóa bộ nhớ đệm, giữ tên đăng nhập cho lần sau; thiết bị không ghi nhớ xóa sạch như trước (`Clear-Site-Data` cache, cookies, storage). Không migration.

> Quyết định Owner 14/11/2026: **D78** — **Khách tự đăng ký bằng số điện thoại cửa hàng đã có: chờ văn phòng duyệt, không tạo khách trùng** (Owner: "làm cả hai", sau trường hợp "Vang" tự đăng ký trùng khách "Vang 132"). Khi khách tự đăng ký (lúc đăng ký hoặc lần đăng nhập đầu sau khi xác nhận email) mà số điện thoại trùng một khách **đang hoạt động** của chi nhánh nhận khách tự đăng ký (so theo chữ số, +84 coi như 0): **không tạo khách mới và cũng không tự gắn** vào khách cũ (ai cũng gõ được số người khác để xem đơn, công nợ), mà ghi **yêu cầu chờ duyệt** (`portal_link_requests`, trạng thái PENDING/LINKED/NEW_CUSTOMER/REJECTED, chỉ `customers.manage` đọc) và báo văn phòng. Khách được báo "Số điện thoại này đã có trong danh sách khách của cửa hàng…" và tự đăng xuất; mỗi lần đăng nhập lại vẫn báo vậy cho tới khi văn phòng quyết. Trang chi tiết khách có thẻ **"Đăng ký cổng khách chờ duyệt"** (tên, số điện thoại, email, địa chỉ khách nhập) với 3 lựa chọn (`decide_portal_link_request`, quyền `customers.manage`, có nhật ký, mỗi yêu cầu quyết một lần): **Gắn vào khách này** (chọn quyền Chủ tài khoản / Kế toán / Người nhận hàng), **Tạo khách mới** (người khác dùng chung số: tạo khách tự đăng ký như trước), **Từ chối** (khách đăng nhập được báo "Cửa hàng chưa nhận đăng ký này"). Số chưa có khách nào: vẫn tạo khách mới như trước. Đăng ký cũ giữ nguyên.

> Quyết định Owner 15/11/2026: **D79** — **Khi không có nhân viên trực: thợ tự nhận phiếu giao, đơn khách tự duyệt khi an toàn** (Owner: "đôi khi nhân viên trực không online, không điều phối được liền, thì nên tạo song song đơn giao cho thợ rảnh tự nhận"; chọn: song song ngay, thợ chọn xe có gợi ý sẵn, tự duyệt khi an toàn). **Quy tắc:** (1) **Kho việc cho phiếu giao**: phiếu giao từ kho đang chờ điều phối (`PLANNED`, chưa ai nhận) hiện ở cổng thợ "Nhận việc" (`/work/pool`, mục "Phiếu giao chờ người nhận") **cùng lúc** với gợi ý điều phối; **ai bấm trước thì được**: văn phòng áp dụng gợi ý / phân tay, hoặc thợ bấm "Nhận phiếu giao" (khóa dòng gợi ý rồi phiếu giao, kiểm `version`; người đến sau thấy "đã có người nhận"; áp dụng gợi ý cho phiếu thợ đã nhận báo `delivery_already_claimed`). Văn phòng vẫn đổi người / xe được như cũ trước khi bốc hàng. (2) **Không hiện**: chế độ điều phối Tắt (OFF), phiếu có dòng NCC giao thẳng, giờ giao quá 14 ngày tới, thợ đã từ chối phiếu đó, nhân viên có quyền quản lý vai trò mà không lái xe nào của chi nhánh (như gợi ý điều phối). Thợ là người có `work.claim` ở chi nhánh. (3) **Xe**: thợ chọn một xe đang dùng; mỗi xe hiện giờ rảnh sớm nhất cho thợ đó và xe đó (cùng cách tính với gợi ý điều phối, trong giờ làm của chi nhánh); chọn sẵn xe của gợi ý, rồi xe trùng tên đơn vị bán (vd "Xe cn nhỏ"), rồi xe rảnh sớm nhất. Nhận xong: phiếu được phân cho thợ + xe với khung giờ đó, việc hiện ở "Hôm nay" của thợ, gợi ý điều phối bị xóa, văn phòng nhận thông báo "<thợ> đã nhận <số phiếu>" (`delivery.claimed`, quyền `delivery.assign`), nhật ký `delivery.claimed`. Trang chủ cổng thợ báo "Có N phiếu giao chờ người nhận". (4) **Tự duyệt đơn khách** (`submit_portal_order`): đơn khách đặt trên cổng được xác nhận + tự phân nguồn ngay trong cùng giao dịch khi **khách trong hạn mức, không nợ quá hạn** và **mọi dòng lấy đủ từ kho** (kết quả phân nguồn toàn `WAREHOUSE`); phiếu giao được lập và đi theo chế độ điều phối (Gợi ý → vào Kho việc như trên). Không đủ điều kiện thì giữ "Chờ duyệt" như cũ, thông báo cho văn phòng ghi thêm lý do ("vượt hạn mức nợ", "khách có nợ quá hạn", "khách chưa có hạn mức nợ", "kho chưa đủ hàng"). Lệnh duyệt chạy dưới **tài khoản chủ doanh nghiệp** của chi nhánh (nhân viên đang hoạt động có `orders.confirm` + `delivery.create` + `delivery.assign`, ưu tiên người có `roles.manage`), như D42 ghi phiếu thu ngân hàng dưới tên người bật; nhật ký `sales_order.portal_auto_approved` ghi "Tự duyệt". Khách thấy "Đã gửi và duyệt đơn" và đơn ở "Đã duyệt". Gửi lại cùng mã thao tác không duyệt hai lần. (5) **Chưa làm / việc sau**: thông báo đẩy về điện thoại cho thợ khi có phiếu mới (hiện chỉ hiện trong cổng); tắt / bật tự duyệt theo chi nhánh; tự nhận cho phiếu NCC giao thẳng. Migration `20261115110000_d79_delivery_pool_portal_auto_approve.sql` (`private.assign_delivery_core` tách từ `assign_delivery_scheduled` không đổi nội dung; `worker_delivery_pool`, `worker_delivery_pool_count`, `claim_delivery`; `submit_portal_order` cũ chuyển sang `private`, bản `public` gọi nó rồi tự duyệt), test `supabase/tests/native/345_d79_delivery_pool_auto_approve.sql`.

> Quyết định Owner 15/11/2026: **D80** — **Thông báo đẩy về điện thoại cho thợ** (Owner: "xử lý thêm push notify cho tài khoản thợ"). **Quy tắc:** (1) Không cần tạo "Quy tắc tự động": điện thoại của thợ (mọi máy thợ đã bấm "Bật thông báo trên máy này") được báo khi **có việc giao cho mình** (thông báo `work.assigned` có sẵn: "Việc mới: …", mở thẳng việc; không báo khi thợ tự nhận) và khi **có phiếu giao chờ người nhận mà mình nhận được** (D79): thông báo mới `delivery.pool_open` cho từng thợ (tiêu đề "Phiếu giao chờ người nhận: <công trình>", nội dung số phiếu · hàng · địa chỉ, mở `/work/pool`), cùng điều kiện với Kho việc (có xe rảnh cho thợ đó, không gửi cho người đã từ chối phiếu, chế độ điều phối không Tắt). (2) Thông báo kho việc được quyết định **lúc giao dịch kết thúc** (trigger hoãn trên gợi ý điều phối và khi phiếu trở lại "Chờ điều phối" sau khi thợ từ chối): phiếu tạo rồi phân ngay trong cùng giao dịch (nhập sổ mỗi sáng, "Khách tự lấy") không gọi ai; mỗi phiên bản phiếu chỉ báo mỗi thợ một lần; lỗi gửi thông báo không làm hỏng việc điều phối. (3) Có quy tắc PUSH đang bật cho cùng sự kiện thì quy tắc đó gửi, bản dựng sẵn bỏ qua (không báo hai lần). (4) Trang chủ cổng thợ có thẻ "Báo việc mới về điện thoại" với nút "Bật thông báo trên máy này" khi máy chưa bật (iPhone: hướng dẫn thêm vào màn hình chính); thẻ ẩn khi đã bật hoặc trình duyệt không hỗ trợ. (5) Gửi qua hàng đợi gửi đi có sẵn (F5: pg_net → `/api/automation/deliver`, ký `hx_automation_secret`); cần khóa VAPID và `HX_AUTOMATION_SECRET` trên Vercel, `hx_app_url` + `hx_automation_secret` trong Vault (không lưu khóa trong repo). Migration `20261115120000_d80_worker_push.sql`, test `supabase/tests/native/346_d80_worker_push.sql`.

> Quyết định Owner 15/11/2026: **D81** — **App điện thoại "Hiền Xa"** (Owner: "đẩy app cho nhân viên thành app Android và iOS"; chọn: một app cho cả 3 cổng, Android tải APK từ link nội bộ, iPhone cài từ Safari vì Apple không cho cài từ link ngoài). **Quy tắc:** (1) **Một app**: mở app là trang đăng nhập 3 tab (D30); đã đăng nhập thì vào thẳng cổng của mình (nhân viên như cũ; **khách đã đăng nhập mở `/` nay vào thẳng `/customer`**). (2) **Android**: Trusted Web Activity gói `com.hienxavlxd.app` (tối thiểu Android 7), mở `app.hienxavlxd.com` toàn màn hình qua Chrome; tệp `public/app/hien-xa.apk`, liên kết `public/.well-known/assetlinks.json` (dấu vân tay chứng chỉ ký), cấu hình `mobile/android/twa-manifest.json`, build bằng `scripts/mobile/build-android.mjs`; khóa ký do Owner cất giữ, không ở repo. Thông báo đẩy dùng thông báo web D80. (3) **iPhone**: cài từ Safari (Chia sẻ → Thêm vào MH chính): manifest `id`/`scope`, biểu tượng `apple-touch-icon` 180 px, `appleWebApp` (tên "Hiền Xa"), màu thanh trạng thái; thông báo đẩy iOS 16.4+. (4) **Trang `/tai-app`** (công khai, không cần đăng nhập, gửi qua Zalo): tự nhận biết máy — Android: nút "Tải app Android" + 3 bước (cho phép cài từ nguồn này); iPhone Safari: 3 bước Chia sẻ → Thêm vào MH chính; iPhone trong Chrome / Zalo / Facebook: nhắc mở bằng Safari + nút chép link; đã mở từ app: "Đã cài"; máy tính: cả hai + chép link. Link "Tải app Hiền Xa cho điện thoại" ở màn đăng nhập (ẩn khi đang ở trong app), Hồ sơ cổng thợ và Tài khoản cổng khách. (5) **Chưa làm**: Google Play, App Store / TestFlight (cần tài khoản nhà phát triển), thông báo đẩy cho khách, dùng khi mất mạng.

> Quyết định Owner 15/11/2026: **D82** — **App Android native thay bản Trusted Web Activity của D81** (Owner báo app D81 bị "Hiền Xa tiếp tục dừng" trên máy Xiaomi: "Không tôi muốn app là thành 1 app android native"; chọn: app native chứa ERP hiện có, chưa cần thông báo đẩy ở bản đầu). **Quy tắc:** (1) App Java riêng `mobile/android` (gói `com.hienxavlxd.app`, phiên bản 2.2.0 / mã 4, Android 7 trở lên), **không cần Chrome**: một màn hình WebView của chính app mở `https://app.hienxavlxd.com`, nên mọi màn hình vẫn là ERP hiện có và deploy web là app có ngay; cùng khóa ký với D81 nên **cài đè lên bản cũ** (không phải gỡ), `assetlinks.json` giữ nguyên. (2) Phần native: giữ đăng nhập (cookie, không sao lưu sang máy khác); chọn ảnh / tệp và chụp bằng máy ảnh (ô có `capture` mở thẳng máy ảnh; xin quyền Máy ảnh khi cần, từ chối vẫn chọn được ảnh có sẵn); vị trí cho chấm công và theo dõi giao hàng (xin quyền Vị trí khi trang hỏi; Owner 16/11 "App nên yêu cầu cấp quyền gps khi lần đầu mở": lần đầu mở cổng thợ trong app thì app xin quyền Vị trí ngay, một lần cho mỗi lần cài, khách và văn phòng không bị hỏi); link điện thoại, Zalo, bản đồ, trang ngoài mở bằng app tương ứng, link `app.hienxavlxd.com` mở thẳng trong app; tải PDF / tệp từ máy chủ qua Trình quản lý tải xuống (kèm phiên đăng nhập) rồi **tự mở khi tải xong**, tệp trang tự tạo (CSV, Excel) lưu vào Tải xuống; nút / cử chỉ Quay lại đi lùi trang, hết trang thì thu app xuống; mất mạng hiện "Chưa kết nối được" + "Thử lại"; trang bị hệ thống đóng vì thiếu bộ nhớ thì tự mở lại. (3) App thêm `HienXaAndroid/<phiên bản>` vào user agent: trong app **ẩn link "Tải app"** (màn đăng nhập, Hồ sơ cổng thợ, Tài khoản cổng khách), `/tai-app` báo "đã cài", ô "Báo việc mới về điện thoại" ở Hồ sơ cổng thợ **ẩn hẳn** (Owner 16/11: "thợ không cần biết cái này"; ở văn phòng vẫn ghi app Android chưa nhận được thông báo đẩy), thẻ nhắc bật thông báo ở trang chủ cổng thợ không hiện. (4) Build: `scripts/mobile/build-android.mjs` (Gradle + Android lint, kiểm tra chứng chỉ khớp `assetlinks.json` và phiên bản khớp `ANDROID_APP_VERSION`, chép vào `public/app/hien-xa.apk`); `mobile/android/twa-manifest.json` bỏ. (5) **Nhắc cập nhật app** (Owner hỏi "khi tôi có update app có cần update lại không?", chọn thêm nhắc cập nhật): đổi trên web thì app có ngay, không cần cài lại; chỉ khi đổi vỏ app mới ra APK mới. Khi đó app cũ hơn `ANDROID_APP_VERSION` (`src/lib/app-shell/native-app.ts`, đọc phiên bản từ user agent) và app D81 mở từ Chrome hiện thẻ "Có bản app Hiền Xa mới" với "Cập nhật" (tải `/app/hien-xa.apk`, app mở trình cài ngay khi tải xong nhờ quyền cài ứng dụng) và "Để sau" (ẩn tới lần mở app sau). (6) **Chưa làm**: thông báo đẩy trong app (cần Firebase), Google Play, kéo xuống để tải lại.

> Quyết định Owner 16/11/2026: **D83** — **Thông báo cập nhật: popup một lần ở trang chủ mỗi cổng + thông báo đẩy** (concept "Thông báo cập nhật" 7 khung: khách điện thoại / máy tính, thợ, văn phòng sáng / tối, lưu bảng giá → báo, Soạn thông báo; Owner trả lời: (1) "owner nhé", (2) "Nên tự động, không cần owner phải thao tác. Nghĩa là khi lưu bảng giá mới sẽ tự có thông báo.", (3) "Tôi nghĩ không cần nút đó. Chỉ cần cho khách đọc là được. Khách sẽ tự check khi đặt đơn.", (4) "Có", (5) "Ok tốt", (6) "Gửi thông báo này qua thông báo đẩy luôn nhé."; các đề xuất còn lại của concept: "Ok"). **Quy tắc:** (1) **Giá bán tự báo, không có ô chọn:** mọi lần lưu giá bán (giá chung, bảng giá nhóm, giá riêng của khách; lưu, thay phiên bản hay ngừng) tạo thông báo **trong cùng giao dịch, lúc kết thúc** (trigger hoãn): với mỗi khách có tài khoản cổng, so giá **đang áp dụng cho chính khách đó** trước và sau (thứ tự ưu tiên SPEC-PRI-001, tại ngày giá mới bắt đầu), khách có ít nhất một dòng đổi mới nhận **một thông báo riêng** chỉ gồm dòng của mình (vật tư, đơn vị, giá cũ → giá mới, "Tăng / Giảm" bằng chữ, ngày áp dụng); khách có giá nhóm / giá riêng cho mặt hàng đó thì không thấy dòng đó; không bao giờ hiện tên nhóm giá hay giá của khách khác; mặt hàng lần đầu có giá hoặc bị bỏ giá không báo. Người nhận: **Chủ tài khoản và Kế toán**, "Người nhận hàng" chỉ nhận tin không có giá. Văn phòng: người có quyền xem giá bán (`pricing.read`) nhận "Giá chung đổi N mặt hàng từ …" khi giá chung đổi (kèm lý do lưu và "Đã báo N khách có giá thay đổi"). **Lưu lại khi chưa ai xem** (cùng ngày áp dụng) thì gộp vào thông báo cũ (giữ giá cũ ban đầu, cập nhật giá mới; dòng về lại giá cũ thì bỏ), không chồng thêm. Sau khi lưu, màn giá ghi thêm "Đã báo N khách có giá thay đổi." (2) **Không nút "Mở bảng giá của bạn"**, không trang "Giá của bạn": popup chỉ cho khách đọc và "Đã hiểu". (3) **Đơn giá công tự báo thợ:** đổi đơn giá vận chuyển, đơn giá dịch vụ (D76) hoặc tiền chuyến chung theo xe (D70; khoản riêng của một người không báo) báo cho thợ của chi nhánh (`work.read`): "Đơn giá công mới", "Văn phòng đổi N đơn giá công lúc …", mỗi dòng cũ → mới / "Mới" / "Ngừng áp dụng". (4) **Chủ soạn tin khác** (`roles.manage`, như Tin nhắn): /admin/notifications/updates "Soạn thông báo cập nhật" — Gửi tới Khách hàng (mọi tài khoản cổng khách) / Thợ & tài xế / Nhân viên văn phòng (chọn vai trò hoặc tất cả), nhãn Tin từ cửa hàng / Tính năng mới / Quy định mới, tiêu đề ≤ 80, nội dung ≤ 600, nút mở một trang trong app (không link ngoài), hỏi lại "Gửi cho N …?" rồi gửi; "Đã gửi gần đây" gồm cả thông báo tự động, số đã xem / số người nhận, "Ngừng hiện". (5) **Hiện ở lần mở tiếp theo, trên trang chủ của cổng** (Trang chủ khách, Hôm nay thợ, trang mở đầu của nhân viên); mở thẳng một đơn / một việc từ link thì không bị chặn. **Mỗi tài khoản xem một lần, ghi ở máy chủ** (xem trên điện thoại thì máy tính không hiện lại, D77); "Đã hiểu", "Đóng", Esc hay chạm ra ngoài đều tính đã xem; nhiều thông báo: một popup đếm "1/3", giá và đơn giá công trước, còn lại cũ trước; "Đóng" để phần còn lại tới lần mở sau. Điện thoại: tấm trượt từ dưới (cổng khách, cổng thợ), toàn màn hình ở văn phòng; máy tính: hộp giữa màn hình; theo màu sáng / tối của cổng. Trợ năng: hộp thoại có tiêu đề, giữ tiêu điểm trong hộp, Esc đóng, trả tiêu điểm về chỗ cũ, nút cao từ 44 px. (6) **Chưa xem sau 30 ngày thì thôi hiện.** Xem lại: Tôi › "Thông báo từ cửa hàng" (khách, thợ), trang Thông báo (văn phòng). (7) **Thông báo đẩy:** mỗi thông báo cũng gửi tới mọi máy người nhận đã bật ("Bật thông báo trên máy này"), qua hàng đợi PUSH có sẵn như D80 (`push_subscriptions` + `private.enqueue_outbound_job`), một lần mỗi máy; chữ ngắn: tiêu đề + "N mặt hàng đổi giá từ …" / "N đơn giá công đổi lúc …" / đầu nội dung; mở trang chủ cổng nơi popup hiện. Trang Tài khoản cổng khách có "Thông báo trên điện thoại" (không hiện trong app Android, vì app chưa nhận được thông báo đẩy; popup vẫn hiện trong app). Migration `20261116090000_d83_announcements.sql` (bảng `announcements`, `announcement_lines`, `announcement_seen`; RPC `pending_announcements`, `announcement_history`, `mark_announcements_seen`, `create_announcement`, `stop_announcement`, `sent_announcements`, `announcement_composer_options`, `price_announcement_reach`), test `supabase/tests/native/348_d83_announcements.sql` và `348_d83_announcements_scale.sql`. (8) **Sau soát xét 16/11:** thợ chính có quyền riêng `work.field_dispatch` (D85) vẫn là thợ, không nhận thông báo văn phòng; thông báo văn phòng / thợ chỉ gộp khi cùng người lưu (người lưu không nhận thông báo của mình); thông báo bị bỏ trước khi ai xem (đổi lại giá cũ, "Ngừng hiện") thì hủy luôn thông báo đẩy chưa gửi; một thông báo lỗi không làm mất các thông báo khác; thông báo đã hết hạn quá 90 ngày được xóa, không còn trong lịch sử.

> Quyết định Owner 16/11/2026: **D84** — **Cổng thợ và cổng khách đổi được nền sáng / nền tối** (Owner: "À phần giao diện thì cổng nào cũng nên đổi nền sáng và nền tối được."). Thay câu "cổng khách/thợ và đăng nhập giữ màu riêng" của UXUI (FB2 Đợt 7, D10) đối với hai cổng. **Quy tắc:** (1) Cổng thợ (`/work`) và cổng khách (`/customer`) có **bản tối của đúng giao diện hiện tại** (xanh/trắng D29: thanh trên xanh, thẻ, menu dưới, nút xanh lá cho đặt hàng / hoàn tất), không đổi bố cục hay nghiệp vụ; bản sáng giữ như cũ. Nền tối dùng chung bảng màu tối của màn nội bộ; mọi màu của cổng lấy từ biến `--portal-*` (khai báo và giải thích ở đầu `src/components/portal/portal.module.css`), nên màn hoặc popup mới trong cổng dùng các biến này là đúng ở cả hai nền. Giữ tương phản WCAG AA; màu trạng thái luôn đi kèm chữ hoặc hình (ở dải "Chấm công tuần này", ngày vào trễ / về sớm có gạch dưới, ngày vắng bị gạch ngang, trình đọc màn hình đọc thêm trạng thái của từng ngày). (2) Mục **"Giao diện"** ở "Tôi" (cổng thợ) và "Tài khoản" (cổng khách): Chế độ màu **Sáng / Tối / Theo thiết bị** và **Cỡ chữ Nhỏ / Vừa / Lớn** (không có chọn phông), áp dụng ngay. Dùng chung lựa chọn theo thiết bị của Cài đặt → Giao diện (cookie `hx-appearance`, D10; không lưu vào cơ sở dữ liệu): chọn một lần là mọi cổng trên điện thoại đó đổi theo. Cỡ chữ "Lớn" phóng to toàn bộ chữ của cổng, không chỉ chữ thân bài. (3) Màn đăng nhập và `/tai-app` vẫn nền sáng. Kèm theo, ở nền tối của màn nội bộ (dùng chung với cổng): tin nhắn của mình, số tin chưa đọc, số trên chuông thông báo và vài ô xanh đặc không còn chữ trắng trên nền xanh nhạt khó đọc; khung báo lỗi / thành công không còn viền sáng.

> Quyết định Owner 16/11/2026: **D85** — **Điều phối hiện trường cho thợ chính** (Owner: "Liệu tôi có thể thêm quyền điều phối cho thợ chính chứ? Thợ chính là người có quyền quản lý thợ ở ngoài, và hiểu rõ hơn người ngồi văn phòng."; chọn: thợ chính điều phối **mọi thợ của chi nhánh**, từ một tab "Điều phối" mới ở cổng thợ). **Quy tắc:** (1) **Quyền mới, hẹp** `work.field_dispatch` "Điều phối hiện trường (thợ chính)" (nhóm Nhân công), chủ cấp **theo từng người, từng chi nhánh** ở Nhân viên & quyền → **Quyền riêng** (`employee_permission_grants`, `private.has_permission` đọc); không thêm vào vai trò mẫu nào, không dùng lại `delivery.assign` / `work.manage` (quá rộng). Người có `roles.manage` giữ quyền này để cấp được (không cấp vượt quyền mình, như `ai.use` D34d). Quyền này chỉ mở cổng thợ, không mở trang văn phòng. Thu hồi là mất ngay (máy chủ kiểm ở từng lệnh). (2) **Tab "Điều phối"** `/work/dispatch`: mục thứ 5, ở giữa thanh menu dưới của cổng thợ, số đỏ là việc chờ người; thợ thường giữ 4 mục; mở thẳng đường dẫn mà không có quyền thì về Hôm nay. Hai tab: **"Chờ người"** — phiếu giao đang mở ở "Nhận việc" (cùng điều kiện D79: `private.delivery_pool_open`) và việc dịch vụ đã đăng vào Kho việc (việc văn phòng giao thẳng cho người không hiện) chưa ai nhận (14 ngày tới), phiếu bị thợ từ chối lên đầu (ghi ai từ chối, lúc nào, lý do); **"Đã giao hôm nay"** — việc hôm nay của từng thợ (giờ, công trình, xe, trạng thái; "Bạn vừa giao" / "Bạn tự nhận" / "Bạn vừa đổi người"), giao thiếu / không giao được có đánh dấu; dòng **"Cần chú ý"** (N thợ từ chối, N giao thiếu). Trang chủ Hôm nay của thợ chính có thẻ "Điều phối hôm nay" thay dòng "Có N phiếu giao chờ người nhận". (3) **Giao việc**: một chạm "Giao cho <tên>" theo **gợi ý D79** (gợi ý điều phối của văn phòng khi người + xe đó còn nhận được; không có gợi ý của văn phòng thì chọn người), hoặc **"Chọn người khác"**: thợ của chi nhánh xếp theo gợi ý, đang trong ca, rảnh sớm, ít việc hôm nay; người đã từ chối phiếu đó không chọn được; xe hiện giờ rảnh cho người đó. Việc dịch vụ (không có gợi ý tự động) chỉ chọn người. **Giờ** (Owner: "Giờ giao hệ thống và tự chọn được"): mặc định giờ hệ thống tính như gợi ý điều phối (việc dịch vụ: giờ hẹn, hoặc lúc người đó rảnh); thợ chính **chọn được giờ khác**, máy chủ kiểm lại người và xe còn rảnh lúc đó, trùng thì báo "Người hoặc xe đã có việc lúc đó. Rảnh từ HH:MM" (giờ chọn trong 14 ngày tới, không sớm hơn hiện tại quá 1 giờ). Giao được cho **thợ chưa vào ca** (Owner: "Có, vì có thể là giao việc trước cho thợ khác trước khi thợ đó vào ca. Khi thợ đó vào ca chỉ cần kiểm tra"; nhãn "Chưa vào ca", việc hiện ở Hôm nay của thợ). Thợ chính tự nhận được cho mình. **Ai bấm trước được việc** như D79 (khóa dòng gợi ý rồi phiếu giao, kiểm `version`; người sau thấy "vừa có người nhận"); văn phòng vẫn đổi người / xe như cũ. (4) **Đổi người** (Owner: "Có thể đổi người"): được tới khi thợ bấm "Đã lấy hàng lên xe" (việc dịch vụ: tới khi bắt đầu), sau đó khóa, cần văn phòng; thợ chính **không trả việc về "Chờ người"**. Giao thiếu / không giao được (Owner: "Ôk"): thợ chính chỉ xem và gọi người nhận, văn phòng lập phiếu giao bù. Thợ chính không đụng tới tiền, giá, hủy đơn, tách phiếu, sửa đơn. (5) **Thông báo**: thợ được giao nhận "Việc mới" có sẵn (D80; không báo khi thợ chính tự nhận); văn phòng nhận thông báo "Tuấn đã giao … cho …" / "Tuấn đã đổi người …: Hùng → Sơn" / "Tuấn đã tự nhận …" (`delivery.field_assigned` quyền `delivery.assign`; việc dịch vụ `work.field_assigned` quyền `work.manage`), nhật ký `delivery.field_assigned|field_claimed|field_reassigned`, `service_job.field_*`, bảng "Lịch giao theo tài xế" có nhãn "Thợ chính Tuấn giao" / "Tuấn đổi người: Hùng → Sơn" / "Thợ chính tự nhận", trang việc của thợ ghi "Người giao việc: Tuấn (thợ chính)". **Thợ chính được báo về điện thoại** (Owner: "Có") khi có phiếu giao / việc dịch vụ chờ người (`delivery.pool_open` / `work.pool_open`, mở `/work/dispatch`; người vừa là thợ nhận được phiếu chỉ nhận một thông báo) và khi thợ từ chối (một thông báo cho mỗi lần từ chối: lý do + "Phiếu đang chờ người khác" khi phiếu trở lại Điều phối, hoặc "Văn phòng xử lý phiếu này" khi phiếu không hiện ở Điều phối; quy tắc tự động của văn phòng cho "Thợ từ chối việc" vẫn gửi một lần), qua thông báo đẩy dựng sẵn của D80 (có quy tắc PUSH đang bật cho cùng sự kiện thì quy tắc gửi, không báo hai lần); "thợ chính" để báo là người có quyền này và `work.claim` ở chi nhánh, không có `delivery.assign`. Migration `20261116100000_d85_field_dispatch.sql` (`field_dispatch_board`, `field_dispatch_summary`, `field_dispatch_options`, `field_assign_delivery`, `field_reassign_delivery`, `field_assign_work_item`, `field_reassign_work_item`, `field_dispatch_labels`, `work_item_field_dispatcher`), test `supabase/tests/native/349_d85_field_dispatch.sql`.

> Quyết định Owner 16/11/2026: **D86** — **Thông báo đẩy trong app Android "Hiền Xa"** (Owner: "Ok tôi đã có firebase rồi, hướng dẫn tôi setup push notify nhé"; làm mục "thông báo đẩy trong app (cần Firebase)" mà D82 để lại). **Quy tắc:** (1) App Android **2.3.0** (mã 5) nhận thông báo đẩy qua Firebase Cloud Messaging, cả khi không mở app: kênh "Thông báo Hiền Xa" (ưu tiên cao, có tiếng), biểu tượng chữ "HX"; chạm thông báo mở đúng trang của nó **trong app** (chỉ trang `app.hienxavlxd.com`). Mọi thông báo đẩy đang có tới app như tới trình duyệt: quy tắc tự động PUSH và "Gửi thử", việc mới / phiếu giao chờ người nhận của thợ (D80), thông báo cho thợ chính (D85), thông báo cập nhật (D83). (2) **Xin quyền:** Android 13 trở lên, lần đầu mở một trang đã đăng nhập (cổng thợ, cổng khách, văn phòng) app hỏi cho phép gửi thông báo, một lần cho mỗi lần cài; thợ được hỏi thông báo trước rồi mới tới Vị trí (D82), không bao giờ hai hộp thoại hệ thống cùng lúc; Vị trí lần đầu nay hỏi khi đã đăng nhập vào cổng thợ (không hỏi ở màn đăng nhập). (3) **Đăng ký máy:** app đã được phép thì trang tự lưu máy này cho tài khoản đang đăng nhập, không phải bấm gì. Mục "Báo việc mới về điện thoại" (Tôi, cổng thợ), "Thông báo trên điện thoại" (Tài khoản, cổng khách; trang Thông báo, văn phòng) và thẻ nhắc ở trang chủ cổng thợ **hiện lại trong app** (bỏ phần ẩn của D82 / D83): chưa được phép — nút "Bật thông báo trên máy này" (hỏi Android rồi lưu máy); đã bật — "Máy này đang nhận thông báo", muốn tắt vào Cài đặt của điện thoại → Ứng dụng → Hiền Xa → Thông báo; bị chặn — hướng dẫn bật lại ở đó. Tắt thông báo của app trong cài đặt Android thì máy này thôi được gửi; bật lại thì tự đăng ký lại. Link "Tải app" vẫn ẩn trong app. (4) **Một máy thuộc một tài khoản:** đăng nhập tài khoản khác trên cùng máy thì máy chuyển sang tài khoản mới, không dùng chung; thông báo còn chờ gửi của tài khoản cũ không tới máy này. **Đăng xuất** trong app thì máy thôi nhận thông báo của tài khoản đó. Firebase báo máy không còn (gỡ app, xóa dữ liệu app) thì máy bị bỏ khỏi danh sách nhận, như thông báo web. (5) App cũ hơn 2.3.0 giữ như D82: mục thông báo đẩy ẩn ở Tôi và Tài khoản, thẻ nhắc không hiện, trang Thông báo ở văn phòng ghi bản app này chưa nhận được thông báo đẩy và mời cập nhật; thẻ "Có bản app Hiền Xa mới" mời cài bản mới. (6) **Cấu hình, không lưu khóa trong repo:** build APK cần tệp `google-services.json` của app Android `com.hienxavlxd.app` trong dự án Firebase của Owner (biến `HX_GOOGLE_SERVICES_JSON` khi chạy `scripts/mobile/build-android.mjs`; thiếu thì không build bản phát hành); máy chủ gửi cần khóa tài khoản dịch vụ Firebase (nguyên tệp JSON) ở biến `FIREBASE_SERVICE_ACCOUNT` trên Vercel; thiếu thì thông báo cho app chờ gửi lại với lý do "Chưa cấu hình Firebase cho app Android (FIREBASE_SERVICE_ACCOUNT)" (Cài đặt → Quy tắc tự động). Migration `20261116110000_d86_app_push.sql` (`push_subscriptions` có hai loại máy: trình duyệt và app; RPC `save_app_push_token`, `delete_app_push_token`), test `supabase/tests/native/350_d86_app_push.sql`.

> Quyết định Owner 16/11/2026: **D87** — **Mục "Tải về" trên trang app.hienxavlxd.com, trang `/tai-ve`** (Owner: "ở trang app.hienxavlxd.com nên thêm phần mục tải về để khách biết mà tải về. gán với route /tai-ve"). **Quy tắc:** (1) Trang hướng dẫn cài app (D81, thiết kế lại 16/11) nay ở `/tai-ve`; link cũ `/tai-app` (đã gửi qua Zalo) tự chuyển sang `/tai-ve` (chuyển hẳn, 308); các link trong app, Hồ sơ cổng thợ, Tài khoản cổng khách và nút "Chép link" dùng `/tai-ve`. (2) Màn đăng nhập (trang chủ và các màn đăng nhập theo cổng) có nút **"Tải về"** trên dải xanh đầu trang (luôn thấy trên điện thoại) và một khung dưới thẻ đăng nhập: biểu tượng app, "Tải app Hiền Xa về điện thoại", "Android và iPhone · một app cho khách hàng, thợ và văn phòng", nút "Tải về". (3) Không hiện khi đã mở từ app cài trên máy (iPhone thêm vào màn hình chính, app Android).

> Quyết định Owner 16/11/2026: **D89** — **Báo điện thoại khi thợ tự nhận phiếu giao; "Soạn thông báo cập nhật" trong Cài đặt** (Owner: "thêm quy tắc push cho thợ đã nhận phiếu nhé"; về "Soạn thông báo cập nhật": "tôi không thấy ở đâu nhé", "nên ở cài đặt"). **Quy tắc:** (1) Quy tắc tự động (F5) có thêm sự kiện **"Thợ tự nhận phiếu giao"** (`delivery.claimed`, thông báo văn phòng D79 "<thợ> đã nhận <số phiếu>", quyền `delivery.assign`); mỗi chi nhánh đang hoạt động có sẵn quy tắc **"Thợ nhận phiếu giao → báo điều phối"** gửi về điện thoại người có quyền điều phối (như các quy tắc khởi đầu 17/10), tắt / sửa / thêm Telegram, email, webhook ở Cài đặt › Quy tắc tự động. (2) Trang **Soạn thông báo cập nhật** (D83, `/admin/notifications/updates`, `roles.manage`) nằm trong **Cài đặt** (nhóm "Kết nối & tự động", cạnh Quy tắc tự động; đường dẫn trang về "Cài đặt", menu sáng mục Cài đặt); vẫn giữ nút "Soạn thông báo" ở trang Thông báo. (3) **Sửa D79** (Owner: "Phần D79 sửa lại tý cho phần nhận việc hiện dù không đủ thông tin nhé"): phiếu giao hiện ở "Nhận việc" (và Điều phối của thợ chính, thông báo đẩy D80) **dù thiếu địa chỉ, tên hay số điện thoại người nhận**; thẻ ghi "Địa điểm sẽ cập nhật" khi chưa có địa chỉ; các điều kiện khác giữ nguyên. Migration `20261116130000_automation_delivery_claimed.sql`, `20261116140000_pool_without_receiver_details.sql`; test `supabase/tests/native/352_automation_delivery_claimed.sql`, `345_d79_delivery_pool_auto_approve.sql`.

> Quyết định Owner 16/11/2026: **D92** — **Màn hình tự cập nhật khi có thông báo mới** (Owner, Xiaomi 11T, app 2.3.0, cổng thợ: thông báo đẩy "ĐÃ CÓ THÔNG BÁO ĐẨY" hiện trên màn hình nhưng app đang mở ở "Hôm nay" "không có cập nhật thông báo realtime"; phải chạm thông báo thì bảng "TÍNH NĂNG MỚI … Đã hiểu" mới hiện). **Quy tắc:** (1) Khi cổng thợ, cổng khách hoặc văn phòng (đã đăng nhập) đang mở trong app hoặc trình duyệt, một thông báo đẩy mới tới máy thì trang đang mở **tự đọc lại dữ liệu** (không tải lại trang, không mất chữ đang gõ): bảng thông báo cập nhật (D83), việc mới ở "Hôm nay", số "Nhận việc" / "Điều phối", chuông thông báo văn phòng… hiện ra mà không phải chạm thông báo. (2) Trang cũng tự đọc lại khi quay lại app / tab sau khi rời đi, và mỗi phút một lần khi đang hiển thị (dừng khi ẩn); nhiều lần liền nhau chỉ đọc lại một lần trong vài giây. (3) Bảng thông báo cập nhật đã "Đóng" vẫn để các thông báo lúc đó cho lần mở sau; thông báo **mới tới sau** vẫn hiện ngay. (4) Thông báo đẩy vẫn hiện như trước. **app 2.3.1** (mã 6): thông báo tới khi app đang mở và lúc quay lại app báo cho trang (`hx-push`); trình duyệt: service worker báo cho các tab đang mở.

> Quyết định Owner 16/11/2026: **D90** — **"Xóa đơn bán" xóa luôn phiếu giao chưa chạy** (Owner: "khi xác nhận nhầm muốn xoá đơn có thông báo 'Đơn đã có phiếu giao (kể cả phiếu đã hủy). Hệ thống giữ lịch sử phiếu giao nên không xóa được đơn này.' khi này xoá hẳn luôn cả phiếu giao đi kèm nhé"). **Quy tắc:** (1) sửa D72 mục (4) và (6): đơn có phiếu giao vẫn xóa được khi **mọi phiếu giao của đơn chưa chạy**: phiếu Đã lập / Đã phân công / Đã hủy, chưa có kết quả hay ngày xác nhận, không có lần lên hàng (bàn giao), báo kết quả, xác nhận, phát sinh kho, chi phí chuyến, hành trình GPS, trả hàng, giữ hàng đã dùng, phiếu tách ngoài đơn, và việc của thợ trên phiếu chưa bắt đầu (chưa có kết quả, nhịp báo, xác nhận, nhật ký hay ảnh); (2) khi đó, cùng một giao dịch, xóa phiếu giao, dòng phiếu giao, giữ hàng của phiếu (tồn khả dụng trả lại kho), phân công xe/người, việc của thợ và phân công việc, gợi ý điều phối, danh sách thợ đã từ chối, điểm dừng trong lộ trình, thông báo về các phiếu / việc đó và lượt gửi chưa đi của chúng (lượt đã gửi giữ làm lịch sử); nhật ký và biên nhận lệnh như D72, nhật ký `sales_order.delete` ghi thêm số phiếu giao đã xóa; (3) phiếu giao đã chạy thì database vẫn từ chối (`sales_order_delivery_started`), lời báo nêu số phiếu và hướng dẫn dùng trả hàng hoặc "Đóng phần còn lại"; trang đơn báo trước khi có phiếu đang giao / đã giao / đã xác nhận, còn lại ghi "Xóa đơn sẽ xóa luôn N phiếu giao chưa chạy (…)"; (4) dòng phiếu giao và lịch sử phân công việc vẫn chỉ ghi thêm; chỉ lệnh `delete_sales_order` được xóa, qua cờ trong giao dịch gắn với đơn đang xóa, và chỉ cho phiếu chưa chạy / việc chưa bắt đầu; các điều kiện chặn khác của D72 giữ nguyên. Migration `20261116150000_delete_order_with_unrun_deliveries.sql`; test `supabase/tests/native/353_delete_order_with_unrun_deliveries.sql`, `333_d72_delete_sales_order.sql`.

> Quyết định Owner 16/11/2026: **D91** — **Gỡ Zalo OA** (Owner: "Clean code phần … zalo OA. Trước khi xoá … kiểm tra có conflict với module nào không"; sau khi kiểm tra phụ thuộc, Owner chọn **"Xóa hẳn Zalo OA"**). Thay D47: Zalo OA chưa từng gửi tin nào trên Production (0 tin ZALO, trạng thái "Chưa kết nối"). **Đã gỡ:** tin Zalo tự động cho khách (đơn được xác nhận, đã giao hàng, đã nhận tiền, nhắc công nợ 08:30), trang **Cài đặt → Zalo OA** (`/admin/settings/zalo`) và mục "Zalo OA" ở Cài đặt › Kết nối & tự động, đường gọi lại OAuth `/api/zalo/oauth/callback`, ô **"Nhận thông báo qua Zalo"** ở hồ sơ khách và Tài khoản cổng khách; trong database: lịch pg_cron `hx-zalo-refresh` và `hx-zalo-debt-reminder`, ba trigger `sales_orders_zalo_confirmed`, `deliveries_zalo_verified`, `payments_zalo_received`, mọi hàm Zalo OA (`public.start_zalo_oauth`, `complete_zalo_oauth`, `zalo_status`, `set_zalo_template`, `set_zalo_send_mode`, `disconnect_zalo`, `send_zalo_test`, `set_customer_zalo_notify`, `customer_zalo_notify` và các hàm `private.zalo_*`, `enqueue_zalo`, `settle_zalo_job`), bảng `public.zalo_templates`, `private.zalo_connection`, cột `customers.zalo_notify`, kênh `ZALO` và nhánh Zalo của hàng đợi `outbound_jobs` (tin ZALO còn chờ thì đóng, không chuyển sang kênh khác). **Giữ nguyên:** mọi nút **"Gửi qua Zalo"** bấm tay (chỉ mở Zalo trên máy người dùng: gửi xác nhận đơn / báo đã giao / nhắc nợ / xác nhận đã nhận tiền D51, "Gửi NCC qua Zalo" D17 và kênh `ZALO` của bản ghi đã gửi NCC, kênh xác nhận báo giá "Zalo", link kích hoạt, thông tin tài khoản cổng khách, đề nghị thanh toán, hướng dẫn cài app), **Quy tắc tự động** và hàng đợi gửi chung (thông báo đẩy web + app, Telegram, email, webhook) như D86; cột `outbound_jobs.provider_message_id` giữ lại (trống, không dùng). Khóa trong Supabase Vault `hx_zalo_app_secret`, `hx_zalo_access_token`, `hx_zalo_refresh_token` không còn dùng — Owner tự xóa trong Supabase → Vault. Migration `20261116160000_remove_zalo_oa.sql`, test `supabase/tests/native/354_remove_zalo_oa.sql` (thay `322_d47_zalo_oa.sql`).

> Quyết định Owner 16/11/2026: **D95** — **Sửa các điểm chú ý của rà soát luồng nghiệp vụ** (Owner: "Ok giờ hãy fix các điểm chú ý"; theo các đề xuất mặc định). **Quy tắc:** (1) **"Hủy đơn" và đơn mua giao thẳng** (S1/P1): `cancel_sales_order` từ chối (`sales_order_cancel_has_purchase`, lời báo "Đơn đã có đơn mua gửi NCC / NCC đã giao. Hủy hoặc xử lý đơn mua trước.") khi đơn mua gắn với đơn (`purchase_orders.source_sales_order_id` hoặc dòng mua `linked_sales_order_line_id`) đã xác nhận / đã đóng, đơn nháp đã bấm "Gửi NCC", đã có phiếu nhập kho hoặc NCC đã giao, hoặc là đơn nháp mua chung cho việc khác; đơn mua **nháp** của đơn (D19 tự tạo) được **hủy kèm** trong cùng giao dịch (nhả phân nguồn như "Hủy đơn mua", nhật ký `purchase_order.cancel` "Hủy theo đơn bán <số>: <lý do>", dừng thông báo chưa gửi); đơn mua có đơn bán liên kết **đã hủy** thì `confirm_purchase_order`, xác nhận khi nhận hàng / lập phiếu NCC giao thẳng và `verify_supplier_fulfillment` từ chối (`purchase_linked_sales_order_cancelled`). (2) **Thông báo giữ vì giờ yên lặng** (D1/A1): "Hủy đơn", "Xóa đơn bán", "Hủy kế hoạch giao" và "Tách phiếu" (phiếu gốc) dừng cả lượt gửi đang giữ (HELD) như lượt chờ / lỗi; hết giờ yên lặng, lượt giữ có thông báo đã bị xóa hoặc về phiếu giao / việc / đơn mua đã hủy được bỏ (DEAD, "Việc/đơn đã hủy"); "Phiếu đã được tách" và thông báo của khách vẫn gửi. (3) **Hủy phiếu giao đã phân** (D2, SPEC-DEL-002 cho hủy trước bàn giao): "Hủy kế hoạch giao" (`cancel_planned_delivery`, quyền `delivery.exception`, giữ chữ ký) nhận cả phiếu Đã phân chưa chạy (định nghĩa D90 cho một phiếu) mà thợ chưa bắt đầu việc: đóng phân công người / xe (cả xe ngoài) và phân công việc (giữ lịch sử), việc chuyển Đã hủy (rời "Nhận việc"), nhả giữ hàng, phiếu Đã hủy; như D94 không gửi thông báo riêng cho thợ; thợ đã bắt đầu việc thì từ chối (`delivery_cancel_work_started`). (4) **Lộ trình** (D3): phiếu giao bị hủy (hủy đơn, hủy kế hoạch giao, tách phiếu) rời các lộ trình **nháp** (xóa điểm dừng, phiên bản lộ trình + 1) nên "Áp dụng lộ trình" không còn lỗi vì phiếu cũ; lộ trình đã áp dụng giữ điểm dừng làm lịch sử. (5) **"Đóng phần còn lại" của đơn mua** (P2): `close_purchase_order_remaining` (quyền `purchasing.cancel`, lý do 3–500 ký tự, `operation_id`) cho đơn mua Đã xác nhận đã nhận một phần (phiếu nhập kho hoặc NCC giao thẳng): đơn mua chuyển Đã đóng, hàng đã nhận và công nợ phải trả giữ nguyên, nhật ký `purchase_order.remaining.close` ghi lý do; phân nguồn của dòng bán trên đơn mua giảm về lượng đã về (không thấp hơn lượng phiếu giao đang lập / đã giao từ nguồn đó), nên đơn bán hiện phần còn lại cần nguồn mới; chưa nhận gì thì dùng "Hủy đơn mua" (`purchase_order_nothing_received`). Nút "Đóng phần còn lại" kèm ô lý do trên trang đơn mua. Migration `20261117100000_d95_cancel_order_purchases_held_pushes.sql`, `20261117101000_d95_cancel_assigned_delivery.sql`, `20261117102000_d95_close_purchase_remaining.sql`; test `supabase/tests/native/360_d95_cancel_order_purchases_held_pushes.sql`, `361_d95_cancel_assigned_delivery.sql`, `362_d95_close_purchase_remaining.sql`.

> Quyết định Owner 16/11/2026: **D94** — **"Hủy đơn" hủy luôn phiếu giao chưa chạy** (Owner hỏi vì sao đơn đã có phiếu giao thì không "Hủy đơn" được: "Phiếu giao ở đây là đã giao rồi đúng chứ?"; duyệt đề xuất: "oki nhé theo đề xuất nhé"). **Quy tắc:** (1) "Hủy đơn" (`cancel_sales_order`, quyền `orders.cancel`) được dùng cho đơn Nháp / Đã xác nhận khi **mọi phiếu giao của đơn chưa chạy**, cùng định nghĩa D90 (một hàm chung `private.sales_order_started_delivery_number` dùng cho cả "Xóa đơn bán"); (2) khi đó, cùng một giao dịch, các phiếu giao chưa hủy được hủy như "Hủy kế hoạch giao": đóng phân công xe/người và phân công việc (giữ lịch sử), nhả giữ hàng của phiếu (tồn khả dụng trả lại kho), phiếu chuyển Đã hủy (việc của thợ chưa bắt đầu chuyển Đã hủy, rời "Nhận việc" và Điều phối), bỏ gợi ý điều phối, dừng lượt gửi thông báo chưa đi về các phiếu / việc đó (thông báo giữ làm lịch sử); phiếu đã hủy từ trước không cản; (3) khác "Xóa đơn bán": đơn và phiếu giao **vẫn được giữ** ở trạng thái Đã hủy; (4) phiếu giao đã chạy thì database từ chối (`sales_order_cancel_delivery_started`), lời báo nêu số phiếu và hướng dẫn dùng trả hàng hoặc "Đóng phần còn lại"; trang đơn ẩn nút và nêu lý do khi có phiếu đang giao / đã giao / đã xác nhận, còn lại ghi "Hủy đơn sẽ hủy luôn N phiếu giao chưa chạy (…)"; (5) các quy tắc hủy khác giữ nguyên (trạng thái, lý do, nhả hạn mức, biên nhận lệnh `operation_id`); nhật ký `sales_order.cancel` ghi thêm số phiếu giao đã hủy kèm, mỗi phiếu có nhật ký `delivery.cancel`; khách vẫn thấy đơn "Đã hủy" kèm lý do; (6) chốt chặn `sales_order_delivery_cancellation_guard` vẫn chặn mọi đường hủy khác khi đơn còn phiếu chưa hủy hoặc phiếu đã chạy. Migration `20261116190000_d94_cancel_order_with_unrun_deliveries.sql`; test `supabase/tests/native/357_d94_cancel_order_with_unrun_deliveries.sql`. **Owner trả lời bổ sung 16/11/2026** ("ok"): khách (cổng khách và thông báo "Đơn bị hủy") chỉ thấy **lý do hủy gốc**; danh sách "hủy kèm N phiếu giao chưa chạy: …" chỉ nằm ở nhật ký nội bộ riêng `sales_order.cancel_deliveries` (nhật ký `sales_order.cancel` ghi đúng lý do); "Hủy đơn" còn **nhả giữ hàng đang hiệu lực của các dòng đơn chưa gắn phiếu giao**. Migration `20261116200000_d93_d94_owner_followups.sql`, test `supabase/tests/native/358_d93_d94_owner_followups.sql`.

> Quyết định Owner 16/11/2026: **D88** — **Tự duyệt lại đơn khách đang chờ khi kho có hàng** (câu hỏi: "Lúc khách đặt mà kho chưa đủ, đơn nằm 'Chờ duyệt'. Sau đó kho có hàng (nhập hàng, kiểm kho, chuyển kho), hệ thống nên làm gì với các đơn khách đang chờ duyệt đó?"; Owner chọn: **"Tự duyệt lại"**; ví dụ thật SO-2026-000400 Cát đen 0,7 khối đặt 15/11 11:23 lúc kho 0, kiểm kho 16:48 thêm 1.000 khối mà đơn vẫn nháp vì D79 chỉ thử một lần lúc khách gửi). Owner trả lời thêm (16/11/2026): đặt sẵn quy tắc PUSH — "có"; đơn vượt hạn mức — "Vượt hạn mức thì chờ duyệt tay"; hàng được nhả ra không qua phiếu kho — "Có"; đơn chờ quá 7 ngày không tự duyệt — "ok"; giới hạn giờ làm việc — "ok", không giới hạn (phiếu giao lập ngoài giờ chờ điều phối như hiện nay). **Quy tắc:** (1) Mỗi giao dịch **thêm hàng vào kho** (mọi dòng `inventory_movements` tại kho với số lượng dương: nhận hàng mua, kiểm kho / điều chỉnh, nhận chuyển kho, hàng trả về, tồn đầu…) **hoặc làm hàng trong kho được nhả ra mà không có phiếu kho** (giữ hàng được nhả — hủy phiếu giao, nhả giữ hàng; nguồn kho của đơn bị bỏ / giảm; đơn bị hủy hoặc rời trạng thái nháp / đã duyệt) thì **lúc giao dịch kết thúc** hệ thống thử duyệt lại các đơn khách tự đặt đang chờ (`DRAFT`, `CUSTOMER_PORTAL`) **đặt trong 7 ngày gần nhất** (`created_at`; đơn cũ hơn để văn phòng duyệt) cùng chi nhánh có dòng mặt hàng đó, **cùng điều kiện D79** (trong hạn mức, không nợ quá hạn, mọi dòng lấy đủ từ kho), dưới tài khoản chủ doanh nghiệp như D79; đạt thì xác nhận + tự phân nguồn + lập phiếu giao (đi theo chế độ điều phối), nhật ký `sales_order.portal_auto_approved` ghi "(D88)". (2) **Đơn cũ trước**, lần lượt từng đơn, nên đơn trước giữ hàng rồi mới xét đơn sau (hai đơn tranh nhau hàng ít: đơn cũ được duyệt, đơn sau ghi "kho chưa đủ hàng"). Mỗi giao dịch thử **tối đa 10 đơn** (`private.portal_reapprove_cap()`), mỗi đơn một lần, mỗi cặp (chi nhánh, mặt hàng) ghi một lần; đơn quá số đó chờ lần nhập hàng sau hoặc văn phòng duyệt. (3) **Không bao giờ làm hỏng hay chậm giao dịch nhập kho**: trong giao dịch chỉ ghi một dòng nhỏ cho mỗi (chi nhánh, mặt hàng) có đơn khách đang chờ; việc duyệt làm một lần lúc kết thúc (trigger hoãn như D80 / D83), mỗi đơn trong khối riêng, lỗi thì bỏ qua, hàng vẫn vào kho; hàng ra khỏi kho không kích hoạt gì. (4) **Báo văn phòng**: thông báo của đơn (`order.portal_submitted`) đổi thành "Đơn mới từ khách (đã tự duyệt): <khách>", cuối nội dung " — đã tự duyệt khi kho có hàng, đang điều phối giao"; và một **thông báo mới** `order.portal_auto_approved` "Đã tự duyệt đơn khách: <khách>" (số đơn · số mặt hàng · tiền · công trình, quyền `orders.read`, mở đơn, một lần mỗi đơn) để cả người đã đọc thông báo đầu cũng thấy chưa đọc; Quy tắc tự động có thêm sự kiện **"Đơn khách tự duyệt khi kho có hàng"**, mỗi chi nhánh đang hoạt động có sẵn quy tắc PUSH "Đơn khách tự duyệt khi kho có hàng → báo văn phòng" (như D89). (5) **Vẫn chưa đạt**: giữ "Chờ duyệt", cuối nội dung thông báo là " — chờ duyệt (<lý do mới nhất>)" — **thay**, không nối thêm (sửa luôn lỗi D79: sau một lần không đạt, lần đạt sau không đổi được nội dung). (6) **Lý do hạn mức nợ thì chờ duyệt tay**: đơn không tự duyệt được vì "vượt hạn mức nợ", "khách có nợ quá hạn" hoặc "khách chưa có hạn mức nợ" (lúc khách gửi hay lúc thử lại) **không bao giờ được thử lại tự động**, thông báo ghi " — chờ duyệt tay (<lý do>)", văn phòng bấm "Duyệt đơn"; chỉ đơn "kho chưa đủ hàng" (hoặc lỗi khác không do hạn mức) được thử lại, nên đơn chờ duyệt tay không chiếm chỗ trong 10 đơn mỗi giao dịch. Đơn nhân viên tạo (không qua cổng khách) không bị đụng tới. Không giới hạn giờ làm việc. Migration `20261116170000_d88_portal_reapprove_on_stock.sql` (`private.portal_auto_approve(uuid, uuid, boolean)`, `private.portal_manual_review`, `private.portal_reapprove_candidate`, trigger `inventory_movements_portal_reapprove`, `inventory_reservations_portal_reapprove`, `supply_allocations_portal_reapprove`, `sales_orders_portal_reapprove`, `private.flush_portal_reapprove`), test `supabase/tests/native/355_d88_portal_reapprove_on_stock.sql`.

> Quyết định Owner 16/11/2026: **D93** — **Luồng cài quy tắc gửi thông báo: một danh sách mọi thông báo, người nhận theo vai trò / người, tắt thông báo có sẵn, nhiều kênh, giờ yên lặng, thông báo đẩy cho khách** (concept "Quy tắc gửi thông báo": danh sách gộp, điện thoại, trình tạo 6 bước sáng / tối, xem trước trên điện thoại, giờ yên lặng, trạng thái trống / lỗi; Owner trả lời: (1) "Gửi cho ai": thêm **Chọn vai trò** và **Chọn người**, mặc định vẫn "theo quyền"; (2) thông báo có sẵn (việc mới, phiếu giao chờ người nhận, thông báo của thợ chính, giá của khách đổi, "Giá chung đổi", "Đơn giá công mới", tin cập nhật Owner soạn…) **Owner tắt được từng cái**; (3) một quy tắc gửi **nhiều kênh cùng lúc**; (4) **giờ yên lặng do Owner cài** (bật / tắt, giờ bắt đầu, giờ kết thúc, theo chi nhánh); (5) **không** làm trang "Ai đã bật thông báo trên máy"; (6) "Gửi thử" **chỉ tới máy của Owner**; bỏ kênh Telegram và Email khỏi quy tắc ("Email chỉ cho supabase authen thôi"); (7) thông báo chỉ trong app hiện trong danh sách kèm **"+ Báo về điện thoại"**; bổ sung thông báo đẩy cho khách — Owner: "được. Tất cả gợi ý kia ok"). **Quy tắc:** (1) **Một danh sách** ở Cài đặt › Quy tắc tự động, nhóm Bán hàng / Mua hàng / Giao hàng & điều phối / Thợ / Khách hàng / Công nợ & kho / Tin cập nhật; mỗi dòng: thông báo · khi nào gửi, ai nhận (kèm "N người · M máy đang bật"), gửi qua (Điện thoại, Webhook, Chuông trong app, Popup trang chủ), loại (Quy tắc / Có sẵn / Chỉ trong app), bật / tắt; lọc Tất cả / Báo về điện thoại / Chỉ trong app / Do anh/chị đặt; thẻ tóm tắt (máy nhân viên, máy khách, giờ yên lặng, gửi nền); tab Giờ yên lặng và Lịch sử gửi (30 lần gần nhất, thêm trạng thái "Chờ hết giờ yên lặng", "Đã gộp vào một tin"). Mọi loại thông báo trong app là một sự kiện quy tắc được; loại chưa có quy tắc là "Chỉ trong app", bấm **"+ Báo về điện thoại"** tạo ngay quy tắc PUSH "theo quyền" (sửa sau để chọn người). (2) **Trình tạo quy tắc 6 bước**: Khi nào (tìm, nhóm như danh sách) → Điều kiện (tổng tiền từ…, chỉ khi giao có vấn đề) → Gửi cho ai (Người phụ trách theo quyền / Chọn vai trò / Chọn người; người không có quyền xem việc đó bị khóa; người chưa bật máy được nhắc) → Gửi qua đâu (Điện thoại, Webhook — chọn được cả hai) → Xem trước (màn hình khóa điện thoại, nội dung mẫu; "Gửi thử cho tôi") → Lưu (tên, bật ngay); câu tóm tắt "Khi … → báo … qua …"; sửa quy tắc giữ `expectedVersion`, người khác vừa sửa thì "Tải bản mới". (3) **Người nhận không bao giờ lộ việc:** chọn vai trò / người chỉ thu hẹp — máy chỉ nhận khi người đó có quyền của thông báo trong chi nhánh (`private.login_has_permission`), và thông báo riêng của một người (việc của thợ) chỉ tới đúng người đó. (4) **Thông báo có sẵn tắt được** theo chi nhánh (mặc định bật): Việc mới (có sẵn), Phiếu giao chờ người nhận, Thợ chính: việc chờ người / thợ từ chối, Đơn giá công mới, Giá của khách đổi, Giá chung đổi, Tin cập nhật anh/chị soạn và 7 thông báo của khách dưới đây; **tắt chỉ dừng báo về điện thoại**, thông báo trong app / popup vẫn hiện (ghi rõ trên màn hình). Quy tắc PUSH đang bật cho cùng sự kiện vẫn gửi thay bản có sẵn (như D80). (5) **Giờ yên lặng** (mặc định tắt; bật thì đề xuất 21:00–06:30): trong giờ yên lặng thông báo đẩy được giữ lại (vẫn vào chuông trong app), hết giờ mỗi máy nhận **một tin gộp** "Trong giờ yên lặng có N thông báo" (một tin thì gửi nguyên tin); **ngoại lệ vẫn báo ngay** do Owner chọn, mặc định: việc của thợ (việc mới, phiếu giao chờ người nhận, thông báo của thợ chính) và giao thiếu / không giao được; có thể thêm "Đơn khách mới". Áp dụng cho máy nhân viên, thợ và khách; không áp dụng cho webhook và "Gửi thử". (6) **Gửi thử** (ở danh sách và bước Xem trước) chỉ tới máy của chính người bấm, gửi ngay, không tới người nhận thật, không gọi webhook. (7) **Bỏ Telegram và Email khỏi quy tắc**; Webhook giữ, đứng sau. Email đăng nhập của Supabase Auth và email chào mừng khách đăng ký không đổi. Migration đổi quy tắc TELEGRAM / EMAIL cũ (Production không có) thành quy tắc PUSH đang tắt có hậu tố "(đã tắt, D93)", việc chưa gửi của hai kênh đó đóng DEAD; hàng đợi không nhận kênh TELEGRAM / EMAIL nữa. (8) **Thông báo đẩy cho khách** (máy khách đã bật "Thông báo trên điện thoại" ở trang Tài khoản cổng khách, trình duyệt hoặc app Android; mỗi cái Owner tắt được; chỉ dữ liệu của chính khách đó; tin có tiền chỉ tới **Chủ tài khoản và Kế toán**, "Người nhận hàng" chỉ nhận tin giao hàng không có số tiền, theo D83): Đơn đã được duyệt ("SO-… đã duyệt, dự kiến giao HH:MM DD/MM", kể cả đơn tự duyệt D79); Xe đang đến ("Xe <biển số> đang chở hàng tới <công trình>", khi phiếu chuyển sang đang giao); Đã giao xong (văn phòng xác nhận giao đủ, ghi "Có ảnh xác nhận" khi có ảnh); Giao thiếu / không giao được (kèm lý do tài xế ghi); Đã nhận tiền (số tiền và số còn nợ); Nhắc nợ đến hạn (08:30 mỗi sáng, nợ quá hạn / đến hạn hôm nay / đến hạn trong 3 ngày, một tin mỗi khách mỗi ngày); Đơn bị hủy (cửa hàng hủy, kèm lý do như trên cổng; khách tự hủy thì không báo). Mỗi tin mở đúng trang cổng khách (đơn hàng / công nợ). Migration `20261116180000_d93_notification_rules.sql` (bảng `automation_rule_recipients`, `notification_builtin_settings`, `notification_quiet_hours`; cột `automation_rules.channels`, `recipient_mode`; trạng thái hàng đợi `HELD`, `MERGED`; RPC `save_automation_rule`, `automation_overview`, `test_automation_rule`, `send_test_push`, `set_builtin_push`, `save_quiet_hours`; lịch `hx-quiet-pushes` mỗi phút, `hx-customer-debt-push` 08:31), test `supabase/tests/native/356_d93_notification_rules.sql` (sửa 215, 349, 352 chỗ dùng Telegram / Email). **Owner trả lời bổ sung 16/11/2026:** (a) "có" — **không gửi thông báo đẩy cho khách** (đơn đã duyệt, xe đang đến, đã giao xong, giao thiếu / không giao được, đơn bị hủy, đã nhận tiền) với **đơn nhập từ sổ bán hàng hằng ngày** (điều khoản đơn "Sổ <tab> dòng <TT> · …"), phiếu giao của đơn đó và tiền gắn với nó (phiếu thu "Trả trước đơn <số>" của đơn đó, hoặc phiếu thu chỉ cấn trừ nợ của đơn / việc dịch vụ nhập từ sổ); thông báo trong app và thông báo cho nhân viên vẫn chạy; (b) "Ok" — giờ yên lặng mặc định tắt, bật thì đề xuất 21:00–06:30 (giữ nguyên); (c) "ok" — **nhắc nợ quá hạn 3 ngày một lần** (ngày quá hạn thứ 1, 4, 7… tính từ hạn cũ nhất), đến hạn trong 3 ngày / hôm nay vẫn nhắc mỗi ngày; (d) "ok" — "Giao thiếu / không giao được" chỉ ghi **lý do tài xế**, không có thì "Cửa hàng sẽ liên hệ lại" (không bao giờ lấy ghi chú phiếu). Migration `20261116200000_d93_d94_owner_followups.sql`, test `supabase/tests/native/358_d93_d94_owner_followups.sql`.

> Quyết định Owner 17/11/2026: **D98** — **Cổng khách: "Báo cáo hàng đã đặt" và thông báo tóm tắt sáng hôm sau** (khách góp ý: hôm nay đặt 5 loại vật liệu nhưng trên cổng thấy 5 đơn riêng, muốn cuối ngày xem được hôm đó mình đã đặt những gì; Owner duyệt concept ngày 17/11/2026, bản 3). Nguyên nhân: đơn khách tự đặt trên cổng là một đơn nhiều món, còn đơn khách nhắn Zalo / gọi điện được cửa hàng ghi vào sổ và lệnh nhập sổ hằng ngày tạo một đơn cho mỗi dòng sổ; cổng khách chưa có chỗ nào gộp theo ngày. Không đổi cách tạo đơn hay lệnh nhập sổ (mỗi dòng sổ vẫn là một đơn, giữ phiếu giao và tài xế riêng). **Quy tắc:** (1) **Một route báo cáo trong cổng khách** `/customer/reports/ordered?from=YYYY-MM-DD&to=YYYY-MM-DD` (mặc định Hôm nay), dùng khung và giao diện cổng khách như báo cáo "vật tư đã nhập trong ngày", không dùng giao diện quản trị; có **tab "Báo cáo" trên thanh dưới** của cổng khách (Trang chủ · Đơn hàng · Đặt · Báo cáo · Công nợ · Tôi; người nhận hàng: Trang chủ · Đơn hàng · Báo cáo · Tôi) và trên menu trái ở màn rộng; trang Đơn hàng giữ nguyên Hàng hóa / Dịch vụ. (2) **Nội dung báo cáo** (RPC `customer_portal_ordered_report(target_customer_id, from_day, to_day)`, SECURITY DEFINER, kiểm thành viên cổng giống `customer_portal_order`; sai quyền → `forbidden`; kỳ thiếu, `from_day > to_day` hoặc quá 92 ngày → `invalid_report_period`; `anon` không gọi được): số đơn (không tính đơn đã hủy, đếm riêng `cancelled_count`), số loại hàng, số loại đã giao đủ; **hàng đã đặt gộp theo vật tư + đơn vị đặt** (số lượng đặt, đã giao, còn lại, tiền) kèm các đơn nguồn (số đơn, ngày, số lượng, trạng thái); danh sách theo ngày (mới nhất trước); các việc dịch vụ của khách tạo trong kỳ (D75, không tính việc đã hủy). "Đã giao" chỉ tính số lượng **đã nhận** của phiếu giao đã **VERIFIED**, quy ngược về đơn vị đặt bằng hệ số quy đổi của dòng đơn. Đơn nháp khách đặt trên cổng đang chờ duyệt vẫn tính là đã đặt (trạng thái `DRAFT`, như danh sách đơn của khách). Tổng tiền là tiền hàng của các đơn trong kỳ, tiền dịch vụ tách riêng theo từng việc (việc chưa xác minh khối lượng chưa có tiền). (3) **Ngày của một đơn là `created_at` quy theo giờ Việt Nam** (`private.business_today(created_at)`, D96); đơn nhập từ sổ đã được đặt `created_at` theo ngày sổ nên khớp. (4) **Tiền theo vai trò như `private.customer_order_extras`**: chỉ chủ tài khoản (`OWNER`) và người lo tiền (`FINANCE_CONTACT`) thấy tiền; người nhận hàng (`RECEIVER`) chỉ thấy hàng và số lượng, kết quả của RPC **không có** trường tiền nào (`show_money = false`), file xuất cũng không có cột tiền. (5) **Thông báo 08:46 sáng hôm sau** (pg_cron `hx-customer-ordered-summary`, `46 1 * * *` UTC, sau lệnh nhập sổ 7h và sau nhắc nợ 08:31; `private.customer_daily_order_summary`, khóa `customer.daily_summary`): mỗi khách có đơn chưa hủy trong ngày hôm trước nhận **một** thông báo đẩy (mỗi khách mỗi ngày một lần, chạy lại không trùng) — tiêu đề "Hàng anh/chị đặt ngày DD/MM", nội dung tối đa 3 món đầu ("Cát đen 2 xe · Gạch đặc 1.000 viên · Xi măng PC30 10 bao", thêm "· và N món khác"), chủ tài khoản và người lo tiền thêm "· Tổng …" còn người nhận hàng không; bấm mở đúng kỳ ở trang báo cáo; theo giờ yên lặng như các thông báo khác. (6) **Ngoại lệ có chủ đích cho luật D93** "không đẩy thông báo cho khách với đơn nhập từ sổ": đơn nhập sổ **được tính** trong báo cáo và trong thông báo tóm tắt; luật D93 vẫn giữ cho thông báo từng đơn (duyệt / hủy / giao / thu tiền). (7) **Tắt được trong Cài đặt → Quy tắc tự động**: thêm khóa `customer.daily_summary` vào các thông báo có sẵn (`notification_builtin_settings`, mặc định bật), nhãn "Tóm tắt hàng đã đặt hôm trước (cho khách) · 08:46 mỗi sáng". (8) **Thứ tự đơn trên cổng khách**: `customer_portal_snapshot` trả đơn theo thời điểm tạo mới nhất trước (trước đây theo `id` uuid, không theo thời gian). (9) **Giao diện / xuất file** (do UXUI.md UX-CUST-010 quy định): chọn kỳ, 4 ô tóm tắt, thẻ từng loại hàng, lọc theo ngày, xuất Excel / CSV, dòng "Cập nhật đến …"; không làm APK mới (chỉ web + cơ sở dữ liệu). Migration `20261117140000_d98_ordered_report.sql` (chỉ thêm; chưa áp lên Production / QA); test `supabase/tests/native/390_d98_ordered_report.sql`.
> Quyết định Owner 17/11/2026: **D97** — **Làm cứng bảo mật theo bản rà soát 16/11/2026** (Owner: "Ok giờ hãy fix các điểm chú ý"). **Quy tắc:** (1) **Đặt lại mật khẩu tài khoản cổng khách** chỉ khi người bấm có `customers.manage` ở chi nhánh của khách **và** ở mọi chi nhánh có khách đang dùng tài khoản đó; tài khoản nhân viên không bao giờ đặt lại qua đường này (RPC `authorize_portal_password_reset`); "Tạo tài khoản cổng khách" không gắn được tài khoản đang thuộc khách ở chi nhánh người tạo không quản lý (`portal_user_other_branch`). (2) **Giới hạn số lần thử** (bảng `private.rate_limit_hits`, RPC `hit_rate_limit` chỉ service role; khóa là SHA-256 của địa chỉ IP / tên đăng nhập): đăng nhập (cả 3 tab) 30 lần / 15 phút mỗi địa chỉ IP và 10 lần / 15 phút mỗi tên đăng nhập → "Thử quá nhiều lần. Chờ 15 phút rồi thử lại."; tự đăng ký 5 lần / giờ mỗi IP, quên mật khẩu 5 lần / giờ mỗi email và 20 lần / giờ mỗi IP → "Thử quá nhiều lần. Chờ 1 giờ rồi thử lại."; bộ đếm không gọi được thì không chặn. Trợ lý AI: tối đa 60 câu hỏi / người / giờ. Lời báo "Email này đã có tài khoản" khi đăng ký giữ nguyên. (3) **Webhook** của quy tắc tự động chỉ tới tên miền công khai https (đuôi chữ cái); từ chối mọi địa chỉ IP viết số / hex / IPv6, tên nội bộ và tên DNS "đại diện" như nip.io, sslip.io, tên chứa địa chỉ IP. (4) **Thông báo trên trình duyệt** chỉ lưu địa chỉ của dịch vụ đẩy thật (Google FCM, Mozilla, Windows, Apple); địa chỉ đã thuộc tài khoản khác chỉ chuyển sang khi đúng trình duyệt đó (cùng khóa), thành dòng mới; khác thì từ chối. (5) Thùng ảnh nội bộ `delivery-proofs` (JPG, PNG, WEBP, HEIC/HEIF, PDF) và `inventory-evidence` (JPG, PNG, WEBP, PDF) tối đa 10 MB một tệp; trang phiếu giao báo trước "Chỉ nhận ảnh (JPG, PNG, WEBP, HEIC) hoặc PDF, tối đa 10 MB.". (6) **Tài khoản còn mật khẩu tạm** bị chặn cả ở Data API (`password_change_required`) cho tới khi đổi mật khẩu; chỉ còn các lượt đọc kiểm tra tab khi đăng nhập. (7) Webhook SePay: từ chối thân yêu cầu quá 32.000 byte trước khi đọc, chữ ký sai định dạng; khi đặt biến `SEPAY_WEBHOOK_SECRET` (cùng giá trị với Vault `hx_sepay_webhook_secret`) thì app so chữ ký trước khi gọi database, database vẫn kiểm lại. (8) Gói gửi qua app (`/api/automation/deliver`) hợp lệ 5 phút; cùng một việc chỉ gửi một lần trong thời gian đó (gói lặp lại được trả "đã gửi", không gửi lần hai). (9) Vai trò ẩn danh (chưa đăng nhập) chỉ chạy được hook `require_active_api_actor` trong schema public; gỡ extension `http` không dùng. (10) Header HSTS `max-age=63072000; includeSubDomains` (trừ môi trường dev); mọi route POST dùng cookie (cổng thợ / khách, GPS, đăng xuất, xuất báo cáo) từ chối yêu cầu do trang của site khác gửi ("Nguồn yêu cầu không hợp lệ."); chạm thông báo chỉ mở trang của app. Migration `20261117120000_d97_portal_password_reset.sql` … `20261117129000_d97_anon_execute.sql`; test `supabase/tests/native/380`–`386_d97_*.sql`.
> Quyết định Owner 16/11/2026: **D96** — **Sửa các điểm chú ý về tiền, hạn mức và thông báo** (rà soát luồng nghiệp vụ 16/11; Owner: "Ok giờ hãy fix các điểm chú ý", chọn các phương án đề xuất). **Quy tắc:** (1) **Ngày nghiệp vụ theo giờ Việt Nam** (SPEC-DASH-005): hạn nợ khách khi xác minh giao (ngày xác minh + số ngày nợ), kiểm "nợ quá hạn" khi giữ hạn mức / duyệt vượt hạn mức / cổng khách, hạn nợ NCC khi nhận hàng (ngày nhận) và giao thẳng, năm trong số phiếu nhận `PR-` tính bằng `private.business_today()` = ngày `Asia/Ho_Chi_Minh`; không đổi múi giờ database. (2) **Tiền trả trước trả nợ của chính đơn**: khi xác minh giao tạo công nợ cho đơn, tiền "Trả trước đơn <số đơn>" (D25, khoản ứng trước của khách) chưa dùng được tự phân bổ vào công nợ đó, phiếu thu cũ trước, không quá số còn nợ, qua cùng lõi phân bổ (khóa phiếu thu, sổ ứng trước), có nhật ký `payment.allocated`; đơn trả trước đủ không thành nợ quá hạn, không bị nhắc nợ. Khi giữ hạn mức, tiền khách đã trả chưa dùng (mọi khoản ứng trước còn lại) được trừ khỏi dư nợ (SPEC-CRE-001); khách **chưa có hạn mức** vẫn bị từ chối như cũ, trừ khi số tiền đó phủ hết dư nợ cùng đơn này (đơn không bán chịu). Cam kết hạn mức vẫn giữ đủ giá trị đơn. (3) **Nhả cam kết còn dư**: khi một lần xác minh làm dòng đơn đủ số lượng đặt (nhận ≥ đặt) mà tính tiền ít hơn, phần cam kết còn lại của dòng được nhả (đã dùng + đã nhả = giá trị dòng; giao 10 bao, tính 9 → nhả 100.000 ₫); "Đóng phần còn lại" cũng dùng được khi đơn đã giao đủ nhưng còn giữ hạn mức. (4) **Xác nhận đơn kiểm phiên bản**: `confirm_sales_order(target_order_id, expected_draft_version, operation_id)` từ chối bản nháp đã bị sửa sau khi màn hình tải (`sales_order_confirm_stale_version` → "Đơn vừa được người khác sửa. Tải lại để xem bản mới."); dạng cũ hai tham số chỉ còn cho hàm trong database (tự duyệt đơn cổng khách D79/D88). (5) **Đảo phiếu thu từ SePay**: đảo phiếu thu có giao dịch ngân hàng đưa giao dịch về "Chờ xử lý" (lý do `reversed`, bỏ liên kết khách / đơn / yêu cầu / phiếu thu, nhật ký `bank_transaction.reopened`) và đảo bản ghi đối soát bằng một dòng âm bất biến; kế toán "Ghi thu" lại cho đúng khách từ hàng chờ. (6) **Hàng gửi thông báo**: thiếu pg_net / địa chỉ app / khóa gửi cũng tính một lần thử (DEAD sau 6 lần như lỗi gửi); thông báo đẩy chưa gửi được sau 12 giờ (thông báo chung và nhắc nợ: 24 giờ) chuyển DEAD "Quá hạn, không gửi nữa"; webhook giữ quy tắc theo số lần thử. (7) **Lý do giao thiếu cho khách**: thông báo "Giao thiếu / Chưa giao được" không bao giờ hiện ghi chú nội bộ khi bỏ bước "Đã tới nơi" ("Nhân viên báo giao thay thợ", "Thợ chưa bấm Đã tới nơi"); chỉ hiện lý do người báo gõ, không có thì "Cửa hàng sẽ liên hệ lại"; trang phiếu giao chỉ ghi ghi chú nội bộ khi database cần lý do. (8) **Chốt chấm công**: kỳ còn ca đã vào mà chưa ra bị từ chối ("Còn N ca chưa ra ca trong kỳ. Sửa chấm công trước khi chốt."), không tự khép. Migration `20261117110000`…`20261117110600` (`_d96_*`); test `supabase/tests/native/370`…`375_d96_*.sql`.

# Spec.md — HIỀN XA ERP V2

> **Bộ tài liệu:** `HX-V2-DOCSET-4.4`  
> **Giao thức đồng bộ:** `SYNC-4.4`  
> **File sở hữu:** Yêu cầu sản phẩm, nghiệp vụ, dữ liệu, bảo mật, hiệu năng và tiêu chí nghiệm thu  
> **Mục đích:** Mô tả chính xác hệ thống phải làm gì và những điều tuyệt đối không được sai.

---


# SPEC-000 — Luật sử dụng tài liệu

## SPEC-000.1 — Quyền sở hữu thông tin

`Spec.md` là file duy nhất được phép sở hữu:

- phạm vi sản phẩm;
- thuật ngữ nghiệp vụ;
- thực thể nghiệp vụ;
- quy tắc nghiệp vụ;
- invariant;
- yêu cầu dữ liệu;
- yêu cầu backend ở mức hợp đồng;
- yêu cầu bảo mật;
- ngân sách hiệu năng;
- hành vi lỗi;
- tiêu chí nghiệm thu;
- Definition of Done.

Không ghi vào `Spec.md`:

- phase hiện tại;
- task hiện tại;
- SHA/commit hiện tại;
- module nào đã code xong;
- log kiểm thử;
- benchmark thực đo;
- bố cục chi tiết từng màn;
- checklist thực thi.

Các nội dung trên lần lượt thuộc `tasks.md`, `implementation.md`, `UXUI.md`, `plan.md`.

## SPEC-000.2 — Ưu tiên yêu cầu và xử lý mâu thuẫn

Chỉ thị mới nhất của người dùng quyết định ý định sản phẩm; `Spec.md` ghi lại ý định đã được duyệt. Quy định an toàn và quyền công cụ của môi trường vẫn có hiệu lực.

Nếu code, UX hoặc kế hoạch khác Spec: ghi `CONFLICT`, xác định phía sai rồi sửa trong phạm vi được phép; **không mặc định code sai trước khi kiểm tra Spec có lỗi/mâu thuẫn hay không**. Không sửa Spec để hợp thức hóa lỗi triển khai. Chỉ người dùng mới phê duyệt thay đổi nghiệp vụ có hậu quả tài chính, dữ liệu hoặc quyền.

Sự thật triển khai lấy từ mã nguồn/cơ sở dữ liệu được kiểm tra và bằng chứng gắn phiên bản. Báo cáo người dùng và dữ liệu chưa kiểm tra phải được ghi đúng loại bằng chứng trong `implementation.md`.

## SPEC-000.3 — Legacy

V1 đã được lưu trữ riêng trong Git history/branch/tag.

V2:

```text
GIỮ LỊCH SỬ
GIỮ DỮ LIỆU CẦN BẢO TOÀN
XÂY LẠI APPLICATION SOURCE
```

Không coi implementation V1 là kiến trúc chuẩn của V2.

Legacy chỉ dùng để:

- xác minh business rule;
- xác minh dữ liệu cần migration;
- tham khảo test case;
- điều tra lịch sử khi có chênh lệch.

---

# SPEC-005 — Bài toán người dùng và điều kiện kiểm chứng

## SPEC-PRODUCT-001 — Điều đã biết và điều chưa được chứng minh

**Đã được người dùng nêu:** phiên bản cũ không được khách hàng chấp nhận; khó hiểu/phân quyền có lỗi; cần màn bán hàng, mua hàng, khách hàng có cách thao tác kiểu Sapo; người dùng trung niên và ít quen phần mềm; chủ cần xem lãi/công nợ và bấm thẳng vào chi tiết. Đây là thông tin từ cuộc trao đổi, chưa phải kết quả nghiên cứu quan sát độc lập.

**Giả thuyết thiết kế:** danh sách → tạo mới → chi tiết, nhãn tiếng Việt, giá tự lấy theo khách và một hành động chính sẽ giảm thao tác sai. Phải kiểm chứng bằng bài thử ở `UX-TEST-001`; không coi prototype đẹp là đã xác thực.

## SPEC-PRODUCT-002 — Việc người dùng cần hoàn thành

| Người dùng | Việc cần xong | Bằng chứng sản phẩm có giá trị |
|---|---|---|
| Nhân viên bán hàng | Nhận đơn qua điện thoại/Zalo, chọn đúng khách/công trình, đúng giá và đơn vị | Tạo được đơn mà không hỏi người quản lý giá từng dòng; xem lại đơn cũ không đổi giá |
| Mua hàng/điều phối | Chọn kho hoặc nhà cung cấp gần công trình | Một liên kết đơn bán–đơn mua–phiếu giao, không nhập lại giá bán ở hai nơi |
| Kho/thợ/tài xế | Biết lấy/giao/làm gì, báo lượng thực và bằng chứng | Không phải hiểu công nợ hay kế toán; thao tác không yêu cầu bấm khi đang lái |
| Tài chính | Thu một khoản trả nhiều đơn, sửa sai có dấu vết | Phân bổ đúng, không ghi trùng, không mất lịch sử |
| Chủ/quản lý | Xem kết quả kinh doanh và khoản cần thu/chi | Từ một dòng công nợ mở đúng hồ sơ bằng một thao tác, không tìm lại |
| Khách | Xem báo giá, tiến độ và khoản phải trả | Không cần thuật ngữ nội bộ; gửi biên nhận không bị hiểu là tiền đã được xác minh |

## SPEC-PRODUCT-003 — Phạm vi và ưu tiên

Không bỏ các chức năng đã chốt. Xây và nghiệm thu theo lát cắt luồng thật thay vì chấm điểm hoàn tất theo số màn hình.
- Lõi bắt buộc: xác thực/quyền; danh mục/đơn vị; khách/công trình/giá; báo giá (đang tắt theo quyết định Owner D1 ngày 15/10/2026, xem SPEC-140); bán–mua–giao; kho; công nợ/thu chi; Dashboard.
- Phần vận hành nối tiếp: thợ, dịch vụ, thu nhập/hoa hồng, cổng khách.
- Tích hợp phải có nhưng chỉ bật khi điều kiện đủ: lộ trình/GPS/chat, hóa đơn điện tử. Thiếu API không cho phép đánh dấu tích hợp thật đã đạt.
- Ngoài phạm vi: khai/nộp thuế, kế toán pháp định đầy đủ, ứng dụng di động chạy nền liên tục, bộ máy cấu hình quy trình tổng quát.

## SPEC-PRODUCT-004 — Ràng buộc đã chốt không được làm rơi

Một repository hiện hữu; một ứng dụng Next.js + TypeScript trên một Vercel project; **một Supabase Cloud Production**. Không tạo Cloud staging/preview/database nhánh. Kiểm thử dùng PostgreSQL/Supabase cục bộ cô lập. Giữ dữ liệu thật, Auth và Storage; làm lại mã ứng dụng trên `main`, V1 chỉ tra cứu ở archive.

Bộ canonical từ DOCSET 4.4 có đúng **năm file**:

- `Spec.md` — product/business/data/security/performance/acceptance contract;
- `UXUI.md` — interaction/layout/navigation contract;
- `plan.md` — execution order, audit/check/token strategy;
- `tasks.md` — current work only;
- `implementation.md` — observed reality/evidence/gap status.

Không dùng `acceptance.md` riêng trong DOCSET 4.4; acceptance behavior bắt buộc nằm trong `Spec.md`, còn UX acceptance nằm trong `UXUI.md`. Không tạo Master/ADR/QA-handoff Markdown mới.

## SPEC-PRODUCT-005 — Các quyết định còn cần chủ xác nhận

Các lựa chọn dưới đây không được mô hình tự biến thành chính sách tài chính đã duyệt:

| Quyết định | Đề xuất để chạy thử cục bộ | Khóa trước khi dùng thật |
|---|---|---|
| POLICY-CREDIT | Công thức giữ hạn mức tại SPEC-CRE-001; chặn nợ quá hạn trừ phê duyệt | R4 |
| POLICY-CUSTODY | Ghi hàng rời kho tại bàn giao, theo dõi đang đi đường | R6 |
| POLICY-BILLING | Ghi phải thu khi xác minh lượng tính tiền; không chờ khách đăng nhập | R6 |
| POLICY-COST | Giá vốn bình quân liên hoàn; chi phí trực tiếp phân loại duy nhất | R6/R7 |
| POLICY-PAYROLL | Quy tắc riêng từng người, chưa có cấu hình thì không sinh tiền | R8 |
| POLICY-COMMISSION | Chưa tự gán tỷ lệ/cơ sở hoa hồng | R8 |
| POLICY-INVOICE | Thời điểm/loại hóa đơn và provider cần người phụ trách thuế xác nhận | R11 |

Task cấu hình/giả lập được triển khai trước. Hành động thật chịu tác động phải `DEPENDENCY_LOCKED` cho đến khi có phê duyệt ghi trong `tasks.md`; không đánh dấu cả dự án đã đủ điều kiện vận hành.

---


# SPEC-006 — Khóa tuân thủ tài liệu cho Codex

## SPEC-DOC-001 — Tài liệu là hợp đồng triển khai

Trong phạm vi dự án này, Codex phải coi bộ tài liệu hiện hành là **hợp đồng bắt buộc**, không phải tài liệu tham khảo tùy chọn.

Thứ tự áp dụng:

```text
chỉ thị mới nhất của Owner trong cuộc làm việc hiện tại
→ Spec.md
→ UXUI.md khi chạm trải nghiệm/giao diện
→ plan.md
→ tasks.md
→ implementation.md chỉ để biết trạng thái thực tế
```

Các chỉ dẫn hệ thống/công cụ của môi trường vẫn có ưu tiên cao hơn khi bắt buộc về an toàn hoặc khả năng thực thi.

Codex không được dùng:
- sở thích kiến trúc cá nhân;
- "best practice" chung chung;
- code V1;
- convention của framework;
- suy đoán về tương lai;

để âm thầm thay đổi yêu cầu trong bộ tài liệu.

## SPEC-DOC-002 — Không tự phát minh yêu cầu

Nếu tài liệu không nói một behavior là bắt buộc, Codex không được tự biến behavior đó thành requirement.

Đặc biệt không tự thêm:
- bước duyệt;
- trạng thái;
- bảng;
- role;
- permission;
- service;
- queue;
- cache;
- provider;
- workflow;
- field bắt buộc;
- business rule;
- default tài chính;
- data retention;
- automation.

Chỉ được thêm chi tiết kỹ thuật nhỏ khi:
1. cần thiết để implementation chạy đúng contract;
2. không thay đổi observable behavior;
3. không mở rộng scope;
4. không tạo source of truth mới;
5. phù hợp ranh giới kiến trúc trong SPEC-510/520/530.

## SPEC-DOC-003 — Không tự sửa tài liệu để khớp code

Trong BUILD_ONLY, Codex không được tự sửa `Spec.md`, `UXUI.md`, `plan.md`, `tasks.md` để hợp thức hóa implementation.

Chỉ được:
- cập nhật trạng thái thực tế/bằng chứng trong `implementation.md`;
- cập nhật trạng thái task được phép trong `tasks.md` nếu plan yêu cầu.

Nếu implementation cần thay requirement/UX/roadmap để tiếp tục:
```text
DOC_CONFLICT
→ nêu ID bị ảnh hưởng
→ nêu lựa chọn tối thiểu
→ BLOCK phần chịu ảnh hưởng
→ chờ Owner quyết định
```

Không silent rewrite.

## SPEC-DOC-004 — Sai khác giữa code và tài liệu

Khi code hiện tại khác tài liệu:
- không mặc định code đúng;
- không mặc định tài liệu đúng một cách mù;
- đối chiếu chỉ thị Owner và source thực;
- nếu khác biệt là implementation defect → sửa code;
- nếu khác biệt cho thấy requirement cần đổi → `DOC_CONFLICT`, chờ Owner.

Legacy/V1 không được dùng làm lý do để giữ behavior trái V2.

## SPEC-DOC-005 — Không tự mở rộng scope khi thấy vấn đề lân cận

Codex có thể ghi nhận vấn đề lân cận nhưng không sửa ngoài task/lô đang mở trừ khi vấn đề đó:
- trực tiếp làm task hiện tại sai;
- tạo lỗi dữ liệu/quyền/nghiệp vụ nghiêm trọng;
- và có thể sửa tối thiểu trong cùng contract.

Nếu không, ghi `ADJACENT_FINDING` trong log và để nguyên.

## SPEC-DOC-006 — Mọi task phải truy được về contract

Trước khi sửa code, task phải xác định được:

```text
TASK
→ CONTEXT PACK
→ SPEC/UX contract liên quan
→ source thực bị ảnh hưởng
```

Nếu không xác định được requirement/risk nào biện minh cho thay đổi, không thực hiện thay đổi đó.

Không viết code "tiện thể", "chuẩn hóa luôn", "để sau dùng", hoặc "cho sạch kiến trúc".

## SPEC-DOC-007 — Default an toàn khi còn mơ hồ

Nếu mơ hồ chỉ liên quan chi tiết kỹ thuật nội bộ không observable, chọn phương án nhỏ nhất phù hợp SPEC-ARCH và ghi ngắn trong implementation khi đáng kể.

Nếu mơ hồ ảnh hưởng:
- tiền;
- số lượng;
- kho;
- công nợ;
- giá;
- quyền;
- dữ liệu khách;
- source of truth;
- state transition;
- migration;
- Production;
- observable UX chính;

thì không đoán:
```text
DOC_CONFLICT / HUMAN_ACTION_REQUIRED
```



## SPEC-DOC-008 — Quyết định đã khóa không được phân tích lại

Khi một quyết định đã được Spec/plan khóa và DOCSET không đổi, Codex phải dùng quyết định đó, không mở lại vòng so sánh phương án.

Ví dụ đã khóa:
- modular monolith;
- function-first;
- explicit FK cho source authoritative;
- không event bus/saga nội bộ;
- không generic repository/service framework;
- không cache/projection trước bằng chứng;
- không job/outbox trước nhu cầu async thật;
- Sapo-like interaction chứ không clone Sapo;
- acceptance tách khỏi BUILD_ONLY.

Không được lặp lại các câu hỏi kiểu “có nên dùng microservice/CQRS/generic repository/Redis/queue/cache không?” trừ khi Owner thay Spec hoặc bằng chứng thực tế chứng minh contract hiện tại không thể đáp ứng yêu cầu. Khi đó ghi `DOC_CONFLICT`, không tự đổi kiến trúc.

## SPEC-DOC-009 — Audit và bằng chứng được tái sử dụng cho tới khi bị vô hiệu

Một audit/check có bằng chứng gắn đúng phạm vi được phép tái sử dụng nếu không có trigger liên quan thay đổi. Không audit lại chỉ vì chuyển task/phase.

Trigger điển hình:
- tài liệu contract thay đổi → invalid document-context;
- AGENTS/CLAUDE/instruction áp dụng thay đổi → invalid instruction audit;
- deployment/CI/branch config thay đổi → invalid deploy guard;
- migration/schema thay đổi → invalid schema snapshot;
- RLS/grant/view/function/storage policy thay đổi → invalid security snapshot;
- source/test/dependency/config liên quan thay đổi → invalid check tương ứng;
- path move/delete → invalid path registry;
- release candidate đổi → invalid release QA của candidate cũ.

Không có trigger → dùng bằng chứng hiện có, không re-read/re-run/re-reason.

## SPEC-DOC-010 — Không tạo reasoning work nếu task đã đủ quyết định

Nếu task đã có đầu ra, bước làm, ranh giới, context pack, risk tag và source path đã registry thì không tạo thêm proposal/plan/architecture review trước khi code.

Flow chuẩn:

```text
load context cần thiết
→ resolve source
→ implement
→ focused checks
→ log delta
```

Không brainstorm nhiều phương án rồi chọn lại phương án Spec đã khóa.

# SPEC-010 — Product North Star

Hiền Xa ERP V2 phải giúp người dùng trả lời nhanh các câu hỏi vận hành:

1. Hôm nay việc gì cần xử lý?
2. Đơn nào đang chờ báo giá, xác nhận, giao hoặc thanh toán?
3. Công trình nào đang hoạt động?
4. Mỗi dòng hàng lấy từ kho hay nhà cung cấp?
5. Xe/người nào đang chịu trách nhiệm?
6. Đã giao/làm thực tế bao nhiêu?
7. Khách còn nợ bao nhiêu và khoản nào quá hạn?
8. Hiền Xa còn phải trả nhà cung cấp bao nhiêu?
9. Lương/hoa hồng nào đã được ghi nhận nhưng chưa trả?
10. Doanh thu, chi phí và lợi nhuận trong kỳ là bao nhiêu?
11. Hóa đơn nào cần phát hành/xử lý?
12. Vấn đề nào đang chặn tiến độ?

Nguyên tắc:

```text
DỮ LIỆU QUAN TRỌNG
→ NHÌN THẤY NGAY

CHI TIẾT
→ MỞ KHI CẦN

NGHIỆP VỤ QUAN TRỌNG
→ CÓ NGUỒN SỰ THẬT DUY NHẤT
```

---

# SPEC-020 — Phạm vi sản phẩm

## SPEC-020.1 — Lĩnh vực

Hệ thống phục vụ:

- vật liệu xây dựng;
- vận chuyển;
- máy móc;
- phá dỡ;
- đào móng;
- dịch vụ công trình;
- bán hàng;
- mua hàng;
- kho;
- giao hàng;
- công nợ;
- nhân công;
- thu nhập;
- hóa đơn;
- hội thoại nghiệp vụ.

## SPEC-020.2 — Ba bề mặt

```text
/admin
/work
/customer
```

### `/admin`

Dành cho:

- chủ doanh nghiệp;
- quản lý;
- kinh doanh;
- mua hàng;
- kho;
- điều phối;
- tài chính;
- nhân sự;
- quản trị hệ thống.

### `/work`

Dành cho:

- tài xế;
- công nhân;
- người vận hành máy;
- nhân sự hiện trường.

### `/customer`

Dành cho:

- khách hàng;
- chủ công trình;
- người đại diện khách;
- người nhận hàng được phép.

## SPEC-020.3 — Ngoài phạm vi

Không mặc định xây:

- hệ thống kế toán pháp định đầy đủ;
- khai thuế tự động;
- tự động nộp thuế;
- hệ thống lương pháp lý toàn diện;
- tối ưu tuyến đường tự quyết định thay con người;
- theo dõi GPS như nguồn trạng thái giao hàng;
- hội thoại như nguồn thay đổi nghiệp vụ;
- kiến trúc nhiều dịch vụ độc lập khi chưa cần.

---

# SPEC-030 — Thuật ngữ chuẩn

| Thuật ngữ | Nghĩa |
|---|---|
| Khách hàng | Bên mua hàng/dịch vụ |
| Công trình | Địa điểm hoặc site gắn với khách |
| Báo giá | Đề nghị thương mại có revision |
| Đơn bán | Cam kết bán đã tạo trong hệ thống |
| Đơn mua | Cam kết mua với nhà cung cấp |
| Phân bổ nguồn | Quyết định dòng hàng lấy từ kho hoặc nhà cung cấp |
| Phiếu giao | Đơn vị thực thi giao hàng |
| Phải thu | Khoản khách còn phải trả |
| Phải trả | Khoản Hiền Xa còn phải trả |
| Thanh toán | Giao dịch tiền đã được ghi nhận |
| Thông báo chuyển khoản | Tín hiệu do khách gửi, chưa phải thanh toán đã ghi nhận |
| Thu nhập | Quyền lợi đã phát sinh cho nhân viên/người lao động |
| Chi trả thu nhập | Giao dịch tiền trả cho thu nhập đã ghi nhận |
| Công việc | Đơn vị việc giao cho người thực hiện |
| Dịch vụ | Công việc ngoài bán vật liệu thuần |
| Bằng chứng | Ảnh/tài liệu/thông tin chứng minh hoạt động |
| Ảnh chụp dữ liệu | Giá trị nghiệp vụ được cố định tại thời điểm giao dịch |

---

# SPEC-040 — Quy tắc nguồn sự thật

## SPEC-040.1

Không duy trì hai nguồn sự thật có thể chỉnh sửa cho cùng một đại lượng.

Ví dụ cấm:

```text
customer.balance
+
AR ledger
```

nếu cả hai đều có thể cập nhật độc lập.

## SPEC-040.2

Dashboard là projection.

```text
DASHBOARD
=
READ MODEL
```

Không phải ledger riêng.

## SPEC-040.3

Các giá trị tổng hợp có thể cache/projection nhưng phải:

- tái tạo được từ nguồn gốc;
- không được chỉnh tay như nguồn chính;
- có cơ chế invalidation/rebuild;
- có thời điểm dữ liệu rõ nếu không hoàn toàn tức thời.

---

# SPEC-050 — Registry invariant bắt buộc

## SPEC-INV-001 — Báo giá đã gửi

Revision đã gửi không được sửa trực tiếp; muốn thay đổi phải tạo revision mới.

## SPEC-INV-002 — Đơn bán xác nhận

Xác nhận đơn bán không đồng nghĩa tự tạo phải thu.

## SPEC-INV-003 — Đơn mua xác nhận

Xác nhận đơn mua không đồng nghĩa tự tạo phải trả.

## SPEC-INV-004 — Giữ hàng

Reservation không làm giảm số lượng tồn thực tế.

## SPEC-INV-005 — Giao thẳng từ nhà cung cấp

Giao thẳng không tạo nhập/xuất kho giả.

## SPEC-INV-006 — Ba lượng giao

Nhà cung cấp giao, khách chấp nhận và lượng tính tiền là ba sự thật riêng.

## SPEC-INV-007 — Hoàn thành công việc

Worker DONE không tự động đồng nghĩa Delivery Confirmed.

## SPEC-INV-008 — Thu nhập

Earning không đồng nghĩa đã chi trả.

## SPEC-INV-009 — Thông báo chuyển khoản

PaymentNotice không đồng nghĩa Payment POSTED.

## SPEC-INV-010 — Tuyến đường

Route Recommendation không đồng nghĩa Assignment.

## SPEC-INV-011 — GPS

GPS ping không đồng nghĩa trạng thái giao hàng.

## SPEC-INV-012 — Hội thoại

Tin nhắn không phải lệnh nghiệp vụ.

## SPEC-INV-013 — Hóa đơn

Phát hành hóa đơn không tự tạo thêm phải thu nếu khoản phải thu đã tồn tại.

## SPEC-INV-014 — Khách nợ

Phải thu khách hàng không phải chi phí hoạt động.

## SPEC-INV-015 — Nợ nhà cung cấp

Phải trả nhà cung cấp không phải chi phí hoạt động.

## SPEC-INV-016 — Thu tiền

Tiền nhận không mặc định bằng doanh thu.

## SPEC-INV-017 — Chi trả nhà cung cấp

Thanh toán phải trả không tạo chi phí mới lần hai.

## SPEC-INV-018 — Số tiền

Tiền và phép tính tài chính không dùng số dấu phẩy động nhị phân.

## SPEC-INV-019 — Số lượng quan trọng

Số lượng/costing quan trọng phải dùng biểu diễn chính xác.

## SPEC-INV-020 — Phân quyền

Ẩn nút trên giao diện không được coi là kiểm soát quyền.

## SPEC-INV-021 — Khách hàng

Khách A không được đọc dữ liệu khách B.

## SPEC-INV-022 — Idempotency

Retry cùng lệnh nghiệp vụ không được nhân đôi hậu quả.

## SPEC-INV-023 — Concurrency

Hai thao tác cạnh tranh không được phá invariant tồn kho/thanh toán/claim.

## SPEC-INV-024 — Provider bên ngoài

Timeout không được suy luận thành thất bại chắc chắn nếu trạng thái ngoài hệ thống chưa biết.

## SPEC-INV-025 — Production

Không được tự thay đổi Production nếu chưa có lệnh rõ của Owner.


---

# SPEC-100 — Customer & Site

## SPEC-CUS-001 — Customer

Customer lưu:

- mã khách;
- tên;
- loại khách;
- trạng thái;
- điện thoại;
- email nếu có;
- địa chỉ chính;
- mã số thuế nếu có;
- nhân viên kinh doanh phụ trách;
- tier;
- điều khoản thanh toán mặc định;
- hạn mức tín dụng;
- ghi chú nội bộ có phân quyền.

Không lưu mutable debt balance như nguồn sự thật.

## SPEC-CUS-002 — Công trình và địa chỉ linh hoạt

Một khách có nhiều công trình. Công trình lưu tên, địa chỉ hiển thị đầy đủ, người nhận/điện thoại, tọa độ tùy chọn, ghi chú đường vào/xe/khung nhận, trạng thái và sales phụ trách nếu khác khách.

Các cấp địa giới là dữ liệu tùy chọn có phiên bản nguồn; không bắt buộc cấu trúc quận/huyện cố định trong form. Giữ nguyên địa chỉ lịch sử trên chứng từ. Customer/site identity khác nhau; không gộp hai khách chỉ vì cùng điện thoại.

## SPEC-CUS-003 — Snapshot

Khi đơn/báo giá/giao hàng được phát hành, các trường quan trọng phải snapshot để lịch sử không bị thay đổi bởi việc sửa Customer/Site sau này.

Ví dụ:

- tên khách;
- tên công trình;
- địa chỉ giao;
- người nhận;
- số điện thoại;
- thông tin xuất hóa đơn;
- sales phụ trách nếu policy cần.

## SPEC-CUS-004 — Customer 360

Trang chi tiết khách phải tổng hợp bằng read model:

- hồ sơ;
- công trình;
- báo giá;
- đơn bán;
- giao hàng;
- phải thu;
- thanh toán;
- hóa đơn;
- hội thoại/tài liệu được phép.

Không tạo một shadow ledger riêng.

**FB2 Đợt 4 (17/10/2026, kiểu KiotViet):** đầu trang khách có tên, mã, điện thoại, địa chỉ, nhóm giá và các nút Tạo đơn, Ghi thu,
Tạo dịch vụ, Sửa (popup), + Công trình (popup) theo quyền; 5 chỉ số: Nợ hiện tại, Nợ quá hạn, Hạn mức còn lại — đọc bằng RPC chỉ đọc
`customer_credit_summary(target_customer_id)` (`security definer`, chỉ người có `finance.ar.read` ở chi nhánh của khách, không cấp `anon`;
trả đúng số của `customer_credit_exposure` + tổng phải thu `OVERDUE` từ `receivable_read`, không lưu thêm gì) — và Tổng bán (đơn
`CONFIRMED`/`CLOSED`), Đơn đang giao dở (`CONFIRMED` chưa `FULFILLED`/`CLOSED_REMAINDER`) từ `sales_order_read`. Nội dung chia tab thật
`?tab=`: Thông tin & công trình │ Đơn bán │ Giao hàng │ Công nợ & thanh toán │ Giá riêng │ Tài liệu; tab chỉ hiện khi có quyền và chỉ
đọc dữ liệu của tab đang mở. Trang chi tiết NCC cùng cách: chỉ số Còn phải trả, Quá hạn (từ `payable_read`), Tổng mua (đơn đã xác nhận,
khi có quyền xem giá mua), Đơn mua đang mở, Điều khoản; tab Thông tin & liên hệ │ Đơn mua │ Nhập kho & giao thẳng │ Công nợ & thanh toán │
Bảng giá mua. Không tạo sổ phụ.

---

# SPEC-110 — Catalog, Material, UOM

## SPEC-CAT-001 — Material/Product

Tối thiểu:

- mã;
- tên;
- nhóm;
- trạng thái;
- đơn vị cơ sở;
- cho phép bán/mua;
- quy cách nếu có;
- metadata vận hành cần thiết.

## SPEC-CAT-003 — Xóa và ngừng dùng danh mục (D18, 17/10/2026)

- Danh mục (vật tư, nhóm, đơn vị, khách hàng, công trình, NCC, kho, xe, máy) có **Xóa** và **Ngừng dùng / Dùng lại** (thay ô tick "Đang sử dụng").
- Xóa chỉ thực hiện khi chưa có chứng từ hay dữ liệu nghiệp vụ nào dùng bản ghi (đơn, phiếu giao, tồn kho, công nợ, thanh toán, hội thoại…);
  database chặn bằng khóa ngoại và không xóa gì (`catalog_record_in_use`). Thiết lập riêng của bản ghi (đơn vị bán, giá bán, giá mua, ngưỡng tồn,
  công trình chưa dùng, quyền cổng khách) xóa theo. Đã dùng thì chỉ ngừng dùng; lịch sử không đổi. Cùng quyền như tạo/sửa; có audit.

## SPEC-CAT-002 — Hàng cùng loại / biến thể vật tư (D11, 16/10/2026)

- Một **hàng cùng loại** (vd "Xi măng Bút Sơn", "Thép Hòa Phát") có tên và 1–3 **thuộc tính** (vd Mác; Phi; Màu). Mỗi **loại (biến thể)** là
  **một vật tư đầy đủ**: mã riêng (sửa được), tồn kho, đơn vị bán, giá và lịch sử riêng; kho, giá, bán, mua, giao hàng không đổi cách tính.
- Mỗi loại ghi giá trị cho đúng các thuộc tính của hàng (1–40 ký tự); hai loại của cùng một hàng không được trùng giá trị thuộc tính.
- Tạo/sửa trong **một lệnh nguyên tử** (`save_material_variant_group`, quyền `catalog.manage`; đặt giá kèm theo cần `pricing.manage`): tạo/đổi tên/
  ngừng hàng, tạo loại mới từ mẫu chung (nhóm vật tư, đơn vị cơ sở, đơn vị bán, cho phép bán/mua) qua lệnh danh mục và lệnh đơn vị tính hiện có,
  thêm vật tư có sẵn (đang dùng, chưa thuộc hàng khác) vào hàng, đổi giá trị thuộc tính, bỏ một vật tư ra khỏi hàng (vật tư giữ nguyên).
  Sửa hàng phải khớp phiên bản đã đọc (đổi tên thuộc tính thì mọi loại phải được ghi lại theo tên mới trong cùng lệnh).
- Giá kèm khi tạo loại là giá chung theo từng đơn vị (SPEC-PRI-005); công cụ chia giá theo quy đổi (SPEC-UOM-004) mặc định **không làm tròn** và
  hiện giá đã chia trước khi lưu.

## SPEC-UOM-001 — Đơn vị

Transaction không dùng đơn vị dạng free text.

Ví dụ:

```text
kg
tấn
tạ
bao
m³
cây
bó
cuộn
viên
chuyến
giờ
ngày
```

## SPEC-UOM-002 — Conversion

Các loại:

```text
EXACT
PACKAGING
ESTIMATED
MEASURED
VEHICLE_LOAD
```

Mỗi conversion phải biết:

- from unit;
- to unit;
- factor/ratio chính xác;
- loại conversion;
- material/product scope nếu không global;
- effective period nếu cần;
- độ chính xác/làm tròn;
- nguồn đo nếu là estimated/measured.

## SPEC-UOM-003

`VEHICLE_LOAD` là quy tắc lập kế hoạch/tải xe, không mặc định là chuyển đổi vật lý chính xác.

## SPEC-UOM-004 — Đơn vị tính của vật tư (D7, 16/10/2026)

- Mỗi vật tư có **một đơn vị cơ sở** (không đổi sau khi tạo); tồn kho chỉ là một con số theo đơn vị cơ sở.
- **Đơn vị bán** là quy đổi theo vật tư "1 <đơn vị> = tử/mẫu <đơn vị cơ sở>", loại Chính xác / Đóng gói / Ước lượng / Đo thực tế, được phép
  tính tiền; Ước lượng và Đo thực tế bắt buộc ghi nguồn (3–500 ký tự). Tỉ lệ tối đa 6 chữ số thập phân, không làm tròn ngầm.
- Thêm/ngừng đơn vị bán và đặt giá chung từng đơn vị lưu **một lần nguyên tử** (`save_material_units`): quy đổi đi qua lệnh danh mục hiện có,
  giá đi qua lưu giá hàng loạt (SPEC-PRI-005). Chỉ đặt giá cho đơn vị cơ sở hoặc đơn vị bán đang dùng. Đổi tỉ lệ = ngừng bản cũ + thêm bản mới;
  dòng chứng từ đã lập giữ snapshot quy đổi (SPEC-UOM-002). Quyền: quy đổi cần `catalog.manage`, giá cần `pricing.manage`.
- "Chia giá theo quy đổi" (D11) chỉ là công cụ gợi ý trên giao diện từ giá của một đơn vị, làm tròn 1.000 / 100 / không; giá lưu luôn là số VND
  tuyệt đối của từng đơn vị.
- D25 (18/10/2026): form đơn vị cho chọn chiều nhập mỗi dòng — "1 <đơn vị cơ sở> = x <đơn vị>" (mặc định) hoặc "1 <đơn vị> = x <đơn vị cơ sở>";
  ứng dụng đổi sang tử/mẫu của "1 <đơn vị> = tử/mẫu <đơn vị cơ sở>" (dữ liệu không đổi). Nhập "1 tấn = 3 bao" mà 1/3 không chính xác tới 6 chữ số
  thì báo lỗi và đề nghị nhập chiều kia. Thẻ "Đơn vị & quy đổi" và bảng đơn vị hiện câu số lớn trước ("1 Tấn = 20 Bao", dòng phụ "1 Bao = 0,05 Tấn";
  "≈" khi không chia hết).

---

# SPEC-120 — Pricing

## SPEC-PRI-001 — Precedence

```text
Customer + Material
→ Customer + Material Group
→ Customer Tier
→ Default
```

## SPEC-PRI-002 — Hiệu lực

Rule giá có:

- hiệu lực từ;
- hiệu lực đến nếu có;
- version;
- trạng thái.

## SPEC-PRI-003 — Snapshot

Giá đã chốt trong Quote/SO phải snapshot:

- giá;
- đơn vị;
- rule source;
- rule version;
- override;
- người override;
- lý do override nếu policy yêu cầu.

Policy giá mới không rewrite giao dịch cũ.

## SPEC-PRI-004 — Override

Override giá cần:

- quyền;
- reason khi dưới ngưỡng/sàn;
- audit.

## SPEC-PRI-005 — Thiết lập giá chung hàng loạt (D4, 15/10/2026)

- Chỉ áp cho giá chung (`Default`) theo vật tư + đơn vị tính gốc. Giá theo khách, nhóm vật tư của khách và hạng khách vẫn sửa từng phiên bản như SPEC-PRI-002.
- Một lần lưu: tối đa 500 dòng, một lý do (3–500 ký tự), một ngày hiệu lực không trước hôm nay theo giờ kinh doanh; cần quyền quản lý giá.
- **Nguyên tử:** một dòng không hợp lệ hoặc đã bị người khác đổi phiên bản thì không dòng nào được ghi; người dùng tải lại để xem giá mới nhất.
- Mỗi dòng tạo phiên bản mới qua đúng lệnh lưu giá đơn lẻ (version, khóa lạc quan, audit từng dòng) và lô có thêm một audit + receipt. Gửi lại cùng mã thao tác trả lại kết quả cũ, không ghi lần hai; cùng mã thao tác nhưng nội dung khác bị từ chối.
- Cách mặc định vẫn là nhập giá bán cuối (SPEC-CONFIG-002). Tăng/giảm theo % hoặc theo số tiền tính trên **giá bán hiện tại** (không phải trên giá vốn) và chỉ là công cụ tính giá mới trên giao diện; giá được lưu luôn là số VND nguyên dương tuyệt đối. Làm tròn mặc định đến 1.000 đ, có lựa chọn 100 đ hoặc không làm tròn; người dùng thấy giá mới và chênh lệch từng dòng trước khi lưu. Dòng chưa có giá hiện tại không được điều chỉnh theo %/số tiền, chỉ nhập giá trực tiếp.
- Giá vốn chỉ hiển thị cho người có quyền xem giá vốn. Chứng từ đã chốt giữ snapshot (SPEC-PRI-003).
- Bổ sung D11 (16/10/2026): bảng giá hàng loạt chọn được **bảng giá của một nhóm giá khách** (Sỉ, Đại lý…) và lưu giá nhóm (`CUSTOMER_TIER`)
  theo đúng quy tắc trên; giá chung hiện kèm để so sánh. Giá của các đơn vị bán khác hiện tham khảo, sửa ở "Đơn vị tính & giá" của vật tư.

## SPEC-PRI-006 — Nhóm giá khách (D11, 16/10/2026)

- Nhóm giá khách là danh mục theo chi nhánh (mã, tên, đang dùng); quản lý cần `pricing.manage`. Mã là định danh, viết hoa A–Z 0–9 _ -, không đổi.
- `customers.tier_code` và giá nhóm (`pricing_rules.customer_tier_code`) chỉ nhận mã là nhóm của cùng chi nhánh (khóa ngoại trong database).
- Khách không thuộc nhóm nào dùng giá chung (giá lẻ). Ngừng nhóm: không gán cho khách mới, không đặt giá nhóm mới; khách đang ở nhóm giữ nguyên.
- Thứ tự ưu tiên giá không đổi (SPEC-PRI-001).

## SPEC-PRI-007 — Giảm giá đơn bán (D18, 17/10/2026)

- Giống KiotViet: **giảm giá từng dòng** (bấm đơn giá → "Đơn giá · Giảm giá [VND | %] · Giá bán") và **giảm giá cả đơn** ở khung tổng
  ("Tổng tiền hàng · Giảm giá [VND | %] · Khách cần trả"). Cần `pricing.manage` (cấp cho nhân viên qua vai trò tùy biến).
- Giảm tính theo **mỗi đơn vị**: `unit_price_vnd` là giá bán sau giảm (số đồng nguyên, > 0), `list_unit_price_vnd` giữ giá trước giảm (giá
  bảng giá đã kiểm theo SPEC-PRI-001/003 hoặc giá thủ công đã duyệt), `discount_unit_vnd` = chênh lệch; `discount_mode`/`discount_value` lưu
  đúng điều đã nhập cho dòng. Vì vậy tổng đơn, giữ hạn mức, phiếu giao, xác minh công nợ lũy kế và trả hàng dùng giá sau giảm mà không đổi công thức.
- Giảm % làm tròn mỗi đơn vị về đồng (HALF_UP); giảm phải nhỏ hơn đơn giá, phần trăm dưới 100.
- Giảm cả đơn được chia vào giá đơn vị các dòng theo tỉ lệ thành tiền, khớp đúng số đồng khi số lượng cho phép; nếu giá đơn vị nguyên đồng
  không đạt đúng số yêu cầu, màn hình báo số giảm thực tế và phần lệch trước khi lưu. Đơn lưu kiểu + giá trị giảm cả đơn đã nhập để sửa lại.
- Đơn không giảm giá lưu và băm lệnh y như trước (bản ghi thao tác cũ vẫn phát lại được).

---

# SPEC-130 — Credit

## SPEC-CRE-001 — Công thức hạn mức có thể kiểm thử

Đề xuất mặc định để chủ duyệt trước dùng thật:

`exposure = phải_thu_chưa_tất_toán + cam_kết_bán_đã_chốt_chưa_chuyển_thành_phải_thu - tiền_trả_trước_đủ_điều_kiện_đã_giữ_cho_cam_kết`

Không cộng thêm "billable chưa AR": xác minh tính tiền tạo AR trong cùng giao dịch nên không có khoảng hở này trong luồng chuẩn. Tiền đã phân bổ vào AR đã làm giảm AR, không được trừ lần nữa. Khoản khách báo đã chuyển chưa phải tiền đã ghi nhận.

Xác nhận đơn: khóa vị trí hạn mức của khách, tính phần tăng thêm và giữ cam kết. Giao một phần: chuyển phần cam kết đó sang AR nguyên tử; không tính cả hai. Hủy phần chưa giao: giải phóng đúng phần cam kết. Hai đơn cạnh tranh phải khóa chung khách chứ không chỉ khóa từng đơn.

Mặc định chưa có hạn mức được duyệt: không tự coi là vô hạn. Cho lưu nháp; xác nhận bán chịu phải được người có quyền duyệt. Nhà cung cấp không bị áp hạn mức phải trả trong phạm vi hiện tại.

## SPEC-CRE-002 — Quá hạn và ngoại lệ

Mặc định chạy thử: chặn xác nhận bán chịu mới nếu có khoản quá hạn chưa giải quyết. Chủ có quyền cấp ngoại lệ cho đúng lần xác nhận, ghi lý do và ảnh chụp số dư/hạn mức tại thời điểm đó. Không có ngoại lệ vĩnh viễn ngầm, không để giao diện tự quyết định chặn/cho phép. Chính sách khác phải được duyệt theo SPEC-PRODUCT-005.

## SPEC-CRE-003 — Override

Override cần:

- permission;
- actor;
- reason;
- timestamp;
- captured exposure;
- captured limit.

---

# SPEC-140 — Quotation

> **Trạng thái từ 15/10/2026: TẮT** (quyết định Owner D1). Không có lối vào Báo giá ở menu, hồ sơ khách, trang đích, cổng khách; route nội bộ/cổng khách và PDF báo giá trả "không tìm thấy"; lệnh tạo/sửa/gửi/hủy/chấp nhận báo giá bị server từ chối. Bảng, dữ liệu lịch sử, RPC và quyền trong database **giữ nguyên, không xóa**. Đơn bán cũ có nguồn báo giá vẫn mở được (nguồn hiển thị dạng chữ). Trước khi phát hành, Owner xác nhận không còn báo giá `SENT` đang chờ khách. Bật lại cần quyết định Owner mới và QA lại toàn bộ SPEC-140; nội dung bên dưới là hợp đồng khi được bật lại.

## SPEC-QUO-001 — Thực thể

Quotation:
- customer;
- site;
- owner/sales;
- currency;
- current revision;
- status.

QuotationRevision:
- revision number;
- lines;
- totals;
- commercial terms;
- snapshots;
- created by;
- sent at;
- accepted at nếu có.

## SPEC-QUO-002 — States

Tối thiểu:

```text
DRAFT
SENT
ACCEPTED
EXPIRED
SUPERSEDED
CANCELLED
```

## SPEC-QUO-003 — Transition

```text
DRAFT → SENT
SENT → ACCEPTED
SENT → EXPIRED
SENT → SUPERSEDED
DRAFT/SENT → CANCELLED theo quyền/policy
```

Không sửa revision SENT.

## SPEC-QUO-004 — Chấp nhận đúng phiên bản, không bắt khách có tài khoản

Chấp nhận phải tham chiếu đúng revision còn hiệu lực. Khách có tài khoản dùng command chuẩn ở portal; khi khách đồng ý qua điện thoại/Zalo, nhân viên có quyền ghi nhận kênh, người xác nhận, thời gian và ảnh/tài liệu liên quan khi có. Không giả chữ ký điện tử.

Command kiểm revision chưa hết hạn/superseded, quyền ghi nhận và liên kết khách. Hai acceptance cùng nguồn/revision trả lại cùng kết quả. Chấp nhận báo giá không tự xác nhận SO hoặc vượt hạn mức; tạo/chốt SO vẫn là command riêng với xác nhận rõ.
---

# SPEC-150 — Sales Order

## SPEC-SO-001 — Các trục trạng thái độc lập

- `commercial_state`: `DRAFT → CONFIRMED → CLOSED`; `DRAFT/CONFIRMED → CANCELLED` chỉ khi không có hậu quả đã ghi nhận chưa xử lý. Đơn giao một phần chỉ hủy phần còn lại, không xóa phần đã giao.
- `fulfillment_state` là kết quả suy ra: `NOT_STARTED / PARTIAL / FULFILLED / CLOSED_REMAINDER`. Không cho sửa tay.
- `payment_state` là kết quả suy ra từ AR và phân bổ: `NOT_DUE / UNPAID / PARTIAL / PAID`. Chưa phát sinh AR là `NOT_DUE`, không phải `PAID`.
- Tiền trả trước và số dư chưa phân bổ hiển thị riêng, không ghép `OVERPAID/ADVANCE` thành trạng thái tùy ý.

Hoàn thành giao không đồng nghĩa đã thu tiền; đóng đơn thương mại không xóa nghĩa vụ công nợ.

## SPEC-SO-002 — Confirm

Confirm phải:

- validate customer/site;
- validate lines;
- snapshot price/UOM;
- run credit policy;
- record actor/time;
- idempotent.

Không tự tạo AR chỉ vì CONFIRMED.

Bổ sung D6 (16/10/2026): khi tạo đơn, nút chính là "Xác nhận đơn" — mở bảng kiểm tra (khách, công trình, các dòng, tổng tiền, nợ hiện tại và
quá hạn khi có quyền phải thu) rồi mới lưu nháp + xác nhận bằng hai mã thao tác riêng như trước. Bị chặn hạn mức thì đơn ở nháp, báo lý do và
giữ lối duyệt vượt hạn mức. "Lưu nháp" là lối phụ.

## SPEC-SO-003 — Source relation

SO có thể:
- sinh từ Quote revision;
- tạo trực tiếp nếu quyền/policy cho phép.

Nếu từ Quote:
- giữ reference exact revision.

---

# SPEC-160 — Purchasing & Sourcing

## SPEC-PRI-008 — Giá mua tự tính theo quy đổi (D25, 18/10/2026)

- Tạo giá mua cho một đơn vị (vd 1 tấn 1.600.000 ₫) có ô "Tự tính giá cho các đơn vị khác theo quy đổi" (mặc định bật): server tính giá các đơn vị
  thanh toán còn hiệu lực của vật tư theo quy đổi về đơn vị cơ sở (làm tròn tới đồng), bỏ qua đơn vị đã có giá hiệu lực của cùng NCC trùng thời gian,
  rồi lưu tất cả qua `save_purchase_price_rules(branch, rules, reason, op)` — một transaction, mỗi giá đi qua `save_purchase_price_rule` hiện có
  (cùng quyền, kiểm tra và audit; mã thao tác con suy ra), một giá lỗi thì không lưu giá nào; replay trả lại cùng kết quả.
- Ô "Đơn vị giá" chỉ liệt kê đơn vị của vật tư đã chọn. Đơn mua vẫn khớp giá theo đúng đơn vị đặt (SPEC-PUR-001).

## SPEC-PUR-001 — Purchase Order

PO có:
- supplier;
- lines;
- price/cost snapshots;
- expected dates;
- destination/source relation;
- state;
- audit.

### Warehouse destination address

PO mới có `destination_mode=WAREHOUSE` chỉ được tạo khi `public.warehouses.address_text` của kho active, đúng branch có nội dung sau chuẩn hóa trim (bao gồm tab/newline). NULL, rỗng, chỉ khoảng trắng bị từ chối tại command/RPC; client không cung cấp snapshot thay nguồn. Kho danh mục vẫn được phép chưa có địa chỉ.
Snapshot `public.purchase_orders.destination_address_snapshot` lấy từ kho trong transaction. DRAFT đổi kho hoặc chủ động cập nhật địa chỉ từ kho cần quyền, expected version, reason và audit; sửa quantity/terms không tự đổi snapshot. DRAFT thiếu snapshot có nội dung không được CONFIRM; sửa địa chỉ master rồi cập nhật snapshot của chính DRAFT đó. CONFIRMED không đồng bộ theo master, không tự sửa lịch sử. Giao thẳng vẫn lấy địa chỉ công trình khách.
Validation thất bại không để PO/lines/allocation/success receipt dở dang. Retry intent chưa commit sau bổ sung địa chỉ được tạo một lần; retry intent đã commit cùng payload trả kết quả cũ sau kiểm quyền hiện tại, không thay snapshot; payload khác cùng key phải conflict.

## SPEC-PUR-002

PO Confirmed không tự tạo AP.

## SPEC-PUR-003 — Gửi đơn mua cho NCC (D17, 18/10/2026)

- Đơn mua đã xác nhận có "Gửi NCC qua Zalo": trên điện thoại mở bảng chia sẻ với PDF đơn mua và nội dung soạn sẵn (số đơn, hàng, nơi giao,
  ngày giao, người liên hệ) để chọn Zalo → chat NCC; trên máy tính chép nội dung, tải PDF và mở `zalo.me/<SĐT NCC>`; phụ: email (mailto).
  Việc gửi do người dùng làm; ứng dụng chỉ ghi nhận.
- D25: ngay sau khi xác nhận, trang đơn mua hiện "bước tiếp theo": Gửi NCC, Nhận hàng (kho) hoặc NCC giao thẳng (phiếu riêng), Tạo đơn mua mới cùng NCC.
  Form nhận hàng có nút "Nhận đủ" điền sẵn số còn lại của mọi dòng; vẫn phải bấm "Xác nhận nhận hàng" (không tự ghi).
- `record_purchase_order_sent(po, channel ZALO|EMAIL|OTHER, op)`: chỉ đơn CONFIRMED, quyền `purchasing.create` hoặc `purchasing.confirm`,
  idempotent theo mã thao tác, audit. Bảng `purchase_order_dispatches` (RLS, đọc theo `purchasing.read`). Danh sách đơn mua hiện
  "Đã gửi NCC 10:30 · Zalo" / "Chưa gửi". Zalo ZNS tự động: chưa làm (cần Zalo OA đã xác minh và phí theo tin).

## SPEC-SRC-001 — Supply Mode

Mỗi SalesOrderLine có thể có một/nhiều allocation:

```text
WAREHOUSE
SUPPLIER_DIRECT
SUPPLIER_TO_WAREHOUSE
```

## SPEC-SRC-002 — Split

Một line được phép split theo quantity nếu tổng allocation không vượt quantity cần nguồn trừ các trường hợp policy cho phép.

## SPEC-SRC-003 — Supplier Direct

Phải có:
- supplier;
- customer/site destination;
- quantity;
- expected date;
- source PO nếu có.

Không tạo warehouse receipt/issue giả.

## SPEC-SRC-004 — Tự phân nguồn khi xác nhận đơn (D19, 18/10/2026)

- Xác nhận đơn (nội bộ, hoặc duyệt đơn khách) xong thì cùng thao tác gọi `auto_source_sales_order(order, op)` với mã thao tác suy ra từ mã xác nhận;
  lỗi phân nguồn không hủy việc xác nhận (trang đơn báo "Chưa phân nguồn xong" + nút "Tự phân nguồn"). Cài đặt chi nhánh: bật/tắt tự phân nguồn,
  kho mặc định, "chi phí một chuyến" (trống = luôn dùng tồn trước).
- Lời giải là hàm thuần `private.solve_order_sourcing(order)` cho **cả đơn**: tồn có thể bán của từng kho (trừ phần đã giữ và phần đã phân cho đơn
  khác đang mở); bước 1 chọn kho phục vụ được nhiều dòng nhất (hòa thì kho mặc định); bước 2 từng dòng: kho đủ → kho; kho hết → NCC; kho đủ một phần
  → so "tách (kho + NCC phần còn lại)" với "cả dòng NCC" theo tiền mua NCC + chuyến phát sinh × chi phí một chuyến; NCC = giá mua hiệu lực thấp nhất
  cho vật tư + đơn vị (bằng nhau → bản mới nhất); không có giá mua → dùng hết tồn, phần còn lại "Thiếu nguồn — chưa có NCC/giá mua" và báo mua hàng.
  Mỗi dòng kèm lý do tiếng Việt. `order_sourcing_plan(order)` chỉ đọc (xem trước).
- Thực hiện: phân bổ kho; phần NCC gom theo NCC thành đơn mua **nháp** giao thẳng công trình (chạy bằng quyền `purchasing.create` của chính
  người xác nhận; thiếu quyền → dòng "Chờ chọn nguồn" + thông báo `sales_order.needs_purchase`); dòng kho gom theo kho thành phiếu giao rồi tự
  điều phối (SPEC-DEL-008). Kết quả lưu `sales_order_sourcing_runs`; gọi lại cùng mã thao tác trả kết quả cũ.
- Duyệt đơn mua nháp giao thẳng → tự lập **phiếu NCC giao thẳng** (đầu mối = NCC, giờ = ngày giao dự kiến của đơn mua). Phiếu này có nút
  **"NCC đã giao"** (`submit_supplier_delivery_done`) cho nhân viên phụ trách: nhập lượng nhận (để trống = đủ), người nhận, ảnh; rồi xác minh như phiếu thường.
- Trang đơn: khung "Nguồn hàng" chỉ hiện kết quả (kho, NCC + đơn mua, thiếu nguồn) và lý do; đổi tay vẫn dùng các lệnh hiện có.

---

# SPEC-170 — Inventory

## SPEC-INVTRY-001 — Ledger

Nguồn sự thật tồn kho là movement ledger + các invariant liên quan.

Không cho người dùng sửa `on_hand` trực tiếp.

## SPEC-INVTRY-002 — Movement

Movement tối thiểu lưu:

- material;
- warehouse;
- quantity exact;
- UOM/base quantity;
- movement type;
- source type/id;
- occurred_at;
- actor/system;
- idempotency key/source uniqueness;
- cost basis khi liên quan.

## SPEC-INVTRY-003 — Reservation

Reservation:
- không giảm on-hand;
- giảm available;
- có source;
- có quantity;
- có trạng thái;
- release/consume rõ.

```text
available = on_hand - active_reserved
```

## SPEC-INVTRY-004 — Concurrency

Hai reservation đồng thời không được oversubscribe stock.

Phải test bằng transaction/concurrent sessions thực.

## SPEC-INVTRY-005 — Stock Count

Flow:

```text
open count
→ cutoff/reference
→ physical count
→ variance
→ reason/evidence
→ approval
→ adjustment movement
```

Không sửa balance trực tiếp.

**FB2 Đợt 5 (17/10/2026, kiểu KiotViet):** phiếu kiểm nhập **nhiều dòng một lần** bằng
`record_stock_count_lines_batch(target_stock_count_id, count_lines jsonb, expected_count_version, operation_id)` — tối đa 500 dòng
`{material_id, counted_base_quantity, adjustment_unit_cost_vnd?, reason?}`, không trùng vật tư; gọi lại `record_stock_count_line` cho từng
dòng trong **một transaction** (giữ nguyên quyền `inventory.count`, kiểm cutoff/biến động sau mốc chốt, số lượng chính xác, lý do khi lệch,
fingerprint căn cứ và lịch sử quan sát; mã thao tác con suy ra từ mã của lô), một dòng lỗi thì cả lô không ghi; receipt + audit
`stock_count.lines_batch_recorded`. "Hoàn thành & cân bằng kho" = lưu các dòng mới/đã sửa rồi `approve_stock_count` hiện có (quyền
`inventory.adjust`); chỉ vật tư đã đếm được điều chỉnh. **Hủy phiếu** `cancel_stock_count(target_stock_count_id, expected_count_version,
cancel_reason, operation_id)`: chỉ phiếu `OPEN`, cần lý do ≥ 3 ký tự, chuyển `CANCELLED`, **không** sinh phát sinh kho; dòng đã đếm giữ làm
lịch sử; audit `stock_count.cancelled` kèm lý do. Phiếu đã cân bằng không hủy được.

## SPEC-INVTRY-006 — Costing

Ban đầu dùng Moving Weighted Average nếu phù hợp dữ liệu.

Cost history không rewrite sau khi transaction đã finalized theo policy.

---

# SPEC-180 — Delivery

## SPEC-DEL-001 — Delivery là thực thể riêng

Một SO có thể có nhiều Delivery.

Một Delivery có thể chứa nhiều lines.

## SPEC-DEL-002 — Trạng thái thực thi và kết quả giao tách nhau

`execution_state`: `PLANNED → ASSIGNED → DISPATCHED → ARRIVED → RESULT_SUBMITTED → VERIFIED`.
`result_kind`: `FULL / PARTIAL / FAILED`, chỉ có sau khi gửi kết quả. `CANCELLED` chỉ trước bàn giao/rời kho; sau rời kho dùng kết quả thất bại/thu hồi và xử lý hàng đang đi đường.

`RESULT_SUBMITTED` là thợ báo; `VERIFIED` là người có quyền xác minh. Thiếu bước ARRIVED do mạng yếu có thể nộp kết quả từ DISPATCHED kèm thời gian thực và lý do, không tự tạo dữ liệu GPS. Giao một phần được VERIFIED rồi tạo phiếu giao tiếp cho phần còn lại; không nhảy vòng lại trạng thái cũ.

Không dùng `PARTIAL` đồng thời làm một bước trên trục thời gian và kết quả khối lượng.

## SPEC-DEL-003 — Quantities

Tách:

```text
planned_quantity
actual_quantity
accepted_quantity
billable_quantity
```

## SPEC-DEL-004 — Proof

Có thể gồm:

- ảnh;
- người nhận;
- chữ ký/thông tin xác nhận nếu cần;
- tọa độ;
- timestamp;
- ghi chú;
- document.

Proof mặc định private trừ khi policy cho phép customer xem.

## SPEC-DEL-006 — Lập phiếu giao một bước từ đơn đã xác nhận (FB2 Đợt 3, 16/10/2026)

- `create_delivery_for_order` (một giao dịch, idempotent): với mỗi dòng chọn, lượng nhập **theo đơn vị đã bán** được đổi sang đơn vị cơ sở
  bằng tỉ lệ đã chụp trên dòng đơn (phải đúng tối đa 6 số lẻ, không làm tròn); dùng phân nguồn kho đã có của đúng kho đó (tăng thêm nếu còn
  thiếu) hoặc tạo phân nguồn mới qua `upsert_supply_allocation`; rồi `create_delivery_from_allocations` (giữ tồn khả dụng) và, nếu chọn,
  `assign_delivery_scheduled` (người giao + xe + khung giờ). Mọi quy tắc cũ (quyền, sức chứa phân nguồn, giữ tồn, trùng lịch, tải xe) giữ nguyên;
  lỗi ở bất kỳ bước nào thì không có gì được ghi. Một kho mỗi phiếu; dòng NCC giao thẳng vẫn theo luồng hiện có.
- `order_delivery_plan` chỉ đọc (cần `delivery.create`): lượng phải giao, các phân nguồn và phần đã dùng của từng phân nguồn, để điền sẵn
  "Còn phải giao" theo kho được chọn.

## SPEC-DEL-007 — Điều phối lập phiếu, nhiều điểm giao một người, phân xe tự giao việc (FB3 A1–A4, D21, 18/10/2026)

- **Quyền (A1):** `create_delivery_for_order` chỉ cần `delivery.create`. Nguồn kho lấy khi lập phiếu đi qua `private.allocate_warehouse_source`
  (cùng kiểm tra nhánh WAREHOUSE của `upsert_supply_allocation`: kho đang dùng cùng chi nhánh với đơn, lượng chính xác, sức chứa phân nguồn,
  version của phân nguồn đã có), hàm nội bộ chỉ gọi từ trong lệnh lập phiếu. Nguồn NCC và lệnh "Chọn nguồn kho" vẫn cần `purchasing.create`.
- **Thời gian mỗi điểm giao (D21):** bảng `branch_operation_settings` (một dòng mỗi chi nhánh: `stop_minutes` 5–720, `version`; chưa có dòng =
  60 phút), RLS bật, thành viên chi nhánh đọc, `anon` không có quyền; chỉ ghi qua `save_branch_operation_settings(branch, {"stop_minutes"},
  version_đã_đọc, op)` với `roles.manage`, idempotent, audit. Phiếu không lưu giờ kết thúc chiếm `scheduled_at + stop_minutes` (thay 4 giờ) trong
  mọi kiểm tra trùng lịch người/xe của phiếu giao và việc cổng thợ; giờ kết thúc đã lưu giữ nguyên.
- **Giao ngay / Hẹn giờ:** phân công trong `create_delivery_for_order` nhận `schedule_mode`: `NOW` → giờ bắt đầu là lúc sớm nhất từ khi bấm mà
  người và xe cùng rảnh đủ một điểm giao (xếp nối tiếp sau việc đang có, cùng cửa sổ bận mà kiểm tra trùng lịch dùng); `AT` → đúng giờ đã chọn,
  trùng thì từ chối và gửi kèm giờ trống gần nhất (hint `next_free_at=<UTC>`) để giao diện đề xuất "Hẹn lúc …". Lệnh trả giờ đã xếp. Trùng lịch
  khi phân xe trên trang phiếu giao cũng báo giờ trống gần nhất.
- **Phân xe là giao việc (A2):** `assign_delivery`, `assign_delivery_scheduled` và `update_delivery_receiver` gọi `private.sync_delivery_work_item`:
  phiếu có người giao nội bộ mà chưa có việc → tạo việc DIRECT, CLAIMED cho người đó như `publish_work_item` (người phân xe có `delivery.assign`
  là đủ, không cần `work.manage`); đổi người khi việc chưa bắt đầu → việc chuyển theo như trước; thiếu tên, SĐT hoặc địa chỉ người nhận → chưa tạo,
  trang phiếu hiện điều còn thiếu, bổ sung người nhận xong thì việc tự tạo. Nút "Giao việc qua cổng thợ" chỉ còn cho phiếu cũ chưa có việc.
- **Hộp lập phiếu (A4):** chọn *Giao ngay* hoặc *Hẹn ngày giờ* (mặc định ngày khách yêu cầu nếu chưa qua); mặc định phân xe luôn, chỉ có một
  người/một xe thì chọn sẵn; chặn gửi khi dòng vượt tồn khả dụng của kho hoặc vượt phần còn phải giao, chỉ rõ dòng và link "Đặt NCC giao thẳng"
  khi người dùng có quyền mua hàng; lỗi hiện ngay trong hộp, không rời trang đơn. Giờ bàn giao lên xe trên trang phiếu giao là lúc bấm.

## SPEC-DEL-008 — Tự điều phối, bảng điều phối, thợ từ chối việc (D22, C2, 18/10/2026)

- Danh mục Xe có **"Tài xế mặc định"** (`vehicles.default_driver_employee_id`, nhân viên đang làm có quyền nhận việc). Cài đặt vận hành chi nhánh
  thêm chế độ điều phối Tắt / Gợi ý / Tự động (mặc định Tự động), giờ làm việc (mặc định 07:00–18:00).
- `private.auto_dispatch_delivery`: chạy khi phiếu giao từ kho được lập mà chưa phân xe (lập tay hoặc do tự phân nguồn). Ứng viên = cặp xe đang dùng +
  tài xế mặc định, phải qua mọi kiểm tra của `assign_delivery_scheduled` (quyền, sức chở, trùng lịch). Chọn giờ rảnh sớm nhất từ giờ khách cần, rồi
  ít phiếu nhất trong ngày, rồi đang chở cùng công trình/khách, rồi mã xe; quá giờ làm việc thì sang ngày kế. Gán qua `assign_delivery_scheduled`
  bằng quyền `delivery.assign` **của chính người thao tác** (không mượn quyền); không có quyền hoặc không có ai phù hợp → phiếu "Chờ điều phối" +
  thông báo `delivery.waiting_dispatch`. Chế độ Gợi ý chỉ lưu đề xuất (`delivery_dispatch_proposals`), người điều phối bấm "Áp dụng".
- Trang **Điều phối** (`/admin/dispatch?day=`): hàng "Chờ điều phối", cột theo tài xế với các phiếu trong ngày theo giờ, nút "Tự chia việc"
  (`auto_dispatch_day`) và "Áp dụng" gợi ý; 390 px dạng danh sách.
- **Thợ từ chối việc (C2):** `decline_portal_work_item(work, reason, version, op)` khi việc đã nhận nhưng chưa bắt đầu và phiếu chưa bàn giao lên xe:
  đóng phân công, phiếu về PLANNED, ghi người từ chối vào `delivery_dispatch_exclusions` (lần tự điều phối sau bỏ qua người này cho phiếu đó),
  thông báo `work.declined` cho người có `delivery.assign` kèm lý do. Lịch sử phân công giữ nguyên.

## SPEC-DEL-009 — Sức chở theo quy đổi, bước tiếp theo sau xác nhận đơn (D25, 18/10/2026)

- Xe chỉ cần "Sức chở tối đa" + đơn vị (vd 5 tấn); ghi chú căn cứ là tùy chọn. Kiểm tải (`assert_delivery_resources`, `assert_vehicle_actual_load`)
  quy đổi lượng hàng (đơn vị cơ sở) sang đơn vị sức chở qua `private.capacity_factor`: đọc quy đổi đã duyệt **hai chiều**, tối đa 3 bước, ưu tiên
  quy đổi riêng của vật tư; loại Đo thực tế vẫn cần nguồn; Ước lượng không dùng. Không quy đổi được thì vẫn từ chối (`vehicle_capacity_conversion_missing`,
  kèm tên vật tư) — không đoán (SPEC-UOM-002).
- Hộp "Lập phiếu giao" ghi cạnh xe "chở tối đa 5 tấn ≈ 100 bao Xi măng" (`vehicle_capacity_by_order`) và chặn gửi khi các dòng chọn vượt sức chở;
  Lộ trình cảnh báo tải cả chuyến bằng `vehicle_load_for_deliveries`. Chặn thật vẫn ở bàn giao lên xe.
- Ngay sau khi xác nhận đơn bán, trang đơn hiện khung "bước tiếp theo": phiếu giao đã tự lập (xe, tài xế, giờ, đã giao việc qua cổng thợ) hoặc
  "chờ phân xe", đơn mua NCC giao thẳng chờ duyệt, số khách còn phải trả, nút Thu tiền / In đơn / Tạo đơn mới cùng khách. Chỉ là lối tắt tới màn
  hình có sẵn; quyền và kiểm tra không đổi.

## SPEC-DEL-005 — Xác minh giao hàng và ghi sổ đúng một lần

`verifyDelivery` khóa phiếu, kiểm tra phiên bản, lượng bàn giao, lượng chấp nhận/tính tiền và bằng chứng; rồi cùng một giao dịch:
1. Ghi kết quả đã xác minh và revision nguồn tính tiền.
2. Với hàng từ kho: xử lý đúng lượng giao thành công từ hàng đang đi đường theo SPEC-OPS-001. Không trừ kho lần nữa nếu đã bàn giao ra xe.
3. Tạo AR và doanh thu vận hành theo lượng/giá tính tiền; chuyển cam kết hạn mức tương ứng sang AR.
4. Ghi giá vốn/chi phí trực tiếp từ nguồn đã có; không coi thiếu giá vốn là 0.
5. Ghi audit và hoàn tất idempotency.

AP của NCC giao thẳng có căn cứ độc lập `verifySupplierFulfillment`; không bắt chờ khách đồng ý mới ghi nghĩa vụ đã xác minh với NCC. Nếu người duyệt thực hiện cả hai cùng màn, dùng hai căn cứ rõ và một giao dịch khi phù hợp. Không đồng bộ vòng qua HTTP giữa hai module.

Ảnh nằm trong Storage không thể commit nguyên tử cùng SQL: chỉ liên kết object đã upload/xác minh thuộc phiên tải lên hợp lệ; lỗi upload không cho ghi VERIFIED thiếu bằng chứng bắt buộc.
---

# SPEC-190 — Finance

## SPEC-FIN-001 — Phạm vi

Operational finance gồm:

```text
AR
AP
Payment
PaymentAllocation
Advance
Expense
Cash/Bank
Reconciliation
Reversal
```

Không mặc định là hệ thống sổ cái pháp định đầy đủ.

## SPEC-FIN-002 — Phải thu và nguồn phát sinh

AR được ghi đúng một lần theo revision nguồn trong ma trận SPEC-OPS-001: giao hàng đã xác minh tính tiền; dịch vụ đã duyệt khối lượng tính tiền; điều chỉnh được duyệt; số dư đầu kỳ có loại riêng.

Mỗi khoản có `customer_id`, `site_id?`, `branch_id`, nguồn/revision, tiền gốc, hạn trả và các mục tăng/giảm/phân bổ bất biến. `outstanding` và `state` là giá trị suy ra hoặc cache tái tạo được, không cập nhật độc lập.

Khóa duy nhất ở nguồn phát sinh ngăn hai actor dùng hai idempotency key khác nhau tạo hai AR cho cùng lần giao. Chỉ thêm ảnh hóa đơn không tạo AR mới.

## SPEC-FIN-003 — Phải trả và nguồn phát sinh

AP ghi từ nhận hàng vào kho đã xác minh; căn cứ NCC giao thẳng đã duyệt; hoặc chi phí/dịch vụ mua đã được ghi nhận. Chỉ tạo PO, nhận file hóa đơn đầu vào hay thanh toán trước chưa phải ghi AP.

Một chứng từ nhận và hóa đơn NCC có thể cùng chỉ về một nghĩa vụ, không cộng hai lần. NCC được thanh toán theo lượng/giá đã được Hiền Xa xác minh, không theo lượng khách chấp nhận một cách mặc định. Không áp hạn mức AP; vẫn kiểm người duyệt, hạn trả, bằng chứng và đối soát.

## SPEC-FIN-004 — Thu/chi và đối soát

`posting_state`: `DRAFT / POSTED / REVERSED`. `reconciliation_state`: `UNMATCHED / PARTIAL / MATCHED` là trục riêng, không phải bước ghi sổ thứ hai.

POSTED ghi tiền đúng một lần; đối soát ngân hàng không ghi tiền lại. REVERSED thêm giao dịch đảo và đảo phân bổ tương ứng, không xóa lịch sử. Cùng pháp nhân/currency mới được phân bổ; nếu khác chi nhánh cần quyền cả hai và chính sách kế toán đã duyệt.

**Sổ quỹ theo kỳ (FB2 Đợt 6, 17/10/2026):** `cashbook_period_summary(target_branch_id, from_at, to_at, target_account_id?)` — RPC chỉ đọc,
quyền `finance.ar.read` như `cashbook_summary`, cùng nguồn `payment_read` và quy tắc dấu (mọi phiếu đã ghi sổ và phiếu đảo; thu cộng, chi trừ):
quỹ đầu kỳ = tổng trước `from_at`, tổng thu / tổng chi = phiếu trong `[from_at, to_at)`, tồn quỹ cuối kỳ = tổng trước `to_at`; số trả về dạng chuỗi.
Không lưu thêm sổ nào.

## SPEC-FIN-005 — Allocation

PaymentAllocation many-to-many.

Không được:
- allocate vượt Payment available;
- allocate vượt target outstanding;
- tạo duplicate allocation do retry.

## SPEC-FIN-006 — Reversal

Reversal:
- không xóa lịch sử;
- tạo trạng thái/effect đảo phù hợp;
- audit actor/reason;
- khôi phục outstanding đúng.

## SPEC-FIN-007 — Advance

Customer advance và Supplier advance là thực thể/position riêng, không biểu diễn đơn giản bằng AR/AP âm.

D25 (18/10/2026) — khách trả trước khi lập đơn bán: form đơn bán mới có ô "Khách trả trước" (số tiền, phương thức Tiền mặt / Chuyển khoản / Thẻ /
Khác, quỹ nhận — mặc định quỹ tiền mặt cho tiền mặt, tài khoản ngân hàng cho cách khác) cho người có `finance.payment.post`. Sau khi lưu đơn,
ứng dụng ghi `post_payment` RECEIPT với toàn bộ số tiền là **ứng trước của khách** (không phân bổ, vì công nợ chỉ sinh khi xác minh giao),
tham chiếu "Trả trước đơn SO-…", thời điểm cố định lúc mở form, mã thao tác suy ra từ mã lưu đơn (gửi lại không ghi hai lần). Ghi thu lỗi không
hủy đơn, chỉ báo để kiểm Sổ quỹ. Trang đơn hiện "Khách đã trả trước X (REC-…) · Còn phải trả Y". Khi đã giao và có công nợ, trừ khoản trả trước bằng
phân bổ phiếu thu đã ghi ở Công nợ phải thu của khách (có sẵn); luật công nợ và hạn mức không đổi.

## SPEC-FIN-008 — Payment Notice

PaymentNotice:
- customer;
- amount khai báo;
- time;
- method/reference;
- evidence;
- status review.

Không tác động AR trước khi Payment được POSTED.

**D8 (Owner 16/10/2026, áp dụng FB2 Đợt 6 17/10/2026): Báo chuyển khoản tắt hẳn trên mọi bề mặt**, như báo giá (D1): cờ
`PAYMENT_NOTICES_ENABLED = false` (`src/lib/features.ts`); `/admin/payment-notices` trả 404 thật (rewrite trước định tuyến), menu và trang đích
mặc định bỏ mục này, cổng khách `/customer/debts` không còn danh sách/form gửi thông báo, API gửi thông báo trả 404, lệnh rà soát/nối/sửa nối
bị từ chối trước mọi gọi DB. Dữ liệu, RPC và quyền giữ nguyên; bật lại cờ là khôi phục. Tiền khách chuyển được ghi thu tại Công nợ.

---

# SPEC-200 — Profitability & Expense

## SPEC-PRO-001 — Revenue

Revenue dashboard/report = doanh thu thực tế/billable được ghi nhận theo policy.

Không lấy Payment received làm Revenue.

## SPEC-PRO-002 — Direct Cost

Direct cost có thể gồm khi attributable:
- vật liệu;
- supplier direct purchase;
- vận chuyển trực tiếp;
- bốc xếp trực tiếp;
- nhiên liệu trực tiếp;
- direct labor;
- direct service cost.

## SPEC-PRO-003 — Lợi nhuận gộp quản trị

`gross_profit = net_revenue - direct_cost`. Trong sản phẩm này, direct_cost bao gồm giá vốn và chi phí trực tiếp thực hiện đơn/dịch vụ theo SPEC-PRO-002; nhãn đầy đủ là "Lợi nhuận gộp quản trị" hoặc có chú giải tương ứng.

Đây không phải cam kết tương đương dòng lợi nhuận gộp trên báo cáo pháp định. Khi chi phí bắt buộc chưa đủ, metric là `INCOMPLETE`, không trả một số chắc chắn bằng cách mặc định giá vốn bằng 0. Có thể hiển thị ước tính tách nhãn, không trộn với số đã ghi nhận.

## SPEC-PRO-004 — Operating Expense

Opex là chi phí vận hành không đã nằm trong Direct Cost.

## SPEC-PRO-005 — Operating Profit

```text
Operating Profit = Gross Profit - Operating Expense
```

## SPEC-PRO-006 — Margin

```text
Operating Margin = Operating Profit / Revenue
```

Revenue = 0 → hiển thị `—`.

## SPEC-PRO-007 — Không double count

Payment:
- thay đổi cash/AR;
- không tạo Revenue lần hai.

AP payment:
- thay đổi cash/AP;
- không tạo Expense lần hai.

---

# SPEC-210 — Dashboard

## SPEC-DASH-001 — KPI

Dashboard `/admin` phải hỗ trợ (hàng KPI theo quyết định Owner D2, 15/10/2026):

- Revenue (Doanh thu);
- Total Cost (Tổng chi phí) = giá vốn trực tiếp + Operating Expense; chỉ READY khi cả hai thành phần READY;
- Net Profit (Lợi nhuận ròng) = Operating Profit hiện có = Revenue − giá vốn trực tiếp − Operating Expense;
- Net Margin (Biên lợi nhuận ròng) = Operating Margin.

Gross Profit vẫn được snapshot tính nhưng không còn hiển thị ở hàng KPI Tổng quan (trước đây đây là chỗ duy nhất hiển thị); đưa lại vào Báo cáo cần Owner quyết định. Không có công thức thứ hai: các nhãn mới đọc đúng chỉ số của snapshot tài chính hiện có.

## SPEC-DASH-002 — Balances

Phải hỗ trợ:

- Customer Receivable;
- Supplier Payable;
- Salary Payable;
- Sales Commission Payable.

## SPEC-DASH-003 — Top lists

Phải có:
- khách/công trình đang nợ;
- nhà cung cấp đang phải trả;
- chi phí theo nhóm;
- hoa hồng theo nhân viên.

## SPEC-DASH-004 — Global filter

Tối thiểu:
- thời gian;
- chi nhánh;
- sales;
- customer;
- site;
- loại hoạt động.

## SPEC-DASH-005 — Kỳ phát sinh và số dư tại thời điểm

Múi giờ kinh doanh là `Asia/Ho_Chi_Minh`; lưu thời gian kỹ thuật UTC. Khoảng kỳ là `[from_inclusive, to_exclusive)`. Chọn tháng hiện tại không có nghĩa có dữ liệu tương lai: thời điểm số dư bị chặn ở `min(kết_thúc_kỳ, server_now)` và hiển thị "tính đến ...".

Ledger có `effective_at` (ngày nghiệp vụ) và `posted_at` (ngày hệ thống ghi nhận). Báo cáo dùng cả ngày nghiệp vụ và `knowledge_cutoff` để tái lập; bút toán nhập lùi không âm thầm đổi báo cáo đã chốt. Số dư lịch sử phải xét lịch sử phân bổ/đảo tại ngày xem, không lọc bằng `status=OPEN` hôm nay.

Ví dụ AR 100 triệu phát sinh 31/8, thu 60 triệu ngày 5/9: xem đến 31/8 vẫn là 100 triệu; đến 5/9 là 40 triệu.

## SPEC-DASH-006 — Direct drill-down

Click số nợ phải mở exact source/detail với current filter context.

## SPEC-DASH-007 — Read model

Dashboard không được aggregate bằng cách tải hàng trăm dòng detail rồi tính ở client.

Ưu tiên:
- một snapshot read logic chính;
- top-N;
- lazy detail.

## SPEC-DASH-009 — Biểu đồ Thu / Chi / Lợi nhuận (D3, 15/10/2026)

- Biểu đồ đường ba chuỗi theo thời gian: **Thu** = doanh thu ghi nhận; **Chi** = Total Cost; **Lợi nhuận** = Thu − Chi = Net Profit. Cùng công thức với KPI SPEC-DASH-001.
- Dùng đúng bộ lọc Dashboard (SPEC-DASH-004) và `knowledge_cutoff`; đổi bộ lọc thì KPI và biểu đồ đổi cùng.
- Mỗi điểm là một kỳ con `[from, to)`: theo ngày nếu kỳ ≤ 31 ngày, theo tuần nếu ≤ 217 ngày, còn lại theo tháng; tối đa 31 điểm, kỳ dài hơn bị từ chối với thông báo rõ. Không có điểm cho thời gian tương lai.
- Mỗi điểm tính bằng cùng read logic snapshot (SPEC-DASH-007) với cùng kiểm quyền và `quality`; tổng các điểm READY bằng KPI cả kỳ.
- Điểm không READY không vẽ thành 0 (SPEC-REPORT-002); chuỗi không áp dụng thì ẩn kèm lý do.

## SPEC-DASH-008 — Không đưa lên homepage

Không:
- Working Capital KPI;
- profitability lifecycle control;
- finalize/reopen profitability;
- order-level profitability table.

---

# SPEC-220 — Workforce

## SPEC-WRK-001 — WorkItem

WorkItem là orchestration cho công việc cần người thực hiện.

Không thay Delivery/ServiceJob làm source of truth.

## SPEC-WRK-002 — Assignment mode

```text
DIRECT
POOL_CLAIM
```

## SPEC-WRK-003 — Claim

POOL_CLAIM:
- atomic;
- one winner;
- retry same worker idempotent;
- không double assignment.

## SPEC-WRK-004 — States

Có thể gồm:

```text
AVAILABLE
CLAIMED
IN_PROGRESS
BLOCKED
DONE
VERIFIED
CANCELLED
```

Các state monitoring như heartbeat/expired có thể tồn tại nhưng không được tự gây hậu quả nghiệp vụ nguy hiểm.

## SPEC-WRK-005 — Worker submit

Worker có thể gửi:
- actual quantity;
- note;
- proof;
- receiver;
- timestamp.

DONE có thể cần VERIFIED.

---

# SPEC-230 — Compensation

## SPEC-COMP-001 — Rule types

Có thể hỗ trợ:

```text
FIXED_MONTHLY
PER_JOB
PER_TRIP
PER_HOUR
PER_SHIFT
PER_DAY
PER_TON
PER_M3
PER_BAG
PER_UNIT
BONUS
ADJUSTMENT
SALES_COMMISSION
```

## SPEC-COMP-002 — Flow

```text
verified basis
→ rule
→ EarningEvent
→ approval
→ payable
→ payment/allocation
```

## SPEC-COMP-003

EarningEvent phải snapshot:
- source;
- basis;
- rule/version;
- rate;
- calculated amount;
- approved amount.

## SPEC-COMP-004 — Salary payable

Chỉ approved liability mới lên payable.

Không lấy estimated productivity làm khoản phải trả.

## SPEC-COMP-005 — Sales commission

Dashboard đọc outstanding approved `SALES_COMMISSION` earning.

Dashboard không tự tính commission ad hoc.

---

# SPEC-240 — Service Jobs

## SPEC-SRV-001

Flow:

```text
Customer
→ Service Quote/Request
→ ServiceJob
→ Machine/Operator
→ WorkLog
→ Verification
→ Billable fact
→ AR
→ Payment
→ Earning
```

## SPEC-SRV-002

Tách:
- actual work;
- billable work;
- compensable work.

## SPEC-SRV-003 — Danh mục loại dịch vụ (D23, 18/10/2026)

- Bảng `service_types` theo chi nhánh: mã (`^[A-Z0-9_-]{2,24}$`, duy nhất trong chi nhánh), tên, đơn vị tính (chuyến, giờ, ngày, ca, m³, km… —
  gõ hoặc chọn gợi ý), đơn giá mặc định VND (được để trống), cần xe / cần máy / không (`resource_kind` `VEHICLE` / `MACHINE` / `NONE`), đang dùng.
  RLS bật, đọc khi có `service.read` hoặc `service.manage`, `anon` không có quyền. Lưu và xóa qua `save_catalog_record` / `delete_catalog_record`
  (kind `service_types`, quyền `service.manage`); loại đã có việc dùng thì không xóa được, chỉ ngừng dùng (SPEC-CAT-003).
- `schedule_service_job(...)`: cùng kiểm tra như `create_service_job`; loại phải đang dùng và cùng chi nhánh (`invalid_service_type`). Việc chụp tên,
  đơn vị và đơn giá của loại (`service_jobs.service_type_id`, `unit_price_vnd`); đổi loại sau đó không đổi việc đã lập. Loại không cần xe/máy thì
  không gắn được xe hay máy; loại cần xe thì không gắn máy và ngược lại (`service_resource_mismatch`). Việc cũ giữ loại gõ tự do, không có đơn giá;
  `create_service_job` giữ nguyên.
- Giao diện: Dịch vụ → "Loại dịch vụ" (danh mục popup như UX-160); lập lịch chọn loại từ danh sách, "+ Thêm loại" mở popup; chỉ hiện ô Xe hoặc
  Máy theo loại. Lúc xác minh, ứng dụng gợi ý "Giá trị tính khách" = khối lượng tính khách × đơn giá (làm tròn tới đồng, nửa đồng làm tròn lên);
  người xác minh vẫn nhập/sửa số cuối. D9 giữ nguyên (dịch vụ là chứng từ riêng).

---

# SPEC-250 — Worker Portal

## SPEC-WORKPORTAL-001

Routes logic:
- home/my work;
- work pool;
- job detail;
- proof/result;
- earnings;
- profile;
- messages khi cần.

## SPEC-WORKPORTAL-002

Mobile-first.

Không hiển thị ERP table dày đặc.

## SPEC-WORKPORTAL-003

Không yêu cầu tài xế thao tác nguy hiểm khi đang lái.

## SPEC-WORKPORTAL-004 — Báo "Đã giao" kèm ảnh, việc theo giờ, ảnh trên phiếu giao (FB3 A3/A3b/A5, 18/10/2026)

- `submit_portal_delivery_done(work_item, lines | null, receiver_name, note, evidence_ids, version việc/phiếu/phân công, op)`: chỉ người đang được
  giao việc; việc CLAIMED hoặc IN_PROGRESS (chưa bắt đầu thì tính là bắt đầu), phiếu DISPATCHED hoặc ARRIVED (đang đi đường thì tính là tới nơi,
  không bắt gõ lý do). `lines` null = giao đủ theo lượng kho đã bàn giao lên xe; có `lines` = lượng thợ nhập, không vượt lượng đã lên xe. 0–5 ảnh
  tải qua cổng thợ cho đúng việc đó; có giao hàng (đủ hoặc thiếu) bắt ít nhất 1 ảnh, không giao được bắt lý do; người nhận để trống thì lấy từ phiếu.
  Việc → DONE, phiếu chờ xác minh như `submit_portal_delivery_result`; idempotent theo mã thao tác, đối chiếu các version.
- Hàng chưa bàn giao lên xe: nút mờ "Chờ kho bàn giao hàng lên xe". Ảnh được thu nhỏ trên điện thoại (cạnh dài tối đa 1600 px, JPEG) trước khi tải.
  Thợ thấy lượng theo đơn vị đã bán kèm đơn vị cơ sở (ví dụ "60 bao (3.000 kg)") theo tỉ lệ đã chụp trên dòng đơn.
- `worker_portal_snapshot`: việc của thợ xếp theo giờ hẹn (Hôm nay / Sắp tới, tối đa 30); bể việc nhận được giới hạn 50 việc trong 14 ngày tới.
- Nội bộ (A3b): trang phiếu giao có khung "Ảnh giao hàng" dạng lưới ảnh thu nhỏ (ảnh thợ gửi và ảnh nội bộ), bấm để phóng to; ảnh lấy qua route
  kiểm quyền `/api/evidence/[id]/download`, tệp PDF hiện nút mở tệp. Bước xác minh kết quả dùng cùng lưới ảnh.
- Hiệu năng (A5): index cho kiểm tra phân nguồn, giữ tồn và trùng lịch (`20261018130000_delivery_indexes`); trang đơn và trang phiếu giao đọc các
  phần dữ liệu độc lập song song.

---

# SPEC-260 — Customer Portal

## SPEC-CUSTPORTAL-001

Customer được phép:
- xem báo giá;
- accept/request revision;
- xem order;
- xem delivery;
- xem debt;
- gửi PaymentNotice;
- xem tài liệu/hóa đơn được phép;
- gửi yêu cầu;
- nhắn tin.

## SPEC-CUSTPORTAL-002

Authorization:

```text
AuthUser
→ CustomerPortalMembership
→ Customer
```

Không tin `customer_id` do browser gửi.

## SPEC-CUSTPORTAL-003

Customer không xem:
- internal margin;
- supplier cost;
- employee payroll;
- internal-only notes;
- dữ liệu khách khác.

## SPEC-CUSTPORTAL-004 — Tài khoản cổng khách, tự đăng ký, đăng nhập bằng số điện thoại (D14, C1, 18/10/2026)

Bổ sung SPEC-SEC-001 theo quyết định Owner: khách mới được tự đăng ký; doanh nghiệp tạo tài khoản cho khách từ trang khách hàng.
- **Doanh nghiệp tạo:** Khách hàng 360 → "Tài khoản cổng khách" (`customers.manage`): email **hoặc số điện thoại** + mật khẩu tạm + quyền (Chủ tài
  khoản / Kế toán / Người nhận hàng). Tài khoản tạo đã xác nhận, cờ `app_metadata.hx_must_change_password`; gắn khách bằng
  `grant_customer_portal_access` (từ chối tài khoản nhân viên, khách ngừng giao dịch, quyền đang hoạt động trùng); gắn lỗi thì xóa tài khoản vừa tạo.
  Không gửi email: màn hình trả nội dung để gửi khách qua Zalo. Có "Đặt lại mật khẩu" (mật khẩu tạm mới, bắt đổi lại) và "Thu hồi"
  (`revoke_customer_portal_access`, có lý do, giữ lịch sử). `customer_portal_accounts(customer)` liệt kê tài khoản (`customers.read`).
- **Lần đăng nhập đầu bằng mật khẩu tạm** (khách hoặc thợ): proxy chuyển mọi trang `/customer/*` hoặc `/work/*` tới trang đổi mật khẩu của cổng đó
  cho tới khi đổi xong (cờ được xóa, phiên làm mới).
- **Tự đăng ký** (`/customer/register`, cần bật "Allow new users to sign up" ở Supabase Auth): tên, SĐT, địa chỉ giao, email, mật khẩu.
  `register_portal_customer` (đăng nhập rồi, không phải nhân viên, chưa có quyền khách) tạo khách `source = SELF_REGISTERED` mã `KH-000123`, cá nhân,
  giá chung, chưa có hạn mức; công trình "Địa chỉ giao chính"; quyền OWNER; thông báo `customer.self_registered` (kèm gợi ý nếu trùng SĐT với khách
  cũ — không tự gộp). Chi nhánh nhận = `company_profile.portal_branch_id`, hoặc chi nhánh duy nhất đang hoạt động. Phải xác nhận email trước thì
  hồ sơ được tạo ở lần đăng nhập đầu (một mã thao tác cố định cho mỗi tài khoản). Không có email → nhờ cửa hàng tạo tài khoản bằng SĐT.
- **Đăng nhập bằng số điện thoại (C1):** ô "Email hoặc số điện thoại" ở 3 trang đăng nhập; số Việt Nam được chuẩn hóa thành tên đăng nhập nội bộ
  `<số>@sdt.hienxavlxd.com` (không gửi thư tới đó), mọi chỗ hiển thị đều hiện số điện thoại. Mời nhân viên bằng SĐT chỉ dùng link kích hoạt.
  Quên mật khẩu với tài khoản SĐT → báo nhờ quản lý đặt lại.

## SPEC-CUSTPORTAL-005 — Khách tự đặt hàng, doanh nghiệp duyệt (D15, D16, 18/10/2026)

Bổ sung SPEC-CUSTPORTAL-001: Chủ tài khoản và Kế toán được **đặt hàng**; Người nhận hàng chỉ theo dõi giao nhận.
- `customer_portal_catalog(customer?, search, limit)`: vật tư đang bán theo từng đơn vị bán được phép thanh toán, **giá áp cho chính khách này**
  (cùng thứ tự ưu tiên giá của đơn nội bộ); đơn vị không có giá thì không hiện; chỉ báo "Còn hàng / Đặt trước" — không lộ số tồn, giá vốn, giá khách khác.
- `submit_portal_order(customer, site | new_site, requested_at, lines[{material, uom, quantity}], note, op)`: giá tính ở server, mỗi dòng qua
  `private.assert_commercial_line`; địa chỉ mới thành công trình của khách; tạo đơn **DRAFT** `order_channel = CUSTOMER_PORTAL` ("Chờ duyệt", không thêm
  trạng thái), `portal_note`, `submitted_by`; idempotent; thông báo `order.portal_submitted` cho `orders.confirm`. Chưa giữ hạn mức, tồn hay đặt NCC.
- Khách hủy khi còn chờ duyệt: `cancel_portal_order(order, reason, op)`; thông báo `order.portal_cancelled`. Khách thấy dòng hàng (giá chỉ Chủ tài
  khoản/Kế toán), địa chỉ, ghi chú, lý do hủy, trạng thái "Chờ duyệt / Đã duyệt / Đang giao / Đã giao / Đã hủy" ("Đã duyệt" cho mọi đơn đã xác nhận, kể cả đơn doanh nghiệp lập — D48).
- **Duyệt** = xác nhận đơn hiện có (giữ hạn mức, duyệt vượt hạn mức như đơn nội bộ) + tự phân nguồn (SPEC-SRC-004): đủ kho → phiếu giao từ kho tự điều
  phối; thiếu → đơn mua NCC giao thẳng nháp. Sửa trước khi duyệt dùng sửa bản nháp; **Từ chối** = hủy đơn có lý do (khách thấy lý do).
- Nội bộ: băng "Đơn khách tự đặt — chờ duyệt" trên trang đơn, nút "Duyệt đơn", lọc "Khách đặt · Chờ duyệt", nhắc ở Tổng quan.
- D26 (Owner 18/10/2026): màn "Đặt hàng" dùng **cùng bộ soạn đơn với "Tạo đơn bán" nội bộ** (ô tìm hàng bấm là xổ danh sách theo nhóm, hàng cùng
  loại đứng chung dưới tên sản phẩm; bảng dòng hàng có đơn vị, − / + số lượng, đơn giá của khách, thành tiền, xóa dòng; khung giao tới; tổng tiền dính
  dưới; popup xem lại). Mỗi dòng của hàng cùng loại có ô **"Loại"** đổi sang loại khác (vd PCB30 → PCB40) giữ đơn vị nếu loại kia bán theo đơn vị đó.
  `customer_portal_catalog` trả thêm `variant_group_id`, `variant_name`, `variant_label` (khách không đọc trực tiếp bảng hàng cùng loại; nhóm ngừng dùng
  thì không hiện như nhóm) và tìm được theo tên sản phẩm chung. Giá, quyền, kiểm tra và luồng duyệt không đổi; giá luôn tính lại ở server.

---

# SPEC-270 — Routing

## SPEC-ROUTE-001

RoutePlan là đề xuất.

Không mutate Delivery assignment trước Apply.

## SPEC-ROUTE-002

Inputs có thể:
- delivery;
- location;
- time window;
- capacity;
- vehicle;
- driver;
- priority.

## SPEC-ROUTE-003

Provider bản đồ phải có timeout/fallback.

Provider lỗi không khóa nghiệp vụ Delivery.

---

# SPEC-280 — GPS

## SPEC-GPS-001

GPS là telemetry.

Không là nguồn trạng thái Delivery.

## SPEC-GPS-002

Fleet view ưu tiên current active position.

Không tải full GPS history cho refresh thông thường.

## SPEC-GPS-003

Customer mặc định không được xem raw coordinate liên tục nếu không có policy rõ.

---

# SPEC-290 — Messaging

## SPEC-MSG-001

Core:

```text
Conversation
Participant
Message
```

Database là source of truth.

Realtime chỉ là transport.

## SPEC-MSG-002

Message send cần idempotency nếu UI có thể retry.

## SPEC-MSG-003

Conversation list dùng projection:
- last message;
- unread count;
- updated time.

Không aggregate toàn lịch sử message mỗi lần mở list.

---

# SPEC-300 — Electronic Invoice

## SPEC-EINV-001 — Phạm vi

Hóa đơn điện tử: trong phạm vi.

Khai thuế tự động: ngoài phạm vi.

## SPEC-EINV-002 — Luồng hóa đơn độc lập nghĩa vụ lập hóa đơn

Sự kiện hàng hóa/dịch vụ → ghi nhận nghĩa vụ cần lập hóa đơn theo cấu hình đã được người phụ trách thuế/provider xác nhận → lập nháp → kiểm tra/duyệt → lưu yêu cầu bền vững → provider → đối soát trạng thái → chứng từ.

Không mặc định chờ tiền về, chờ khách đăng nhập, hoặc chờ giải quyết tranh chấp nội bộ vô thời hạn rồi mới lập hóa đơn. `invoice_due_at` và `billing_verified_at` là hai thời điểm khác nhau; luồng chậm xác minh phải được đưa vào danh sách cần xử lý.

Không hardcode loại hóa đơn, biểu mẫu, thuế suất hoặc luật từ tài liệu V1. Hiền Xa là hộ kinh doanh, chưa chọn nhà cung cấp; R11 chỉ bật phát hành thật sau khi hồ sơ/cơ chế ký/loại hóa đơn/API được xác nhận.

## SPEC-EINV-003 — Provider neutral

Adapter phải cô lập provider-specific logic.

## SPEC-EINV-004 — Timeout

Nếu timeout khi issue:
- không kết luận chưa phát hành;
- trạng thái `UNKNOWN/PENDING_RECONCILIATION`;
- query/reconcile trước retry;
- idempotency key/provider reference phải được dùng nếu provider hỗ trợ.

## SPEC-EINV-005 — External call

Không giữ DB transaction mở trong lúc gọi provider.

## SPEC-EINV-006 — AR

Issue invoice không tự tạo AR lần hai nếu billable event đã tạo AR.

---

# SPEC-310 — Identity & Access

## SPEC-ACC-001 — Internal model

```text
AuthUser
→ Employee
→ EmployeeBranchAccess
→ ONE ACTIVE ROLE
→ RolePermission
```

Một nhân viên có thể có access nhiều branch.

Role có thể khác theo branch nếu business yêu cầu.

**Vai trò tùy biến (D12, FB2 Đợt 7, 17/10/2026):** ngoài vai trò mẫu (`system_role`, chỉ xem), người có `roles.manage` (chủ doanh nghiệp;
không vai trò mẫu nào có quyền này) tạo/sửa vai trò tùy biến bằng RPC `save_custom_role(branch, role?, tên, quyền[], quyền_đã_đọc[], đang_dùng, op)`:
không bao giờ chứa `roles.manage`, không chứa quyền mà chính người sửa không có tại chi nhánh đang chọn, không sửa vai trò mẫu hay vai trò đang có
`roles.manage`; sửa đối chiếu danh sách quyền đã đọc (đổi ở nơi khác → từ chối, không ghi đè); đổi quyền có hiệu lực ngay với mọi người đang giữ vai
trò; vai trò còn người dùng không ngừng dùng được; tên không trùng vai trò đang dùng; idempotent theo `operation_id`, ghi audit
`role.custom_created`/`role.custom_updated`. Migration `20261017120000_custom_roles`, test native `110_custom_roles.sql`.

## SPEC-ACC-002 — Customer model

```text
AuthUser
→ CustomerPortalMembership
→ Customer
```

Tách khỏi Employee role. R2 tạo định danh Customer tối thiểu có khóa ổn định trước khi tạo membership; R3 bổ sung hồ sơ CRM trên cùng thực thể, không tạo hai bản Customer độc lập.

## SPEC-ACC-003 — Permission naming

Permission phải cụ thể theo action.

Ví dụ:

```text
orders.read
orders.create
orders.confirm
quotation.read
quotation.create
inventory.read
inventory.receive
finance.ar.read
finance.payment.post
dashboard.profit.read
dashboard.payroll.read
invoice.issue
roles.manage
```

Tránh quyền mơ hồ kiểu `all.edit`.

## SPEC-ACC-004 — Enforcement

Bắt buộc hai lớp phù hợp:

```text
server authorization
+
database grants/RLS/safe function
```

Không chỉ UI.

## SPEC-ACC-005 — Sensitive fields

Profit/payroll/commission:
- server không fetch/return nếu actor không có quyền field/domain tương ứng.

Không fetch rồi CSS hide.

---

# SPEC-320 — Backend Contract

## SPEC-BE-001 — Kiến trúc

```text
MODULAR MONOLITH
```

Không microservice khi chưa có bằng chứng cần.

## SPEC-BE-002 — Đường ghi

```text
request
→ access context
→ validation
→ domain command
→ idempotency
→ database transaction
→ mutation
→ audit
→ commit
→ invalidate projection/cache nếu cần
→ response
```

## SPEC-BE-003 — Đường đọc

```text
request/server render
→ access context
→ read service/query/projection
→ minimal DTO
→ response/render
```

Không gọi command layer chỉ để đọc.

## SPEC-BE-004 — Đường đọc Dashboard có ranh giới nhất quán

Mục tiêu là một snapshot tài chính chính trả KPI và tổng số dư bằng SQL tổng hợp đúng quyền; các bảng top-N, biểu đồ và chi tiết có thể tải tách nếu benchmark chứng minh cần. Đây là **ngân sách ít lượt đọc**, không lệnh bắt buộc nhồi mọi widget vào một RPC khổng lồ.

Nếu mọi widget chờ cùng một Promise/RPC, chúng cùng chờ; không được tuyên bố Suspense làm chúng hoàn thành độc lập. Phần vỏ có thể render trước; muốn widget lỗi/chậm độc lập phải tách truy vấn/ranh giới lỗi rõ.

Một SQL statement hoặc transaction `REPEATABLE READ READ ONLY` ngắn cho các chỉ tiêu cần cùng ảnh dữ liệu; `READ ONLY` ở `READ COMMITTED` không tự bảo đảm cùng snapshot qua nhiều SELECT [SRC-PG]. Lazy detail dùng cùng filter/cutoff và report version; nếu nguồn thay đổi không thể giữ cùng ảnh thì báo cập nhật và tải lại, không hứa số bất biến.

## SPEC-BE-005 — N+1

N+1 trong hot list/dashboard là lỗi kiến trúc.

## SPEC-BE-006 — Payload

Không `select *` trên hot path nếu không cần.

Không gửi:
- raw provider payload;
- binary/evidence;
- full history;

cho list/dashboard nếu UI không cần.

## SPEC-BE-007 — External provider

Không gọi external provider trong transaction đang giữ lock.

---

# SPEC-330 — Money, Quantity, Rounding

## SPEC-NUM-001 — Money

VND ưu tiên integer/bigint.

Nếu cần decimal currency khác:
- dùng decimal chính xác;
- định nghĩa scale;
- không dùng binary float cho phép tính tiền.

## SPEC-NUM-002 — Quantity

DB dùng numeric precision phù hợp.

Application dùng decimal-safe representation/string/primitive.

## SPEC-NUM-003 — Rounding

Mỗi loại phép tính phải định nghĩa:
- scale;
- rounding mode;
- stage rounding.

Không làm tròn sớm nếu gây sai tổng.

## SPEC-NUM-004 — Percentage

Dùng basis points hoặc exact decimal.

---

# SPEC-340 — Idempotency

## SPEC-IDEM-001

Ít nhất các command sau cần idempotent:

- quotation accept;
- sales order confirm;
- stock reservation;
- delivery confirm;
- work claim;
- payment post;
- payment allocation;
- payment notice;
- route apply;
- message send nếu retry tự động;
- invoice issue.

## SPEC-IDEM-002

Một idempotency key dùng lại với payload khác phải:
- conflict;
- không silently execute payload mới.

## SPEC-IDEM-003

Lookup idempotency phải có unique/index phù hợp.

---

# SPEC-350 — Transaction & Concurrency

## SPEC-CON-001

Transaction phải ngắn.

## SPEC-CON-002

Row locks chỉ giữ trên record cần bảo vệ.

## SPEC-CON-003

Các race phải test:
- stock reservation;
- payment allocation;
- work claim;
- credit exposure khi confirm;
- stock count vs movement;
- route apply stale state;
- duplicate invoice issue.

## SPEC-CON-004

Hai transaction cạnh tranh phải có kết quả deterministic theo invariant, không phụ thuộc timing may rủi.

---

# SPEC-360 — API / Error Semantics

## SPEC-ERR-001

Phân biệt:

```text
401 — chưa xác thực
403 — không có quyền
404 — resource không tồn tại/không được lộ
409 — conflict/state/idempotency conflict
422 — validation/business input không hợp lệ
429 — rate/pressure limit nếu áp dụng
503 — dependency unavailable
```

## SPEC-ERR-002

Không trả `200 []` để che:
- DB fail;
- auth fail;
- timeout.

## SPEC-ERR-003

Error response/log phải có trace/request id nhưng không lộ secret.

---

# SPEC-370 — Performance Budget

## SPEC-PERF-001 — Triết lý

```text
10 GIÂY
=
TRẦN UX TUYỆT ĐỐI
```

Không phải target.

Đa số thao tác thường ngày phải dưới 2 giây.

## SPEC-PERF-002 — Mục tiêu p95

| Luồng | p95 mục tiêu |
|---|---:|
| Admin shell/filter | < 300 ms |
| Dashboard KPI | < 1 giây |
| Dashboard nội dung hữu ích | < 2 giây |
| List/filter thông thường | < 1 giây |
| Drawer/detail | < 1 giây |
| Create/update đơn giản | < 1,5 giây |
| Command nội bộ quan trọng | < 2 giây |
| Báo cáo nặng | < 5 giây |

## SPEC-PERF-003 — Quá ngưỡng chờ không đồng nghĩa lệnh thất bại

Đến ngưỡng 10 giây, giao diện không tiếp tục spinner vô hạn. Với **đọc**, cho hủy/chạy lại truy vấn. Với **ghi**, không suy luận rollback chỉ vì client timeout/ngắt mạng:
- Giữ nguyên operation_id/idempotency key của lần thao tác đó.
- Hiển thị "Chưa xác định kết quả — đang kiểm tra", tra cứu lệnh bằng quyền hiện hành.
- Chỉ trả success khi xác nhận commit; chỉ retry cùng khóa khi safe; không sinh khóa mới để thử lại.
- Bên server hủy query/rollback nếu thực sự còn trước commit và có cơ chế hỗ trợ. Client abort không được coi là đã hủy SQL.

Tác vụ xuất file/provider dài trả mã công việc bền vững rồi theo dõi trạng thái; không chạy kiểu fire-and-forget sau HTTP response. 10 giây là mốc phản hồi/trạng thái hữu ích của UX, không cam kết nhà mạng/provider hoàn tất dưới 10 giây.

## SPEC-PERF-004 — Điều kiện đo và hai quy mô dữ liệu

Mỗi kết quả phải ghi commit/build, vùng máy chủ/DB, cấu hình máy/thiết bị, độ trễ mạng, cache lạnh/ấm, số yêu cầu đồng thời, cỡ mẫu, lỗi, p50/p95/p99. Số trong SPEC-PERF-002 là mục tiêu, **chưa phải kết quả đo**.

Mức kiểm thử thường kỳ: dữ liệu đại diện đo từ R0, đã ẩn danh hoặc sinh giả. Mức chịu tải mở rộng trước R12: 10k khách, 20k công trình, 100k đơn, 500k dòng, 150k giao, 200k AR/AP, 200k thanh toán, 100k chi phí, 200k thu nhập, 1m tin nhắn. GPS đo riêng. Không chạy mức mở rộng sau mọi task.

Đo API từ lúc server nhận đến khi trả; đo UX từ click đến dữ liệu hữu ích. Vỏ giao diện có mục tiêu phản hồi cục bộ nhanh; không dùng thời gian vỏ làm bằng chứng API đạt. Ghi riêng tải lạnh; không loại các mẫu chậm/lỗi để làm đẹp p95.

## SPEC-PERF-005 — Query

Hot query:
- đo duration;
- row count;
- query plan khi cần;
- index usage;
- payload size.

---

# SPEC-380 — Cache & Projection

## SPEC-CACHE-001

Static metadata có thể cache.

## SPEC-CACHE-002

Financial/sensitive data mặc định không dùng shared cache xuyên user nếu chưa chứng minh cache key an toàn.

## SPEC-CACHE-003

Nếu cache sensitive projection:
- key gồm access scope;
- permission fingerprint;
- filters;
- TTL;
- invalidation;
- data timestamp.

## SPEC-CACHE-004

Projection không được trở thành ledger có thể chỉnh độc lập.

---

# SPEC-390 — Observability

## SPEC-OBS-001

Theo dõi tối thiểu:

- request id;
- route;
- duration;
- query duration;
- rows;
- success/error;
- connection acquisition;
- auth duration;
- lock/conflict;
- provider duration;
- dashboard snapshot duration.

## SPEC-OBS-002

Không log:
- mật khẩu;
- secret;
- private token;
- raw evidence nhạy cảm;
- PII không cần thiết.

## SPEC-OBS-003

Slow query threshold ban đầu có thể:

```text
>250ms → warning
>750ms → điều tra ưu tiên
```

Ngưỡng này là operational diagnostic, không thay performance budget ở trên.

---

# SPEC-400 — Migration & Production Safety

## SPEC-MIG-001

Không reset Production database chỉ vì application source được rebuild.

## SPEC-MIG-002

Không replay migration V1 mù để tạo V2.

Flow:

```text
audit Production
→ thiết kế schema V2
→ mapping
→ transform
→ migrate copy
→ reconcile
→ UAT
→ final delta
→ cutover
```

## SPEC-MIG-003 — Classification

Mỗi dataset được phân loại:

```text
KEEP_DATA
TRANSFORM
RECALCULATE
ARCHIVE_ONLY
DROP_FROM_V2
MANUAL_REVIEW
```

## SPEC-MIG-004 — Reconciliation

Trước cutover phải reconcile ít nhất:
- customer;
- supplier;
- material;
- inventory;
- open AR;
- open AP;
- posted payments;
- active SO;
- active PO;
- active delivery;
- approved unpaid earning.

## SPEC-MIG-005 — Production authorization

Không tự:
- deploy;
- merge release;
- apply destructive migration;
- change Production config;
- force push;
- cutover.

Cần chỉ thị Owner rõ.

---

# SPEC-410 — Testing Requirements

## SPEC-TEST-001

Không có lớp kiểm thử riêng tên `smoke test`.

## SPEC-TEST-002

Các loại kiểm tra:

- lint;
- typecheck;
- unit;
- integration;
- database/concurrency;
- security/RLS;
- targeted E2E;
- performance khi liên quan.

Cách chọn check do `plan.md` sở hữu.

## SPEC-TEST-003

Critical invariant phải có test phù hợp trước khi phase liên quan được coi là hoàn tất.

---

# SPEC-420 — Acceptance Registry

## SPEC-ACCPT-001 — Dashboard

Phải chứng minh:
- Revenue đúng kỳ;
- AR/AP đúng as-of;
- payment giảm AR không giảm Revenue;
- AP payment giảm AP không tạo Expense mới;
- direct cost vào Gross Profit một lần;
- Opex vào Operating Profit một lần;
- commission payable không double;
- debt row drill-down exact;
- filter/back giữ context;
- field permission không leak;
- no N+1/over-fetch;
- p95 đạt ngân sách.

## SPEC-ACCPT-002 — Sales

- quote sent immutable;
- exact revision acceptance;
- snapshot đúng;
- SO confirm idempotent;
- SO confirm không tạo AR.

## SPEC-ACCPT-003 — Inventory

- reservation không giảm on-hand;
- concurrent reservation không oversubscribe;
- stock adjustment qua ledger.

## SPEC-ACCPT-004 — Finance

- allocation không overallocate;
- reversal giữ history;
- PaymentNotice không giảm debt;
- AR/AP không double.

## SPEC-ACCPT-005 — Workforce

- one claim winner;
- same retry idempotent;
- DONE không tự confirm Delivery;
- Earning không phải Payment.

## SPEC-ACCPT-006 — Customer access

- Customer A không xem B;
- browser-supplied ownership id không bypass access.

## SPEC-ACCPT-007 — Invoice

- issue idempotent;
- timeout reconcile;
- không duplicate AR.

---

# SPEC-440 — Ma trận sự kiện và hậu quả nghiệp vụ

## SPEC-OPS-001 — Thời điểm ghi nhận đề xuất

Đây là hợp đồng kỹ thuật để chạy thử và để chủ duyệt POLICY-CUSTODY/BILLING trước sử dụng thật. Không phải diễn giải thời điểm thuế.

| Sự kiện có quyền thực hiện | Tồn kho/custody | Phải thu/phải trả | Doanh thu/chi phí | Điều bắt buộc |
|---|---|---|---|---|
| Chốt SO | Chưa trừ kho; có thể giữ hàng riêng | Không AR/AP; giữ cam kết hạn mức | Không doanh thu | Snapshot giá/UOM |
| Chốt PO | Chưa nhập kho | Không AP | Không giá vốn đã bán | Snapshot giá mua |
| Nhận hàng NCC vào kho | Tăng on-hand từ lượng thực đã duyệt | Tạo AP từ cùng nguồn nhận | Tăng giá trị hàng tồn, chưa vào giá vốn bán | Hóa đơn NCC đến sau chỉ đối soát |
| Bàn giao hàng kho lên xe | Chuyển kho → vị trí đang giao, tiêu thụ reservation | Chưa AR | Chưa doanh thu/giá vốn đã bán | Kho khả dụng giảm ngay, không chờ khách xác nhận |
| Thợ gửi kết quả | Chỉ kết quả đề xuất | Không tự ghi tiền | Không tự ghi lãi/lương | Ảnh/phiếu và quantity |
| Xác minh giao thành công | Xuất lượng chấp nhận khỏi đang giao; phần còn lại chờ trả/hao hụt | Tạo AR và chuyển cam kết hạn mức; AP direct riêng căn cứ NCC | Doanh thu/giá vốn ghi một lần | Liên kết lượng thực/chấp nhận/tính tiền |
| NCC giao thẳng được xác minh | Không kho giả | AP theo căn cứ NCC được duyệt | Chi phí trực tiếp hoặc tạm chờ khớp doanh thu | Khách chấp nhận khác lượng NCC không ghi đè |
| Xác minh dịch vụ tính tiền | Không tồn vật tư trừ khi có tiêu hao riêng | AR theo khối lượng tính tiền | Doanh thu và chi phí trực tiếp xác định | Giờ thực, giờ tính khách, giờ trả công tách nhau |
| Ghi nhận tiền thu/chi | Không stock | Phân bổ giảm khoản nợ đúng đối tượng | Không ghi doanh thu/chi phí lần hai | Số dư chưa phân bổ riêng |
| Duyệt chi phí hoặc thu nhập | Không stock tùy loại | Tạo nghĩa vụ phù hợp nếu chưa trả | Một cost fact duy nhất theo DIRECT/OPEX | Chi tiền sau này chỉ tất toán |
| Phát hành hóa đơn | Không stock | Không AR/AP mới | Không ghi P&L lần hai | Liên kết nguồn đã ghi nhận |

Vị trí "đang giao" là một loại vị trí trong cùng ledger tồn/custody, không một hệ kho mới. Theo dõi theo phiếu giao; không cần tạo kho thực cho mỗi xe. Tổng lượng thuộc Hiền Xa = tại kho + đang giao + các vị trí sở hữu được định nghĩa. Chuyển vị trí không đổi tổng tài sản; giao bán làm giảm tài sản theo lượng/giá vốn đúng.

## SPEC-OPS-002 — Nguồn, revision và khóa duy nhất

Các tác động có thẩm quyền về tiền/kho/thu nhập phải trỏ tới **nguồn nghiệp vụ bằng khóa ngoại tường minh** đối với các loại nguồn đã biết. Không dùng cặp `source_type/source_id` đa hình làm quan hệ chính rồi bù bằng trigger/registry phức tạp.

Ví dụ: khoản phải thu do giao hàng có `delivery_verification_id`; do dịch vụ có `service_verification_id`; số dư đầu kỳ có `opening_balance_id`. Có thể dùng trường loại nguồn để hiển thị/log, nhưng tính toàn vẹn authoritative phải dựa vào FK/check/unique phù hợp. Một khóa duy nhất theo nguồn–revision–tác động ngăn double-post kể cả client gửi idempotency key khác.

Chỉ log/audit không có thẩm quyền mới được dùng tham chiếu đa hình khi không cần FK. Không dựng `BusinessEvent`/registry chung chỉ để mọi bảng trỏ vào một ID trung gian.

Tổng hợp không JOIN thẳng đơn nhiều dòng với nhiều payment rồi SUM (nhân bản doanh thu). Tổng hợp từng nguồn ở đúng grain trước khi JOIN.

## SPEC-OPS-003 — Ngoại lệ giao, trả hàng và hủy

| Tình huống | Hành vi |
|---|---|
| Đơn chưa thực hiện bị hủy | Giải phóng phần reservation/credit commitment còn lại, không AR/stock giả |
| Đơn giao một phần, hủy phần còn lại | Giữ delivery/AR đã ghi; khóa lại lượng còn thực hiện |
| Đã lên xe nhưng thất bại | Ghi kết quả FAILED, giữ hàng đang giao; chỉ tăng lại kho khi xác minh nhận trả |
| Khách nhận ít hơn NCC giao | Lưu cả hai căn cứ; sai khác vào hồ sơ đối soát, không sửa một lượng cho bằng nhau |
| Khách trả sau khi đã xác minh | Tạo ReturnCase liên kết delivery gốc; nhận hàng, credit điều chỉnh AR và hoàn tiền là các bước riêng |
| Hàng không thể nhập lại | Phê duyệt hao hụt/hỏng theo bằng chứng; không tự cộng tồn |
| Sửa giá/khối lượng đã ghi sổ | Chứng từ điều chỉnh delta/reversal được duyệt; không UPDATE quá khứ |

Trả hàng không tự hoàn tiền. Hoàn tiền không tự coi đã nhận hàng. Hóa đơn điều chỉnh là luồng pháp lý riêng liên kết hồ sơ trả hàng; không ghi AR giảm lần hai.

## SPEC-OPS-004 — Công việc phải có điều kiện sẵn sàng

SO CONFIRMED chỉ tạo nhu cầu thực hiện. Chỉ publish WorkItem khi có delivery/service hợp lệ, nguồn hàng khả dụng/được NCC xác nhận, địa chỉ/người nhận, số lượng, khung thực hiện và eligibility người/xe. Không đẩy đơn thiếu nguồn vào bể để thợ tự đoán.

Mỗi WorkItem có phiên bản assignment. Hai claim khác việc nhưng cùng thợ/xe phải kiểm lịch và workload dưới cùng khóa tài nguyên; không chỉ test hai người bấm một việc. Hết hạn claim chưa bắt đầu có thể đưa lại bể nếu an toàn. Đang làm quá một giờ chưa xong: cảnh báo và cho xác nhận "Vẫn đang làm" khi dừng an toàn; mất heartbeat không tự hủy/đổi người/khấu trừ lương.

# SPEC-450 — Cấu hình dễ dùng, tài liệu và liên kết nguồn

## SPEC-CONFIG-001 — Đơn vị nhập tay có kiểm soát

Chủ/quản lý tự tạo UOM và quy cách qua form. Hệ thống không cho gõ tên đơn vị tự do trên từng transaction. Ví dụ: 1 bao xi măng loại A = 50 kg; 20 bao = 1.000 kg = 1 tấn = 10 tạ. Bao 40kg của loại B là conversion riêng. "Xe nhỏ" và "xe lớn" chỉ gợi ý m³ theo xe/vật tư, phiếu giao lưu lượng thực riêng. Đổi conversion không sửa snapshot cũ.

Không tự quy đổi m³ ↔ tấn khi chưa có số đo/mật độ được duyệt; nhãn ước tính không được trở thành căn cứ quyết toán mà không xác nhận.

## SPEC-CONFIG-002 — Nhập giá không bắt hiểu phần trăm

Cách mặc định là nhập **giá bán cuối theo đơn vị**. Người được xem giá vốn có thêm lựa chọn "Cộng thêm X đồng/đơn vị"; % nằm trong phần nâng cao, phân biệt tỷ lệ cộng trên vốn và biên lãi trên bán. Nhân viên không có quyền giá vốn vẫn chọn giá khách được phép, không nhận giá vốn trong DTO.

Không có giá hợp lệ: cho nhập giá thủ công với đúng quyền, nguồn `MANUAL_APPROVED`; không tự dùng 0. Khi tạo từ PO giao thẳng và chưa có SO: một thao tác nghiệp vụ tạo hai bản nháp liên kết, rồi chốt từng phía; giá bán chỉ sở hữu ở SO.

## SPEC-CONFIG-003 — Mẫu in và ảnh bằng chứng

Mẫu có sẵn: báo giá A4, phiếu giao, phiếu thu/chi, bảng đối chiếu công nợ. Báo giá PDF cố định theo revision; đổi mẫu không đổi file đã gửi. Tệp xuất không bị gọi là hóa đơn thuế khi chỉ là báo giá/phiếu giao.

**Thông tin doanh nghiệp trên chứng từ (D10, FB2 Đợt 7, 17/10/2026):** bảng `company_profile` một dòng (tên doanh nghiệp bắt buộc; mã số thuế 10
hoặc 13 số dạng `0101234567-001`, địa chỉ, điện thoại, email, ngân hàng, số tài khoản, chủ tài khoản — tùy chọn), RLS bật, mọi người đã đăng nhập
được đọc (in trên chứng từ gửi khách), `anon` không có quyền; chỉ ghi qua `save_company_profile(branch, profile, version_đã_đọc, op)` với
`roles.manage`, đối chiếu version, idempotent, audit `company_profile.saved`. PDF đơn bán, đơn mua, phiếu giao, phiếu thu/chi, bảng đối chiếu công
nợ, bản xem hóa đơn in tên + địa chỉ + MST/điện thoại/email + tài khoản ngân hàng thay chữ cố định "Hiền Xa ERP"; chưa khai báo thì giữ chữ cũ;
lỗi đọc hồ sơ không chặn xuất chứng từ. Migration `20261017140000_company_profile`, test native `130_company_profile.sql`.
**Logo (Owner 17/10/2026):** một ảnh PNG hoặc JPEG ≤ 300 KB lưu trong chính dòng `company_profile` (`logo_mime`, `logo_base64`,
`logo_sha256`; không dùng Storage, không dùng khóa bí mật), ghi qua `save_company_logo(branch, mime, base64, sha_đã_đọc, op)` với
`roles.manage`: kiểm chữ ký tệp khớp loại, cần đã có tên doanh nghiệp, thay/xóa đối chiếu logo đã đọc (không đổi `version` hồ sơ), idempotent,
audit `company_profile.logo_saved`/`logo_removed`. PDF in logo cạnh tên doanh nghiệp; logo không đọc được thì bỏ logo, vẫn in chứng từ.
Migration `20261017150000_company_logo`, test native `140_company_logo.sql`. **Giao diện theo thiết bị** (sáng/tối/theo thiết bị, cỡ chữ, phông) lưu ở cookie `hx-appearance`, không ghi DB.

Điều chỉnh công nợ, stock adjustment, reversal tiền và ngoại lệ lượng tính tiền cần lý do + tài liệu/bằng chứng. Bằng chứng là object Storage private với owner/nguồn/audience/checksum, không chỉ URL công khai. Upload lỗi phải thử lại riêng, không mất form. Giao nội bộ có thể lưu nháp thiếu ảnh; muốn duyệt thiếu chứng cứ cần quyền ngoại lệ, lý do và audit, không được lặng lẽ bỏ qua.

## SPEC-CONFIG-004 — Cảnh báo nhập thêm

Ngưỡng tối thiểu theo vật tư/kho do người có quyền đặt. Cảnh báo khi available xuống dưới ngưỡng, gộp theo vật tư/kho và có thời gian chống lặp; dẫn thẳng tới tồn và bản nháp PO. Không tự đặt hàng. Thông báo trong ứng dụng là nền bắt buộc; push trình duyệt là lựa chọn cần xin quyền, từ chối push không mất cảnh báo.

# SPEC-460 — Hợp đồng báo cáo và chi phí không bị lệch

## SPEC-REPORT-001 — Bộ lọc áp dụng theo khả năng phân bổ

| Phạm vi lọc | Doanh thu/giá vốn | Opex/lợi nhuận hoạt động | Công nợ | Lương/hoa hồng |
|---|---|---|---|---|
| Kỳ + chi nhánh | Theo fact trong kỳ/branch | Theo fact cùng kỳ/branch | Số dư đến thời điểm, gồm nợ đầu kỳ | Nghĩa vụ đã duyệt còn nợ đến thời điểm |
| Sales/khách/công trình/loại hoạt động | Phần có nguồn gắn dimension chính xác | Chỉ phần chi phí có phân bổ được duyệt; nếu chưa đủ thì operating_profit/margin = NOT_APPLICABLE | AR gắn nguồn tương ứng; AP direct đã gắn nguồn mới lọc được | Chỉ phần có source/dimension; không suy lương chung theo sales |

Không rải Opex toàn công ty theo tỷ lệ doanh thu tự phát. UI phải ghi "Chi phí chung chưa phân bổ theo bộ lọc này" thay vì dựng ra một lợi nhuận hoạt động giả. Không gộp tổng khác phạm vi trong cùng công thức. Nợ không gắn công trình hiển thị nhóm "Chưa gắn công trình", không bị bỏ khỏi tổng.

## SPEC-REPORT-002 — Trạng thái chất lượng dữ liệu

Mỗi metric: `READY / INCOMPLETE / NOT_APPLICABLE / FORBIDDEN / UNAVAILABLE` + lý do an toàn. `READY` có thể là 0 thật; các trạng thái khác không được serialize thành 0. Doanh thu hiển thị số đã ghi; lợi nhuận thiếu giá vốn hiển thị chưa đủ dữ liệu. Top-N không bằng tổng; click "Tất cả" dùng cùng filter/quyền.

Dashboard không cho user không có quyền thấy giá vốn qua phép trừ Revenue − Profit. Quyền xem profit bao gồm quyền xem tổng cost tương ứng; bảng lương cá nhân cần quyền chi tiết riêng. Chọn nhiều branch với quyền khác nhau không union quyền rồi áp cho tất cả; mỗi phép tính chỉ dùng branch được phép cho metric đó và ghi rõ phạm vi, hoặc từ chối bộ lọc không đồng nhất.

## SPEC-REPORT-003 — Một nguồn chi phí, không tính hai lần

Chi phí trực tiếp đã nằm ở nguồn canonical của giao dịch không được lại đưa vào Opex. Payment chi lương/hoa hồng chỉ giảm nghĩa vụ; chi phí vật tư chưa bán nằm trong tồn, không coi toàn PO/AP là chi phí kỳ.

Mặc định **không tạo bảng `cost_fact` tổng quát từ sớm**. R7 trước hết tổng hợp giá vốn/chi phí từ các nguồn đã có snapshot chính xác (movement xuất bán, giao thẳng NCC, dịch vụ, earning được duyệt). Chỉ tạo projection/fact chuẩn hóa nếu truy vấn thực tế chứng minh cần để bảo toàn grain hoặc hiệu năng; projection đó phải tái tạo được và không thành nguồn chi phí thứ hai.

Hoa hồng dựa trên lợi nhuận phải quy định "lợi nhuận trước hoa hồng đang tính" để tránh vòng lặp. Quy tắc được chốt ngày hiệu lực, gắn một sales hoặc tỷ lệ chia được duyệt. Chưa có rule approved → chưa tính, không mặc định 0%/5%. Hủy/hoàn tiền/điều chỉnh lãi tạo điều chỉnh earning theo policy, không sửa earning đã trả.

# SPEC-470 — Bảo mật truy cập, tệp và tác vụ nền

## SPEC-SEC-001 — Vòng đời tài khoản

Bắt buộc luồng đăng nhập nội bộ, đăng nhập worker, đăng nhập customer, đăng xuất, mời/cấp tài khoản, đặt lại mật khẩu/OTP theo phương thức Auth được chọn. Không chung tài khoản cho cả đội. Phương thức xác thực cần provider hỗ trợ; không tự làm OTP tự chế. Khách nhận hàng không tự có quyền xem công nợ khách; membership có quyền `RECEIVER`/`FINANCE_CONTACT` tách khi cần.

Thu hồi nhân viên/membership phải chặn lần đọc/ghi nhạy cảm tiếp theo bằng kiểm quyền hoạt động từ DB; không đợi JWT cũ hết hạn. Không xóa actor lịch sử. MFA cho tài khoản quản trị/tiền nếu provider hỗ trợ, recovery có xác minh. Chưa được kiểm tra session/provider thì không claim secure.

## SPEC-SEC-002 — Server-only không tự đồng nghĩa RLS bảo vệ

DB superuser/BYPASSRLS hoặc service role có thể bỏ qua RLS [SRC-SB-RLS]. Client nghiệp vụ dùng user context xác minh; cấm lấy actor_id từ body rồi tin. R2 phải chọn và kiểm chứng đường ghi ít quyền: domain RPC chặt hoặc DB runtime role không bypass và context giao dịch được thiết lập an toàn.

Nếu cần `SECURITY DEFINER` để raw DML ledger bị khóa, xem đó là ngoại lệ bảo mật: owner quyền tối thiểu, search_path cố định, không dynamic SQL tùy ý, kiểm auth/quyền/branch/resource trong hàm, REVOKE EXECUTE khỏi PUBLIC và chỉ GRANT tập cần thiết; test direct API/function call. Không dùng definer để chữa lỗi SELECT một cách mù.

RLS là quyền theo hàng, không mặc định chặn cột giá vốn/lương. Kiểm views, column grants, functions, Storage và Realtime cùng API; không chỉ test trang.

## SPEC-SEC-003 — Tệp và audience

Cho phép loại tệp/kích thước được định nghĩa và giới hạn; kiểm MIME thực, quota, quyền upload/finalize/download. Dùng object key khó đoán, signed URL ngắn hạn; signed URL đã cấp có thể còn dùng đến hết TTL, cần ghi rõ ranh giới thu hồi. Không render HTML/SVG tùy ý từ file người dùng. Chặn tài liệu chứa secret bị gửi vào log/Git/telemetry.

Chat nội bộ và chat khách là hai audience riêng, không đổi audience cuộc chat cũ để lộ lịch sử. Xóa quyền hiện tại phải ngăn đọc mới kể cả websocket đang mở theo cơ chế được kiểm thử.

## SPEC-SEC-004 — Chỉ dùng công việc nền khi thật sự có ranh giới bất đồng bộ

Không dựng hàng đợi/outbox/runner ở nền tảng ban đầu chỉ để chuẩn bị cho tương lai. Luồng nội bộ cùng cơ sở dữ liệu ưu tiên gọi hàm trực tiếp trong một transaction ngắn.

Chỉ khi có nhu cầu thật như gọi nhà cung cấp bên ngoài sau commit, xuất tệp dài, hoặc công việc phải tiếp tục sau HTTP response mới dùng **một cơ chế công việc nền dùng chung** trong cùng PostgreSQL: trạng thái, attempt, next_run_at, lease_until, last_error_safe, dedupe_key. Không thêm Kafka/Redis/queue riêng nếu chưa có bằng chứng cần.

Khi đã cần job: intent được ghi bền vững trước hoặc cùng transaction nguồn; runner nhận bằng lease, retry có backoff và idempotent, hết lượt chuyển cần can thiệp. Không dùng biến bộ nhớ làm hàng đợi và không hứa code tiếp tục sau response nếu nền tảng không bảo đảm. Test/build/preview không được dùng kết nối Production. Runner Production chỉ bật sau phê duyệt riêng về môi trường, quyền và loại công việc.

## SPEC-SEC-006 — Thông báo trong ứng dụng và tự động hóa không tốn phí (FB3 R3, F5, 18/10/2026)

- **Thông báo:** bảng `notifications` (chi nhánh, loại, đối tượng, tiêu đề, nội dung, link nội bộ, `required_permission`, người nhận cụ thể nếu có,
  `dedupe_key`) và `notification_reads` (đã đọc theo từng tài khoản). Chỉ ghi qua `private.notify(...)` **trong cùng transaction** của lệnh nguồn;
  RLS: thấy khi có quyền tương ứng ở chi nhánh (và đúng người nhận nếu có). `notification_feed`, `mark_notifications_read`. Chuông trên thanh trên
  cùng nội bộ, trang `/admin/notifications`; Realtime chỉ là tín hiệu làm mới.
- **Quy tắc tự động** (`automation_rules`, `roles.manage`): Khi [loại thông báo trong danh sách trắng] · Nếu [tổng tiền đơn/đơn mua từ … | chỉ giao
  thiếu / không giao được] · Thì [thông báo đẩy tới người có quyền xem | Telegram | email | webhook]. Quy tắc là dữ liệu, không chạy mã tùy ý.
  Nơi nhận được kiểm: mã Telegram, email, webhook chỉ `https` công khai (chặn localhost, mạng nội bộ). Quy tắc mẫu: đơn khách mới, đơn mua nháp cần
  duyệt, giao thiếu/không giao được, việc mới cho thợ, thợ từ chối việc (đều qua thông báo đẩy).
- **Một cơ chế công việc nền (SPEC-SEC-004):** thông báo khớp quy tắc ghi `outbound_jobs` (state PENDING/SENDING/SENT/FAILED/DEAD, attempt,
  next_run_at, lease_until, last_error_safe, dedupe_key) trong cùng transaction; `pg_net` gửi ngay sau commit; `pg_cron` mỗi phút đối chiếu kết quả
  (2xx → SENT; thiết bị đã hủy đăng ký → DEAD và xóa thiết bị; lỗi → gửi lại sau 2^n phút, tối đa 6 giờ, quá 6 lần → DEAD) và 07:00 mỗi sáng tạo
  thông báo tóm tắt: nợ quá hạn, tồn dưới ngưỡng, đơn mua chưa gửi NCC. Không có pg_net/pg_cron thì việc chờ ở PENDING, ứng dụng vẫn chạy.
- **Bí mật** chỉ ở Supabase Vault (`hx_telegram_bot_token`, `hx_webhook_secret`, `hx_app_url`, `hx_automation_secret`) và biến môi trường ứng
  dụng (`HX_AUTOMATION_SECRET`, `SMTP_*`, `VAPID_*`), không lưu trong bảng. Telegram và webhook gửi thẳng từ cơ sở dữ liệu; webhook gửi
  `{ data, signature }` với chữ ký HMAC-SHA256 của `data`. Email (SMTP, ví dụ Gmail mật khẩu ứng dụng) và thông báo đẩy (Web Push VAPID) đi qua
  route `/api/automation/deliver`: chỉ nhận yêu cầu ký HMAC còn hạn 15 phút, chỉ gửi, không đọc/ghi cơ sở dữ liệu, không dùng khóa bí mật Supabase.
- **Thông báo đẩy:** PWA (manifest, service worker `/sw.js`, không cache), "Bật thông báo trên máy này" ở trang Thông báo (nội bộ) và Hồ sơ (cổng
  thợ); iPhone cần "Thêm vào MH chính". `push_subscriptions` mỗi trình duyệt một dòng, người dùng chỉ đọc của mình; máy dùng chung chuyển sang tài
  khoản đăng nhập sau. Gửi tới người có quyền xem thông báo đó (và đúng người nhận nếu có).
- Runner Production (pg_cron) bật khi áp migration; không gửi gì ra ngoài cho tới khi Owner cấu hình Vault/biến môi trường và tạo quy tắc có kênh ngoài.

## SPEC-SEC-005 — Một Production không có nghĩa test trên Production

Khóa DB URL thật khỏi local test, CI, preview, seed, build. Một test phải xác minh host/project allowlist local trước DDL/DML; nếu không xác định được thì dừng. Production audit read-only có quyền riêng và hạn mức thời gian/truy vấn. Supabase local không phải một Cloud project thứ hai.

Push `main` có thể kích hoạt Vercel tự deploy [SRC-VERCEL]. Mỗi checkpoint phải kiểm cơ chế deploy đang tắt/có gate trước push; chỉ ghi "không deploy" trong prompt là chưa đủ. Không tự thay cấu hình hạ tầng để bypass blocker.

# SPEC-480 — Tình huống nghiệm thu xuyên luồng

## SPEC-EXAMPLE-001 — Đơn xi măng và hàng trả về

Dữ liệu giả chuẩn: tồn 100 bao loại A, 50kg/bao, giá vốn 60.000đ/bao. Chốt 20 bao, giá bán 3.000.000đ/tấn (=150.000đ/bao) rồi ngày sau đổi bảng giá. Đơn cũ vẫn 150.000đ/bao.

Giữ 20 bao: on-hand 100, reserved 20, available 80. Bàn giao 20: tại kho 80, đang giao 20, tổng sở hữu 100, reserved 0. Khách chấp nhận/tính tiền 19; một bao chưa giao trả kho: tồn kho cuối 81, đang giao 0; AR/doanh thu 2.850.000đ, giá vốn đã bán 1.140.000đ.

Thu 2.000.000đ: còn nợ 850.000đ, doanh thu không đổi. Phát hành hóa đơn không tăng AR. Chi phí trực tiếp nhân công 100.000đ được duyệt: lợi nhuận gộp quản trị 1.610.000đ. Chi phí văn phòng 100.000đ + hoa hồng thử nghiệm đã duyệt 80.500đ: lợi nhuận hoạt động 1.429.500đ. Đây là **dữ liệu test**, không tỷ lệ hoa hồng thực của Hiền Xa.

## SPEC-EXAMPLE-002 — NCC giao thẳng lệch lượng

NCC được duyệt giao 19,5m³ × 200.000đ = AP 3.900.000đ; khách chấp nhận/tính tiền 19m³ × 300.000đ = AR 5.700.000đ. Không movement kho. Chi phí 3.900.000đ đã bao gồm 0,5m³ lệch nếu Hiền Xa chịu, không cộng thêm một dòng hao hụt 100.000đ lần hai. Khoản đòi NCC nếu có là hồ sơ/điều chỉnh được duyệt riêng.

## SPEC-EXAMPLE-003 — Một khoản thu nhiều đơn

Khách có AR A=2.000.000đ, B=1.000.000đ; Payment 2.500.000đ phân bổ A=2.000.000đ, B=500.000đ. B còn 500.000đ, A còn 0. Payment 2.500.000đ đã dùng hết, không còn tiền khả dụng. Khoản AR B còn 500.000đ chỉ được thu bằng payment mới hoặc tiền trả trước còn khả dụng; hai người cùng phân bổ vào B phải khóa target và không vượt số dư. Undo/đảo payment thêm lịch sử đảo, không xóa 2 allocation.

## SPEC-EXAMPLE-004 — Chỉ tiêu lịch sử và bộ lọc

AR 100 triệu trước kỳ, thu 60 triệu sau kỳ: mở kỳ cũ không được chỉ còn 40 triệu. Lọc một công trình có Revenue 20 triệu, DirectCost 15 triệu và chi phí văn phòng toàn công ty 10 triệu chưa phân bổ: GP=5 triệu, OperatingProfit=`NOT_APPLICABLE`, không báo lỗ 5 triệu cho công trình.

## SPEC-EXAMPLE-005 — Timeout và claim cũ

Payment đã commit nhưng response mất: lần retry cùng operation_id trả payment cũ, không ghi tiền hai lần. Claim thợ A hết hạn, B đã nhận: A gửi kết quả offline với assignment_version cũ phải conflict, không tự VERIFIED cho B hoặc A.

# SPEC-490 — Nguồn kiểm chứng kỹ thuật và giới hạn

Các tài liệu sau được dùng để kiểm tra nguyên tắc, không thay kết quả test dự án. Mọi API/version cụ thể phải kiểm lại tại phase triển khai.

- [SRC-DESIGN] Stanford d.school, Design Thinking Bootleg: https://dschool.stanford.edu/tools/design-thinking-bootleg — căn cứ quy trình hiểu nhu cầu, định nghĩa, ý tưởng, mẫu thử, kiểm chứng.
- [SRC-SAPO] Sapo, phân quyền vai trò: https://help.sapo.vn/phan-quyen-vai-tro-tai-khoan-nhan-vien — tham chiếu cách cấp một vai trò mỗi chi nhánh, không copy luật bán lẻ.
- [SRC-SB-RLS] Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security — quyền bảng/hàng và bypass.
- [SRC-SB-CONN] Supabase connections: https://supabase.com/docs/guides/database/connecting-to-postgres — chọn đường kết nối theo workload.
- [SRC-PG] PostgreSQL transaction isolation: https://www.postgresql.org/docs/18/transaction-iso.html — snapshot nhiều SELECT; áp dụng đúng phiên bản DB thật.
- [SRC-NEXT] Next.js authentication: https://nextjs.org/docs/app/guides/authentication — kiểm quyền ở DAL/action/handler.
- [SRC-VERCEL] Vercel Git deployments: https://vercel.com/docs/git — push và triển khai tự động.
- [SRC-WCAG] W3C WCAG 2.2: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ — truy cập bàn phím/đăng nhập/drag/target; không được claim tuân thủ chỉ từ tài liệu.
- [SRC-CODEX] Codex AGENTS instructions: https://developers.openai.com/codex/guides/agents-md — kiểm tệp chỉ dẫn thực sự được nạp; tên Spec/plan không tự đảm bảo agent đọc.

---

# SPEC-495 — Bổ sung toàn vẹn dữ liệu và ranh giới vận hành

## SPEC-DATA-001 — Hợp đồng dữ liệu tối thiểu

Tên bảng vật lý do R1/R2 chốt, nhưng các quan hệ sau là bắt buộc: Customer→Site; SO→revision/lines; SourceAllocation→SO line/PO line/kho; DeliveryLine→SO line/allocation; ReturnLine→DeliveryLine; AR→customer/site/source revision; AP→supplier/source revision; Allocation→Payment và một target duy nhất; Earning→employee/rule/source; InvoiceLine→source line/coverage; Evidence→object/audience; WorkItem→Delivery hoặc ServiceJob.

Lõi nghĩa vụ phải thu/phải trả chỉ cung cấp primitive tối thiểu cần cho credit và các nguồn phát sinh sau này; không dựng hệ kế toán tổng quát. Fixture local được dùng để kiểm logic trước khi nguồn Sales/Delivery tồn tại. Khi domain nguồn được tạo, nối bằng FK tường minh và unique phù hợp trước mở command thật. Không cấp API generic cho client tự nhập `source_id` để tạo AR/AP.

Dùng FK và unique constraints cho liên kết quan trọng; ràng buộc branch/customer/source phải được kiểm cùng transaction. Các khóa idempotency chỉ là lớp chống retry, không thay nguồn-unique. Ledger thêm dòng, không DELETE posted row. Posted source không bị sửa về thời gian/tiền/lượng; điều chỉnh bằng event mới có lý do.

Tiền tính toán/đơn giá có scale định nghĩa, tiền phải thu/chi VND chốt theo quy tắc làm tròn được duyệt. Quantity `numeric(20,6)` là cấu hình khởi điểm, kiểm phạm vi thực trước chốt. Không cấm Number cho counter/độ trễ/chart presentation; cấm dùng binary float tạo số tiền/quyết toán authoritative. UI số thập phân dùng dấu phẩy, DTO exact dùng chuỗi decimal chuẩn. Ledger điều chỉnh được phép delta âm có loại rõ; không áp `amount>=0` cho mọi loại bút toán đảo.

Không cho tổng phân bổ nguồn vượt phần cần thực hiện của đơn nếu chưa có revision/ngoại lệ được duyệt. Mọi lượng đưa vào so sánh phải quy đổi cùng đơn vị cơ sở từ snapshot. Lượng giao/nhận/trả phải tham chiếu đúng dòng nguồn, phần đã tiêu thụ và phần còn lại; không nhận trả vượt lượng có thể trả của giao dịch gốc. `billable_quantity` khác `accepted_quantity` cần căn cứ tính tiền/lý do và quyền rõ, không dùng sự khác biệt này để ngầm sửa lượng tồn. Sai khác/hỏng/hao hụt được ghi một lần theo source, không vừa nằm trong giá vốn toàn bộ hàng vừa cộng lần nữa như chi phí riêng.

## SPEC-DATA-002 — Giá theo đơn vị và nguồn quy tắc

Rule giá khớp khách + vật tư + đơn vị/phiên bản conversion. Rule nhóm vật tư chỉ dùng khi có đơn vị/cơ sở chung hợp lệ; không lấy cùng một số tiền/bao áp cho mọi vật tư khác quy cách. Giá nhóm/tier dạng điều chỉnh phải có base-price material hợp lệ; không có base thì require manual approved price.

Lưu snapshot `ordered_uom`, `base_uom`, ratio, rounding, price_basis_uom và unit_price. Chuyển một đơn cũ từ tấn sang bao chỉ là cách hiển thị tương đương, không sửa tổng đã chốt. Người dùng có thể nhập trực tiếp giá bán, không bị ép phần trăm.

## SPEC-DATA-003 — Khóa đối soát và migration

`RECALCULATE` chỉ cho projection/derived summaries tái tạo từ source được duyệt. Không tính lại giá giao dịch, công nợ, lương đã duyệt, hóa đơn lịch sử theo bảng giá/quy tắc mới. Snapshot bất biến và ID map giữ truy vết V1.

Legacy schema và V2 schema có thể cùng tồn tại tạm trong một database qua namespace/bảng tách đã review; không gọi đây là project staging. Cấm ghi song song hai ledger cùng có thẩm quyền. R0/R1 phải nêu rõ canonical writer ở mỗi giai đoạn. Migrations mới incremental, V1 history không xóa/repair mù. Dữ liệu rehearsal là copy cục bộ ẩn danh; không backup PII/secret lên Git.

## SPEC-DATA-004 — GPS và lộ trình ở mức khả thi

Tracking chỉ trong lần giao active được giao đúng worker/vehicle, user cho phép và browser foreground. Phiên có `assignment_version`, sequence hoặc timestamp + accepted-ordering; không tin clock client hoàn toàn. Điểm cũ/offline không ghi đè vị trí mới; nhận telemetry sau thu hồi phải deny. Ngưỡng gửi/freshness/retention do cấu hình vận hành, không GPS 24/7; không giữ lịch sử vô hạn, case tranh chấp có hold được kiểm soát.

Route có giờ khởi hành thực theo múi giờ, thời gian chạy/chờ/bốc dỡ, capacity theo từng chặng pickup/drop và road restrictions provider thực hỗ trợ. Không hardcode giờ UTC hoặc coi dữ liệu thiếu thành 0 phút/tải trọng vô hạn. Provider unavailable: gợi ý thứ tự thủ công với nhãn rõ. Apply kiểm lại assignment_version/readiness dưới lock; không tự claim công việc trong bể.

**Giờ dự kiến từng điểm dừng (FB2 Đợt 7, 17/10/2026):** khi lập lộ trình, điều phối nhập giờ khởi hành và "thời gian mỗi điểm" (phút, gồm chạy xe
và bốc dỡ; 10–480, gợi ý sẵn 60, sửa được); điểm thứ n có khung `[giờ đi + (n−1)×phút, giờ đi + n×phút)` lưu ở `route_plan_stops.planned_start_at/
planned_end_at` (DB kiểm: bắt đầu không trước giờ đi, theo đúng thứ tự, không chồng nhau, mỗi khung ≤ 24 giờ). Áp dụng: phiếu **chưa có lịch** nhận
khung của điểm dừng (`assign_delivery_scheduled`), phiếu **đã có lịch** giữ nguyên lịch (`assign_delivery`) — không âm thầm dời lịch đã hẹn khách
(SPEC-JOURNEY-003). Chồng lịch trên cùng xe/tài xế vẫn bị từ chối nguyên khối như trước; lộ trình cũ không có khung cho phiếu chưa lịch → báo
`route_stop_schedule_required`, tạo lại đề xuất. Migration `20261017130000_route_plan_stop_schedule`, test native `120_route_plan_schedule.sql`.

## SPEC-DATA-005 — Thiết bị yếu và an toàn người dùng

Cho lưu nháp cục bộ dữ liệu nhập chưa gửi khi có policy phù hợp, hiển thị "Chưa gửi". Không offline post tiền/quyền/kho, không lưu token/chứng từ nhạy cảm tùy ý; logout xóa cache ứng dụng nhạy cảm. Người dùng được upload lại ảnh riêng mà không gửi lại command đã commit. Batch lớn, import, xuất file có giới hạn và trạng thái bền vững theo SPEC-SEC-004.

---

# SPEC-500 — Yêu cầu hiệu quả thao tác xuyên nghiệp vụ

## SPEC-JOURNEY-001 — Nghiệp vụ nhiều thực thể không có nghĩa phải nhập nhiều màn

Mục tiêu: xử lý một yêu cầu bán/mua/giao/thu tiền mà không nhập lại dữ liệu hệ thống đã biết. Danh sách → tạo mới → chi tiết là cấu trúc điều hướng; không phải yêu cầu buộc người dùng mở từng module trong chuỗi công việc.

Mỗi hành trình phải có: người thao tác, điểm bắt đầu, thông tin đầu vào, dữ liệu được gợi ý, hành động quyết định, kết quả đã lưu, người xử lý tiếp theo và đường phục hồi khi lỗi. UX-FLOW-001 đến UX-FLOW-010 sở hữu biểu hiện trên giao diện.

Một thao tác có thể tạo các **bản nháp** liên kết để giảm nhập lại. Không suy ra đã duyệt, đã nhận hàng, đã thu tiền hoặc đã phát hành hóa đơn từ việc tạo bản nháp. Các hành động có hậu quả khác nhau phải kiểm từng quyền và trạng thái; không dùng nút gộp để bỏ qua kiểm soát.

## SPEC-JOURNEY-002 — Hai điểm vào bán/mua, một liên kết nghiệp vụ

Bán hàng có thể bắt đầu từ danh sách đơn hoặc hồ sơ khách/công trình. Báo giá là nhánh khi khách cần; không bắt mọi đơn đã chốt qua điện thoại đi vòng tạo báo giá.

Mua giao thẳng có thể bắt đầu từ đơn bán còn thiếu nguồn hoặc từ màn đơn mua. Nếu đã có đơn bán, chọn đúng dòng còn cần hàng; nếu chưa có, dùng quy tắc hai bản nháp liên kết tại SPEC-CONFIG-002. Không nhập lại độc lập giá bán, không tạo đơn bán thứ hai khi người dùng chọn lại nguồn hoặc gửi lại yêu cầu sau mất mạng.

Khách, công trình, dòng vật tư, quy cách, liên hệ, kỳ/phạm vi công nợ được mang theo bằng định danh có kiểm quyền. Không dùng tên giống nhau để tự liên kết hoặc dựa duy nhất vào số điện thoại để gộp khách.

## SPEC-JOURNEY-003 — Gợi ý an toàn, không âm thầm thay giao dịch

Tự điền giá/quy cách/chi nhánh từ dữ liệu hợp lệ giúp giảm gõ. Trước chốt, phải thấy nguồn giá, đơn vị và tổng. Công trình có thể được gợi ý gần nhất nhưng người bán phải xác nhận đúng điểm giao; không tự chọn công trình cũ chỉ vì khách trùng.

Đổi khách, công trình có chính sách khác, hoặc đơn vị sau khi đã nhập dòng: tính lại phần phụ thuộc có kiểm soát và trình bày chênh lệch trước xác nhận. Giá nhập tay và snapshot đã chốt không được thay ngầm bởi giá gợi ý. Thiếu giá/quy đổi không tự dùng 0 hoặc hệ số 1.

Dữ liệu có quyền đọc hạn chế phải được lọc trước khi trả về giao diện; gợi ý tồn kho không có nghĩa đã giữ hàng, gợi ý nguồn không có nghĩa NCC đã đồng ý giao.

## SPEC-JOURNEY-004 — Bàn giao giữa người dùng phải nhìn thấy được

Sau mỗi hành động chính, giao diện nêu việc tiếp theo và người/nhóm được phép xử lý. Một người có thể kiêm nhiều vai trò nếu được cấp quyền; không yêu cầu thêm nhân sự chỉ để mô phỏng sơ đồ tổ chức.

Các danh sách "Chờ chọn nguồn", "Chờ phân giao", "Chờ xác minh" là bộ lọc/mô hình đọc từ trạng thái gốc, không bảng trạng thái nghiệp vụ thứ hai. Không tự chuyển sang "đã giao" chỉ vì không còn việc trong bể công việc.

Trường hợp giao thẳng do xe của NCC thực hiện không được giả tạo tài xế nội bộ/claim nội bộ. Hiền Xa vẫn theo dõi chuyến, đầu mối NCC, bằng chứng và phần xác minh của mình theo quyền.

## SPEC-JOURNEY-005 — Đo kết quả công việc, không thay bằng tốc độ API

Thành công trải nghiệm được kiểm bằng đúng khách/công trình, đúng giá/đơn vị, đúng nguồn, đúng khoản thu/chi và không mất thao tác khi lỗi. Thời gian người dùng hoàn thành nhiệm vụ khác thời gian phản hồi hệ thống tại SPEC-PERF-002.

Tiêu chí thời gian thao tác thử nghiệm thuộc UX-TEST-002, là mục tiêu đề xuất chưa phải kết quả đã đo hoặc bảo đảm dùng được. Không duyệt bằng việc đếm màn đã tạo, số dòng tài liệu hoặc kiểm tra header/ID.

## SPEC-JOURNEY-006 — Giới hạn thay đổi lần rà soát luồng

Đợt 3.1 làm rõ luồng đã được yêu cầu, không mở thêm CRM pipeline, POS độc lập, chatbot/AI điều phối, hệ thống workflow cấu hình, loyalty hoặc cơ chế thu tiền tự động. Không đổi POLICY-CREDIT/CUSTODY/BILLING/COST/PAYROLL/COMMISSION/INVOICE sang approved. Không bỏ các module đã chốt; chỉ giảm số thao tác và số thông tin hiển thị mặc định.

# SPEC-430 — Điều kiện hoàn tất, không tự tuyên bố an toàn

Hoàn tất tài liệu không đồng nghĩa hoàn tất phần mềm. Để dùng thật cần đồng thời: prototype các vai trò được người dùng thử/duyệt; các căn cứ ghi kho/công nợ/chi phí được chủ duyệt; test thực trên schema/command thật; quyền + dữ liệu + retry/concurrency đạt; đối soát migration; bằng chứng hiệu năng/UAT đúng build; các tích hợp đã xác minh, không mock; và Owner phê duyệt phát hành.

Có thể `READY_FOR_DESIGN` trước khi có quyền DB thật; không được biến thành `READY_FOR_SCHEMA` hoặc `READY_FOR_RELEASE`. Hạng mục provider chưa sẵn sàng giữ khóa; không đánh dấu toàn hệ thống hoàn tất bằng ngoại lệ "đã code adapter giả".

# SPEC-EXEC-003 — Bàn giao code khác nghiệm thu

Theo yêu cầu điều chỉnh 3.3, không còn 678 DoD lặp ở task. Đây là thay đổi nhịp thực thi, không xóa chức năng, invariant hoặc mục tiêu chất lượng. BUILD_ONLY làm code và kiểm kỹ thuật tối thiểu theo plan.md; nghiệm thu toàn diện do chủ tự thực hiện hoặc yêu cầu QA sau khi phần triển khai hoàn thành. Không tự dựng lại checklist đã bỏ.

PHASE_IMPLEMENTED chỉ là bàn giao kỹ thuật. Chưa QA/duyệt thì không coi sản phẩm đã nghiệm thu hay sẵn sàng Production. Những điều kiện dữ liệu/quyền/tiền/kho/phát hành ở SPEC-430 vẫn áp dụng trước dùng thật. Giữ kiểm bắt lỗi trực tiếp cho thay đổi nhạy cảm; hoãn QA không cho phép bỏ lỗi nghiêm trọng đã biết.

# SPEC-EXEC-004 — Nghiệm thu tách khỏi việc lập trình

`acceptance.md` sở hữu cách chọn và thực hiện các ca nghiệm thu theo hành trình, không sở hữu công thức, mục tiêu hiệu năng hoặc điều kiện nghiệp vụ mới. Yêu cầu và giới hạn vẫn lấy từ Spec; cách tương tác lấy từ UXUI. Khi có mâu thuẫn, ghi DOC_CONFLICT để sửa đúng nguồn, không thay yêu cầu bằng một bài test dễ hơn.

Trong BUILD_ONLY không đọc `acceptance.md` mặc định, không biến các ca trong đó thành checklist của backlog triển khai và không khôi phục DoD lặp đã bỏ. Kiểm kỹ thuật trực tiếp tiền/kho/quyền theo plan vẫn giữ. Chỉ khi chủ yêu cầu nghiệm thu/QA mới mở đúng phạm vi; chủ tự thử giao diện không được dùng thay bằng chứng kỹ thuật tiền/kho/quyền.

Trạng thái nghiệm thu và phạm vi đang mở thuộc tasks; log và bằng chứng thuộc implementation. `PHASE_IMPLEMENTED` khác `ACCEPTED`, và cả hai không tự cấp phép deploy, thay dữ liệu Production hoặc phát hành hóa đơn thật.



# SPEC-505 — Mandatory Recovery Audit trước implementation tiếp theo

## SPEC-GAP-001 — Audit trước khi sửa source

HEAD hiện tại đã có implementation R1–R9 nhưng chưa được coi là hoàn tất contract chỉ dựa trên commit message hay phase checkpoint.

Trước mọi source write sau khi nạp DOCSET 4.4, Codex phải chạy `GA-01..GA-06` trong `tasks.md` ở chế độ **READ-ONLY**.

Audit phải đối chiếu:

```text
Spec + UXUI
→ route/navigation
→ page/form
→ command/RPC
→ migration/schema
→ current task/implementation state
```

Audit chỉ `GA_COMPLETE` khi toàn bộ gap seed ở SPEC-GAP-002 có verdict:
`CONFIRMED / PARTIAL / DISPROVED / BLOCKED`.

`UNKNOWN` ở bất kỳ known gap nào → chưa được implement.

## SPEC-GAP-002 — Known gaps bắt buộc phải kiểm lại

1. Execution state/document drift so với HEAD.
2. Master-data CRUD/configuration coverage.
3. Quote/SO multi-line create.
4. Quote/SO/PO DRAFT edit.
5. Quick Customer/Site create trong Sales.
6. Price preview + authorized `MANUAL_APPROVED` override.
7. PO multi-line receive/direct fulfillment.
8. Delivery multi-line result/verify/return.
9. Customer 360/contextual actions.
10. Core list search/filter/server pagination.
11. Dashboard expense + commission + contextual drill-down.
12. Real actor/branch/org identity trong admin shell.
13. PaymentNotice discoverability.
14. Customer order debt/payment/documents.
15. Access management: role/branch/revoke/reactivate/permissions.
16. Settings/master-data entry surface.
17. Reports surface.
18. Audit-log surface.
19. Low-stock threshold + in-app alert.
20. Print/export: delivery note, receipt/payment voucher, debt reconciliation statement.
21. R10 Routing/GPS/Messaging.
22. R11 Electronic Invoice.
23. R12 Release/Migration/QA/Cutover scope.

Audit được phép thêm `NEW_GAP-*`.

## SPEC-GAP-003 — Severity

- **P0**: chặn core business flow hoặc có thể làm sai money/inventory/authorization/source-of-truth.
- **P1**: flow chạy nhưng không đạt contract UX/performance/operability quan trọng.
- **P2**: polish không chặn công việc.

Không nâng severity chỉ vì code style.

## SPEC-GAP-004 — Gate trước R10

R10 chỉ được mở khi:
- P0 từ R3–R9 = 0 open;
- P1 core contract = FIXED hoặc Owner-deferred;
- `tasks.md` và `implementation.md` đồng bộ HEAD;
- Sales → Sourcing → Delivery → AR/Payment có UI thao tác hoàn chỉnh;
- core lists không fetch toàn bảng không giới hạn;
- shell không hard-code identity/branch sample.

---

# SPEC-506 — Recovery Functional Requirements

## SPEC-REC-001 — Master data phải tự vận hành được

Actor có quyền phải create/edit/deactivate được tối thiểu:
- Customer;
- Site;
- Supplier;
- Material;
- UOM;
- material conversion;
- Warehouse;
- Vehicle;
- Machine;
- Branch;
- pricing/config cần cho transaction.

Không cần generic settings engine.

## SPEC-REC-002 — Quote/SO/PO nhiều dòng

Một chứng từ DRAFT hỗ trợ nhiều lines.

Mỗi line:
- material;
- UOM;
- quantity;
- resolved price/cost;
- source;
- line total.

Document hiển thị total exact.

Không dùng `lines[0]` như business contract khi schema cho nhiều lines.

## SPEC-REC-003 — DRAFT editable

DRAFT:
- add line;
- remove line;
- edit quantity/UOM;
- edit terms/date;
- price override theo quyền.

SENT quotation và CONFIRMED order/PO không sửa lịch sử; dùng revision/adjustment/cancel đúng contract.

## SPEC-REC-004 — Price preview

Trước Save, Sales user thấy:
- unit price;
- source;
- line total;
- document total.

Nếu không có pricing rule:
- không mặc định 0;
- actor có quyền được nhập manual price + reason;
- snapshot source = `MANUAL_APPROVED`;
- actor không có quyền không nhận cost/internal pricing data.

## SPEC-REC-005 — Quick Customer/Site

Từ create Quote/SO:
- create Customer;
- create Site;
- quay lại form;
- giữ draft input;
- auto-select entity mới khi an toàn.

## SPEC-REC-006 — Bounded core lists

Orders/Quotes/PO/Customers/Suppliers/Deliveries/AR/AP/ServiceJob:
- server-side search;
- relevant filters;
- server-side bounded page/cursor;
- deterministic sort;
- URL state.

Không fetch toàn branch dataset rồi render toàn bộ.

## SPEC-REC-007 — Operational workspaces

Customer workspace phải nối:
Sites → Prices → Quotes → Orders → Deliveries → AR → Payments/Documents.

Supplier workspace phải nối:
PO → Receipt/Direct Fulfillment → AP → Payment.

CTA contextual theo permission.

## SPEC-REC-008 — System operations surfaces

Phải có điểm vào permission-aware cho:
- Settings;
- Reports;
- Audit log;
- PaymentNotice queue;
- Low-stock alerts.

Không tạo generic builders.

## SPEC-REC-009 — Print/export

Ngoài quotation PDF:
- delivery note;
- receipt/payment voucher;
- debt reconciliation statement.

Các file dùng source/snapshot có trace, không tự gọi tax invoice.


# SPEC-510 — Ranh giới kiến trúc chống xây thừa

## SPEC-ARCH-001 — Nguyên khối theo mô-đun, gọi trực tiếp trong tiến trình

Hệ thống là **một ứng dụng, một cơ sở dữ liệu giao dịch chính**. Các mô-đun là ranh giới mã và quyền sở hữu dữ liệu, không phải dịch vụ mạng.

Mặc định:

```text
route / server action
→ xác thực + AccessContext
→ hàm use-case/command
→ transaction DB
→ hàm mô-đun liên quan
→ commit
→ response
```

Không gọi HTTP nội bộ giữa các mô-đun. Không dựng service mesh, message bus, saga hoặc distributed transaction cho các effects cùng DB.

## SPEC-ARCH-002 — Hàm trước, lớp trừu tượng sau

Mặc định dùng hàm/kiểu dữ liệu/module cục bộ. Không tạo:

- `BaseService`;
- `IRepository<T>` tổng quát;
- một lớp controller/service/repository cho mỗi bảng;
- interface chỉ có một implementation;
- dependency injection container riêng;
- aggregate/event/domain-object ceremony không bảo vệ invariant thực.

Chỉ tách abstraction khi có ít nhất hai nơi dùng thật hoặc một seam cần để test/provider.

## SPEC-ARCH-003 — Không biến toàn hệ thống thành event sourcing hoặc CQRS

Append-only bắt buộc chỉ cho các dữ liệu cần lịch sử bất biến như:

- inventory movement;
- posted obligation/payment/allocation/reversal;
- earning đã ghi nhận/duyệt;
- audit hành động nhạy cảm.

Customer, Site, Material, draft Quote/PO/SO, cấu hình và dữ liệu vận hành bình thường là bảng trạng thái thông thường với audit phù hợp. `read service`/`command` là cách tổ chức code, **không** có nghĩa tạo hai database, event store hoặc projection bền vững cho mọi bảng.

## SPEC-ARCH-004 — Projection và cache chỉ sau nhu cầu thật

Mặc định read model là query/view/RPC có chỉ mục phù hợp. Không tạo bảng projection riêng, materialized view, cache phân tán hoặc invalidation framework trước khi:

1. query đúng đã tồn tại;
2. dữ liệu đại diện được đo;
3. kết quả không đạt ngân sách;
4. giải pháp đơn giản hơn như index/query rewrite không đủ.

Dashboard có thể dùng query tổng hợp chuyên biệt vì đó là một read model thật; không suy ra mọi list cần projection.

## SPEC-ARCH-005 — Cấu hình có kiểu, không rules engine

Các policy đã biết dùng cột/enum/bảng có kiểu và phiên bản hiệu lực. Không tạo DSL, expression engine, workflow builder hoặc JSON rule interpreter để dự phòng chính sách tương lai.

Compensation hỗ trợ các basis đã chốt bằng calculator tường minh; thêm basis mới khi có yêu cầu thật.

## SPEC-ARCH-006 — JSON chỉ cho metadata không authoritative

Dữ liệu cốt lõi dùng cột quan hệ có kiểu, FK/check/unique. JSON/JSONB phù hợp cho:

- payload provider cần lưu nguyên trạng;
- metadata hiếm không tham gia invariant;
- audit context phụ.

Không nhét line items, quyền, công nợ, trạng thái hoặc số lượng authoritative vào JSON để tránh thiết kế schema.

## SPEC-ARCH-007 — Idempotency đúng chỗ

Không mọi CRUD đều cần idempotency framework. Bắt buộc ở lệnh có thể bị gửi lại và gây hậu quả như confirm, reservation, verify, payment, claim, route apply, message retry, invoice issue.

Draft autosave/update thông thường dùng optimistic version/conflict khi phù hợp, không bắt mọi request qua một operation table.

## SPEC-ARCH-008 — Một cơ chế job khi xuất hiện nhu cầu đầu tiên

R1 không triển khai job/outbox runner tổng quát. Đến lần đầu có ranh giới bất đồng bộ bắt buộc, triển khai **một** cơ chế tối thiểu theo SPEC-SEC-004 và dùng lại. Không mỗi mô-đun có queue riêng.

## SPEC-ARCH-009 — Migration theo lát cắt, không theo mỗi bảng

Trong local development có thể lặp schema. Khi chốt một lô liên quan, tạo migration sạch/coherent cho lát cắt đó. Không bắt một migration cho mỗi task nhỏ nếu chỉ làm lịch sử nhiễu; cũng không gom toàn hệ thống vào một migration khổng lồ.

## SPEC-ARCH-010 — Không đa tenant, đa provider hoặc đa branding nếu chưa có yêu cầu

Branch là phạm vi vận hành, không tenant. Không thêm tenant abstraction, plugin architecture, nhiều provider cùng lúc, white-label/theme engine hoặc feature-flag platform chỉ vì có thể cần sau này.

---

# SPEC-520 — Quyền sở hữu domain và effects xuyên mô-đun

| Mô-đun | Sở hữu authoritative | Không sở hữu |
|---|---|---|
| Identity/Access | tài khoản, nhân viên, branch access, role/permission, membership | số dư, trạng thái giao |
| Catalog/CRM | vật tư/UOM, customer/site, supplier, pricing metadata | quote/order ledger, công nợ |
| Sales | báo giá/revision, SO, snapshot thương mại, credit commitment | stock movement, payment |
| Purchasing | PO, giá mua, supply allocation, căn cứ mua | warehouse balance, AR |
| Inventory | movement, reservation, custody position, costing snapshot | trạng thái thanh toán |
| Delivery | delivery, assignment thực thi, actual/accepted/billable quantity, proof link | ledger tiền |
| Finance | AR/AP, payment/allocation/advance/reversal, expense, reconciliation | chỉnh sửa quantity nguồn |
| Workforce/Service | WorkItem, ServiceJob, WorkLog, earning basis | payment, customer AR trực tiếp ngoài source command |
| Invoicing | invoice intent/status/document/coverage | tạo doanh thu hoặc AR lần hai |
| Routing/GPS/Messaging | kế hoạch/telemetry/conversation | tự đổi order/delivery/payment |

## SPEC-ARCH-011 — Orchestrator use-case được phép ghi nhiều mô-đun trong cùng transaction

Một hành động người dùng có thể cần effects ở nhiều mô-đun. Không dùng event bus để né transaction.

Ví dụ:

```text
verifyDelivery
→ khóa Delivery
→ xác minh quantity
→ hoàn tất custody Inventory
→ tạo Receivable/Revenue source effect
→ audit
→ COMMIT
```

Các mô-đun vẫn sở hữu invariant riêng; orchestrator gọi hàm domain cục bộ trong cùng transaction. Không một mô-đun tự UPDATE bảng của mô-đun khác bằng SQL rải rác.

## SPEC-ARCH-012 — Effects bên ngoài luôn sau commit

Gọi provider bản đồ/hóa đơn/tin nhắn ngoài hệ thống không nằm trong transaction giữ lock. Nếu cần bảo đảm tiếp tục sau commit, ghi intent/job bền vững theo SPEC-SEC-004; nếu chỉ là đọc/gợi ý có thể gọi đồng bộ với timeout/fallback.

---

# SPEC-530 — Lát cắt backend chuẩn để Codex triển khai

Khi implement một luồng, ưu tiên đủ một lát cắt nhỏ thay vì dựng hạ tầng chung trước:

```text
schema tối thiểu
→ command/query thật
→ quyền
→ UI cần thiết
→ check rủi ro của lát cắt
```

Thứ tự này không bắt mọi task phải có UI. Nó ngăn tình trạng tạo hàng chục bảng/service chưa có hành trình dùng.

Các lát cắt ưu tiên:

1. Customer/Site/Price → tạo SO.
2. SO → nguồn kho/NCC.
3. Warehouse → bàn giao → verify Delivery → AR/cost.
4. Supplier Direct → supplier verification/AP + customer verification/AR.
5. AR → Payment/Allocation → Dashboard.
6. ServiceJob → Verification → AR/Earning.
7. Return/Adjustment → stock/AR/cost delta.
8. Invoice intent → external provider → reconciliation.

Mỗi lát cắt dùng cùng entity/source hiện có; không tạo bản ghi “workflow state” thứ hai chỉ để theo dõi tiến độ.

# SPEC-FB7 — Góp ý Owner 22/10/2026 (D27)

## 1. Thợ lấy hàng và giao hàng, giao xong là xác minh
- Luồng phiếu giao: Lập phiếu → **Phân người & xe** (nhân viên; việc tự sang cổng thợ, trạng thái việc CLAIMED) → **Thợ lấy hàng lên xe** →
  **Thợ đã giao** (Hoàn tất). Không còn bước "Tới nơi" trên trang phiếu giao.
- "Đã lấy hàng lên xe" (`portal_delivery_loaded`): chỉ người đang được giao việc, phiếu ở ASSIGNED, 1–5 ảnh (ảnh `WORK_RESULT`, mỗi ảnh gắn một nơi,
  bảng `delivery_handoff_portal_evidence`); số lượng mặc định theo kế hoạch, "Lấy thiếu" nhập số thực lấy. Ghi bàn giao như `handoff_delivery_actual`
  (trừ kho, phiếu DISPATCHED); việc → IN_PROGRESS. Idempotent (command_receipts + payload hash).
- "Đã giao" (`submit_portal_delivery_done`): ghi kết quả rồi **tự xác minh** (số khách nhận = số tính tiền = số thợ báo): công nợ, doanh thu, giá vốn
  như `verify_delivery`; phần còn trên xe nhập lại kho xuất (return case TRANSIT_REMAINDER → RETURNED); việc VERIFIED (thu nhập theo quy tắc sẵn có).
  Giao thiếu / không giao được cũng tự xác minh; ghi chú không bắt buộc. Xác minh lỗi kế toán (vd thiếu hạn mức) không chặn thợ: phiếu giữ
  RESULT_SUBMITTED và nhân viên nhận thông báo "Cần xác minh tay …".
- Trang quản lý: form bàn giao / báo kết quả nằm trong "Làm thay thợ (khi thợ không dùng được điện thoại)"; báo thay thợ bởi người có `delivery.verify`
  cũng tự xác minh. Phiếu đổi trạng thái từ trang quản lý thì việc bên cổng thợ đổi theo (RESULT_SUBMITTED/VERIFIED → DONE/VERIFIED, CANCELLED →
  CANCELLED); việc treo của phiếu đã xác minh/hủy được đóng một lần (CANCELLED, không tạo thu nhập hồi tố).
- Cổng khách: đơn giao đủ (FULFILLED) hiện **"Hoàn tất"**.

## 2. Bước tiếp theo luôn hiện
- Đơn bán CONFIRMED/CLOSED luôn có khung "Tiến độ đơn …" (ngay sau xác nhận: "Đã xác nhận … — bước tiếp theo"; giao đủ: "… đã giao xong") với từng
  phiếu giao và trạng thái mới, nút Thu tiền / In đơn / Tạo đơn mới cho khách này. Đơn mua CONFIRMED luôn có `PurchaseNextSteps`.

## 3. Cổng khách — Tài khoản
- `customer_portal_account(target_customer_id)` (security definer, theo membership, không cấp anon): mã, tên, loại, SĐT, email, địa chỉ, MST, hạn
  thanh toán (chỉ Chủ tài khoản/Kế toán), vai trò cổng, công trình đang dùng. Trang `/customer/profile` "Tài khoản": đăng nhập bằng, thông tin khách,
  quyền, địa chỉ giao hàng, Đổi mật khẩu (tự nguyện), Đăng xuất.

## 4. Trang chủ chọn cổng
- `/` chưa đăng nhập nội bộ: ba thẻ **Khối vận hành** (`/login`), **Thợ & tài xế** (`/work/login`), **Khách hàng** (`/customer/login` + **Đăng ký**
  `/customer/register`). Nhân viên đã đăng nhập vẫn chuyển thẳng vào trang làm việc. Màn đăng nhập ghi tên cổng và "← Chọn cổng khác".

## 5. Hao hụt kiểm kho
- Duyệt phiếu kiểm có dòng giảm: trigger `stock_counts_record_loss` ghi **một** chi phí APPROVED, `settlement = NON_CASH`, loại "Hao hụt kiểm kho"
  (tự tạo nếu chi nhánh chưa có), số tiền = tổng giá trị các movement giảm (giá vốn bình quân × số lượng), mô tả "Kiểm kho KK-…: {vật tư} −{SL} {đvt}
  ({ghi chú})", người nhận "Kho {tên kho}", gắn `stock_count_id` (duy nhất). Không tạo phiếu chi, không tạo công nợ NCC. Lệch tăng không ghi.
- Lợi nhuận trừ khoản này (chi phí đã duyệt, tính lợi nhuận). Sổ quỹ hiện khung "Chi phí không dùng tiền trong kỳ (hao hụt kho)", không tính vào số dư.
- Ghi chú lệch không bắt buộc; để trống thì lưu "Lệch khi kiểm kho".

## 6. Công trình
- Form công trình bỏ vĩ độ, kinh độ, khung giờ nhận; cột DB giữ nguyên, dữ liệu cũ không mất.

## 7. Lý do không bắt buộc
- Danh mục, giá bán/mua, bảng giá, nhóm giá, đơn vị, hàng cùng loại, quyền, cài đặt: **không còn ô lý do**.
- Hủy chứng từ, điều chỉnh công nợ, đảo phiếu, giá tay, vượt hạn mức, chuyển kho, trả NCC, tín dụng khách, hoa hồng, hóa đơn, trả hàng, thợ từ chối
  việc, tài khoản cổng khách, kiểm kho: ô **"Ghi chú (không bắt buộc)"**.
- DB vẫn đòi lý do ≥ 3 ký tự ở các RPC và `audit_events`; server gửi `reasonOrDefault(ghi chú, câu mặc định)` (`src/lib/core/reason.ts`).

## 8. Chi phí kiểu KiotViet
- `expenses`: `supplier_id` không bắt buộc; `payee_kind` OTHER/SUPPLIER/EMPLOYEE, `payee_name`, `employee_id`, `settlement` PAYABLE/PAID_NOW/NON_CASH,
  `counts_in_profit`, `stock_count_id`. Ràng buộc: SUPPLIER ⇒ có NCC; PAYABLE ⇒ SUPPLIER. Dữ liệu cũ = SUPPLIER/PAYABLE.
- `record_operating_expense(...)` (quyền `finance.expense.manage`; trả ngay cần thêm `finance.payment.post`): ghi + duyệt một bước; loại chi chọn hoặc
  gõ mới (tự tạo, so tên không phân biệt hoa thường); **Đã trả ngay** → phiếu chi trong Sổ quỹ từ quỹ chọn (tiền mặt → CASH, ngân hàng →
  BANK_TRANSFER), với NCC thì cấn ngay khoản phải trả vừa tạo; **Ghi nợ NCC** → công nợ phải trả theo hạn NCC. Idempotent.
- `payments` cho phép phiếu chi không đối tác khi có `expense_id` + `payee_name`; `payment_read`/`expense_read` hiện tên người nhận.
- Lợi nhuận (`finance_dashboard_snapshot`) chỉ cộng chi phí `counts_in_profit` (bỏ chọn khi mua tài sản dùng lâu như xe). Chi phí chuyến giữ nguyên.

## 9. Form lỗi
- `ReliableCommandForm` không còn "Bắt đầu thao tác mới": từ chối → giữ giá trị, đổi `operationId`, đánh dấu + focus ô lỗi (`field` trong kết quả);
  thành công → tự sẵn sàng nhập mới; chưa rõ kết quả (mất mạng) → vẫn "Tra cứu kết quả" / "Thử lại cùng thao tác".

# SPEC-FB8 — Góp ý Owner 23/10/2026 (D28)

## 1. Đơn dịch vụ: số lượng theo thực tế, nút + / −
- `service_jobs.planned_quantity` cho phép NULL (CHECK: NULL hoặc > 0). `schedule_service_job(...)` nhận `planned_quantity` NULL; số 0 hoặc âm vẫn bị
  từ chối (`invalid_service_job`). Mô tả không bắt buộc (tối đa 500 ký tự); dưới 3 ký tự thì lưu "Dịch vụ {tên loại}". Migration
  `20261023090000_fb8_service_quantity_optional.sql`, native 260.
- Không lưu bộ đếm tiến độ: thợ nhập **tổng** số lượng thực tế một lần khi "Hoàn tất công việc" (cổng thợ) hoặc văn phòng "Hoàn tất thay thợ"; số đó
  là gợi ý cho "Số lượng tính khách" và "Số lượng tính công" khi xác minh; giá trị tính khách = số lượng × đơn giá của loại dịch vụ (làm tròn nửa
  lên), vẫn sửa được.
- Ghi chú kết quả, ghi chú xác minh, người xác nhận tại công trình: không bắt buộc (DB vẫn đòi ghi chú khi số tính khách/tính công khác số thợ báo —
  server gửi câu mặc định "Đã đối chiếu sản lượng thực tế").

## 2. Vượt hạn mức tín dụng: popup và người duyệt
- `confirm_sales_order` trả `credit_limit_exceeded` / `credit_limit_not_approved` / `overdue_receivable_blocks_credit` → app giữ bản nháp, chuyển về
  trang đơn với `?credit=limit|no-limit|overdue` và **tự mở popup**. Không đổi luật tín dụng hay quyền.
- Người có cả `orders.confirm` và `finance.ar.adjust`: popup "Duyệt vượt hạn mức tín dụng" (hạn mức, quá hạn, đã cam kết, giá trị đơn, tổng sau xác
  nhận, ghi chú không bắt buộc) → `confirm_sales_order_with_credit_override` như cũ; nút "Duyệt vượt hạn mức" mở lại popup bất cứ lúc nào khi đơn còn
  vượt.
- Người khác: popup "Cần duyệt vượt hạn mức" liệt kê tối đa 10 người duyệt được của chi nhánh (tên + vai trò).
- `sales_order_credit_people(target_order_id)` (security definer, cần `orders.read` ở chi nhánh của đơn, không cấp anon): `approved` = tên, mã, vai trò
  của người đã duyệt và thời điểm; `approvers` = nhân viên đang hoạt động có quyền truy cập chi nhánh, giữ đủ hai quyền qua vai trò hoặc cấp thêm.
  Không trả UID, email hay thông tin khác. Migration `20261023090100_fb8_credit_override_people.sql`, native 265.

# SPEC-UI-R1 — Làm lại giao diện (D29)

Chỉ trình bày. Không migration, không RPC mới, không đổi quyền, route, dữ liệu gửi của form hay luật nghiệp vụ. Tên class CSS hiện có giữ nguyên
(script QA và test chọn theo chúng); chữ trên giao diện toàn tiếng Việt.

1. **Nền tảng**: bộ token mới trong `src/app/globals.css` (xanh `#0B63C6`, xanh lá thương mại `#12804A`, nền `#F2F5F9`, bo 8/12/16 px, bóng 2 cấp,
   thời lượng chuyển động 120/200/320 ms); Be Vietnam Pro mặc định (`src/lib/appearance.ts`), giữ Noto Sans, cỡ chữ Nhỏ/Vừa/Lớn và chế độ tối.
2. **Khung**: thanh tiện ích (logo, chi nhánh, chuông, menu người dùng có Giao diện + Đăng xuất) + menu xanh ngang (nhóm nhiều mục mở bảng thả xuống,
   Escape / bấm ra ngoài đóng); nút "Tạo đơn bán" xanh lá chỉ khi có `orders.create`; dưới 1180 px là ngăn kéo trái (accordion, khóa focus).
3. **Chuyển động**: trang hiện dần so le, popup phóng + mờ (đóng 160 ms), dòng mở rộng trượt xuống, khung xương khi tải, số nảy khi bấm + / −;
   `prefers-reduced-motion` tắt toàn bộ.
4. **Danh sách** Đơn bán, Đơn mua, Phiếu giao, Đơn dịch vụ: bộ lọc trạng thái dạng radio có số đếm (tối đa "99+") ở khung trái, áp ngay; mũi tên
   "Xem nhanh" mở tóm tắt hàng hóa / giao hàng dưới dòng (dữ liệu đọc sẵn theo quyền hiện có); bấm dòng vẫn mở chứng từ.
5. **Màn tạo / sửa đơn** (đơn bán, đơn mua, đặt hàng cổng khách dùng chung): dải xanh thêm hàng, chip nguồn giá (Hợp đồng / Bảng giá / Giá nhập),
   tồn kho xanh / đỏ theo tình trạng, tổng tiền nổi bật, "Lưu nháp" cạnh nút xanh lá "Xác nhận đơn". Thanh công nợ / hạn mức trong màn tạo đơn
   **không** làm vì cần đọc thêm dữ liệu.
6. **Popup vượt hạn mức**: thanh "đã cam kết + đơn này" so với vạch hạn mức, 3 ô số (hạn mức, quá hạn, tổng sau xác nhận), người duyệt có chữ cái viết
   tắt; nút duyệt xanh lá. Luật tín dụng giữ nguyên (SPEC-FB8 §2).
7. **Cổng thợ & cổng khách**: thanh trên xanh, menu dưới có biểu tượng, thẻ bo 16, nút 52–56 px; thợ có bộ đếm − / + 72 px và nút Hoàn tất / Đã giao
   xanh lá dính đáy; khách có nút "Đặt hàng mới", thẻ đơn đang theo dõi với tiến trình Đã đặt → Cửa hàng duyệt → Giao hàng → Hoàn tất (suy từ trạng
   thái đơn sẵn có, `portalOrderProgress`), đơn gần đây, thẻ công nợ.

# KẾT THÚC Spec.md


## SPEC-OPMOD-001: Owner-approved operational enhancements (2026-10-09)

Catalog CRUD belongs to the owning ERP module. Products own materials/groups/UOM/conversions and Sales pricing; Customers own customers/sites; Suppliers own supplier master; Inventory owns warehouses; Dispatch owns vehicles/machines; Settings owns branches and access. Reuse existing editors, RPCs, validation, permissions, RLS and audit. Legacy catalog URLs must redirect with record/search context preserved. Manage-only permissions retain their existing authorized workspace; no reader or price permission is inferred.

Follow in six scoped PRs: PR00 module ownership; PR01 read-only material detail using canonical price/UOM/inventory readers; PR02 automatic authoritative price preview without changing saved snapshots; PR03 warehouse availability and existing reservation/handoff integration, never extra stock posting; PR04 audited draft cancellation, never hard-delete posted history; PR05 optional final discounted Sales unit price, exact VND arithmetic and authorized/audited adjustments, retaining reasons for floor/approval exceptions. No independent price/stock store or new ERP architecture.

Production UAT cleanup is independently PASS; real opening balances are not supplied or approved as zero. Real compensation remains inactive pending Owner policy. No synthetic business writes are permitted on clean HX for feature acceptance. QA and read-only live acceptance remain separate release gates.


## OP-CUTOVER-01: Bảo vệ nhập lịch sử tùy chọn; rule opening pending đã bỏ

Giao dịch mới không phụ thuộc dữ liệu đầu kỳ, trạng thái đối chiếu lịch sử hoặc kích hoạt thủ công. Chi nhánh mới không tự tạo quy trình opening pending. Quyền và phạm vi chi nhánh, trạng thái chứng từ, phiên bản, nguồn, lượng khả dụng, giới hạn tiền và chống ghi lặp vẫn được giữ tại RPC/RLS/trigger. Lịch sử chưa biết vẫn chưa đối chiếu; không được giả định bằng 0 hoặc tự đánh dấu đã xác minh.

The accepted importer is unchanged. A private adapter prepares related masters and an exact mapped opening manifest without posting openings or recording an import receipt. A protected package registry verifies source bytes/hash, canonical parsed package, branch/run, supported writer payloads, actor, expiration and recovery evidence. Separate authenticated canonical Owner confirmation is required. Opening ledger effects must match the approved source manifest; historical import authorization is separate from ordinary source-backed posting. Failed runs roll back; exact committed retries are read-only. Independent committed source/ledger readback is required to verify an optional historical import. No operational activation follows or is required. No generic admin or session-flag bypass. M/N unsupported and O decision boundaries remain unchanged.

UI shows the historical data scope, never treats an empty ledger as verified opening-zero, and has no activation control. Production opening foundation remains unapplied; when eventually authorized, its new source tables must receive gate triggers before the secure importer can run. REAL_IMPORT_AUTHORIZATION=NOT_GRANTED; PRODUCTION_OPENING_WRITES=0; PRODUCTION_BUSINESS_ACTIVATION=NOT_EXECUTED.

Implementation: 20261009173806_secure_operational_posting_gate.sql; scripts/operational/authorized_openings.mjs; src/modules/operations; /admin/operations. Managed QA: 53 targeted checks PASS, including 31/31 present guarded boundaries, strict package authorization, rollback, fresh logical-client committed readback, same/new-run idempotency, READY/ACTIVE audit, and concurrent activation/posting serialization. Gate migration SHA256 f03146a6ad1b98003b34f0d6793ee51654bf763abf7f476668606c18cc60d50e applied once in QA; no historical replay. Wrapper 8/8 and UI state 3/3 tests, typecheck, lint (no errors), webpack Production build PASS. Production has a different migration history and lacks the optional opening inventory/cash foundation: deploy only this gate, protect all 29 currently present boundaries, and keep the opening importer fail-closed until the separately authorized foundation/guard installation. CI, Production recovery/apply and deployment remain pending; no Production openings, import approval or activation.


## OP-UPDATES-QA-20261010: remaining operational gaps and release barrier

Authoritative main baseline: 0e1a68ba21c01c92a37437daa0a50087f551e8b9. Dedicated branch codex/operational-updates-qa-gated. Production access, migrations, writes, main merge and deployment are forbidden until the complete final QA gate passes; previous PR39 Production evidence is context only. No real openings, real import approval or HX activation.

| Requirement | Verified existing implementation | Actual remaining gap |
|---|---|---|
| Native catalogs | PR33 shared catalog editor, scoped RPCs, legacy redirects | Supplier purchase-rule management has no route or canonical writer |
| Material detail | PR34 canonical material/UOM/pricing/warehouse readers | Recent movements and contextual Sales/Purchase draft actions missing |
| Automatic prices | PR35 canonical engines and stale-preview checks | Raw bigint price columns lose precision in JS JSON transport |
| Inventory | PR36 authoritative on-hand/reserved/available and source commands | Reuse unchanged; never edit balances or add stock storage |
| Safe removal | PR37 canonical SO/PO cancellation and history | Reuse; quotation cancellation is not an invented workflow |
| Optional Sales price | PR38 exact final-unit price and permission/audit | Linked Direct Sales still requires routine note |
| Posting gate/importer | PR39 and separate direct-Draft forward | Reuse unchanged; no opening foundation/activation in this feature scope |

Purchase manual-cost routine note is also still mandatory. Ordinary authorized amounts at/below a valid current reference receive deterministic before/after/rule/version metadata; no-reference/increased-price cases retain explicit exception justification. Existing permission and SQL approval guards remain authoritative. This is not a new price-floor policy or generic automatic approval. Actor, transaction timestamp, document and line provenance remain in canonical snapshot/receipt/audit relations.

Use existing purchase_price_rules, shared PricingRuleEditor and existing permissions; add only scoped, audited version/create/deactivate commands with optimistic version, operation idempotency and source-level serialization. No new price table, stock table, generic repository or workflow engine. Recent material movements use inventory_movement_read, branch/material filters and a 20-row bound, with no cost columns. VND reads are text, calculations remain Decimal/BigInt.

Source evidence confirms OPUP_PRICE_PRECISION_01: synthetic QA PostgreSQL JSON bigint 9007199254740993 arrives as JS number 9007199254740992. No business write was needed to reproduce. Other gaps are confirmed from routes, shared editor, action builders and managed QA RPC definitions. QA Preview config is separately verified: QA URL, matching publishable-key fingerprint, no shared variables and no Production server credential; hosted runtime identity must still be pinned before browser tests.

QA01..QA20 are all required and currently PENDING in this new acceptance run: module routes; catalog CRUD; material/pricing visibility; Sales auto-price; Purchase auto-price; effective/version snapshots; warehouse quantities; reservation integrity; receipt/handoff stock accounting; safe draft cancellation; posted-history protection; optional discounted price; routine-reason UX; override permission/audit; finance/report totals; posting gate; branch isolation; cost confidentiality; retry effects; Supplier Direct. Reuse only exact unchanged valid evidence; modified seams require fresh managed and genuine browser evidence (Owner, Sales, Purchasing, Warehouse, unauthorized; desktop/mobile/error/stale/confirmation).

Forward candidate: 20261009224842_supplier_purchase_price_commands.sql. SHA256 03a836fe1aef1ab1f683260bd03e407f3fe9ee1657c9593e9e95545ffb7097e2. Managed rollback rehearsal 25/25 PASS; exact QA apply once, independent committed readback, old history/RLS/table grants/triggers unchanged PASS. Local targeted tests 84/84, typecheck, lint and QA-configured webpack build PASS. FINAL_QA_ACCEPTANCE remains PENDING until QA01..20 and genuine role/desktop/mobile UI evidence complete. No historical migration rewrite or QA-to-Production history blanket sync. Local checks, managed QA, browser UAT, security/data integrity and CI must all pass on the reviewed source before Production preflight. HX can record valid new transactions without opening data or activation. Optional historical import and Production release safeguards remain separate requirements.


## REM-G01-G23 contract

Owner G01–G23 prompt authorizes source/schema, isolated QA, commits and Draft PR; no Production/merge/deploy. Supersedes OP-CUTOVER-01 mandatory opening/manual activation for new operations; protected historical import/immutability retained, not expanded. Single agent, sequential packages; stage1 G01/G05/G21 active. Track decisions/status/evidence in reports/business-flow-remediation. Old acceptance is reference only, not repair PASS.


## D102 — Nợ cũ chuyển sang (Owner 08/12/2026)

Owner duyệt (cách 2): ghi công nợ của khách từ các kỳ trước khi dùng phần mềm bằng một lệnh riêng, không mở lại quy trình opening/gói đầu kỳ đã bỏ ngày 12/10/2026. Lệnh `record_carried_customer_debt(chi nhánh, khách, số tiền > 0, ngày nợ, ghi chú 3–500 ký tự, operation_id)`: quyền `finance.ar.adjust`, idempotent theo `operation_id`, không nhận ngày tương lai, tạo một khoản phải thu loại "Số dư đầu kỳ" có nguồn, lý do, người ghi và nhật ký. Chỉ cộng nợ; khách trả thừa dùng phiếu thu trả trước. Đường nhập gói opening cũ giữ nguyên (bắt buộc gói Owner duyệt); đường mới chỉ qua lệnh này, trong cùng giao dịch. UI: nút "Ghi nợ cũ chuyển sang" ở `/admin/receivables?customer=…`. Test: `supabase/tests/native/420_carried_customer_debt.sql`.

## D103 — Đơn khách đặt tự duyệt luôn (Owner 09/12/2026)

Owner: "bây giờ đừng cho chờ duyệt mà tự động duyệt luôn đi" và chọn "Duyệt luôn kể cả khi vượt hạn mức, nợ quá hạn". Thay D79/D88 cho đơn đặt trên cổng khách (SPEC-CUSTPORTAL-005):
- Đơn được duyệt ngay lúc khách gửi (xác nhận + phân nguồn từ kho + tạo phiếu giao để thợ thấy trong Kho việc).
- Kho thiếu: bù đúng phần thiếu bằng một phiếu kiểm kho duyệt luôn (giá vốn 85% giá bán); vượt hạn mức / nợ quá hạn / chưa có hạn mức: duyệt vượt hạn mức có ghi lý do.
- Chỉ còn chờ khi chi nhánh không có đúng một kho hoạt động hoặc không có tài khoản duyệt thay; thông báo văn phòng ghi lý do.

## D104 — Tách phiếu giao theo số chuyến (Owner 09/12/2026)

Owner: "phần phân chia công việc do Đại tự phân chia cho các anh em… tách thành từng đơn nhỏ, có nhập số chuyến, để chia cho nhiều người" — làm ở cả admin và app thợ.
- Số chuyến từ 2 đến 20 (trước: 5). Admin: ô "Số chuyến" + nút "Chia đều" trên trang Tách phiếu giao.
- App thợ (Điều phối, thợ chính có `work.field_dispatch`): nút "Tách chuyến" trên phiếu giao đang chờ người; nhập số chuyến, hệ thống chia đều từng dòng (làm tròn xuống 6 chữ số thập phân, chuyến 1 giữ phần dư), mỗi chuyến là một phiếu chờ người để thợ chính giao tiếp.

## D105 — Thưởng làm thêm giờ (OT) theo khung giờ (Owner 10/12/2026)

Owner: "5h31–7h30 x1.25 · 7h31–9h30 x1.5 · 9h31–11h30 x1.75 — set giúp tôi móc thưởng OT", chọn **buổi tối** (17h31–19h30, 19h31–21h30, 21h31–23h30), **áp dụng mọi ngày**.
- Phút làm thêm vẫn là phút sau giờ tan ca; mỗi phút nhân hệ số theo giờ đồng hồ (giờ Việt Nam): 17h31–19h30 ×1,25; 19h31–21h30 ×1,5; 21h31–23h30 ×1,75. Phút trước 17h31 tính ×1,25; sau 23h30 và sau nửa đêm tính ×1,75 (quy ước kỹ thuật, Owner chưa nêu).
- Ngày nghỉ và ngày lễ dùng cùng bảng này; các hệ số ngày thường/nghỉ/lễ trong hồ sơ lương không còn dùng cho tiền OT. Đơn giá giờ vẫn theo hồ sơ lương (đơn giá OT riêng hoặc lương/ngày chuẩn/8).
- Migration `20261210090000_d105_overtime_time_bands.sql` (`private.overtime_weighted_minutes`, `compute_payroll_line`); test `supabase/tests/native/440_d105_overtime_time_bands.sql`, `307` cập nhật.

## D106 — Thợ chính tự điền hàng cho từng chuyến khi tách phiếu (Owner 12/12/2026)
- "Tách chuyến" trên app thợ: ô số chuyến gõ tự do (2–20), có nút −/+; gõ 3 ra 3, không nhảy 20.
- Thợ chính điền số lượng từng dòng hàng cho Chuyến 2 trở đi (theo đơn vị bán, chấp nhận dấu phẩy); Chuyến 1 tự giữ phần còn lại.
  Ví dụ đơn 2 tấn xi, 1000 viên gạch đặc, 3 xe cát: Chuyến 2 = 1 tấn xi + 500 viên; Chuyến 3 = 2 xe cát + 500 viên; Chuyến 1 = 1 tấn xi + 1 xe cát.
- Nút "Chia đều N chuyến" điền sẵn rồi sửa tay. Chuyến nào cũng phải có hàng; không chia quá số lượng phiếu.
- Sau khi tách, giao từng phiếu cho từng người như trước. RPC `public.field_split_delivery_lines` (quyền `work.field_dispatch`) gọi `split_delivery`.
