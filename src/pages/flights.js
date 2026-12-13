/**
 * Flights Catalog & Multi-leg Search Page (flights.html) controller.
 */

import { initSharedLayout } from '../ui/layout.js';
import { el, clearNode, formatVND, renderStateBox } from '../ui/dom.js';
import { createAirlineBadge } from '../ui/airline-badge.js';
import {
  getAirports,
  getAirlines,
  getSeedDateBounds,
  searchItineraries,
  filterAndSortItineraries,
  ALLOWED_TRIP_TYPES,
  ALLOWED_SORTS,
  ALLOWED_TIME_SLOTS,
  ALLOWED_CABINS,
} from '../services/flight-service.js';
import {
  getTodayVN,
  addDaysToDateStr,
  parseDateStr,
  formatDateVN,
  formatDuration,
} from '../services/date-utils.js';

const PAGE_SIZE = 12;

let airportsCache = [];
let airlinesCache = [];
let todayVN = '';
let maxDateVN = '';
let rawItineraries = [];
let filteredItineraries = [];
let visibleLimit = PAGE_SIZE;
let lastSearchResult = { ok: true, outOfRange: false, bounds: null };

let state = {
  mode: 'browse', // 'browse' | 'search'
  tripType: 'oneway',
  legs: [],
  filters: {
    sort: 'price_asc',
    directOnly: false,
    airlines: [],
    timeSlots: [],
    cabins: [],
  },
};

function parseListParam(params, key) {
  const vals = params.getAll(key).flatMap((v) => v.split(',')).map((s) => s.trim()).filter(Boolean);
  return Array.from(new Set(vals));
}

function parseUrlState() {
  const params = new URLSearchParams(window.location.search);
  const rawTrip = params.get('trip');
  const sort = ALLOWED_SORTS.has(params.get('sort')) ? params.get('sort') : 'price_asc';
  const directOnly = params.get('direct') === '1';
  const airlines = parseListParam(params, 'airline');
  const timeSlots = parseListParam(params, 'slot').filter((s) => ALLOWED_TIME_SLOTS.has(s));
  const cabins = parseListParam(params, 'cabin').filter((c) => ALLOWED_CABINS.has(c));

  state.filters = { sort, directOnly, airlines, timeSlots, cabins };

  if (rawTrip === 'multi') {
    const legs = [];
    for (let i = 1; i <= 3; i++) {
      const f = params.get(`from${i}`);
      const t = params.get(`to${i}`);
      const d = params.get(`date${i}`);
      if (f && t && d) legs.push({ from: f, to: t, date: d });
    }
    state.mode = 'search';
    state.tripType = 'multi';
    state.legs = legs;
    return;
  }

  if (rawTrip === 'roundtrip' || (params.get('from') && params.get('to') && params.get('depart') && params.get('return'))) {
    state.mode = 'search';
    state.tripType = 'roundtrip';
    state.legs = [
      { from: params.get('from') || '', to: params.get('to') || '', date: params.get('depart') || '' },
      { from: params.get('to') || '', to: params.get('from') || '', date: params.get('return') || '' },
    ];
    return;
  }

  if (rawTrip === 'oneway' || (params.get('from') && params.get('to') && params.get('depart'))) {
    state.mode = 'search';
    state.tripType = 'oneway';
    state.legs = [
      { from: params.get('from') || '', to: params.get('to') || '', date: params.get('depart') || '' },
    ];
    return;
  }

  state.mode = 'browse';
  state.tripType = 'oneway';
  state.legs = [
    { from: 'SGN', to: 'HAN', date: addDaysToDateStr(todayVN, 1) },
  ];
}

