# Vietjet Travel Demo — Website Du Lịch Static + SQLite

Website demo tìm kiếm chuyến bay, khám phá tour du lịch, giỏ hàng và đăng ký trải nghiệm sử dụng **HTML5, CSS3, JavaScript ES Modules thuần** và **SQLite thật chạy trong trình duyệt** (`sql.js` WebAssembly + `IndexedDB`).

> **Lưu ý quan trọng:** Đây là bản demo độc lập. Mọi lịch bay, giá vé (VND) và thông tin tour đều là dữ liệu giả lập; không có chức năng giữ chỗ, xuất vé hay thanh toán thật.

---

## 1. Cách khởi chạy trên máy cục bộ

Không mở trực tiếp file HTML bằng `file://` (trình duyệt chặn ES Modules và WebAssembly). Hãy chạy bằng static HTTP server từ thư mục gốc của dự án:

```bash
# Python 3 (Windows / macOS / Linux)
python -m http.server 8000
# Hoặc trên Windows nếu dùng Python launcher:
py -m http.server 8000
```

Sau đó mở trình duyệt tại: `http://localhost:8000/`

*(Hiện trong phiên làm việc, một static server thử nghiệm cũng đã được bật tại `http://localhost:8123/`.)*

---

## 2. Database SQLite (`.db`) & Persistence

Dự án đi kèm file database SQLite vật lý sẵn dữ liệu và cơ chế lưu bền vững trong trình duyệt:

- **`data/vietjet.db`**: File SQLite database hoàn chỉnh (có thể mở kiểm tra trực tiếp bằng DB Browser for SQLite / SQLite Viewer).
  - `airports`: 12 sân bay (SGN, HAN, DAD, PQC, CXR, DLI, BKK, SIN, KUL, ICN, NRT, TPE) kèm múi giờ UTC offset.
  - `airlines`: 6 hãng (`VJ`, `VN`, `SQ`, `QH`, `TG`, `AK`).
  - `flight_journeys`: 5.490 hành trình mẫu trong 90 ngày (bay thẳng và 1 điểm dừng).
  - `flight_segments`: 5.940 chặng bay chi tiết.
  - `tours`: 8 tour du lịch nổi bật + `tour_departures` (24 lịch khởi hành).
  - `cart_items`, `registrations`, `registration_items`: lưu giỏ hàng và snapshot mã đăng ký **không chứa PII**.
- **`data/schema.sql`**: Định nghĩa cấu trúc bảng SQLite.
- **`scripts/init_sqlite.py`**: Script Python chuẩn (không cần cài thư viện ngoài) để tạo/cập nhật lại `data/vietjet.db` theo cơ chế idempotent (`python scripts/init_sqlite.py`).
- **Trên trình duyệt (`src/db/sqlite-client.js`, `src/db/idb-store.js`)**:
  - Lần đầu mở trang, `sql.js` nạp `data/vietjet.db` (hoặc tự tạo & seed dự phòng nếu file chưa sẵn sàng) rồi lưu binary bytes vào `IndexedDB` (`vietjet_demo_sqlite_store`).
  - Mọi thao tác giỏ hàng và đăng ký đều ghi SQLite và chờ lưu xong `IndexedDB` trước khi chuyển trang.

---

## 3. Cấu trúc 6 trang chính

1. `index.html` — Trang chủ: Tìm chuyến bay (Một chiều / Khứ hồi), 8 tour nổi bật, 6 hãng hàng không.
2. `flights.html` — Danh sách chuyến bay: Hỗ trợ Một chiều / Khứ hồi / Nhiều thành phố (2–3 chặng), lọc bay thẳng, hãng bay, khung giờ cất cánh, hạng dịch vụ, sắp xếp giá tăng/giảm, phân trang 12 kết quả.
3. `flight-detail.html` — Chi tiết hành trình: Từng chặng/quá cảnh, so sánh 2 hạng vé Phổ thông & Thương gia, chọn số khách 1–9, thêm vào giỏ.
4. `tours.html` — Danh sách tour theo lịch khởi hành cụ thể, lọc theo hãng bay vận chuyển & khung giờ cất cánh, sắp xếp giá.
5. `tour-detail.html` — Chi tiết tour: Đổi lịch khởi hành, thông tin chuyến bay đi/về (hoặc thông báo chưa bao gồm chuyến bay về), lịch trình theo ngày, thêm vào giỏ.
6. `cart.html` — Giỏ hàng & Đăng ký demo: Sửa số khách 1–9, xóa từng mục / xóa tất cả có modal xác nhận, phát hiện mục hết hạn, form liên hệ có validation, tạo mã `VJ-DEMO-...` và kích hoạt adapter EmailJS.

