/**
 * Tours Catalog & Departure Filter Page (tours.html) controller.
 */

import { initSharedLayout } from '../ui/layout.js';
import { el, clearNode, formatVND, renderStateBox } from '../ui/dom.js';
import { createAirlineBadge } from '../ui/airline-badge.js';
import { getAirlines, ALLOWED_SORTS, ALLOWED_TIME_SLOTS } from '../services/flight-service.js';
import { searchTourDepartures } from '../services/tour-service.js';
import { formatDateVN, formatDuration } from '../services/date-utils.js';

const PAGE_SIZE = 12;

let airlinesCache = [];
let allResults = [];
let visibleLimit = PAGE_SIZE;

let filters = {
  sort: 'price_asc',
  airlines: [],
  timeSlots: [],
};

function parseListParam(params, key) {
  return Array.from(
    new Set(
      params.getAll(key).flatMap((v) => v.split(',')).map((s) => s.trim()).filter(Boolean)
    )
  );
}

function parseUrlFilters() {
  const params = new URLSearchParams(window.location.search);
  filters.sort = ALLOWED_SORTS.has(params.get('sort')) ? params.get('sort') : 'price_asc';
  filters.airlines = parseListParam(params, 'airline');
  filters.timeSlots = parseListParam(params, 'slot').filter((s) => ALLOWED_TIME_SLOTS.has(s));
}

function syncUrl() {
  const params = new URLSearchParams();
  if (filters.sort !== 'price_asc') params.set('sort', filters.sort);
  if (filters.airlines.length) params.set('airline', filters.airlines.join(','));
  if (filters.timeSlots.length) params.set('slot', filters.timeSlots.join(','));
  const qs = params.toString();
  window.history.replaceState(null, '', qs ? `tours.html?${qs}` : 'tours.html');
}

async function init() {
  initSharedLayout('tours');
  const resultsArea = document.getElementById('tours-results-area');
  clearNode(resultsArea);
  resultsArea.appendChild(renderStateBox({ type: 'loading', title: 'Đang tải danh sách tour...', message: 'Đang truy vấn lịch khởi hành từ SQLite.' }));

  try {
    airlinesCache = await getAirlines();
    parseUrlFilters();
    renderSidebar();
    await loadAndRender();
  } catch (err) {
    clearNode(resultsArea);
    resultsArea.appendChild(
      renderStateBox({
        type: 'error',
        title: 'Lỗi tải danh sách tour',
        message: err?.message || 'Không thể đọc dữ liệu SQLite.',
        actionLabel: 'Thử lại',
        onAction: () => window.location.reload(),
      })
    );
  }
}

function renderSidebar() {
  const sidebar = document.getElementById('tours-sidebar');
  clearNode(sidebar);

  sidebar.appendChild(
    el('div', { className: 'filter-header' }, [
      el('h2', { textContent: 'Bộ lọc Tour' }),
      el('button', {
        type: 'button',
        className: 'btn btn-ghost btn-sm',
        textContent: 'Đặt lại',
        onClick: () => resetFilters(),
      }),
    ])
  );

  // Sort
  const sortSelect = el('select', { className: 'select', 'aria-label': 'Sắp xếp tour theo giá' }, [
    el('option', { value: 'price_asc', textContent: 'Giá tăng dần', selected: filters.sort === 'price_asc' }),
    el('option', { value: 'price_desc', textContent: 'Giá giảm dần', selected: filters.sort === 'price_desc' }),
  ]);
  sortSelect.addEventListener('change', () => {
    filters.sort = sortSelect.value;
    visibleLimit = PAGE_SIZE;
    loadAndRender();
  });
  sidebar.appendChild(
    el('div', { className: 'filter-group' }, [
      el('p', { className: 'filter-group-title', textContent: 'Sắp xếp theo giá' }),
      sortSelect,
    ])
  );

  // Operating Airlines
  const airlineList = el('div', { className: 'check-list' });
  for (const al of airlinesCache) {
    const cb = el('input', {
      type: 'checkbox',
      value: al.code,
      checked: filters.airlines.includes(al.code),
      onChange: () => {
        if (cb.checked) {
          filters.airlines = Array.from(new Set([...filters.airlines, al.code]));
        } else {
          filters.airlines = filters.airlines.filter((c) => c !== al.code);
        }
        visibleLimit = PAGE_SIZE;
        loadAndRender();
      },
    });
    airlineList.appendChild(el('label', { className: 'check-item' }, [cb, el('span', { textContent: `${al.name} (${al.code})` })]));
  }
  sidebar.appendChild(
    el('div', { className: 'filter-group' }, [
      el('p', { className: 'filter-group-title', textContent: 'Hãng hàng không vận chuyển' }),
      airlineList,
    ])
  );

  // Time slots
  const slots = [
    { id: '00-06', label: '00:00 – 06:00' },
    { id: '06-12', label: '06:00 – 12:00' },
    { id: '12-18', label: '12:00 – 18:00' },
    { id: '18-24', label: '18:00 – 24:00' },
  ];
  const slotList = el('div', { className: 'check-list' });
  for (const s of slots) {
    const cb = el('input', {
      type: 'checkbox',
      value: s.id,
      checked: filters.timeSlots.includes(s.id),
      onChange: () => {
        if (cb.checked) {
          filters.timeSlots = Array.from(new Set([...filters.timeSlots, s.id]));
        } else {
          filters.timeSlots = filters.timeSlots.filter((x) => x !== s.id);
        }
        visibleLimit = PAGE_SIZE;
        loadAndRender();
      },
    });
    slotList.appendChild(el('label', { className: 'check-item' }, [cb, el('span', { textContent: s.label })]));
  }
  sidebar.appendChild(
    el('div', { className: 'filter-group' }, [
      el('p', { className: 'filter-group-title', textContent: 'Khung giờ cất cánh' }),
      slotList,
    ])
  );
}