function buildUrlFromState() {
  const params = new URLSearchParams();
  if (state.mode === 'search') {
    params.set('trip', state.tripType);
    if (state.tripType === 'oneway' && state.legs[0]) {
      params.set('from', state.legs[0].from);
      params.set('to', state.legs[0].to);
      params.set('depart', state.legs[0].date);
    } else if (state.tripType === 'roundtrip' && state.legs.length === 2) {
      params.set('from', state.legs[0].from);
      params.set('to', state.legs[0].to);
      params.set('depart', state.legs[0].date);
      params.set('return', state.legs[1].date);
    } else if (state.tripType === 'multi') {
      state.legs.forEach((leg, idx) => {
        params.set(`from${idx + 1}`, leg.from);
        params.set(`to${idx + 1}`, leg.to);
        params.set(`date${idx + 1}`, leg.date);
      });
    }
  }

  if (state.filters.sort !== 'price_asc') params.set('sort', state.filters.sort);
  if (state.filters.directOnly) params.set('direct', '1');
  if (state.filters.airlines.length) params.set('airline', state.filters.airlines.join(','));
  if (state.filters.timeSlots.length) params.set('slot', state.filters.timeSlots.join(','));
  if (state.filters.cabins.length) params.set('cabin', state.filters.cabins.join(','));

  const qs = params.toString();
  return qs ? `flights.html?${qs}` : 'flights.html';
}

function syncUrl(push = false) {
  const url = buildUrlFromState();
  if (push) {
    window.history.pushState(null, '', url);
  } else {
    window.history.replaceState(null, '', url);
  }
}

async function init() {
  initSharedLayout('flights');
  todayVN = getTodayVN();

  const resultsArea = document.getElementById('flights-results-area');
  clearNode(resultsArea);
  resultsArea.appendChild(renderStateBox({ type: 'loading', title: 'Đang tải chuyến bay...', message: 'Đang truy vấn cơ sở dữ liệu SQLite.' }));

  try {
    const [airports, airlines, bounds] = await Promise.all([
      getAirports(),
      getAirlines(),
      getSeedDateBounds(),
    ]);
    airportsCache = airports;
    airlinesCache = airlines;
    maxDateVN = bounds.maxDate;

    parseUrlState();
    renderSearchPanel();
    renderSidebarFilters();
    await executeSearchAndRender();

    window.addEventListener('popstate', async () => {
      parseUrlState();
      renderSearchPanel();
      renderSidebarFilters();
      await executeSearchAndRender();
    });
  } catch (err) {
    clearNode(resultsArea);
    resultsArea.appendChild(
      renderStateBox({
        type: 'error',
        title: 'Lỗi tải dữ liệu chuyến bay',
        message: err?.message || 'Không thể kết nối SQLite trên trình duyệt.',
        actionLabel: 'Thử lại',
        onAction: () => window.location.reload(),
      })
    );
  }
}