---

## 4. Vị trí và hướng dẫn cấu hình EmailJS

File cấu hình nằm tại: **`src/config/email-config.js`**

Mặc định dự án chạy ở chế độ **`mode: 'mock'`** (không gửi email thật ra ngoài):
- Không lưu mật khẩu Gmail, SMTP secret, OAuth token hay private key trong frontend.
- Khi chủ tài khoản muốn bật gửi email thật qua Gmail (ví dụ `nvhai061993@gmail.com`):
  1. Tạo tài khoản tại [EmailJS](https://www.emailjs.com/) và kết nối dịch vụ Gmail cá nhân.
  2. Tạo Email Template sử dụng các biến: `reg_code`, `customer_name`, `customer_email`, `customer_phone`, `customer_note`, `items_summary`, `total_passengers`, `total_amount`, `created_at`.
  3. Điền `serviceId`, `templateId`, `publicKey` vào `src/config/email-config.js` và đổi `mode` thành `'live'`.
  4. Lỗi khi gửi EmailJS (nếu có) sẽ chỉ cập nhật trạng thái email, **không làm hủy đơn demo** đã lưu trong SQLite.

---

## 5. Quyết định bổ sung & Tài sản sử dụng

- Vì thư mục ban đầu chỉ có `01_PRD.md`, `03_PAGES.md`, `AGENTS.md`, `README.md` (các file `docs/02_UI_UX.md`, `04_ARCHITECTURE.md`..`08_IMPLEMENTATION_PLAN.md` chưa có mặt trong workspace), các chi tiết kỹ thuật còn thiếu được chọn theo phương án tối giản chuẩn trong `AGENTS.md`:
  - Đóng gói cục bộ `vendor/sql-wasm.js` và `vendor/sql-wasm.wasm` (`sql.js@1.12.0`) để chạy ổn định trên localhost.
  - Tạo sẵn 8 ảnh SVG `600×400` cục bộ tại `assets/images/tours/*.svg` cho 8 tour nổi bật và sử dụng các ảnh có sẵn trong `images/images/`.
  - Hãng hàng không dùng badge chữ + mã màu trung tính (`src/ui/airline-badge.js`), không giả mạo logo thương hiệu bên thứ ba.

---

## 6. Báo cáo kiểm tra thực tế

- **Database SQLite (`data/vietjet.db`)**: Đã tạo bằng `python scripts/init_sqlite.py` (12 sân bay, 6 hãng bay, 5.490 journeys, 5.940 segments, 8 tour, 24 lịch khởi hành) và kiểm tra `PRAGMA integrity_check` trả về `ok`.
- **Kiểm tra cú pháp JavaScript**: Đã chạy `node --check` trên toàn bộ file trong `src/` — tất cả đạt (`JS syntax OK`).
- **Kiểm tra phục vụ HTTP tĩnh**: Đã xác nhận `http://localhost:8123/index.html` và `http://localhost:8123/data/vietjet.db` trả về HTTP `200`.
- **Kiểm thử tương tác trên trình duyệt (E2E)**: Phiên subagent kiểm thử trình duyệt đã bị dừng theo yêu cầu chuyển hướng của người dùng trước khi hoàn tất walkthrough toàn bộ 6 trang, nên các luồng UI tương tác (tìm kiếm, lọc, giỏ hàng qua reload, submit đăng ký) **chưa được xác minh hoàn tất bằng trình duyệt tự động** — vui lòng mở `http://localhost:8000/` (hoặc `http://localhost:8123/`) để kiểm tra trực tiếp.

## 7. Hạn chế của bản demo static

- Không đồng bộ giỏ hàng giữa các thiết bị/trình duyệt/origin khác nhau.
- Giá và đơn đăng ký lưu trong browser nên không có xác thực tồn chỗ hoặc chống chỉnh sửa phía server.
- Muốn triển khai thương mại thực tế cần backend server, cổng thanh toán, đồng bộ tồn chỗ với hãng/đối tác và kiểm tra pháp lý thương hiệu.
