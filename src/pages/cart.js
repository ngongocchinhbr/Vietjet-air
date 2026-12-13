/**
 * Cart, Contact Registration & Confirmation Page (cart.html) controller.
 */

import { initSharedLayout, refreshCartBadge, showModal } from '../ui/layout.js';
import { el, clearNode, formatVND, renderStateBox } from '../ui/dom.js';
import {
  getCartItems,
  updateCartItemPassengers,
  removeCartItem,
  clearCart,
  submitRegistration,
  getLatestRegistration,
} from '../services/cart-service.js';
import { formatDateVN } from '../services/date-utils.js';

let cartItems = [];
let latestConfirmation = null; // In-memory result for current session right after submit
let isSubmitting = false;

async function init() {
  initSharedLayout('cart');
  const root = document.getElementById('cart-root');
  clearNode(root);
  root.appendChild(renderStateBox({ type: 'loading', title: 'Đang tải giỏ hàng...', message: 'Đang đọc dữ liệu từ SQLite.' }));

  try {
    await reloadAndRender(root);
  } catch (err) {
    clearNode(root);
    root.appendChild(
      renderStateBox({
        type: 'error',
        title: 'Lỗi tải giỏ hàng',
        message: err?.message || 'Không thể kết nối SQLite.',
        actionLabel: 'Thử lại',
        onAction: () => window.location.reload(),
      })
    );
  }
}

async function reloadAndRender(root) {
  cartItems = await getCartItems();
  const savedLatestReg = await getLatestRegistration();
  await refreshCartBadge();
  clearNode(root);

  if (latestConfirmation) {
    renderConfirmationPanel(root, latestConfirmation, true);
    return;
  }

  if (!cartItems.length) {
    if (savedLatestReg) {
      renderPreviousRegistrationNotice(root, savedLatestReg);
    }
    root.appendChild(
      el('div', { style: 'margin: 24px 0;' }, [
        renderStateBox({
          type: 'empty',
          title: 'Giỏ hàng của bạn đang trống',
          message: 'Hãy chọn chuyến bay hoặc tour du lịch để trải nghiệm quy trình đăng ký demo.',
        }),
        el('div', { style: 'display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 16px;' }, [
          el('a', { href: 'flights.html', className: 'btn btn-primary', textContent: 'Tìm chuyến bay' }),
          el('a', { href: 'tours.html', className: 'btn btn-outline-primary', textContent: 'Khám phá Tour du lịch' }),
        ]),
      ])
    );
    return;
  }

  const hasExpired = cartItems.some((it) => it.isExpired);
  const totalPassengers = cartItems.reduce((s, it) => s + Number(it.passengers), 0);
  const totalAmount = cartItems.reduce((s, it) => s + Number(it.lineTotal), 0);

  const leftCol = el('div');
  const rightCol = el('div');

  // Top action bar
  leftCol.appendChild(
    el('div', { style: 'display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px;' }, [
      el('h2', { style: 'margin: 0; font-size: 1.25rem;', textContent: `Sản phẩm đã chọn (${cartItems.length} mục)` }),
      el('div', { style: 'display: flex; gap: 8px;' }, [
        el('a', { href: 'flights.html', className: 'btn btn-secondary btn-sm', textContent: '+ Thêm chuyến bay' }),
        el('button', {
          type: 'button',
          className: 'btn btn-ghost btn-sm',
          style: 'color: var(--color-error);',
          textContent: 'Xóa tất cả',
          onClick: () => {
            showModal({
              title: 'Xác nhận xóa toàn bộ giỏ hàng',
              bodyNodes: el('p', { textContent: 'Bạn có chắc chắn muốn xóa toàn bộ chuyến bay và tour đang có trong giỏ hàng không?' }),
              confirmText: 'Xóa tất cả',
              cancelText: 'Giữ lại',
              onConfirm: async () => {
                await clearCart();
                await reloadAndRender(root);
              },
            });
          },
        }),
      ]),
    ])
  );

  if (hasExpired) {
    leftCol.appendChild(
      el('div', { className: 'alert alert-error', style: 'margin-bottom: 16px;', role: 'alert' }, [
        el('strong', { textContent: 'Có mục đã hết hạn khởi hành: ' }),
        'Vui lòng xóa các mục được đánh dấu hết hạn hoặc chọn lại lịch mới trước khi đăng ký.',
      ])
    );
  }

  // Cart item cards
  for (const item of cartItems) {
    const typeBadge = item.item_type === 'flight'
      ? el('span', { className: 'badge badge-primary', textContent: 'Chuyến bay' })
      : el('span', { className: 'badge badge-info', textContent: 'Tour du lịch' });

    const expiredBadge = item.isExpired
      ? el('span', { className: 'badge badge-error', textContent: 'Đã hết hạn khởi hành' })
      : null;

    const stepper = el('div', { className: 'pax-stepper' }, [
      el('button', {
        type: 'button',
        'aria-label': `Giảm số khách cho ${item.title}`,
        textContent: '−',
        disabled: Number(item.passengers) <= 1,
        onClick: async () => {
          await updateCartItemPassengers(item.id, Number(item.passengers) - 1);
          await reloadAndRender(root);
        },
      }),
      el('span', { textContent: `${item.passengers} khách` }),
      el('button', {
        type: 'button',
        'aria-label': `Tăng số khách cho ${item.title}`,
        textContent: '+',
        disabled: Number(item.passengers) >= 9,
        onClick: async () => {
          await updateCartItemPassengers(item.id, Number(item.passengers) + 1);
          await reloadAndRender(root);
        },
      }),
    ]);

    leftCol.appendChild(
      el('article', { className: `card cart-item-card${item.isExpired ? ' is-expired' : ''}` }, [
        el('div', { className: 'cart-item-top' }, [
          el('div', {}, [
            el('div', { style: 'display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px;' }, [typeBadge, expiredBadge]),
            el('h3', { style: 'margin: 0 0 4px; font-size: 1.05rem;', textContent: item.title }),
            el('p', { style: 'margin: 0; font-size: 0.875rem; color: var(--color-text-secondary);', textContent: item.subtitle }),
          ]),
          el('button', {
            type: 'button',
            className: 'btn btn-ghost btn-sm',
            style: 'color: var(--color-error);',
            'aria-label': `Xóa ${item.title}`,
            textContent: 'Xóa',
            onClick: async () => {
              await removeCartItem(item.id);
              await reloadAndRender(root);
            },
          }),
        ]),
        el('div', { className: 'cart-item-bottom' }, [
          el('div', { style: 'display: flex; align-items: center; gap: 12px;' }, [
            el('span', { style: 'font-size: 0.875rem; color: var(--color-text-secondary);', textContent: `Đơn giá: ${formatVND(item.unit_price)}` }),
            stepper,
          ]),
          el('div', { style: 'text-align: right;' }, [
            el('span', { className: 'price-label', textContent: 'Thành tiền' }),
            el('span', { className: 'price-value', textContent: formatVND(item.lineTotal) }),
          ]),
        ]),
      ])
    );
  }

  // Right Column: Summary + Registration Form
  const summaryCard = el('section', { className: 'card detail-section' }, [
    el('h2', { textContent: 'Tổng kết giỏ hàng' }),
    el('div', { className: 'summary-row' }, [
      el('span', { textContent: 'Tổng số lượt khách' }),
      el('strong', { textContent: `${totalPassengers} khách` }),
    ]),
    el('div', { className: 'summary-row summary-total' }, [
      el('span', { textContent: 'Tổng tiền tạm tính' }),
      el('span', { className: 'price-value', textContent: formatVND(totalAmount) }),
    ]),
  ]);
  rightCol.appendChild(summaryCard);

  rightCol.appendChild(buildRegistrationFormCard(root, hasExpired));

  root.appendChild(el('div', { className: 'cart-layout' }, [leftCol, rightCol]));
}