function renderSearchPanel() {
  const panel = document.getElementById('flights-search-panel');
  clearNode(panel);

  let formTripType = state.tripType;
  let formLegs = state.legs.length ? state.legs.map((l) => ({ ...l })) : [{ from: 'SGN', to: 'HAN', date: addDaysToDateStr(todayVN, 1) }];

  const ensureLegsForTrip = (trip) => {
    const tomorrow = addDaysToDateStr(todayVN, 1);
    if (trip === 'oneway') {
      formLegs = [formLegs[0] || { from: 'SGN', to: 'HAN', date: tomorrow }];
    } else if (trip === 'roundtrip') {
      const l1 = formLegs[0] || { from: 'SGN', to: 'HAN', date: tomorrow };
      const d2 = formLegs[1]?.date && formLegs[1].date >= l1.date
        ? formLegs[1].date
        : addDaysToDateStr(l1.date, 3);
      formLegs = [l1, { from: l1.to, to: l1.from, date: d2 <= maxDateVN ? d2 : l1.date }];
    } else {
      if (formLegs.length < 2) {
        const l1 = formLegs[0] || { from: 'SGN', to: 'HAN', date: tomorrow };
        const d2 = addDaysToDateStr(l1.date, 2);
        formLegs = [
          l1,
          { from: l1.to, to: 'DAD', date: d2 <= maxDateVN ? d2 : l1.date },
        ];
      }
      if (formLegs.length > 3) formLegs = formLegs.slice(0, 3);
    }
  };

  ensureLegsForTrip(formTripType);

  const form = el('form', { id: 'flights-search-form', novalidate: true });
  const radiosWrap = el('div', { className: 'trip-radios', role: 'radiogroup', 'aria-label': 'Loại hành trình' });
  const rowsWrap = el('div');
  const alertWrap = el('div', { className: 'form-error-banner', hidden: true });
  const switchNotice = el('p', {
    className: 'section-desc',
    style: 'margin-top: 8px; color: var(--color-info); font-weight: 600;',
    hidden: true,
    textContent: 'Bạn đã đổi loại hành trình. Vui lòng kiểm tra các chặng và nhấn "Tìm kiếm" để áp dụng.',
  });

  const tripOptions = [
    { value: 'oneway', label: 'Một chiều' },
    { value: 'roundtrip', label: 'Khứ hồi' },
    { value: 'multi', label: 'Nhiều thành phố (2–3 chặng)' },
  ];

  const buildAirportSelect = (selectedCode, ariaLabel) => {
    const sel = el('select', { className: 'select', 'aria-label': ariaLabel });
    for (const a of airportsCache) {
      const opt = el('option', { value: a.code, textContent: `${a.city} (${a.code})` });
      if (a.code === selectedCode) opt.selected = true;
      sel.appendChild(opt);
    }
    return sel;
  };

  const renderFormRows = () => {
    clearNode(rowsWrap);
    clearNode(alertWrap);
    alertWrap.hidden = true;

    if (formTripType !== 'multi') {
      const l1 = formLegs[0];
      const fromSel = buildAirportSelect(l1.from, 'Điểm xuất phát');
      const toSel = buildAirportSelect(l1.to, 'Điểm đến');
      const depInput = el('input', {
        type: 'date',
        className: 'input',
        value: l1.date,
        min: todayVN,
        max: maxDateVN,
      });
      const retInput = el('input', {
        type: 'date',
        className: 'input',
        value: formTripType === 'roundtrip' ? (formLegs[1]?.date || '') : '',
        min: l1.date || todayVN,
        max: maxDateVN,
        disabled: formTripType !== 'roundtrip',
      });

      fromSel.addEventListener('change', () => {
        formLegs[0].from = fromSel.value;
        if (formTripType === 'roundtrip') formLegs[1].to = fromSel.value;
      });
      toSel.addEventListener('change', () => {
        formLegs[0].to = toSel.value;
        if (formTripType === 'roundtrip') formLegs[1].from = toSel.value;
      });
      depInput.addEventListener('change', () => {
        formLegs[0].date = depInput.value;
        retInput.min = depInput.value || todayVN;
        if (formTripType === 'roundtrip' && formLegs[1]) {
          if (!retInput.value || retInput.value < depInput.value) {
            retInput.value = depInput.value;
            formLegs[1].date = depInput.value;
          }
        }
      });
      retInput.addEventListener('change', () => {
        if (formLegs[1]) formLegs[1].date = retInput.value;
      });

      const swapBtn = el('button', {
        type: 'button',
        className: 'swap-btn',
        'aria-label': 'Đổi điểm đi và đến',
        textContent: '⇄',
        onClick: () => {
          const tmp = fromSel.value;
          fromSel.value = toSel.value;
          toSel.value = tmp;
          formLegs[0].from = fromSel.value;
          formLegs[0].to = toSel.value;
          if (formTripType === 'roundtrip') {
            formLegs[1].from = toSel.value;
            formLegs[1].to = fromSel.value;
          }
        },
      });

      const row = el('div', { className: 'search-row-home' }, [
        el('div', { className: 'field' }, [el('label', { className: 'field-label', textContent: 'Điểm đi' }), fromSel]),
        swapBtn,
        el('div', { className: 'field' }, [el('label', { className: 'field-label', textContent: 'Điểm đến' }), toSel]),
        el('div', { className: 'field' }, [el('label', { className: 'field-label', textContent: 'Ngày đi' }), depInput]),
        el('div', { className: 'field' }, [el('label', { className: 'field-label', textContent: 'Ngày về' }), retInput]),
        el('div', { className: 'field' }, [
          el('button', { type: 'submit', className: 'btn btn-primary btn-lg', textContent: 'Tìm kiếm' }),
        ]),
      ]);
      rowsWrap.appendChild(row);
    } else {
      const list = el('div', { className: 'multi-legs-list' });
      formLegs.forEach((leg, idx) => {
        const fromSel = buildAirportSelect(leg.from, `Chặng ${idx + 1} điểm đi`);
        const toSel = buildAirportSelect(leg.to, `Chặng ${idx + 1} điểm đến`);
        const dateInput = el('input', {
          type: 'date',
          className: 'input',
          value: leg.date,
          min: idx > 0 && formLegs[idx - 1].date ? formLegs[idx - 1].date : todayVN,
          max: maxDateVN,
          'aria-label': `Chặng ${idx + 1} ngày bay`,
        });

        fromSel.addEventListener('change', () => { formLegs[idx].from = fromSel.value; });
        toSel.addEventListener('change', () => { formLegs[idx].to = toSel.value; });
        dateInput.addEventListener('change', () => {
          formLegs[idx].date = dateInput.value;
          renderFormRows();
        });

        const removeBtn = formLegs.length > 2
          ? el('button', {
              type: 'button',
              className: 'btn btn-ghost btn-sm',
              textContent: 'Xóa chặng',
              onClick: () => {
                formLegs.splice(idx, 1);
                renderFormRows();
              },
            })
          : el('span', { className: 'sr-only', textContent: 'Tối thiểu 2 chặng' });

        list.appendChild(
          el('div', { className: 'multi-leg-row' }, [
            el('div', { className: 'multi-leg-label', textContent: `Chặng ${idx + 1}` }),
            el('div', { className: 'field' }, [el('label', { className: 'field-label', textContent: 'Điểm đi' }), fromSel]),
            el('div', { className: 'field' }, [el('label', { className: 'field-label', textContent: 'Điểm đến' }), toSel]),
            el('div', { className: 'field' }, [el('label', { className: 'field-label', textContent: 'Ngày bay' }), dateInput]),
            el('div', { className: 'field' }, [removeBtn]),
          ])
        );
      });

      const actionsRow = el('div', {
        style: 'display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-top: 12px;',
      }, [
        formLegs.length < 3
          ? el('button', {
              type: 'button',
              className: 'btn btn-secondary',
              textContent: '+ Thêm chặng bay (tối đa 3)',
              onClick: () => {
                const prev = formLegs[formLegs.length - 1];
                const nextDate = addDaysToDateStr(prev.date || todayVN, 2);
                formLegs.push({
                  from: prev.to || 'DAD',
                  to: prev.from === 'SGN' ? 'SGN' : 'HAN',
                  date: nextDate <= maxDateVN ? nextDate : prev.date,
                });
                renderFormRows();
              },
            })
          : el('span', { className: 'section-desc', textContent: 'Đã đạt tối đa 3 chặng cho hành trình nhiều thành phố.' }),
        el('button', { type: 'submit', className: 'btn btn-primary btn-lg', textContent: 'Tìm kiếm hành trình' }),
      ]);

      rowsWrap.appendChild(list);
      rowsWrap.appendChild(actionsRow);
    }
  };

  for (const opt of tripOptions) {
    const radio = el('input', {
      type: 'radio',
      name: 'flights-trip',
      value: opt.value,
      checked: formTripType === opt.value,
      onChange: () => {
        formTripType = opt.value;
        ensureLegsForTrip(formTripType);
        switchNotice.hidden = false;
        renderFormRows();
      },
    });
    radiosWrap.appendChild(el('label', { className: 'radio-pill' }, [radio, el('span', { textContent: opt.label })]));
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearNode(alertWrap);
    alertWrap.hidden = true;

    for (let i = 0; i < formLegs.length; i++) {
      const leg = formLegs[i];
      if (!leg.from || !leg.to || leg.from === leg.to) {
        alertWrap.appendChild(el('div', { className: 'alert alert-error', textContent: `Chặng ${i + 1}: Điểm đi và điểm đến phải khác nhau.` }));
        alertWrap.hidden = false;
        return;
      }
      if (!parseDateStr(leg.date) || leg.date < todayVN) {
        alertWrap.appendChild(el('div', { className: 'alert alert-error', textContent: `Chặng ${i + 1}: Ngày bay phải từ hôm nay (${formatDateVN(todayVN)}) trở đi.` }));
        alertWrap.hidden = false;
        return;
      }
      if (i > 0 && leg.date < formLegs[i - 1].date) {
        alertWrap.appendChild(el('div', { className: 'alert alert-error', textContent: `Chặng ${i + 1}: Ngày bay không được trước chặng ${i}.` }));
        alertWrap.hidden = false;
        return;
      }
    }

    switchNotice.hidden = true;
    state.mode = 'search';
    state.tripType = formTripType;
    state.legs = formLegs.map((l) => ({ ...l }));
    visibleLimit = PAGE_SIZE;
    syncUrl(true);
    renderSidebarFilters();
    await executeSearchAndRender();
  });

  renderFormRows();
  form.appendChild(radiosWrap);
  form.appendChild(rowsWrap);
  form.appendChild(switchNotice);
  form.appendChild(alertWrap);
  panel.appendChild(form);
}

