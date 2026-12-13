/**
 * Flight Detail & Fare Selection Page (flight-detail.html) controller.
 */

import { initSharedLayout, refreshCartBadge } from '../ui/layout.js';
import { el, clearNode, formatVND, sanitizeSameOriginBackUrl, renderStateBox } from '../ui/dom.js';
import { createAirlineBadge } from '../ui/airline-badge.js';
import { loadAndValidateItineraryByIds } from '../services/flight-service.js';
import { addFlightToCart } from '../services/cart-service.js';
import { formatDateVN, formatDuration, diffCalendarDays } from '../services/date-utils.js';

let selectedCabin = 'economy';
let passengers = 1;
let currentItinerary = null;

async function init() {
  initSharedLayout('flights');
  const root = document.getElementById('flight-detail-root');
  clearNode(root);
  root.appendChild(renderStateBox({ type: 'loading', title: 'Đang tải chi tiết hành trình...', message: 'Đang xác thực dữ liệu chuyến bay trong SQLite.' }));

  const params = new URLSearchParams(window.location.search);
  const tripType = params.get('trip') || 'oneway';
  const journeysRaw = params.get('journeys') || '';
  const journeyIds = journeysRaw.split(',').map((s) => s.trim()).filter(Boolean);
  const requestedCabin = params.get('cabin');
  const backUrl = sanitizeSameOriginBackUrl(params.get('back'), 'flights.html');

  const bcLink = document.getElementById('breadcrumb-flights-link');
  if (bcLink) bcLink.href = backUrl;

  try {
    const res = await loadAndValidateItineraryByIds(tripType, journeyIds);
    if (!res.ok) {
      clearNode(root);
      root.appendChild(
        renderStateBox({
          type: 'error',
          title: 'Hành trình không hợp lệ hoặc đã hết hạn',
          message: res.error,
          actionLabel: 'Quay lại danh sách chuyến bay',
          href: backUrl,
        })
      );
      return;
    }

    currentItinerary = res.itinerary;
    if (requestedCabin === 'business' && currentItinerary.supportsBusiness) {
      selectedCabin = 'business';
    } else if (requestedCabin === 'economy' && currentItinerary.supportsEconomy) {
      selectedCabin = 'economy';
    } else if (currentItinerary.supportsEconomy) {
      selectedCabin = 'economy';
    } else {
      selectedCabin = 'business';
    }

    renderDetailPage(root, backUrl);
  } catch (err) {
    clearNode(root);
    root.appendChild(
      renderStateBox({
        type: 'error',
        title: 'Lỗi tải chi tiết chuyến bay',
        message: err?.message || 'Đã xảy ra lỗi không xác định.',
        actionLabel: 'Quay lại danh sách chuyến bay',
        href: backUrl,
      })
    );
  }
}