function buildRegistrationFormCard(root, hasExpired) {
  const card = el('section', { className: 'card detail-section' });
  card.appendChild(el('h2', { textContent: 'Thông tin liên hệ đăng ký demo' }));
  card.appendChild(
    el('p', {
      className: 'section-desc',
      style: 'margin-bottom: 14px;',
      textContent: 'Không yêu cầu CCCD/hộ chiếu, số thẻ hay mật khẩu. Thông tin liên hệ không lưu vào SQLite mặc định.',
    })
  );

  const form = el('form', { id: 'cart-register-form', novalidate: true });

  const nameInput = el('input', { type: 'text', id: 'reg-name', className: 'input', placeholder: 'Ví dụ: Nguyễn Văn An', required: true, maxlength: 100 });
  const nameErr = el('span', { className: 'field-error', id: 'err-reg-name' });

  const emailInput = el('input', { type: 'email', id: 'reg-email', className: 'input', placeholder: 'ten@example.com', required: true, maxlength: 120 });
  const emailErr = el('span', { className: 'field-error', id: 'err-reg-email' });

  const phoneInput = el('input', { type: 'tel', id: 'reg-phone', className: 'input', placeholder: '0901234567', required: true, maxlength: 20 });
  const phoneErr = el('span', { className: 'field-error', id: 'err-reg-phone' });

  const noteCounter = el('span', { style: 'font-size: 0.75rem; color: var(--color-text-muted);', textContent: '0 / 500 ký tự' });
  const noteInput = el('textarea', { id: 'reg-note', className: 'textarea', rows: 3, maxlength: 500, placeholder: 'Yêu cầu hỗ trợ thêm (tùy chọn, tối đa 500 ký tự)' });
  noteInput.addEventListener('input', () => {
    noteCounter.textContent = `${noteInput.value.length} / 500 ký tự`;
  });

  const consentCb = el('input', { type: 'checkbox', id: 'reg-consent', required: true });
  const consentErr = el('span', { className: 'field-error', id: 'err-reg-consent' });

  const policyLink = el('button', {
    type: 'button',
    className: 'btn btn-ghost btn-sm',
    style: 'padding: 0 4px; text-decoration: underline; color: var(--color-primary);',
    textContent: 'Xem chính sách xử lý thông tin demo',
    onClick: () => {
      showModal({
        title: 'Chính sách xử lý thông tin liên hệ (Demo)',
        bodyNodes: [
          el('p', { textContent: '1. Website này là bản demo kỹ thuật, không thực hiện đặt giữ chỗ vé máy bay/tour hay thanh toán thật.' }),
          el('p', { textContent: '2. Thông tin liên hệ (Họ tên, Email, Số điện thoại, Ghi chú) chỉ được dùng trong phiên trang hiện tại để hiển thị xác nhận hoặc truyền cho EmailJS khi chủ sở hữu đã bật chế độ gửi mail.' }),
          el('p', { textContent: '3. Cơ sở dữ liệu SQLite trong trình duyệt chỉ lưu mã đăng ký và tóm tắt sản phẩm (không lưu PII). Sau khi tải lại trang, thông tin liên hệ không được giữ lại.' }),
        ],
      });
    },
  });

  const formAlert = el('div', { className: 'alert alert-error', style: 'margin-top: 12px;', hidden: true, role: 'alert' });
  const submitBtn = el('button', {
    type: 'submit',
    id: 'reg-submit-btn',
    className: 'btn btn-primary btn-lg',
    style: 'width: 100%; margin-top: 14px;',
    textContent: 'Đăng ký',
    disabled: hasExpired,
  });

  form.appendChild(
    el('div', { style: 'display: flex; flex-direction: column; gap: 12px;' }, [
      el('div', { className: 'field' }, [el('label', { className: 'field-label', for: 'reg-name', textContent: 'Họ và tên *' }), nameInput, nameErr]),
      el('div', { className: 'field' }, [el('label', { className: 'field-label', for: 'reg-email', textContent: 'Email *' }), emailInput, emailErr]),
      el('div', { className: 'field' }, [el('label', { className: 'field-label', for: 'reg-phone', textContent: 'Số điện thoại *' }), phoneInput, phoneErr]),
      el('div', { className: 'field' }, [
        el('div', { style: 'display: flex; justify-content: space-between; align-items: center;' }, [
          el('label', { className: 'field-label', for: 'reg-note', textContent: 'Ghi chú (tùy chọn)' }),
          noteCounter,
        ]),
        noteInput,
      ]),
      el('div', {}, [
        el('label', { className: 'check-item', style: 'align-items: flex-start;' }, [
          consentCb,
          el('span', { textContent: 'Tôi hiểu đây là đăng ký demo và đồng ý xử lý thông tin liên hệ để xác nhận.' }),
        ]),
        policyLink,
        consentErr,
      ]),
      formAlert,
      submitBtn,
    ])
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting || hasExpired) return;

    [nameInput, emailInput, phoneInput].forEach((i) => i.classList.remove('is-invalid'));
    [nameErr, emailErr, phoneErr, consentErr].forEach((s) => { s.textContent = ''; });
    formAlert.hidden = true;

    const fullName = nameInput.value.trim();
    const email = emailInput.value.trim();
    const phone = phoneInput.value.trim();
    const note = noteInput.value.trim().slice(0, 500);

    let firstBad = null;
    if (fullName.length < 2) {
      nameInput.classList.add('is-invalid');
      nameErr.textContent = 'Vui lòng nhập họ tên hợp lệ (ít nhất 2 ký tự).';
      firstBad = firstBad || nameInput;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      emailInput.classList.add('is-invalid');
      emailErr.textContent = 'Vui lòng nhập địa chỉ email hợp lệ.';
      firstBad = firstBad || emailInput;
    }
    const digitsOnly = phone.replace(/[\s\-().+]/g, '');
    if (!/^\d{9,15}$/.test(digitsOnly)) {
      phoneInput.classList.add('is-invalid');
      phoneErr.textContent = 'Số điện thoại cần có 9–15 chữ số.';
      firstBad = firstBad || phoneInput;
    }
    if (!consentCb.checked) {
      consentErr.textContent = 'Vui lòng đồng ý điều khoản đăng ký demo.';
      firstBad = firstBad || consentCb;
    }

    if (firstBad) {
      firstBad.focus();
      return;
    }

    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Đang xử lý đăng ký...';

    try {
      const result = await submitRegistration({ fullName, email, phone, note });
      latestConfirmation = result;
      await reloadAndRender(root);
    } catch (err) {
      formAlert.textContent = err?.message || 'Đăng ký không thành công. Giỏ hàng vẫn được giữ nguyên.';
      formAlert.hidden = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Đăng ký';
    } finally {
      isSubmitting = false;
    }
  });

  card.appendChild(form);
  return card;
}