function renderSidebarFilters() {
  const sidebar = document.getElementById('flights-sidebar');
  clearNode(sidebar);

  const header = el('div', { className: 'filter-header' }, [
    el('h2', { textContent: 'Bộ lọc' }),
    el('button', {
      type: 'button',
      className: 'btn btn-ghost btn-sm',
      textContent: 'Đặt lại',
      onClick: () => resetAllFilters(),
    }),
  ]);
  sidebar.appendChild(header);

  // Sort
  const sortSelect = el('select', { className: 'select', 'aria-label': 'Sắp xếp kết quả' }, [
    el('option', { value: 'price_asc', textContent: 'Giá tăng dần (thấp nhất)', selected: state.filters.sort === 'price_asc' }),
    el('option', { value: 'price_desc', textContent: 'Giá giảm dần (cao nhất)', selected: state.filters.sort === 'price_desc' }),
  ]);
  sortSelect.addEventListener('change', () => {
    state.filters.sort = sortSelect.value;
    applyFiltersAndRender();
  });
  sidebar.appendChild(
    el('div', { className: 'filter-group' }, [
      el('p', { className: 'filter-group-title', textContent: 'Sắp xếp' }),
      sortSelect,
    ])
  );

  // Direct flight
  const directCb = el('input', {
    type: 'checkbox',
    checked: state.filters.directOnly,
    onChange: () => {
      state.filters.directOnly = directCb.checked;
      applyFiltersAndRender();
    },
  });
  sidebar.appendChild(
    el('div', { className: 'filter-group' }, [
      el('p', { className: 'filter-group-title', textContent: 'Điểm dừng' }),
      el('label', { className: 'check-item' }, [directCb, el('span', { textContent: 'Chỉ bay thẳng (mọi chặng)' })]),
    ])
  );

  // Airlines
  const airlineList = el('div', { className: 'check-list' });
  for (const al of airlinesCache) {
    const cb = el('input', {
      type: 'checkbox',
      value: al.code,
      checked: state.filters.airlines.includes(al.code),
      onChange: () => {
        if (cb.checked) {
          state.filters.airlines = Array.from(new Set([...state.filters.airlines, al.code]));
        } else {
          state.filters.airlines = state.filters.airlines.filter((c) => c !== al.code);
        }
        applyFiltersAndRender();
      },
    });
    airlineList.appendChild(el('label', { className: 'check-item' }, [cb, el('span', { textContent: `${al.name} (${al.code})` })]));
  }
  sidebar.appendChild(
    el('div', { className: 'filter-group' }, [
      el('p', { className: 'filter-group-title', textContent: 'Hãng hàng không' }),
      airlineList,
    ])
  );

  // Time slots
  const slots = [
    { id: '00-06', label: '00:00 – 06:00 (Sáng sớm)' },
    { id: '06-12', label: '06:00 – 12:00 (Buổi sáng)' },
    { id: '12-18', label: '12:00 – 18:00 (Buổi chiều)' },
    { id: '18-24', label: '18:00 – 24:00 (Buổi tối)' },
  ];
  const slotList = el('div', { className: 'check-list' });
  for (const s of slots) {
    const cb = el('input', {
      type: 'checkbox',
      value: s.id,
      checked: state.filters.timeSlots.includes(s.id),
      onChange: () => {
        if (cb.checked) {
          state.filters.timeSlots = Array.from(new Set([...state.filters.timeSlots, s.id]));
        } else {
          state.filters.timeSlots = state.filters.timeSlots.filter((x) => x !== s.id);
        }
        applyFiltersAndRender();
      },
    });
    slotList.appendChild(el('label', { className: 'check-item' }, [cb, el('span', { textContent: s.label })]));
  }
  sidebar.appendChild(
    el('div', { className: 'filter-group' }, [
      el('p', { className: 'filter-group-title', textContent: 'Giờ cất cánh (chặng đầu)' }),
      slotList,
    ])
  );

  // Cabins
  const cabinOptions = [
    { id: 'economy', label: 'Phổ thông' },
    { id: 'business', label: 'Thương gia' },
  ];
  const cabinList = el('div', { className: 'check-list' });
  for (const c of cabinOptions) {
    const cb = el('input', {
      type: 'checkbox',
      value: c.id,
      checked: state.filters.cabins.includes(c.id),
      onChange: () => {
        if (cb.checked) {
          state.filters.cabins = Array.from(new Set([...state.filters.cabins, c.id]));
        } else {
          state.filters.cabins = state.filters.cabins.filter((x) => x !== c.id);
        }
        applyFiltersAndRender();
      },
    });
    cabinList.appendChild(el('label', { className: 'check-item' }, [cb, el('span', { textContent: c.label })]));
  }
  sidebar.appendChild(
    el('div', { className: 'filter-group' }, [
      el('p', { className: 'filter-group-title', textContent: 'Hạng dịch vụ' }),
      cabinList,
    ])
  );
}