function renderDetailPage(root, backUrl) {
  clearNode(root);
  const it = currentItinerary;
  const tripLabels = { oneway: 'Một chiều', roundtrip: 'Khứ hồi', multi: 'Nhiều thành phố' };

  const headerBar = el('div', { style: 'display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin: 16px 0 8px;' }, [
    el('div', {}, [
      el('h1', {
        className: 'page-title',
        style: 'margin: 0;',
        textContent: `Hành trình ${it.legs.map((l) => `${l.origin_code} → ${l.dest_code}`).join(' • ')}`,
      }),
      el('p', {
        className: 'section-desc',
        textContent: `Loại vé: ${tripLabels[it.tripType]} • ${it.legs.length} chặng bay minh họa`,
      }),
    ]),
    el('a', { href: backUrl, className: 'btn btn-secondary', textContent: '← Quay lại kết quả' }),
  ]);
  root.appendChild(headerBar);

  const leftCol = el('div');
  const rightCol = el('aside', { className: 'card booking-sidebar' });

  // Legs & segments breakdown
  it.legs.forEach((leg, idx) => {
    const legCard = el('section', { className: 'card detail-section' });
    legCard.appendChild(
      el('h2', {
        textContent: `Chặng ${idx + 1}: ${leg.origin_city} (${leg.origin_code}) → ${leg.dest_city} (${leg.dest_code}) • ${formatDateVN(leg.dep_local_date)}`,
      })
    );
    legCard.appendChild(
      el('p', {
        className: 'section-desc',
        style: 'margin-bottom: 14px;',
        textContent: `Tổng thời gian hành trình: ${formatDuration(leg.duration_min)} • ${Number(leg.stops) === 0 ? 'Bay thẳng' : `${leg.stops} điểm dừng`}`,
      })
    );

    leg.segments.forEach((seg, sIdx) => {
      const segDayDiff = diffCalendarDays(seg.dep_local_date, seg.arr_local_date);
      legCard.appendChild(
        el('div', { className: 'segment-card' }, [
          el('div', { style: 'display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;' }, [
            createAirlineBadge(seg.airline_code, seg.airline_name, seg.airline_color),
            el('span', { className: 'badge badge-neutral', textContent: `Số hiệu mẫu: ${seg.flight_number} • ${seg.aircraft}` }),
          ]),
          el('div', { className: 'leg-timeline' }, [
            el('div', { className: 'leg-time-block' }, [
              el('div', { className: 'leg-time', textContent: seg.dep_local_time }),
              el('div', { className: 'leg-airport', textContent: `${seg.origin_code} - ${seg.origin_city} (${seg.origin_name})` }),
              el('div', { style: 'font-size: 0.75rem; color: var(--color-text-muted);', textContent: formatDateVN(seg.dep_local_date) }),
            ]),
            el('div', { className: 'leg-duration-bar' }, [
              el('div', { textContent: formatDuration(seg.duration_min) }),
              el('div', { className: 'leg-line' }),
              el('div', { textContent: 'Giờ địa phương' }),
            ]),
            el('div', { className: 'leg-time-block', style: 'text-align: right;' }, [
              el('div', { className: 'leg-time' }, [
                seg.arr_local_time,
                segDayDiff > 0 ? el('span', { className: 'badge badge-warning', style: 'margin-left: 6px;', textContent: `+${segDayDiff} ngày` }) : null,
              ]),
              el('div', { className: 'leg-airport', textContent: `${seg.dest_code} - ${seg.dest_city} (${seg.dest_name})` }),
              el('div', { style: 'font-size: 0.75rem; color: var(--color-text-muted);', textContent: formatDateVN(seg.arr_local_date) }),
            ]),
          ]),
          el('div', { style: 'margin-top: 10px; font-size: 0.75rem; color: var(--color-text-secondary);' }, [
            el('div', { textContent: `Hành lý Phổ thông (mẫu): ${seg.economy_baggage}` }),
            el('div', { textContent: `Hành lý Thương gia (mẫu): ${seg.business_baggage}` }),
          ]),
        ])
      );

      if (sIdx < leg.segments.length - 1 && Number(seg.layover_min) > 0) {
        legCard.appendChild(
          el('div', {
            className: 'layover-banner',
            textContent: `Quá cảnh tại ${seg.dest_city} (${seg.dest_code}) trong ${formatDuration(seg.layover_min)}`,
          })
        );
      }
    });

    leftCol.appendChild(legCard);
  });

  // Two Fare Cards
  const fareSection = el('section', { className: 'card detail-section' });
  fareSection.appendChild(el('h2', { textContent: 'Chọn hạng dịch vụ (minh họa cho toàn hành trình)' }));

  const fareGrid = el('div', { className: 'fare-cards-grid' });

  const renderFareCards = () => {
    clearNode(fareGrid);

    const cardsConfig = [
      {
        id: 'economy',
        name: 'Phổ thông (Economy Demo)',
        supported: it.supportsEconomy,
        price: it.economyTotal,
        benefits: [
          'Hành lý xách tay từ 7kg theo từng chặng',
          'Chỗ ngồi tiêu chuẩn trên máy bay',
          'Đổi ngày bay có phí minh họa',
        ],
      },
      {
        id: 'business',
        name: 'Thương gia (Business Demo)',
        supported: it.supportsBusiness,
        price: it.businessTotal,
        benefits: [
          'Hành lý xách tay 14kg + ký gửi 40kg (mẫu)',
          'Ưu tiên làm thủ tục & phòng chờ thương gia mẫu',
          'Suất ăn & hoàn/đổi vé linh hoạt hơn',
        ],
      },
    ];

    for (const cfg of cardsConfig) {
      const isSelected = selectedCabin === cfg.id && cfg.supported;
      const cardBtn = el(
        'button',
        {
          type: 'button',
          className: `fare-card${isSelected ? ' is-selected' : ''}${!cfg.supported ? ' is-disabled' : ''}`,
          disabled: !cfg.supported,
          'aria-pressed': String(isSelected),
          onClick: () => {
            if (!cfg.supported) return;
            selectedCabin = cfg.id;
            renderFareCards();
            renderSidebar();
          },
        },
        [
          el('div', { style: 'display: flex; justify-content: space-between; align-items: center; gap: 8px; width: 100%;' }, [
            el('strong', { textContent: cfg.name }),
            isSelected ? el('span', { className: 'badge badge-primary', textContent: 'Đang chọn' }) : null,
          ]),
          cfg.supported
            ? el('div', { className: 'price-value', textContent: `${formatVND(cfg.price)} / khách` })
            : el('div', { className: 'badge badge-error', textContent: 'Không khả dụng trên một hoặc nhiều chặng' }),
          el('ul', { className: 'fare-benefits' }, cfg.benefits.map((b) => el('li', { textContent: b }))),
        ]
      );
      fareGrid.appendChild(cardBtn);
    }
  };

  fareSection.appendChild(fareGrid);
  leftCol.appendChild(fareSection);

  // Sidebar Booking Summary
  const renderSidebar = () => {
    clearNode(rightCol);
    const unitPrice = selectedCabin === 'business' ? it.businessTotal : it.economyTotal;
    const totalPrice = (unitPrice || 0) * passengers;
    const cabinName = selectedCabin === 'business' ? 'Thương gia' : 'Phổ thông';

    const errorBox = el('div', { className: 'alert alert-error', style: 'margin-top: 12px;', hidden: true });

    const stepper = el('div', { className: 'pax-stepper' }, [
      el('button', {
        type: 'button',
        'aria-label': 'Giảm số khách',
        textContent: '−',
        disabled: passengers <= 1,
        onClick: () => {
          if (passengers > 1) {
            passengers -= 1;
            renderSidebar();
          }
        },
      }),
      el('span', { textContent: String(passengers), 'aria-label': 'Số khách' }),
      el('button', {
        type: 'button',
        'aria-label': 'Tăng số khách',
        textContent: '+',
        disabled: passengers >= 9,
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
      textContent: 'Thêm vào giỏ hàng',
      disabled: unitPrice === null || unitPrice === undefined,
      onClick: async () => {
        addBtn.disabled = true;
        addBtn.textContent = 'Đang lưu vào SQLite...';
        errorBox.hidden = true;
        try {
          await addFlightToCart({
            tripType: it.tripType,
            journeyIds: it.journeyIds,
            cabin: selectedCabin,
            passengers,
          });
          await refreshCartBadge();
          window.location.href = 'cart.html';
        } catch (err) {
          errorBox.textContent = err?.message || 'Không thể thêm vào giỏ hàng.';
          errorBox.hidden = false;
          addBtn.disabled = false;
          addBtn.textContent = 'Thêm vào giỏ hàng';
        }
      },
    });

    rightCol.appendChild(el('h2', { style: 'margin: 0 0 12px; font-size: 1.125rem;', textContent: 'Tóm tắt lựa chọn' }));
    rightCol.appendChild(
      el('div', { className: 'summary-row' }, [
        el('span', { textContent: 'Hạng vé' }),
        el('strong', { textContent: cabinName }),
      ])
    );
    rightCol.appendChild(
      el('div', { className: 'summary-row' }, [
        el('span', { textContent: 'Đơn giá / 1 khách' }),
        el('strong', { textContent: unitPrice !== null ? formatVND(unitPrice) : '—' }),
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
        el('span', { textContent: 'Tổng cộng (tạm tính)' }),
        el('span', { className: 'price-value', textContent: formatVND(totalPrice) }),
      ])
    );
    rightCol.appendChild(
      el('p', {
        className: 'section-desc',
        style: 'margin-top: 10px;',
        textContent: 'Giá mẫu đã bao gồm các chi phí minh họa. Không giữ chỗ hoặc thanh toán thật.',
      })
    );
    rightCol.appendChild(addBtn);
    rightCol.appendChild(errorBox);
  };

  renderFareCards();
  renderSidebar();

  root.appendChild(el('div', { className: 'detail-layout' }, [leftCol, rightCol]));
}

init();