function resetFilters() {
  filters = { sort: 'price_asc', airlines: [], timeSlots: [] };
  visibleLimit = PAGE_SIZE;
  renderSidebar();
  loadAndRender();
}

async function loadAndRender() {
  syncUrl();
  const area = document.getElementById('tours-results-area');
  allResults = await searchTourDepartures(filters);
  clearNode(area);

  area.appendChild(
    el('div', { className: 'results-toolbar' }, [
      el('div', {}, [
        el('h2', { className: 'results-count', textContent: `Tìm thấy ${allResults.length} lịch khởi hành tour` }),
        el('p', { className: 'section-desc', textContent: 'Giá áp dụng theo từng lịch khởi hành cụ thể (1 khách).' }),
      ]),
      el('span', { className: 'badge badge-warning', textContent: 'Dữ liệu tour mẫu' }),
    ])
  );

  if (!allResults.length) {
    area.appendChild(
      renderStateBox({
        type: 'empty',
        title: 'Không có lịch tour phù hợp với bộ lọc',
        message: 'Hãy thử bỏ chọn một số hãng bay hoặc khung giờ cất cánh.',
        actionLabel: 'Xóa bộ lọc',
        onAction: () => resetFilters(),
      })
    );
    return;
  }

  const grid = el('div', { className: 'tours-catalog-grid' });
  const slice = allResults.slice(0, visibleLimit);

  for (const item of slice) {
    const detailHref = `tour-detail.html?id=${encodeURIComponent(item.tour_id)}&departure=${encodeURIComponent(item.id)}`;
    const card = el('article', { className: 'card tour-card' }, [
      el('a', { href: detailHref, className: 'tour-thumb', 'aria-label': item.tour_title }, [
        el('img', {
          src: item.image_url,
          alt: item.tour_title,
          width: 600,
          height: 400,
          loading: 'lazy',
        }),
      ]),
      el('div', { className: 'tour-card-body' }, [
        el('div', { className: 'tour-meta' }, [
          el('span', { className: 'badge badge-neutral', textContent: item.tour_operator }),
          el('span', { className: 'badge badge-info', textContent: `${item.duration_days} ngày ${item.duration_nights} đêm` }),
        ]),
        el('h3', { className: 'tour-card-title' }, [
          el('a', { href: detailHref, textContent: item.tour_title }),
        ]),
        el('div', { style: 'margin: 4px 0;' }, [
          createAirlineBadge(item.airline_code, item.airline_name, item.airline_color),
        ]),
        el('div', { className: 'tour-meta' }, [
          el('span', { textContent: `Khởi hành: ${formatDateVN(item.departure_date)} lúc ${item.dep_local_time}` }),
          el('span', { textContent: `• Bay: ${formatDuration(item.duration_min)} (${item.origin_code}→${item.dest_code})` }),
        ]),
        el('p', {
          className: 'section-desc',
          style: 'margin: 2px 0;',
          textContent: `Bao gồm: ${(item.included || []).slice(0, 2).join('; ')}`,
        }),
        el('div', { className: 'tour-card-footer' }, [
          el('div', {}, [
            el('span', { className: 'price-label', textContent: 'Giá theo lịch này' }),
            el('span', { className: 'price-value', textContent: formatVND(item.price_vnd) }),
          ]),
          el('a', { href: detailHref, className: 'btn btn-primary btn-sm', textContent: 'Xem chi tiết' }),
        ]),
      ]),
    ]);
    grid.appendChild(card);
  }

  area.appendChild(grid);

  if (allResults.length > visibleLimit) {
    const remaining = allResults.length - visibleLimit;
    area.appendChild(
      el('div', { className: 'load-more-wrap' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-lg',
          textContent: `Xem thêm (${Math.min(PAGE_SIZE, remaining)} / còn ${remaining} lịch)`,
          onClick: () => {
            visibleLimit += PAGE_SIZE;
            loadAndRender();
          },
        }),
      ])
    );
  }
}

init();
