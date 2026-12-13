# 03 — Đặc tả từng trang và tương tác

## P01 — Trang chủ (`index.html`)
1. Header + hero với tiêu đề “Khám phá hành trình của bạn”.
2. Search form: radio Vé một chiều / Vé khứ hồi (mặc định một chiều); Điểm xuất phát, Điểm đến (tên thành phố + IATA), nút đổi chiều, Ngày đi, Ngày về (chỉ enabled và required khi khứ hồi). Ngày đi mặc định ngày mai theo VN; ngày về mặc định +3 ngày khi chọn khứ hồi, có thể chỉnh. Sân bay không trùng. Date min đúng; dùng local date string, không dùng `toISOString().slice(0,10)` cho ngày địa phương.
3. Submit hợp lệ chuyển đến `flights.html?trip=roundtrip&from=SGN&to=HAN&depart=YYYY-MM-DD&return=YYYY-MM-DD` hoặc `trip=oneway` không có return. Form lỗi giữ nguyên dữ liệu và focus trường đầu tiên sai. Không thực hiện đặt vé ở Home.
4. Tour nổi bật: truy vấn 8 tour có lịch tương lai; grid theo UI. Hiển thị ảnh 600×400, tên tour, hãng tổ chức, ngày/đêm, giá từ, link `tour-detail.html?id=...`. Nút “Xem tất cả tour” đến `tours.html`.
5. Hãng hàng không: ít nhất VietJet Air, Vietnam Airlines, Singapore Airlines, Bamboo Airways, Thai Airways, AirAsia. Logo hợp lệ hoặc wordmark; link `flights.html?airline=VJ` tương ứng mã hãng. Khi chưa có tiêu chí, trang Flights hiển thị chuyến một chiều sắp tới thuộc hãng, cho phép chỉnh form.

## P02 — Chuyến bay (`flights.html`)
- Breadcrumb, H1, search form có giá trị từ URL. Có radio một chiều/khứ hồi/nhiều thành phố. Với multi, render 2–3 hàng chặng (thêm/xóa trong giới hạn), nhập từng from/to/date; nút Tìm kiếm cập nhật URL rồi render. Không chuyển trip type và âm thầm dùng tiêu chí cũ không tương thích; yêu cầu áp dụng bộ tiêu chí mới. Nếu mở trực tiếp không có criteria, dùng browse mode hiển thị one-way tương lai; chuyển sang roundtrip/multi yêu cầu nhập tiêu chí.
- Sidebar trái: sort tăng/giảm; trip type (đồng bộ với form, có thể là nút nhảy tới form); checkbox Bay thẳng; hãng (multi checkbox); khung cất cánh 00–06, 06–12, 12–18, 18–24 (cận dưới gồm, cận trên không gồm); hạng Phổ thông/Thương gia (checkbox); reset. Lọc tức thì với các nhóm không đổi itinerary; giữ URL và state khi back/reload. Filter được áp dụng đúng phạm vi FR04.
- Bên phải: tiêu đề số kết quả, chips, card theo UI, hiển thị 12 kết quả đầu và nút Xem thêm nếu còn. Mỗi card thể hiện toàn bộ itinerary, ngày, giờ, thời lượng, giá, dịch vụ, hãng. Một chiều/khứ hồi/multi có cách trình bày phù hợp. Hạng không có không được hiển thị như có thể mua. CTA link tới `flight-detail.html` với tham số các ID journey theo thứ tự và trip type; mang theo filter hạng nếu cần để giá mặc định nhất quán.
- Empty: “Không tìm thấy chuyến bay phù hợp” + nút xóa filter/đổi tiêu chí. Nếu ngày ngoài 90 ngày seed thông báo phạm vi. Loading, lỗi DB có nút thử lại. Không dùng dữ liệu hardcode để giả kết quả.

