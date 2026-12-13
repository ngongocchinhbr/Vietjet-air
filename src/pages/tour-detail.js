/**
 * Tour Detail & Departure Selection Page (tour-detail.html) controller.
 */

import { initSharedLayout, refreshCartBadge } from '../ui/layout.js';
import { el, clearNode, formatVND, renderStateBox } from '../ui/dom.js';
import { createAirlineBadge } from '../ui/airline-badge.js';
import { getTourDetail } from '../services/tour-service.js';
import { addTourToCart } from '../services/cart-service.js';
import { formatDateVN, formatDuration } from '../services/date-utils.js';

let tourData = null;
let departuresList = [];
let selectedDeparture = null;
let passengers = 1;

async function init() {
  initSharedLayout('tours');
  const root = document.getElementById('tour-detail-root');
  clearNode(root);
  root.appendChild(renderStateBox({ type: 'loading', title: 'Đang tải thông tin tour...', message: 'Đang kiểm tra lịch khởi hành trong SQLite.' }));

  const params = new URLSearchParams(window.location.search);
  const tourId = params.get('id');
  const departureId = params.get('departure');

  try {
    const res = await getTourDetail(tourId, departureId);
    if (!res.ok) {
      clearNode(root);
      root.appendChild(
        renderStateBox({
          type: 'error',
          title: 'Không thể hiển thị lịch tour yêu cầu',
          message: res.error,
          actionLabel: 'Xem danh sách tour khác',
          href: 'tours.html',
        })
      );
      return;
    }

    tourData = res.tour;
    departuresList = res.departures;
    selectedDeparture = res.selectedDeparture;
    renderPage(root);
  } catch (err) {
    clearNode(root);
    root.appendChild(
      renderStateBox({
        type: 'error',
        title: 'Lỗi tải chi tiết tour',
        message: err?.message || 'Đã xảy ra lỗi không xác định.',
        actionLabel: 'Quay lại danh sách tour',
        href: 'tours.html',
      })
    );
  }
}

