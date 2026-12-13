/**
 * EmailJS Adapter: mặc định chạy ở chế độ mock an toàn.
 * Khi mode === 'live' và đã điền đủ serviceId/templateId/publicKey, nạp EmailJS SDK và gửi email.
 * Lỗi gửi email KHÔNG làm hủy đơn đã lưu trong SQLite.
 */

import { EMAIL_CONFIG } from '../config/email-config.js';
import { formatVND } from '../ui/dom.js';

function loadEmailJsSdk(url) {
  if (window.emailjs && typeof window.emailjs.send === 'function') {
    return Promise.resolve(window.emailjs);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-emailjs="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.emailjs));
      existing.addEventListener('error', () => reject(new Error('Không thể tải EmailJS SDK.')));
      return;
    }
    const s = document.createElement('script');
    s.src = url;
    s.dataset.emailjs = 'true';
    s.onload = () => {
      if (window.emailjs && typeof window.emailjs.send === 'function') {
        resolve(window.emailjs);
      } else {
        reject(new Error('EmailJS SDK không hợp lệ.'));
      }
    };
    s.onerror = () => reject(new Error('Không thể tải EmailJS SDK từ CDN.'));
    document.head.appendChild(s);
  });
}

export function isEmailLiveConfigured(config = EMAIL_CONFIG) {
  return (
    config.mode === 'live' &&
    Boolean(config.serviceId && config.serviceId.trim()) &&
    Boolean(config.templateId && config.templateId.trim()) &&
    Boolean(config.publicKey && config.publicKey.trim())
  );
}

/**
 * Sends or simulates registration confirmation email.
 * Never throws; always returns { mode, status, message }.
 */
export async function sendRegistrationEmail(payload, config = EMAIL_CONFIG) {
  const { regCode, contact, items, totalPassengers, totalAmount, createdAt } = payload;

  if (config.mode !== 'live') {
    return {
      mode: 'mock',
      status: 'mock_sent',
      message:
        `Chế độ mô phỏng (Mock): Chưa gửi email thật tới ${contact.email}. ` +
        `Để gửi email thật, hãy cấu hình EmailJS & Gmail (${config.senderHint}) trong src/config/email-config.js và chuyển mode sang 'live'.`,
    };
  }

  if (!isEmailLiveConfigured(config)) {
    return {
      mode: 'live',
      status: 'unconfigured',
      message:
        'Chế độ Live đang bật nhưng thiếu serviceId, templateId hoặc publicKey trong src/config/email-config.js. Đơn demo vẫn được lưu.',
    };
  }

  try {
    const emailjs = await loadEmailJsSdk(config.sdkUrl);
    const itemsSummary = items
      .map((it) => `- ${it.title} (${it.subtitle}) x${it.passengers} khách: ${formatVND(it.lineTotal)}`)
      .join('\n');

    await emailjs.send(
      config.serviceId.trim(),
      config.templateId.trim(),
      {
        reg_code: regCode,
        customer_name: contact.fullName,
        customer_email: contact.email,
        customer_phone: contact.phone,
        customer_note: contact.note || '(Không có ghi chú)',
        items_summary: itemsSummary,
        total_passengers: String(totalPassengers),
        total_amount: formatVND(totalAmount),
        created_at: createdAt,
        sender_hint: config.senderHint,
      },
      { publicKey: config.publicKey.trim() }
    );

    return {
      mode: 'live',
      status: 'sent',
      message: `EmailJS đã tiếp nhận yêu cầu gửi xác nhận tới ${contact.email}.`,
    };
  } catch (err) {
    return {
      mode: 'live',
      status: 'failed',
      message: `Không thể gửi email qua EmailJS (${err?.message || 'lỗi kết nối'}). Đăng ký demo vẫn đã được lưu thành công.`,
    };
  }
}
