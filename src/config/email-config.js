/**
 * Cấu hình EmailJS cho trang xác nhận đăng ký demo.
 *
 * Mặc định `mode` là 'mock' để không gửi email thật khi test hoặc chạy demo.
 * Khi chủ tài khoản muốn bật gửi email thật qua Gmail:
 * 1. Đăng nhập EmailJS (https://www.emailjs.com/) và kết nối dịch vụ Gmail (ví dụ nvhai061993@gmail.com).
 * 2. Tạo Email Template nhận các biến: reg_code, customer_name, customer_email, customer_phone,
 *    customer_note, items_summary, total_passengers, total_amount, created_at.
 * 3. Điền serviceId, templateId, publicKey (CHỈ dùng Public Key phía frontend, tuyệt đối không lưu mật khẩu hay private key).
 * 4. Đổi `mode` thành 'live'.
 */
export const EMAIL_CONFIG = {
  mode: 'mock', // 'mock' | 'live'
  senderHint: 'nvhai061993@gmail.com',
  serviceId: '',
  templateId: '',
  publicKey: '',
  sdkUrl: 'https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js',
};