function renderPage(root) {
  clearNode(root);
  const t = tourData;

  const headerBar = el('div', { style: 'display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin: 16px 0 8px;' }, [
    el('div', {}, [
      el('h1', { className: 'page-title', style: 'margin: 0;', textContent: t.title }),
      el('div', { className: 'tour-meta', style: 'margin-top: 6px;' }, [
        el('span', { className: 'badge badge-neutral', textContent: `Đơn vị tổ chức: ${t.tour_operator}` }),
        el('span', { className: 'badge badge-info', textContent: `${t.duration_days} ngày ${t.duration_nights} đêm` }),
      ]),
    ]),
    el('a', { href: 'tours.html', className: 'btn btn-secondary', textContent: '← Quay lại danh sách tour' }),
  ]);
  root.appendChild(headerBar);

  const leftCol = el('div');
  const rightCol = el('aside', { className: 'card booking-sidebar' });

  // Hero Image + Summary
  leftCol.appendChild(
    el('section', { className: 'card detail-section' }, [
      el('img', {
        src: t.image_url,
        alt: t.title,
        className: 'tour-hero-img',
        width: 600,
        height: 400,
      }),
      el('p', { style: 'margin: 0; color: var(--color-text-secondary);', textContent: t.summary }),
    ])
  );

  // Flight & Departure Info
  const flightSection = el('section', { className: 'card detail-section' });
  const renderFlightInfo = () => {
    clearNode(flightSection);
    flightSection.appendChild(el('h2', { textContent: 'Thông tin chuyến bay theo lịch khởi hành' }));

    if (!selectedDeparture) {
      flightSection.appendChild(
        el('div', { className: 'alert alert-warning', textContent: 'Hiện tour này đã hết lịch khởi hành tương lai. Vui lòng xem các tour khác.' })
      );
      return;
    }

    const dep = selectedDeparture;
    const depSelect = el('select', { className: 'select', id: 'tour-departure-select', 'aria-label': 'Chọn ngày khởi hành' });
    for (const d of departuresList) {
      const opt = el('option', {
        value: d.id,
        textContent: `${formatDateVN(d.departure_date)} (${d.airline_name} - ${d.flight_number}) — ${formatVND(d.price_vnd)}`,
      });
      if (d.id === dep.id) opt.selected = true;
      depSelect.appendChild(opt);
    }
    depSelect.addEventListener('change', () => {
      const found = departuresList.find((x) => x.id === depSelect.value);
      if (found) {
        selectedDeparture = found;
        const url = new URL(window.location.href);
        url.searchParams.set('id', t.id);
        url.searchParams.set('departure', found.id);
        window.history.replaceState(null, '', `${url.pathname.split('/').pop()}?${url.searchParams.toString()}`);
        renderFlightInfo();
        renderSidebar();
      }
    });

    flightSection.appendChild(
      el('div', { className: 'field', style: 'margin-bottom: 16px;' }, [
        el('label', { className: 'field-label', for: 'tour-departure-select', textContent: 'Chọn lịch khởi hành' }),
        depSelect,
      ])
    );

    // Outbound flight card
    flightSection.appendChild(
      el('div', { className: 'segment-card' }, [
        el('div', { style: 'display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;' }, [
          createAirlineBadge(dep.airline_code, dep.airline_name, dep.airline_color),
          el('span', { className: 'badge badge-neutral', textContent: `Chiều đi • ${dep.flight_number} • ${dep.aircraft}` }),
        ]),
        el('div', { className: 'leg-timeline' }, [
          el('div', { className: 'leg-time-block' }, [
            el('div', { className: 'leg-time', textContent: dep.dep_local_time }),
            el('div', { className: 'leg-airport', textContent: `${dep.origin_code} (${dep.origin_city})` }),
            el('div', { style: 'font-size: 0.75rem; color: var(--color-text-muted);', textContent: formatDateVN(dep.dep_local_date) }),
          ]),
          el('div', { className: 'leg-duration-bar' }, [
            el('div', { textContent: formatDuration(dep.duration_min) }),
            el('div', { className: 'leg-line' }),
            el('div', { textContent: 'Bay minh họa' }),
          ]),
          el('div', { className: 'leg-time-block', style: 'text-align: right;' }, [
            el('div', { className: 'leg-time', textContent: dep.arr_local_time }),
            el('div', { className: 'leg-airport', textContent: `${dep.dest_code} (${dep.dest_city})` }),
            el('div', { style: 'font-size: 0.75rem; color: var(--color-text-muted);', textContent: formatDateVN(dep.arr_local_date) }),
          ]),
        ]),
      ])
    );

    // Return flight card OR explicit "Chưa bao gồm chuyến bay về"
    if (dep.return_flight_number) {
      flightSection.appendChild(
        el('div', { className: 'segment-card' }, [
          el('div', { style: 'display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;' }, [
            createAirlineBadge(dep.airline_code, dep.airline_name, dep.airline_color),
            el('span', { className: 'badge badge-neutral', textContent: `Chiều về • ${dep.return_flight_number} • ${dep.return_aircraft}` }),
          ]),
          el('div', { className: 'leg-timeline' }, [
            el('div', { className: 'leg-time-block' }, [
              el('div', { className: 'leg-time', textContent: dep.return_dep_local_time }),
              el('div', { className: 'leg-airport', textContent: `${dep.dest_code} (${dep.dest_city})` }),
              el('div', { style: 'font-size: 0.75rem; color: var(--color-text-muted);', textContent: formatDateVN(dep.return_dep_local_date) }),
            ]),
            el('div', { className: 'leg-duration-bar' }, [
              el('div', { textContent: formatDuration(dep.duration_min) }),
              el('div', { className: 'leg-line' }),
              el('div', { textContent: 'Bay minh họa' }),
            ]),
            el('div', { className: 'leg-time-block', style: 'text-align: right;' }, [
              el('div', { className: 'leg-time', textContent: dep.return_arr_local_time }),
              el('div', { className: 'leg-airport', textContent: `${dep.origin_code} (${dep.origin_city})` }),
              el('div', { style: 'font-size: 0.75rem; color: var(--color-text-muted);', textContent: formatDateVN(dep.return_arr_local_date) }),
            ]),
          ]),
        ])
      );
    } else {
      flightSection.appendChild(
        el('div', { className: 'alert alert-info', style: 'margin-top: 8px;' }, [
          el('strong', { textContent: 'Lưu ý hành trình: ' }),
          'Gói tour này chưa bao gồm chuyến bay về. Quý khách có thể tìm thêm vé chiều về tại trang Chuyến bay.',
        ])
      );
    }
  };

  renderFlightInfo();
  leftCol.appendChild(flightSection);

  // Daily Itinerary (Ngày 1 ... N)
  const itinSection = el('section', { className: 'card detail-section' });
  itinSection.appendChild(el('h2', { textContent: `Lịch trình chi tiết (${t.duration_days} ngày ${t.duration_nights} đêm)` }));
  for (const dayItem of t.itinerary) {
    itinSection.appendChild(
      el('div', { className: 'itinerary-day' }, [
        el('h3', { textContent: `Ngày ${dayItem.day}: ${dayItem.title}` }),
        el('p', { textContent: dayItem.desc }),
        dayItem.meals
          ? el('p', { style: 'margin-top: 6px; font-weight: 600; font-size: 0.8125rem; color: var(--color-text);', textContent: `Bữa ăn mẫu: ${dayItem.meals}` })
          : null,
      ])
    );
  }
  leftCol.appendChild(itinSection);

  // Included / Excluded & Demo Conditions
  const svcSection = el('section', { className: 'card detail-section' }, [
    el('h2', { textContent: 'Dịch vụ bao gồm & Điều kiện demo' }),
    el('div', { style: 'display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px;' }, [
      el('div', {}, [
        el('h3', { style: 'margin: 0 0 8px; font-size: 0.95rem; color: var(--color-success);', textContent: 'Bao gồm trong giá tour' }),
        el('ul', { className: 'fare-benefits', style: 'font-size: 0.875rem;' }, t.included.map((x) => el('li', { textContent: x }))),
      ]),
      el('div', {}, [
        el('h3', { style: 'margin: 0 0 8px; font-size: 0.95rem; color: var(--color-error);', textContent: 'Không bao gồm' }),
        el('ul', { className: 'fare-benefits', style: 'font-size: 0.875rem;' }, t.excluded.map((x) => el('li', { textContent: x }))),
      ]),
    ]),
    el('div', { className: 'alert alert-warning', style: 'margin-top: 14px;', textContent: 'Điều kiện demo: Giá tour là mức giá minh họa trên 1 khách, không phát sinh phí ẩn và không giữ chỗ thật trên hệ thống lữ hành.' }),
  ]);
  leftCol.appendChild(svcSection);

  // Sidebar Booking
  const renderSidebar = () => {
    clearNode(rightCol);
    const hasValidDep = Boolean(selectedDeparture);
    const unitPrice = hasValidDep ? Number(selectedDeparture.price_vnd) : 0;
    const total = unitPrice * passengers;
    const errBox = el('div', { className: 'alert alert-error', style: 'margin-top: 12px;', hidden: true });

    const stepper = el('div', { className: 'pax-stepper' }, [
      el('button', {
        type: 'button',
        'aria-label': 'Giảm số khách',
        textContent: '−',
        disabled: passengers <= 1 || !hasValidDep,
        onClick: () => {
          if (passengers > 1) {
            passengers -= 1;
            renderSidebar();
          }
        },
      }),
      el('span', { textContent: String(passengers) }),
      el('button', {
        type: 'button',
        'aria-label': 'Tăng số khách',
        textContent: '+',
        disabled: passengers >= 9 || !hasValidDep,
        onClick: () => {
          if (passengers < 9) {
            passengers += 1;
            renderSidebar();
          }
        },
      }),
    ]);

    const addBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary btn-lg',
      style: 'width: 100%; margin-top: 16px;',
      textContent: hasValidDep ? 'Thêm vào giỏ hàng' : 'Hết lịch khởi hành',
      disabled: !hasValidDep,
      onClick: async () => {
        if (!selectedDeparture) return;
        addBtn.disabled = true;
        addBtn.textContent = 'Đang lưu vào SQLite...';
        errBox.hidden = true;
        try {
          await addTourToCart({
            tourId: t.id,
            departureId: selectedDeparture.id,
            passengers,
          });
          await refreshCartBadge();
          window.location.href = 'cart.html';
        } catch (err) {
          errBox.textContent = err?.message || 'Không thể thêm tour vào giỏ hàng.';
          errBox.hidden = false;
          addBtn.disabled = false;
          addBtn.textContent = 'Thêm vào giỏ hàng';
        }
      },
    });

    rightCol.appendChild(el('h2', { style: 'margin: 0 0 12px; font-size: 1.125rem;', textContent: 'Đặt tour minh họa' }));
    rightCol.appendChild(
      el('div', { className: 'summary-row' }, [
        el('span', { textContent: 'Ngày khởi hành' }),
        el('strong', { textContent: hasValidDep ? formatDateVN(selectedDeparture.departure_date) : '—' }),
      ])
    );
    rightCol.appendChild(
      el('div', { className: 'summary-row' }, [
        el('span', { textContent: 'Đơn giá / 1 khách' }),
        el('strong', { textContent: hasValidDep ? formatVND(unitPrice) : '—' }),
      ])
    );
    rightCol.appendChild(
      el('div', { className: 'summary-row' }, [
        el('span', { textContent: 'Số khách (1–9)' }),
        stepper,
      ])
    );
    rightCol.appendChild(
      el('div', { className: 'summary-row summary-total' }, [
        el('span', { textContent: 'Tổng cộng' }),
        el('span', { className: 'price-value', textContent: hasValidDep ? formatVND(total) : '—' }),
      ])
    );
    rightCol.appendChild(addBtn);
    if (!hasValidDep) {
      rightCol.appendChild(
        el('a', { href: 'tours.html', className: 'btn btn-outline-primary', style: 'width: 100%; margin-top: 10px;', textContent: 'Xem tour khác' })
      );
    }
    rightCol.appendChild(errBox);
  };

  renderSidebar();
  root.appendChild(el('div', { className: 'detail-layout' }, [leftCol, rightCol]));
}

init();
