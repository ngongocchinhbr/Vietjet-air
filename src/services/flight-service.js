/**
 * Flight search, itinerary assembly, validation, filtering, and sorting.
 * Supports Supabase (when SUPABASE_CONFIG.enabled) or local SQLite (sql.js).
 */

import { queryAll, queryOne } from '../db/sqlite-client.js';
import { isSupabaseEnabled, sbSelect } from '../db/supabase-client.js';
import {
  getTodayVN,
  parseDateStr,
  matchesTimeSlot,
  diffCalendarDays,
} from './date-utils.js';

export const ALLOWED_TRIP_TYPES = new Set(['oneway', 'roundtrip', 'multi']);
export const ALLOWED_SORTS = new Set(['price_asc', 'price_desc']);
export const ALLOWED_TIME_SLOTS = new Set(['00-06', '06-12', '12-18', '18-24']);
export const ALLOWED_CABINS = new Set(['economy', 'business']);

const MIN_LEG_GAP_MS = 90 * 60 * 1000;

const SB_JOURNEY_SELECT =
  '*,origin:airports!flight_journeys_origin_code_fkey(city,name),' +
  'dest:airports!flight_journeys_dest_code_fkey(city,name),' +
  'segments:flight_segments(*,airline:airlines(name,color),' +
  'origin:airports!flight_segments_origin_code_fkey(city,name),' +
  'dest:airports!flight_segments_dest_code_fkey(city,name))';

function parseJsonArray(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeSupabaseJourney(row) {
  const segments = (Array.isArray(row.segments) ? row.segments : [])
    .slice()
    .sort((a, b) => Number(a.seq) - Number(b.seq))
    .map((s) => ({
      ...s,
      airline_name: s.airline?.name || s.airline_code,
      airline_color: s.airline?.color || '#334155',
      origin_city: s.origin?.city || s.origin_code,
      origin_name: s.origin?.name || s.origin_code,
      dest_city: s.dest?.city || s.dest_code,
      dest_name: s.dest?.name || s.dest_code,
    }));

  return {
    ...row,
    origin_city: row.origin?.city || row.origin_code,
    dest_city: row.dest?.city || row.dest_code,
    services: parseJsonArray(row.services_json),
    segments,
    dayDiff: diffCalendarDays(row.dep_local_date, row.arr_local_date),
  };
}

export async function getAirports() {
  if (isSupabaseEnabled()) {
    return sbSelect('airports', {
      select: 'code,city,name,country,utc_offset_min',
      order: 'country.desc,city.asc',
    });
  }
  return queryAll('SELECT code, city, name, country, utc_offset_min FROM airports ORDER BY country DESC, city ASC');
}

export async function getAirlines() {
  if (isSupabaseEnabled()) {
    return sbSelect('airlines', {
      select: 'code,name,color,short_desc',
      order: 'name.asc',
    });
  }
  return queryAll('SELECT code, name, color, short_desc FROM airlines ORDER BY name ASC');
}

export async function getSeedDateBounds() {
  if (isSupabaseEnabled()) {
    const rows = await sbSelect('seed_meta', {
      select: 'key,value',
      key: 'in.(seed_date_vn,max_date_vn)',
    });
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return {
      minDate: map.seed_date_vn || getTodayVN(),
      maxDate: map.max_date_vn || getTodayVN(),
    };
  }
  const rows = await queryAll("SELECT key, value FROM seed_meta WHERE key IN ('seed_date_vn', 'max_date_vn')");
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    minDate: map.seed_date_vn || getTodayVN(),
    maxDate: map.max_date_vn || getTodayVN(),
  };
}

async function attachSegmentsToJourneys(journeys) {
  if (!journeys.length) return [];
  const ids = journeys.map((j) => j.id);
  const placeholders = ids.map(() => '?').join(',');
  const segRows = await queryAll(
    `SELECT fs.*, al.name AS airline_name, al.color AS airline_color,
            ao.city AS origin_city, ao.name AS origin_name,
            ad.city AS dest_city, ad.name AS dest_name
     FROM flight_segments fs
     JOIN airlines al ON al.code = fs.airline_code
     JOIN airports ao ON ao.code = fs.origin_code
     JOIN airports ad ON ad.code = fs.dest_code
     WHERE fs.journey_id IN (${placeholders})
     ORDER BY fs.journey_id ASC, fs.seq ASC`,
    ids
  );

  const segMap = new Map();
  for (const seg of segRows) {
    if (!segMap.has(seg.journey_id)) segMap.set(seg.journey_id, []);
    segMap.get(seg.journey_id).push(seg);
  }

  return journeys.map((j) => {
    const segments = segMap.get(j.id) || [];
    return {
      ...j,
      services: parseJsonArray(j.services_json),
      segments,
      dayDiff: diffCalendarDays(j.dep_local_date, j.arr_local_date),
    };
  });
}