function resetAllFilters() {
  state.filters = {
    sort: 'price_asc',
    directOnly: false,
    airlines: [],
    timeSlots: [],
    cabins: [],
  };
  visibleLimit = PAGE_SIZE;
  renderSidebarFilters();
  applyFiltersAndRender();
}

async function executeSearchAndRender() {
  const resultsArea = document.getElementById('flights-results-area');
  clearNode(resultsArea);
  resultsArea.appendChild(renderStateBox({ type: 'loading', title: 'Đang tìm kiếm hành trình...', message: 'Đang kiểm tra lịch bay trong SQLite.' }));

  lastSearchResult = await searchItineraries({
    mode: state.mode,
    tripType: state.tripType,
    legs: state.legs,
  });

  if (!lastSearchResult.ok) {
    clearNode(resultsArea);
    resultsArea.appendChild(
      renderStateBox({
        type: 'error',
        title: 'Tiêu chí tìm kiếm không hợp lệ',
        message: lastSearchResult.error,
      })
    );
    return;
  }

  rawItineraries = lastSearchResult.itineraries;
  applyFiltersAndRender(false);
}

function applyFiltersAndRender(resetPagination = true) {
  if (resetPagination) visibleLimit = PAGE_SIZE;
  syncUrl(false);

  filteredItineraries = filterAndSortItineraries(rawItineraries, state.filters);
  renderResults();
}