function renderConfirmationPanel(root, reg, isFreshSession) {
  const emailBadgeClass = reg.emailResult.status === 'sent'
    ? 'badge-success'
    : reg.emailResult.status === 'failed'
      ? 'badge-error'
      : 'badge-warning';

  const emailBadgeText = reg.emailResult.status === 'sent'
    ? 'Email đã tiếp nhận gửi'
    : reg.emailResult.status === 'mock_sent'
      ? 'Chế độ Mock (Chưa gửi thật)'
      : reg.emailResult.status === 'unconfigured'
        ? 'Chưa cấu hình khóa EmailJS'
        : 'Gửi email thất bại (Đơn vẫn đã lưu)';

  const panel = el('section', { className: 'card confirmation-panel', style: 'margin: 24px 0;' }, [
    el('div', { style: 'display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px;' }, [
      el('span', { className: 'badge badge-success', textContent: 'Tiếp nhận đăng ký demo thành công' }),
      el('span', { className: `badge ${emailBadgeClass}`, textContent: emailBadgeText }),
    ]),
    el('h2', { style: 'margin: 0 0 8px;', textContent: `Mã đăng ký: ${reg.regCode}` }),
    el('p', {
      style: 'margin: 0 0 14px; color: var(--color-text-secondary);',
      textContent: 'Đây là xác nhận tiếp nhận đăng ký trải nghiệm demo, không phải vé máy bay, hợp đồng lữ hành hay giao dịch thanh toán chính thức.',
    }),
    el('div', { className: 'alert alert-info', style: 'margin-bottom: 16px;', textContent: reg.emailResult.message }),
    el('h3', { style: 'margin: 0 0 10px; font-size: 1rem;', textContent: 'Tóm tắt sản phẩm đã đăng ký' }),
    el('div', { style: 'display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px;' },
      reg.items.map((it) =>
        el('div', { className: 'segment-card', style: 'margin: 0; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap;' }, [
          el('div', {}, [
            el('strong', { textContent: it.title }),
            el('div', { style: 'font-size: 0.8125rem; color: var(--color-text-secondary);', textContent: `${it.subtitle} • ${it.passengers} khách` }),
          ]),
          el('strong', { style: 'color: var(--color-primary);', textContent: formatVND(it.lineTotal) }),
        ])
      )
    ),
    el('div', { className: 'summary-row summary-total' }, [
      el('span', { textContent: `Tổng cộng (${reg.totalPassengers} khách)` }),
      el('span', { className: 'price-value', textContent: formatVND(reg.totalAmount) }),
    ]),
    el('div', { style: 'display: flex; flex-wrap: wrap; gap: 12px; margin-top: 20px;' }, [
      el('a', { href: 'index.html', className: 'btn btn-primary', textContent: 'Về trang chủ' }),
      el('a', { href: 'flights.html', className: 'btn btn-secondary', textContent: 'Tiếp tục tìm chuyến bay' }),
      el('a', { href: 'tours.html', className: 'btn btn-secondary', textContent: 'Xem thêm tour' }),
    ]),
  ]);

  root.appendChild(panel);
}

function renderPreviousRegistrationNotice(root, reg) {
  const createdDate = reg.created_at ? formatDateVN(reg.created_at.slice(0, 10)) : '';
  root.appendChild(
    el('section', { className: 'card detail-section', style: 'margin-top: 20px;' }, [
      el('div', { style: 'display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px;' }, [
        el('strong', { textContent: `Xác nhận đăng ký gần nhất: ${reg.reg_code}` }),
        el('span', { className: 'badge badge-neutral', textContent: `Ngày tạo: ${createdDate}` }),
      ]),
      el('p', {
        className: 'section-desc',
        style: 'margin-bottom: 8px;',
        textContent: `Tổng: ${reg.total_passengers} khách • ${formatVND(reg.total_amount)} • Trạng thái email: ${reg.email_message}`,
      }),
      el('p', {
        style: 'margin: 0; font-size: 0.75rem; color: var(--color-text-muted);',
        textContent: 'Thông tin liên hệ cá nhân không được lưu lại sau khi tải lại trang và hệ thống không tự gửi lại email.',
      }),
    ])
  );
}

init();