async function fetchJourneysForLeg(origin, dest, date, nowMs) {
  if (isSupabaseEnabled()) {
    const rows = await sbSelect('flight_journeys', {
      select: SB_JOURNEY_SELECT,
      origin_code: `eq.${origin}`,
      dest_code: `eq.${dest}`,
      dep_local_date: `eq.${date}`,
      dep_utc_ms: `gt.${nowMs}`,
      order: 'dep_utc_ms.asc',
    });
    return rows.map(normalizeSupabaseJourney);
  }
  const rows = await queryAll(
    `SELECT fj.*, ao.city AS origin_city, ad.city AS dest_city
     FROM flight_journeys fj
     JOIN airports ao ON ao.code = fj.origin_code
     JOIN airports ad ON ad.code = fj.dest_code
     WHERE fj.origin_code = ? AND fj.dest_code = ? AND fj.dep_local_date = ? AND fj.dep_utc_ms > ?
     ORDER BY fj.dep_utc_ms ASC`,
    [origin, dest, date, nowMs]
  );
  return attachSegmentsToJourneys(rows);
}

function buildItineraryRecord(tripType, legs) {
  const supportsEconomy = legs.every((l) => l.economy_price !== null && l.economy_price !== undefined);
  const supportsBusiness = legs.every((l) => l.business_price !== null && l.business_price !== undefined);
  const economyTotal = supportsEconomy
    ? legs.reduce((sum, l) => sum + Number(l.economy_price), 0)
    : null;
  const businessTotal = supportsBusiness
    ? legs.reduce((sum, l) => sum + Number(l.business_price), 0)
    : null;

  const airlineMap = new Map();
  for (const leg of legs) {
    for (const seg of leg.segments) {
      airlineMap.set(seg.airline_code, {
        code: seg.airline_code,
        name: seg.airline_name,
        color: seg.airline_color,
      });
    }
  }

  const allDirect = legs.every((l) => Number(l.stops) === 0);
  const firstLeg = legs[0];
  const firstDepTime = firstLeg.segments[0]?.dep_local_time || firstLeg.dep_local_time;
  const firstDepUtcMs = Number(firstLeg.dep_utc_ms);
  const itineraryKey = legs.map((l) => l.id).join('|');

  return {
    tripType,
    legs,
    journeyIds: legs.map((l) => l.id),
    supportsEconomy,
    supportsBusiness,
    economyTotal,
    businessTotal,
    airlines: Array.from(airlineMap.values()),
    airlineCodes: Array.from(airlineMap.keys()),
    allDirect,
    firstDepTime,
    firstDepUtcMs,
    itineraryKey,
  };
}

/**
 * Searches flights for browse mode, oneway, roundtrip, or multi-city (2-3 legs).
 */
