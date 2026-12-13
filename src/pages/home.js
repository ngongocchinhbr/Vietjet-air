/**
 * Home Page (index.html) controller.
 */

import { initSharedLayout } from '../ui/layout.js';
import { el, clearNode, formatVND, renderStateBox } from '../ui/dom.js';
import { createAirlineBadge } from '../ui/airline-badge.js';
import { getAirports, getAirlines, getSeedDateBounds } from '../services/flight-service.js';
import { getFeaturedTours } from '../services/tour-service.js';
import { getTodayVN, addDaysToDateStr, parseDateStr } from '../services/date-utils.js';

let airportsCache = [];
let todayVN = '';
let maxDateVN = '';

async function init() {
  initSharedLayout('home');
  todayVN = getTodayVN();

  const toursContainer = document.getElementById('home-tours-container');
  const airlinesContainer = document.getElementById('home-airlines-container');
  clearNode(toursContainer);
  toursContainer.appendChild(renderStateBox({ type: 'loading', title: 'Đang tải dữ liệu du lịch...', message: 'Khởi tạo SQLite trên trình duyệt.' }));

  try {
    const [airports, airlines, bounds, featuredTours] = await Promise.all([
      getAirports(),
      getAirlines(),
      getSeedDateBounds(),
      getFeaturedTours(),
    ]);

    airportsCache = airports;
    maxDateVN = bounds.maxDate;

    setupSearchForm();
    renderFeaturedTours(toursContainer, featuredTours);
    renderAirlines(airlinesContainer, airlines);
  } catch (err) {
    clearNode(toursContainer);
    toursContainer.appendChild(
      renderStateBox({
        type: 'error',
        title: 'Không thể khởi tạo dữ liệu',
        message: err?.message || 'Đã xảy ra lỗi khi đọc SQLite.',
        actionLabel: 'Thử lại',
        onAction: () => window.location.reload(),
      })
    );
  }
}

function setupSearchForm() {
  const form = document.getElementById('home-search-form');
  const fromSelect = document.getElementById('home-from');
  const toSelect = document.getElementById('home-to');
  const swapBtn = document.getElementById('home-swap-btn');
  const departInput = document.getElementById('home-depart');
  const returnInput = document.getElementById('home-return');
  const tripRadios = form.querySelectorAll('input[name="trip"]');

  const populateAirports = (selectEl, defaultCode) => {
    clearNode(selectEl);
    for (const a of airportsCache) {
      const opt = el('option', {
        value: a.code,
        textContent: `${a.city} (${a.code}) - ${a.name}`,
      });
      if (a.code === defaultCode) opt.selected = true;
      selectEl.appendChild(opt);
    }
  };

  populateAirports(fromSelect, 'SGN');
  populateAirports(toSelect, 'HAN');

  const tomorrow = addDaysToDateStr(todayVN, 1);
  departInput.min = todayVN;
  departInput.max = maxDateVN;
  departInput.value = tomorrow;

  returnInput.min = tomorrow;
  returnInput.max = maxDateVN;
  returnInput.value = '';
  returnInput.disabled = true;
  returnInput.required = false;

  const getTripType = () => form.querySelector('input[name="trip"]:checked')?.value || 'oneway';

  const syncTripState = () => {
    const trip = getTripType();
    if (trip === 'roundtrip') {
      returnInput.disabled = false;
      returnInput.required = true;
      const base = parseDateStr(departInput.value) ? departInput.value : tomorrow;
      returnInput.min = base;
      if (!parseDateStr(returnInput.value) || returnInput.value < base) {
        const plus3 = addDaysToDateStr(base, 3);
        returnInput.value = plus3 <= maxDateVN ? plus3 : base;
      }
    } else {
      returnInput.disabled = true;
      returnInput.required = false;
      clearFieldError('home-return');
    }
  };

  tripRadios.forEach((r) => r.addEventListener('change', syncTripState));

  departInput.addEventListener('change', () => {
    if (parseDateStr(departInput.value)) {
      returnInput.min = departInput.value;
      if (getTripType() === 'roundtrip' && returnInput.value && returnInput.value < departInput.value) {
        returnInput.value = departInput.value;
      }
    }
  });

  swapBtn.addEventListener('click', () => {
    const tmp = fromSelect.value;
    fromSelect.value = toSelect.value;
    toSelect.value = tmp;
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearAllErrors();

    const trip = getTripType();
    const from = fromSelect.value;
    const to = toSelect.value;
    const depart = departInput.value;
    const ret = returnInput.value;

    let firstInvalid = null;

    if (!from) {
      setFieldError('home-from', 'Vui lòng chọn điểm xuất phát.');
      firstInvalid = firstInvalid || fromSelect;
    }
    if (!to) {
      setFieldError('home-to', 'Vui lòng chọn điểm đến.');
      firstInvalid = firstInvalid || toSelect;
    } else if (from === to) {
      setFieldError('home-to', 'Điểm đến phải khác điểm xuất phát.');
      firstInvalid = firstInvalid || toSelect;
    }

    if (!parseDateStr(depart)) {
      setFieldError('home-depart', 'Vui lòng chọn ngày đi hợp lệ.');
      firstInvalid = firstInvalid || departInput;
    } else if (depart < todayVN) {
      setFieldError('home-depart', 'Ngày đi không được nằm trong quá khứ.');
      firstInvalid = firstInvalid || departInput;
    }

    if (trip === 'roundtrip') {
      if (!parseDateStr(ret)) {
        setFieldError('home-return', 'Vui lòng chọn ngày về hợp lệ.');
        firstInvalid = firstInvalid || returnInput;
      } else if (parseDateStr(depart) && ret < depart) {
        setFieldError('home-return', 'Ngày về phải bằng hoặc sau ngày đi.');
        firstInvalid = firstInvalid || returnInput;
      }
    }

    if (firstInvalid) {
      showFormAlert('Vui lòng kiểm tra lại thông tin tìm kiếm bên trên.');
      firstInvalid.focus();
      return;
    }

    const params = new URLSearchParams({ trip, from, to, depart });
    if (trip === 'roundtrip') {
      params.set('return', ret);
    }
    window.location.href = `flights.html?${params.toString()}`;
  });
}