function renderResults() {
  const resultsArea = document.getElementById('flights-results-area');
  clearNode(resultsArea);

  if (lastSearchResult.outOfRange) {
    const b = lastSearchResult.bounds;
    resultsArea.appendChild(
      renderStateBox({
        type: 'empty',
        title: 'Ngày tìm kiếm ngoài phạm vi dữ liệu mẫu 90 ngày',
        message: `Dữ liệu giả lập hiện hỗ trợ từ ${formatDateVN(b.minDate)} đến ${formatDateVN(b.maxDate)}. Vui lòng chọn lại ngày nằm trong khoảng này.`,
      })
    );
    return;
  }

  // Toolbar & chips
  const modeDesc = state.mode === 'browse'
    ? 'Chuyến bay một chiều sắp tới (chế độ khám phá)'
    : `Kết quả tìm kiếm (${state.tripType === 'oneway' ? 'Một chiều' : state.tripType === 'roundtrip' ? 'Khứ hồi' : 'Nhiều thành phố'})`;

  const toolbar = el('div', { className: 'results-toolbar' }, [
    el('div', {}, [
      el('h2', { className: 'results-count', textContent: `Tìm thấy ${filteredItineraries.length} hành trình phù hợp` }),
      el('p', { className: 'section-desc', textContent: modeDesc }),
    ]),
    el('span', { className: 'badge badge-warning', textContent: 'Giá minh họa / 1 khách' }),
  ]);
  resultsArea.appendChild(toolbar);

  const chips = buildFilterChips();
  if (chips) resultsArea.appendChild(chips);

  if (!filteredItineraries.length) {
    resultsArea.appendChild(
      renderStateBox({
        type: 'empty',
        title: 'Không tìm thấy chuyến bay phù hợp',
        message: 'Hãy thử bỏ bớt bộ lọc bên trái hoặc đổi ngày/điểm đến ở khung tìm kiếm phía trên.',
        actionLabel: 'Xóa bộ lọc',
        onAction: () => resetAllFilters(),
      })
    );
    return;
  }

  const slice = filteredItineraries.slice(0, visibleLimit);
  const list = el('div', { className: 'results-list' });

  const currentBack = encodeURIComponent(buildUrlFromState());

  for (const it of slice) {
    const detailParams = new URLSearchParams({
      trip: it.tripType,
      journeys: it.journeyIds.join(','),
      cabin: it.displayCabin,
    });
    const detailHref = `flight-detail.html?${detailParams.toString()}&back=${currentBack}`;

    const legsCol = el('div', { className: 'flight-legs' });
    it.legs.forEach((leg, idx) => {
      const segs = leg.segments;
      const firstSeg = segs[0];
      const legLabel = it.legs.length > 1 ? `Chặng ${idx + 1} (${formatDateVN(leg.dep_local_date)})` : formatDateVN(leg.dep_local_date);

      const airlineBadges = [];
      const seen = new Set();
      for (const s of segs) {
        if (!seen.has(s.airline_code)) {
          seen.add(s.airline_code);
          airlineBadges.push(createAirlineBadge(s.airline_code, s.airline_name, s.airline_color));
        }
      }

      const stopLabel = Number(leg.stops) === 0
        ? 'Bay thẳng'
        : `${leg.stops} điểm dừng (${segs.slice(0, -1).map((x) => x.dest_code).join(', ')})`;

      const dayDiffBadge = leg.dayDiff > 0
        ? el('span', { className: 'badge badge-warning', textContent: `+${leg.dayDiff} ngày` })
        : null;

      legsCol.appendChild(
        el('div', { className: 'flight-leg-row' }, [
          el('div', {}, [
            el('div', { style: 'font-size: 0.75rem; font-weight: 700; color: var(--color-text-muted); margin-bottom: 4px;', textContent: legLabel }),
            el('div', { style: 'display: flex; flex-direction: column; gap: 4px;' }, airlineBadges),
            el('div', { style: 'font-size: 0.75rem; color: var(--color-text-muted); margin-top: 4px;', textContent: segs.map((s) => `${s.flight_number} • ${s.aircraft}`).join(' / ') }),
          ]),
          el('div', { className: 'leg-timeline' }, [
            el('div', { className: 'leg-time-block' }, [
              el('div', { className: 'leg-time', textContent: leg.dep_local_time }),
              el('div', { className: 'leg-airport', textContent: `${leg.origin_code} (${leg.origin_city})` }),
            ]),
            el('div', { className: 'leg-duration-bar' }, [
              el('div', { textContent: formatDuration(leg.duration_min) }),
              el('div', { className: 'leg-line' }),
              el('div', { textContent: stopLabel }),
            ]),
            el('div', { className: 'leg-time-block', style: 'text-align: right;' }, [
              el('div', { className: 'leg-time' }, [leg.arr_local_time, ' ', dayDiffBadge]),
              el('div', { className: 'leg-airport', textContent: `${leg.dest_code} (${leg.dest_city})` }),
            ]),
          ]),
        ])
      );
    });

    // Services summary from leg 0
    const servicesWrap = el('div', { className: 'flight-services' });
    (it.legs[0].services || []).forEach((srv) => {
      servicesWrap.appendChild(el('span', { className: 'badge badge-neutral', textContent: srv }));
    });
    if (it.supportsEconomy) {
      servicesWrap.appendChild(el('span', { className: 'badge badge-success', textContent: 'Có Phổ thông' }));
    }
    if (it.supportsBusiness) {
      servicesWrap.appendChild(el('span', { className: 'badge badge-info', textContent: 'Có Thương gia' }));
    }
    legsCol.appendChild(servicesWrap);

    const asideCol = el('div', { className: 'flight-card-aside' }, [
      el('span', {
        className: 'price-label',
        textContent: `Hạng ${it.displayCabin === 'business' ? 'Thương gia' : 'Phổ thông'} • 1 khách`,
      }),
      el('div', { className: 'price-value', textContent: formatVND(it.displayPrice) }),
      el('a', {
        href: detailHref,
        className: 'btn btn-primary',
        textContent: 'Chọn chuyến bay',
      }),
    ]);

    list.appendChild(el('article', { className: 'card flight-card' }, [legsCol, asideCol]));
  }

  resultsArea.appendChild(list);

  if (filteredItineraries.length > visibleLimit) {
    const remaining = filteredItineraries.length - visibleLimit;
    resultsArea.appendChild(
      el('div', { className: 'load-more-wrap' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-lg',
          textContent: `Xem thêm (${Math.min(PAGE_SIZE, remaining)} / còn ${remaining} hành trình)`,
          onClick: () => {
            visibleLimit += PAGE_SIZE;
            renderResults();
          },
        }),
      ])
    );
  }
}

