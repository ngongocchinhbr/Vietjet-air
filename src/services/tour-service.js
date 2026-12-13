/**
 * Tour catalog, departure filtering/sorting, and detail validation against SQLite.
 */

import { queryAll, queryOne } from '../db/sqlite-client.js';
import { matchesTimeSlot } from './date-utils.js';
import { ALLOWED_SORTS, ALLOWED_TIME_SLOTS } from './flight-service.js';

function parseTourJsonFields(tour) {
  const parseArr = (txt) => {
    try {
      const v = JSON.parse(txt || '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  };
  return {
    ...tour,
    included: parseArr(tour.included_json),
    excluded: parseArr(tour.excluded_json),
    itinerary: parseArr(tour.itinerary_json),
  };
}

/**
 * Returns exactly 8 featured tours for Home page with nearest future departure & min price.
 */
export async function getFeaturedTours() {
  const nowMs = Date.now();
  const tours = await queryAll(
    'SELECT * FROM tours ORDER BY featured_order ASC LIMIT 8'
  );
  const deps = await queryAll(
    `SELECT td.*, al.name AS airline_name, al.color AS airline_color
     FROM tour_departures td
     JOIN airlines al ON al.code = td.airline_code
     WHERE td.dep_utc_ms > ?
     ORDER BY td.dep_utc_ms ASC`,
    [nowMs]
  );

  const byTour = new Map();
  for (const d of deps) {
    if (!byTour.has(d.tour_id)) byTour.set(d.tour_id, []);
    byTour.get(d.tour_id).push(d);
  }

  return tours.map((t) => {
    const validDeps = byTour.get(t.id) || [];
    const minPrice = validDeps.length
      ? Math.min(...validDeps.map((d) => Number(d.price_vnd)))
      : null;
    return {
      ...parseTourJsonFields(t),
      nextDeparture: validDeps[0] || null,
      minPrice,
    };
  });
}

/**
 * Queries all valid future tour departures for Tours catalog and filters by operating airline & time slot.
 */
export async function searchTourDepartures(rawFilters = {}) {
  const nowMs = Date.now();
  const sort = ALLOWED_SORTS.has(rawFilters.sort) ? rawFilters.sort : 'price_asc';
  const airlines = (rawFilters.airlines || []).filter(Boolean);
  const timeSlots = (rawFilters.timeSlots || []).filter((s) => ALLOWED_TIME_SLOTS.has(s));

  const rows = await queryAll(
    `SELECT td.*, t.title AS tour_title, t.tour_operator, t.duration_days, t.duration_nights,
            t.image_url, t.summary, t.included_json,
            al.name AS airline_name, al.color AS airline_color,
            ao.city AS origin_city, ad.city AS dest_city
     FROM tour_departures td
     JOIN tours t ON t.id = td.tour_id
     JOIN airlines al ON al.code = td.airline_code
     JOIN airports ao ON ao.code = td.origin_code
     JOIN airports ad ON ad.code = td.dest_code
     WHERE td.dep_utc_ms > ?
     ORDER BY td.price_vnd ASC, td.dep_utc_ms ASC, td.id ASC`,
    [nowMs]
  );

  const filtered = [];
  for (const r of rows) {
    if (airlines.length > 0 && !airlines.includes(r.airline_code)) continue;
    if (timeSlots.length > 0 && !timeSlots.some((s) => matchesTimeSlot(r.dep_local_time, s))) continue;
    let included = [];
    try {
      included = JSON.parse(r.included_json || '[]');
    } catch {
      included = [];
    }
    filtered.push({ ...r, included });
  }

  filtered.sort((a, b) => {
    const diff = sort === 'price_desc' ? b.price_vnd - a.price_vnd : a.price_vnd - b.price_vnd;
    if (diff !== 0) return diff;
    const depDiff = a.dep_utc_ms - b.dep_utc_ms;
    if (depDiff !== 0) return depDiff;
    return a.id.localeCompare(b.id);
  });

  return filtered;
}

/**
 * Loads tour detail and strictly validates requested departure ID if present.
 */
export async function getTourDetail(tourId, requestedDepartureId = null) {
  if (!tourId) {
    return { ok: false, error: 'Thiếu mã tour trong đường dẫn.' };
  }
  const tourRow = await queryOne('SELECT * FROM tours WHERE id = ?', [tourId]);
  if (!tourRow) {
    return { ok: false, error: `Không tìm thấy tour "${tourId}".` };
  }

  const nowMs = Date.now();
  const validDepartures = await queryAll(
    `SELECT td.*, al.name AS airline_name, al.color AS airline_color,
            ao.city AS origin_city, ao.name AS origin_name,
            ad.city AS dest_city, ad.name AS dest_name
     FROM tour_departures td
     JOIN airlines al ON al.code = td.airline_code
     JOIN airports ao ON ao.code = td.origin_code
     JOIN airports ad ON ad.code = td.dest_code
     WHERE td.tour_id = ? AND td.dep_utc_ms > ?
     ORDER BY td.dep_utc_ms ASC`,
    [tourId, nowMs]
  );

  let selectedDeparture = null;
  if (requestedDepartureId) {
    const match = validDepartures.find((d) => d.id === requestedDepartureId);
    if (!match) {
      return {
        ok: false,
        error: `Lịch khởi hành "${requestedDepartureId}" không tồn tại, không thuộc tour này hoặc đã hết hạn.`,
        tour: parseTourJsonFields(tourRow),
        departures: validDepartures,
      };
    }
    selectedDeparture = match;
  } else {
    selectedDeparture = validDepartures[0] || null;
  }

  return {
    ok: true,
    tour: parseTourJsonFields(tourRow),
    departures: validDepartures,
    selectedDeparture,
  };
}