function setFieldError(id, msg) {
  const input = document.getElementById(id);
  const errEl = document.getElementById(`err-${id}`);
  if (input) input.classList.add('is-invalid');
  if (errEl) errEl.textContent = msg;
}

function clearFieldError(id) {
  const input = document.getElementById(id);
  const errEl = document.getElementById(`err-${id}`);
  if (input) input.classList.remove('is-invalid');
  if (errEl) errEl.textContent = '';
}

function clearAllErrors() {
  ['home-from', 'home-to', 'home-depart', 'home-return'].forEach(clearFieldError);
  const alertBox = document.getElementById('home-form-alert');
  if (alertBox) {
    alertBox.hidden = true;
    clearNode(alertBox);
  }
}

function showFormAlert(msg) {
  const alertBox = document.getElementById('home-form-alert');
  if (!alertBox) return;
  clearNode(alertBox);
  alertBox.appendChild(el('div', { className: 'alert alert-error', role: 'alert', textContent: msg }));
  alertBox.hidden = false;
}

function renderFeaturedTours(container, tours) {
  clearNode(container);
  if (!tours.length) {
    container.appendChild(
      renderStateBox({
        type: 'empty',
        title: 'Chưa có tour nổi bật khả dụng',
        message: 'Hiện chưa có tour có lịch khởi hành trong thời gian tới.',
      })
    );
    return;
  }

  const grid = el('div', { className: 'tours-grid-home' });
  for (const tour of tours) {
    const detailUrl = `tour-detail.html?id=${encodeURIComponent(tour.id)}`;
    const card = el('article', { className: 'card tour-card' }, [
      el('a', { href: detailUrl, className: 'tour-thumb', 'aria-label': tour.title }, [
        el('img', {
          src: tour.image_url,
          alt: tour.title,
          width: 600,
          height: 400,
          loading: 'lazy',
        }),
      ]),
      el('div', { className: 'tour-card-body' }, [
        el('div', { className: 'tour-meta' }, [
          el('span', { className: 'badge badge-neutral', textContent: tour.tour_operator }),
          el('span', { className: 'badge badge-info', textContent: `${tour.duration_days} ngày ${tour.duration_nights} đêm` }),
        ]),
        el('h3', { className: 'tour-card-title' }, [
          el('a', { href: detailUrl, textContent: tour.title }),
        ]),
        el('div', { className: 'tour-card-footer' }, [
          el('div', {}, [
            el('span', { className: 'price-label', textContent: 'Giá từ' }),
            el('span', {
              className: 'price-value',
              textContent: tour.minPrice !== null ? formatVND(tour.minPrice) : 'Liên hệ',
            }),
          ]),
          el('a', {
            href: detailUrl,
            className: 'btn btn-outline-primary btn-sm',
            textContent: 'Chi tiết',
          }),
        ]),
      ]),
    ]);
    grid.appendChild(card);
  }
  container.appendChild(grid);
}

function renderAirlines(container, airlines) {
  clearNode(container);
  const grid = el('div', { className: 'airlines-grid' });
  for (const al of airlines) {
    const card = el(
      'a',
      {
        href: `flights.html?airline=${encodeURIComponent(al.code)}`,
        className: 'card airline-card',
        'aria-label': `Xem chuyến bay hãng ${al.name}`,
      },
      [
        createAirlineBadge(al.code, al.name, al.color),
        el('span', { className: 'airline-card-hint', textContent: al.short_desc }),
      ]
    );
    grid.appendChild(card);
  }
  container.appendChild(grid);
}

init();