## P03 — Chi tiết chuyến bay (`flight-detail.html`)
- Đọc URL, tải itinerary thật từ SQLite theo ordered journey IDs, xác thực logic loại vé/thứ tự/thời gian. URL sai, ID không có, itinerary không hợp lệ/đã qua giờ: hiển thị lỗi và link quay lại Flights.
- Hiển thị tất cả chặng/segment: điểm đi/đến, sân bay, ngày giờ địa phương, thời gian bay, tổng thời gian có điểm dừng, hãng, số hiệu minh họa, loại máy bay (Airbus A320/A321, Boeing 737/787...), dịch vụ mẫu. Nếu nhiều hãng, thể hiện từng hãng chính xác.
- Fare cards 2 hạng, giá tổng 1 khách, hành lý/dịch vụ minh họa theo dữ liệu từng chặng (hiển thị khác biệt nếu cần); mặc định hạng đủ điều kiện rẻ nhất hoặc hạng phù hợp filter từ list. Không có hạng tương ứng thì disable và giải thích. Cho chọn số khách 1–9; tổng cập nhật.
- CTA “Thêm vào giỏ hàng”: validate lại, ghi giỏ SQLite và lưu snapshot bytes vào IndexedDB, cập nhật badge; chỉ sau thành công chuyển `cart.html`. Nút quay về list bằng URL back đã xác thực (chỉ đường dẫn cùng origin) hoặc `flights.html`. Không đặt vé thật.

## P04 — Tour (`tours.html`)
- Breadcrumb, H1, sidebar filter sort giá, hãng bay, khung giờ cất cánh, reset; filter hãng nhiều lựa chọn và giờ tương tự Flights. Bên phải: 12 kết quả/lần, mỗi kết quả là tour + lịch cụ thể, ảnh, hãng du lịch, hãng bay, ngày cất cánh, thời lượng bay, ngày/đêm, dịch vụ bao gồm, giá theo lịch. CTA `tour-detail.html?id=...&departure=...`. Không lọc hãng tổ chức thay hãng bay. Empty/loading/error đầy đủ. Giá từ Home không bắt buộc bằng một lịch cụ thể; ghi “từ”.

## P05 — Chi tiết tour (`tour-detail.html`)
- Truy vấn tour + lịch khởi hành. Nếu chỉ có `id`, chọn lịch tương lai gần nhất; nếu có `departure` thì xác nhận thuộc tour và còn hiệu lực, không tự đổi ngày khi URL sai. Hết lịch thì disable CTA và cho xem tour khác.
- Hero ảnh + tên tour, hãng tổ chức, ngày/đêm; lịch khởi hành chọn được; giá cập nhật ngay. Hiển thị điểm đi/đến, ngày giờ bay, thời gian bay, hãng, máy bay, số hiệu minh họa; nếu có chiều về thể hiện cả chiều về, nếu không có thì ghi “chưa bao gồm chuyến bay về”.
- Lịch trình từng ngày (Ngày 1...N), heading + mô tả, bữa ăn/hoạt động nếu có; số ngày itinerary khớp duration_days. Hiển thị dịch vụ gồm/không gồm và điều kiện demo; số khách 1–9, tổng tiền. CTA ghi SQLite + persistence rồi chuyển giỏ. Breadcrumb hoặc quay lại Tours.

## P06 — Giỏ hàng (`cart.html`)
- Danh sách chuyến bay và tour, loại sản phẩm, hạng (flight), lịch, hãng, số khách, đơn giá, thành tiền. Có sửa số khách 1–9, xóa từng mục, xóa tất cả với xác nhận, link về Flights/Tours. Empty state rõ và nút khám phá, không cho đăng ký.
- Summary tổng số khách và tổng tiền; dữ liệu đã hết hạn cần đánh dấu, cho xóa/chọn lại và chặn đăng ký nếu còn mục hết hạn.
- Form: Họ tên, Email, Số điện thoại bắt buộc; ghi chú tùy chọn tối đa 500 ký tự; checkbox đồng ý “Tôi hiểu đây là đăng ký demo và đồng ý xử lý thông tin liên hệ để xác nhận”. Link xem chính sách xử lý tại chỗ. Không lấy dữ liệu nhạy cảm.
- CTA “Đăng ký”: thực hiện quy trình tại `06_EMAIL_CHECKOUT.md`. Sau lưu thành công, hiển thị panel xác nhận mã đăng ký, tóm tắt đơn, tổng, trạng thái email (mock/chưa cấu hình/đang gửi/đã tiếp nhận/lỗi), nút về Home. Không thêm trang thứ bảy bắt buộc. Không giữ PII sau khi đóng/tải lại trang. Sau reload có thể hiển thị xác nhận gần nhất từ SQLite (không chứa PII), không tự gửi lại email.