export async function searchItineraries(criteria) {
  const nowMs = Date.now();
  const todayVN = getTodayVN();
  const bounds = await getSeedDateBounds();

  if (criteria.mode === 'browse') {
    const startDate = todayVN;
    const endDate = bounds.maxDate < startDate ? startDate : bounds.maxDate;
    let enriched;
    if (isSupabaseEnabled()) {
      const rows = await sbSelect('flight_journeys', {
        select: SB_JOURNEY_SELECT,
        and: `(dep_local_date.gte.${startDate},dep_local_date.lte.${endDate},dep_utc_ms.gt.${nowMs})`,
        order: 'dep_local_date.asc,economy_price.asc,dep_utc_ms.asc',
        limit: 80,
      });
      enriched = rows.map(normalizeSupabaseJourney);
    } else {
      const rows = await queryAll(
        `SELECT fj.*, ao.city AS origin_city, ad.city AS dest_city
         FROM flight_journeys fj
         JOIN airports ao ON ao.code = fj.origin_code
         JOIN airports ad ON ad.code = fj.dest_code
         WHERE fj.dep_local_date >= ? AND fj.dep_local_date <= ? AND fj.dep_utc_ms > ?
         ORDER BY fj.dep_local_date ASC, fj.economy_price ASC, fj.dep_utc_ms ASC
         LIMIT 80`,
        [startDate, endDate, nowMs]
      );
      enriched = await attachSegmentsToJourneys(rows);
    }
    return {
      ok: true,
      outOfRange: false,
      bounds,
      itineraries: enriched.map((j) => buildItineraryRecord('oneway', [j])),
    };
  }

  const tripType = ALLOWED_TRIP_TYPES.has(criteria.tripType) ? criteria.tripType : 'oneway';
  const legsInput = Array.isArray(criteria.legs) ? criteria.legs : [];

  if (
    (tripType === 'oneway' && legsInput.length !== 1) ||
    (tripType === 'roundtrip' && legsInput.length !== 2) ||
    (tripType === 'multi' && (legsInput.length < 2 || legsInput.length > 3))
  ) {
    return { ok: false, error: 'Số lượng chặng bay không hợp lệ.', bounds, itineraries: [] };
  }

  for (let i = 0; i < legsInput.length; i++) {
    const leg = legsInput[i];
    if (!leg.from || !leg.to || leg.from === leg.to) {
      return {
        ok: false,
        error: `Chặng ${i + 1}: Điểm đi và điểm đến phải khác nhau và không được để trống.`,
        bounds,
        itineraries: [],
      };
    }
    if (!parseDateStr(leg.date)) {
      return { ok: false, error: `Chặng ${i + 1}: Ngày bay không hợp lệ.`, bounds, itineraries: [] };
    }
    if (leg.date < todayVN) {
      return { ok: false, error: `Chặng ${i + 1}: Không thể tìm ngày trong quá khứ.`, bounds, itineraries: [] };
    }
    if (i > 0 && leg.date < legsInput[i - 1].date) {
      return {
        ok: false,
        error: `Chặng ${i + 1}: Ngày khởi hành không được sớm hơn chặng trước.`,
        bounds,
        itineraries: [],
      };
    }
    if (leg.date > bounds.maxDate) {
      return {
        ok: true,
        outOfRange: true,
        bounds,
        itineraries: [],
      };
    }
  }

  const legCandidates = [];
  for (const leg of legsInput) {
    const journeys = await fetchJourneysForLeg(leg.from, leg.to, leg.date, nowMs);
    legCandidates.push(journeys);
  }

  let combos = legCandidates[0].map((j) => [j]);
  for (let idx = 1; idx < legCandidates.length; idx++) {
    const nextCandidates = legCandidates[idx];
    const nextCombos = [];
    for (const prefix of combos) {
      const prevLeg = prefix[prefix.length - 1];
      for (const cand of nextCandidates) {
        if (Number(cand.dep_utc_ms) >= Number(prevLeg.arr_utc_ms) + MIN_LEG_GAP_MS) {
          nextCombos.push([...prefix, cand]);
        }
      }
    }
    combos = nextCombos;
    if (combos.length > 250) {
      combos = combos.slice(0, 250);
    }
  }

  const itineraries = combos.map((legs) => buildItineraryRecord(tripType, legs));
  return {
    ok: true,
    outOfRange: false,
    bounds,
    itineraries,
  };
}

/**
 * Applies sidebar filters and sorting cleanly.
 * Filter logic: OR within a group, AND across groups.
 */
export function filterAndSortItineraries(itineraries, rawFilters = {}) {
  const sort = ALLOWED_SORTS.has(rawFilters.sort) ? rawFilters.sort : 'price_asc';
  const directOnly = Boolean(rawFilters.directOnly);
  const airlines = (rawFilters.airlines || []).filter(Boolean);
  const timeSlots = (rawFilters.timeSlots || []).filter((s) => ALLOWED_TIME_SLOTS.has(s));
  const cabins = (rawFilters.cabins || []).filter((c) => ALLOWED_CABINS.has(c));

  const wantsEconomy = cabins.length === 0 || cabins.includes('economy');
  const wantsBusiness = cabins.length === 0 || cabins.includes('business');

  const filtered = [];
  for (const item of itineraries) {
    if (directOnly && !item.allDirect) continue;

    if (airlines.length > 0) {
      const hasAnyAirline = item.airlineCodes.some((c) => airlines.includes(c));
      if (!hasAnyAirline) continue;
    }

    if (timeSlots.length > 0) {
      const matchesSlot = timeSlots.some((slot) => matchesTimeSlot(item.firstDepTime, slot));
      if (!matchesSlot) continue;
    }

    const eligiblePrices = [];
    if (wantsEconomy && item.supportsEconomy) {
      eligiblePrices.push({ cabin: 'economy', price: item.economyTotal });
    }
    if (wantsBusiness && item.supportsBusiness) {
      eligiblePrices.push({ cabin: 'business', price: item.businessTotal });
    }
    if (eligiblePrices.length === 0) continue;

    eligiblePrices.sort((a, b) => a.price - b.price);
    filtered.push({
      ...item,
      displayPrice: eligiblePrices[0].price,
      displayCabin: eligiblePrices[0].cabin,
    });
  }

  filtered.sort((a, b) => {
    const diff = sort === 'price_desc' ? b.displayPrice - a.displayPrice : a.displayPrice - b.displayPrice;
    if (diff !== 0) return diff;
    const depDiff = a.firstDepUtcMs - b.firstDepUtcMs;
    if (depDiff !== 0) return depDiff;
    return a.itineraryKey.localeCompare(b.itineraryKey);
  });

  return filtered;
}