function buildFilterChips() {
  const chips = [];
  if (state.filters.directOnly) {
    chips.push({
      label: 'Chỉ bay thẳng',
      onRemove: () => {
        state.filters.directOnly = false;
        renderSidebarFilters();
        applyFiltersAndRender();
      },
    });
  }
  for (const code of state.filters.airlines) {
    const al = airlinesCache.find((a) => a.code === code);
    chips.push({
      label: `Hãng: ${al ? al.name : code}`,
      onRemove: () => {
        state.filters.airlines = state.filters.airlines.filter((c) => c !== code);
        renderSidebarFilters();
        applyFiltersAndRender();
      },
    });
  }
  for (const slot of state.filters.timeSlots) {
    chips.push({
      label: `Giờ bay: ${slot}`,
      onRemove: () => {
        state.filters.timeSlots = state.filters.timeSlots.filter((s) => s !== slot);
        renderSidebarFilters();
        applyFiltersAndRender();
      },
    });
  }
  for (const cab of state.filters.cabins) {
    chips.push({
      label: `Hạng: ${cab === 'business' ? 'Thương gia' : 'Phổ thông'}`,
      onRemove: () => {
        state.filters.cabins = state.filters.cabins.filter((c) => c !== cab);
        renderSidebarFilters();
        applyFiltersAndRender();
      },
    });
  }

  if (!chips.length) return null;
  const wrap = el('div', { className: 'filter-chips', 'aria-label': 'Bộ lọc đang áp dụng' });
  for (const ch of chips) {
    wrap.appendChild(
      el('span', { className: 'chip' }, [
        el('span', { textContent: ch.label }),
        el('button', { type: 'button', 'aria-label': `Xóa bộ lọc ${ch.label}`, textContent: '×', onClick: ch.onRemove }),
      ])
    );
  }
  return wrap;
}

init();
