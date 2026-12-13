# 01 — Product Requirements Document

## Sản phẩm
Vietjet — website demo tìm kiếm chuyến bay và khám phá tour du lịch. Khách truy cập không cần đăng nhập. Hành trình chính: Trang chủ → danh sách → chi tiết → giỏ hàng → đăng ký → thông báo/email. Không có chức năng thanh toán, tài khoản, admin, đặt giữ chỗ hay xuất vé thật.

## Yêu cầu chức năng
| ID | Chức năng | Điều kiện đạt |
|---|---|---|
| FR01 | Tìm chuyến bay từ trang chủ | Đi/đến, ngày đi, ngày về nếu khứ hồi, một chiều/khứ hồi; nút tìm chuyển sang Flights với tham số |
| FR02 | Tour nổi bật | Chính xác 8 tour, ảnh 600×400, hãng du lịch, ngày/đêm, giá; click mở chi tiết tour |
| FR03 | Hãng hàng không | Logo hoặc wordmark hợp lệ; click mở Flights với bộ lọc hãng |
| FR04 | Flights | Danh sách, giá tăng/giảm, loại hành trình, bay thẳng, nhiều thành phố, hãng, giờ cất cánh, hạng dịch vụ |
| FR05 | Flight detail | Hành trình, giờ, hãng, máy bay; chọn phổ thông/thương gia nếu có; thêm giỏ |
| FR06 | Tours | Filter giá, hãng bay, giờ cất cánh; card hiển thị lịch bay, dịch vụ và giá |
| FR07 | Tour detail | Hành trình bay, máy bay, lịch trình theo ngày, dịch vụ, giá; thêm giỏ |
| FR08 | Cart | Xem/xóa từng mục, xóa tất cả, tổng tiền, form liên hệ, đăng ký |
| FR09 | Confirmation | Mã đăng ký, thông báo kết quả, email qua EmailJS khi được bật |
| FR10 | Persistence | Dữ liệu SQLite và giỏ hàng tồn tại sau reload và chuyển trang cùng origin |

## Nghiệp vụ chuyến bay
- Loại hành trình: `oneway`, `roundtrip`, `multi` (nhiều thành phố). `directOnly` là điều kiện độc lập; nhiều thành phố không đồng nghĩa với nối chuyến.
- Trang chủ có một chiều/khứ hồi; trang Flights cho phép chọn thêm nhiều thành phố và nhập 2–3 chặng. Mỗi chặng có sân bay đi/đến, ngày; không trùng điểm trong một chặng; ngày không giảm dần. Cho phép hành trình open-jaw nếu người dùng tự nhập.
- Khứ hồi: hai chiều A→B và B→A, ngày về >= ngày đi; nếu cùng ngày, giờ bay về phải sau giờ đến của chiều đi. Không tạo tổ hợp có chặng chồng thời gian. Nhiều thành phố: mỗi chặng kế tiếp bắt đầu sau khi chặng trước kết thúc; không giả lập thời gian nối chuyến nếu không có dữ liệu.
- Danh sách hiển thị mỗi kết quả là một itinerary đầy đủ. Một itinerary có một hoặc nhiều segment/leg; giá cho toàn bộ hành trình trên 1 khách. Cho phép cả hai hạng nếu tất cả chặng có hạng tương ứng; không tự nâng hạng hoặc đổi hãng.
- Filter nhiều lựa chọn trong cùng nhóm là OR; giữa các nhóm là AND. Hãng: bất kỳ hãng khai thác trong hành trình khớp. Giờ: giờ địa phương của chặng đầu. Bay thẳng: mọi chiều/chặng người dùng yêu cầu không có điểm dừng. Hạng: itinerary có đủ fare thuộc hạng đó.
- Sắp xếp theo giá thấp nhất của các hạng hiện đang đủ điều kiện, tăng/giảm; khi bằng giá sắp theo giờ khởi hành UTC rồi ID. Nếu chưa chọn sort, mặc định giá tăng. Giá hiển thị phải tương ứng hạng được filter.
- Dữ liệu tìm kiếm mẫu trong 90 ngày kể từ seed; không tạo lịch thực tế từ tên hãng. Nếu ngoài phạm vi hoặc không có hành trình phù hợp, báo rõ và cho đổi tiêu chí; không hiển thị kết quả không khớp.
- Ngày theo giờ địa phương sân bay; thời lượng tính từ UTC. Chọn ngày hôm nay theo giờ Việt Nam; không cho chọn ngày trong quá khứ hoặc chặng đã cất cánh theo UTC hiện tại. Hiển thị +1 ngày nếu đến hôm sau.

## Nghiệp vụ tour
- Tối thiểu 8 tour, tất cả 8 tour nổi bật lên Home; mỗi tour có một hoặc nhiều lịch khởi hành, hãng tổ chức tour riêng với hãng bay, số ngày/đêm, ảnh và itinerary.
- Một kết quả Tours là một lịch khởi hành cụ thể của một tour, có ngày giờ và giá. Filter/sort dùng dữ liệu lịch đó, không dùng giá hoặc hãng của lịch khác.
- Link từ Home đến chi tiết tour; mặc định chọn lịch sắp tới gần nhất hợp lệ và cho đổi lịch. Link từ Tours giữ lịch đang chọn. Giá theo một khách, bao gồm các mục được liệt kê; không thu phí ẩn.

## Nghiệp vụ giỏ hàng và đăng ký
- Mặc định 1 khách; số lượng 1–9 khách cho từng sản phẩm. Mỗi lần thêm cùng lựa chọn (cùng itinerary + hạng hoặc cùng lịch tour) cộng số lượng tối đa 9, không vượt giới hạn; lựa chọn khác tạo dòng mới. Không có tồn kho thật.
- Tổng dòng = đơn giá × số khách; tổng giỏ = cộng các dòng. Dùng số nguyên VND. Giá mẫu là tổng giá minh họa đã gồm phí mô phỏng nếu có; không thêm VAT/phụ phí ngoài đặc tả.
- Khi đăng ký: kiểm tra giỏ không rỗng và các mục còn ngày khởi hành hợp lệ, dữ liệu giá được tái tính từ SQLite; kiểm tra form, đồng ý điều khoản demo, chặn submit lặp. Lưu snapshot đơn không chứa PII vào SQLite rồi mới làm trống giỏ. Nếu lưu thất bại giữ nguyên giỏ. Email thực hiện sau khi lưu thành công, thất bại email không hủy đơn.
- Thông báo là xác nhận tiếp nhận đăng ký demo, không phải xác nhận vé/tour thật. Không dùng nội dung giả mạo giao dịch chính thức.

## Phi chức năng
- Responsive từ 360px, có bàn phím/focus, aria-label, contrast đạt WCAG AA mục tiêu; tiếng Việt có dấu.
- Đảm bảo trạng thái loading, empty, lỗi, retry; không để console error trong luồng chuẩn.
- Không thu thập dữ liệu ngoài cần thiết. Không gửi analytics/tracking; email live là ngoại lệ mạng được thông báo.
- Không tuyên bố sẵn sàng production: mọi giá/đơn đều có thể bị chỉnh trong browser, không có dữ liệu chung và không có cơ chế xác thực đơn tại server.