/**
 * Loads and strictly validates an itinerary by ordered journey IDs.
 */
export async function loadAndValidateItineraryByIds(tripType, journeyIds) {
  if (!ALLOWED_TRIP_TYPES.has(tripType)) {
    return { ok: false, error: 'Loại hành trình trong đường dẫn không hợp lệ.' };
  }
  if (!Array.isArray(journeyIds) || journeyIds.length === 0) {
    return { ok: false, error: 'Thiếu mã chặng bay trong đường dẫn.' };
  }
  if (
    (tripType === 'oneway' && journeyIds.length !== 1) ||
    (tripType === 'roundtrip' && journeyIds.length !== 2) ||
    (tripType === 'multi' && (journeyIds.length < 2 || journeyIds.length > 3))
  ) {
    return { ok: false, error: 'Số lượng chặng bay không khớp với loại hành trình đã chọn.' };
  }

  let enrichedList;
  if (isSupabaseEnabled()) {
    const quotedIds = journeyIds.map((id) => `"${String(id).replace(/"/g, '')}"`).join(',');
    const rows = await sbSelect('flight_journeys', {
      select: SB_JOURNEY_SELECT,
      id: `in.(${quotedIds})`,
    });
    enrichedList = rows.map(normalizeSupabaseJourney);
  } else {
    const placeholders = journeyIds.map(() => '?').join(',');
    const rows = await queryAll(
      `SELECT fj.*, ao.city AS origin_city, ad.city AS dest_city
       FROM flight_journeys fj
       JOIN airports ao ON ao.code = fj.origin_code
       JOIN airports ad ON ad.code = fj.dest_code
       WHERE fj.id IN (${placeholders})`,
      journeyIds
    );
    enrichedList = await attachSegmentsToJourneys(rows);
  }

  const byId = new Map(enrichedList.map((r) => [r.id, r]));
  const ordered = [];
  for (const id of journeyIds) {
    const row = byId.get(id);
    if (!row) {
      return { ok: false, error: `Không tìm thấy chặng bay "${id}" trong dữ liệu.` };
    }
    ordered.push(row);
  }

  const nowMs = Date.now();
  if (Number(ordered[0].dep_utc_ms) <= nowMs) {
    return { ok: false, error: 'Chuyến bay đầu tiên đã qua giờ khởi hành theo thời gian hiện tại.' };
  }

  if (tripType === 'roundtrip') {
    if (ordered[1].origin_code !== ordered[0].dest_code || ordered[1].dest_code !== ordered[0].origin_code) {
      return { ok: false, error: 'Chiều đi và chiều về của vé khứ hồi không khớp cặp sân bay.' };
    }
  }

  for (let i = 1; i < ordered.length; i++) {
    if (Number(ordered[i].dep_utc_ms) < Number(ordered[i - 1].arr_utc_ms) + MIN_LEG_GAP_MS) {
      return { ok: false, error: 'Thời gian giữa các chặng bay không hợp lệ hoặc bị chồng chéo.' };
    }
  }

  return {
    ok: true,
    itinerary: buildItineraryRecord(tripType, ordered),
  };
}

export async function getAirportByCode(code) {
  if (isSupabaseEnabled()) {
    const rows = await sbSelect('airports', { select: '*', code: `eq.${code}`, limit: 1 });
    return rows[0] || null;
  }
  return queryOne('SELECT * FROM airports WHERE code = ?', [code]);
}
