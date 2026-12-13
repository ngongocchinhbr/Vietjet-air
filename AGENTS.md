# VIETJET — Chỉ dẫn bắt buộc cho Antigravity

## 1. Vai trò và mục tiêu
Bạn là kỹ sư frontend kiêm UI/UX và QA. Xây dựng website du lịch Vietjet hoàn chỉnh dạng static multi-page, tiếng Việt, có luồng tìm chuyến bay, chọn hạng vé, tour, giỏ hàng, đăng ký và email xác nhận. Đây là bản demo độc lập, không phải hệ thống đặt vé chính thức; không được tuyên bố giữ chỗ, xuất vé hay thanh toán thật.

## 2. Đọc đặc tả trước khi viết code
Đọc toàn bộ các tài liệu sau (không chỉ đọc tên file):
- `docs/01_PRD.md` — phạm vi và quy tắc nghiệp vụ.
- `docs/02_UI_UX.md` — giao diện, responsive, design tokens.
- `docs/03_PAGES.md` — cấu trúc, trạng thái và hành vi từng trang.
- `docs/04_ARCHITECTURE.md` — cấu trúc thư mục, URL, module, luồng dữ liệu.
- `docs/05_SQLITE.md` — schema, persistence và dữ liệu mẫu.
- `docs/06_EMAIL_CHECKOUT.md` — đăng ký và tích hợp email an toàn.
- `docs/07_TESTING.md` — tiêu chí nghiệm thu và kiểm thử.
- `docs/08_IMPLEMENTATION_PLAN.md` — trình tự xây dựng.
`README.md` chứa cách khởi động dự án và prompt. Nếu mâu thuẫn, ưu tiên yêu cầu trực tiếp mới nhất của người dùng, sau đó AGENTS.md, rồi tài liệu chuyên trách tương ứng. Nếu cần quyết định bổ sung, chọn phương án tối giản nhất và ghi vào báo cáo.

## 3. Ràng buộc không được thay đổi
- HTML5, CSS3, JavaScript ES modules thuần. Không React, Vue, Angular, Tailwind, Bootstrap, TypeScript, backend, API server, serverless function hay database server.
- SQLite thật chạy trong browser bằng sql.js (WebAssembly); IndexedDB chỉ lưu bytes SQLite để duy trì dữ liệu qua các trang và reload. Không thay SQLite bằng JSON/localStorage.
- Cho phép đúng các thư viện kỹ thuật cần thiết: sql.js và EmailJS browser SDK; CAPTCHA của dịch vụ email nếu bật. Không thêm thư viện UI. Static HTTP server chỉ phục vụ file, không phải backend nghiệp vụ.
- Nền trắng, tông sáng, màu chủ đạo `#ee1d23`. Desktop/mobile đều dùng được. Không tự đổi sang dark theme.
- Có đúng sáu trang chính: `index.html`, `flights.html`, `flight-detail.html`, `tours.html`, `tour-detail.html`, `cart.html`.
- Dữ liệu chuyến bay/tour là giả lập, ghi rõ trên mọi trang liên quan. Không scrape giá, lịch bay hoặc dùng API thực không được yêu cầu. Không giả logo chính thức; dùng tài sản hợp lệ hoặc wordmark trung tính và ghi nhận nguồn.
- Email gửi qua dịch vụ bên ngoài EmailJS, chỉ khi chủ tài khoản đã kết nối Gmail và cấu hình. Không lưu mật khẩu, SMTP secret, OAuth token, private key trong frontend. Không gửi mail thật khi test tự động hoặc khi chưa được người dùng cho phép.
- Không có ảnh tham chiếu hạng vé được đính kèm; thiết kế bảng hai hạng theo tài liệu UI, không khẳng định giống hình.
- Không thu thập số CCCD/hộ chiếu, thông tin thẻ, mật khẩu. Không lưu PII vào SQLite mặc định; dữ liệu liên hệ chỉ dùng để xử lý đăng ký/email trong phiên trang.

## 4. Quy tắc thực thi
1. Kiểm tra thư mục hiện có; bảo toàn các file người dùng đã tạo. Lập checklist theo `08_IMPLEMENTATION_PLAN.md` rồi triển khai, không dừng ở việc lập kế hoạch.
2. Viết code thực, kết nối UI với dữ liệu SQLite; mọi nút/điều hướng/filter phải hoạt động. Không dùng placeholder function hoặc alert thay luồng chính.
3. Dùng DOM APIs an toàn (`textContent`), SQL parameters; không ghép dữ liệu nhập vào SQL/HTML. Whitelist sort và query enum.
4. Tạo schema/seed có thể chạy lặp không sinh trùng. Chờ ghi IndexedDB thành công trước điều hướng sau thao tác giỏ hàng.
5. Kiểm thử bằng browser trên localhost; báo lỗi thật, không tự khai pass nếu không chạy được. Kiểm thử email bằng mock, không gửi tới khách hàng thật.
6. Cuối cùng cập nhật README với lệnh chạy, vị trí cấu hình email, báo cáo test thực tế, hạn chế và các quyết định phát sinh. Không tự deploy công khai hoặc kết nối tài khoản bên ngoài khi chưa được phép.

## 5. Definition of done
Hoàn thành sáu trang, 8 tour nổi bật, bộ lọc liên hợp, lựa chọn một chiều/khứ hồi/nhiều thành phố, chọn hạng vé, giỏ hàng lưu qua reload, đăng ký có validation, mã đăng ký và email adapter có trạng thái rõ. Không lỗi console trong happy path; các tình huống lỗi có thông báo; đạt các tiêu chí trong `07_TESTING.md` hoặc báo minh bạch các mục chưa đạt.
