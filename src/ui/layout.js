/**
 * Shared Header, Navigation, Cart Badge Sync, Demo Banner, Footer & Accessible Modal.
 */

import { el, clearNode } from './dom.js';
import { getCartCount } from '../services/cart-service.js';

export function initSharedLayout(activePage) {
  renderDemoTopbar();
  renderHeader(activePage);
  renderFooter();
  refreshCartBadge();
}

function renderDemoTopbar() {
  const host = document.getElementById('demo-topbar');
  if (!host) return;
  clearNode(host);
  host.appendChild(
    el('div', { className: 'demo-topbar' }, [
      el('strong', { textContent: 'Bản Demo Độc Lập: ' }),
      'Dữ liệu chuyến bay, giá vé và tour du lịch là dữ liệu giả lập phục vụ trải nghiệm. Không phải hệ thống đặt vé, giữ chỗ hay thanh toán thật.',
    ])
  );
}

function renderHeader(activePage) {
  const host = document.getElementById('site-header');
  if (!host) return;
  clearNode(host);

  const navItems = [
    { id: 'home', label: 'Trang chủ', href: 'index.html' },
    { id: 'flights', label: 'Chuyến bay', href: 'flights.html' },
    { id: 'tours', label: 'Tour du lịch', href: 'tours.html' },
  ];

  const nav = el('nav', { className: 'main-nav', id: 'main-nav', 'aria-label': 'Điều hướng chính' },
    navItems.map((item) =>
      el('a', {
        href: item.href,
        className: `nav-link${activePage === item.id ? ' is-active' : ''}`,
        textContent: item.label,
        'aria-current': activePage === item.id ? 'page' : null,
      })
    )
  );

  const menuBtn = el('button', {
    type: 'button',
    className: 'mobile-menu-btn',
    'aria-expanded': 'false',
    'aria-controls': 'main-nav',
    'aria-label': 'Mở menu điều hướng',
    textContent: '☰',
    onClick: () => {
      const isOpen = nav.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', String(isOpen));
    },
  });

  const cartBadge = el('span', { className: 'cart-badge', id: 'header-cart-badge', textContent: '0' });
  const cartLink = el(
    'a',
    {
      href: 'cart.html',
      className: `cart-link${activePage === 'cart' ? ' is-active' : ''}`,
      'aria-label': 'Giỏ hàng và đăng ký demo',
    },
    [el('span', { textContent: 'Giỏ hàng' }), cartBadge]
  );

  const brand = el('a', { href: 'index.html', className: 'brand-link' }, [
    el('img', {
      src: 'images/images/vietjet-logo.jpg',
      alt: 'Vietjet Travel Demo',
      className: 'brand-logo',
    }),
    el('span', { textContent: 'Vietjet Travel' }),
    el('span', { className: 'brand-tag', textContent: 'DEMO' }),
  ]);

  const inner = el('div', { className: 'container header-inner' }, [
    brand,
    nav,
    el('div', { className: 'header-actions' }, [cartLink, menuBtn]),
  ]);

  host.appendChild(inner);
}

function renderFooter() {
  const host = document.getElementById('site-footer');
  if (!host) return;
  clearNode(host);

  const grid = el('div', { className: 'footer-grid' }, [
    el('div', {}, [
      el('p', { className: 'footer-title', textContent: 'Vietjet Travel — Website Du Lịch Demo' }),
      el('p', {
        textContent:
          'Ứng dụng web tĩnh chạy hoàn toàn trên trình duyệt bằng HTML5, CSS3, ES Modules và SQLite (sql.js WASM + IndexedDB). Mọi giá vé, lịch bay và thông tin tour đều là dữ liệu mẫu.',
      }),
    ]),
    el('div', {}, [
      el('p', { className: 'footer-title', textContent: 'Khám phá' }),
      el('ul', { className: 'footer-links' }, [
        el('li', {}, el('a', { href: 'index.html', textContent: 'Trang chủ' })),
        el('li', {}, el('a', { href: 'flights.html', textContent: 'Tìm chuyến bay' })),
        el('li', {}, el('a', { href: 'tours.html', textContent: 'Tour du lịch nổi bật' })),
        el('li', {}, el('a', { href: 'cart.html', textContent: 'Giỏ hàng & Đăng ký demo' })),
      ]),
    ]),
    el('div', {}, [
      el('p', { className: 'footer-title', textContent: 'Lưu ý quy chuẩn' }),
      el('ul', { className: 'footer-links' }, [
        el('li', { textContent: 'Không thanh toán trực tuyến' }),
        el('li', { textContent: 'Không lưu thông tin cá nhân vào SQLite' }),
        el('li', { textContent: 'EmailJS mặc định chế độ mô phỏng' }),
      ]),
    ]),
  ]);

  const bottom = el('div', { className: 'footer-bottom' }, [
    el('span', { textContent: '© 2026 Vietjet Travel Demo — Không phải website chính thức của hãng hàng không.' }),
    el('span', { textContent: 'Tài sản hình ảnh minh họa nội bộ & SVG tùy chỉnh.' }),
  ]);

  host.appendChild(el('div', { className: 'container' }, [grid, bottom]));
}

export async function refreshCartBadge() {
  const badge = document.getElementById('header-cart-badge');
  if (!badge) return;
  try {
    const count = await getCartCount();
    badge.textContent = String(count);
  } catch {
    badge.textContent = '0';
  }
}

/**
 * Shows an accessible in-page modal dialog (replaces alert/confirm).
 */
export function showModal({ title, bodyNodes, confirmText = 'Đóng', cancelText = null, onConfirm = null }) {
  let backdrop = document.getElementById('app-modal-backdrop');
  if (backdrop) backdrop.remove();

  const close = () => {
    backdrop.remove();
    document.removeEventListener('keydown', onKeyDown);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKeyDown);

  const actions = [];
  if (cancelText) {
    actions.push(
      el('button', {
        type: 'button',
        className: 'btn btn-secondary',
        textContent: cancelText,
        onClick: close,
      })
    );
  }
  const primaryBtn = el('button', {
    type: 'button',
    className: 'btn btn-primary',
    textContent: confirmText,
    onClick: async () => {
      if (onConfirm) {
        await onConfirm();
      }
      close();
    },
  });
  actions.push(primaryBtn);

  const dialog = el(
    'div',
    {
      className: 'modal-dialog',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'app-modal-title',
    },
    [
      el('div', { className: 'modal-header' }, [
        el('h2', { id: 'app-modal-title', className: 'modal-title', textContent: title }),
        el('button', {
          type: 'button',
          className: 'btn btn-ghost btn-sm',
          'aria-label': 'Đóng hộp thoại',
          textContent: '✕',
          onClick: close,
        }),
      ]),
      el('div', {}, Array.isArray(bodyNodes) ? bodyNodes : [bodyNodes]),
      el('div', { className: 'modal-actions' }, actions),
    ]
  );

  backdrop = el('div', { id: 'app-modal-backdrop', className: 'modal-backdrop' }, [dialog]);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  document.body.appendChild(backdrop);
  primaryBtn.focus();
}
