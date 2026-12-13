/**
 * Date & Time utilities with strict Vietnam local date handling and UTC duration calculation.
 * Never uses Date.prototype.toISOString().slice(0, 10) for local dates.
 */

export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

/**
 * Returns today's calendar date in Vietnam timezone as YYYY-MM-DD.
 */
export function getTodayVN() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Parses YYYY-MM-DD safely into { year, month, day } or returns null.
 */
export function parseDateStr(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const probe = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() + 1 !== month ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/**
 * Adds `days` calendar days to a YYYY-MM-DD string and returns YYYY-MM-DD.
 */
export function addDaysToDateStr(dateStr, days) {
  const parsed = parseDateStr(dateStr);
  if (!parsed) throw new Error(`Invalid date string: ${dateStr}`);
  const utc = Date.UTC(parsed.year, parsed.month - 1, parsed.day + days, 12, 0, 0);
  const d = new Date(utc);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Returns integer calendar day difference (endDateStr - startDateStr).
 */
export function diffCalendarDays(startDateStr, endDateStr) {
  const s = parseDateStr(startDateStr);
  const e = parseDateStr(endDateStr);
  if (!s || !e) return 0;
  const ms1 = Date.UTC(s.year, s.month - 1, s.day, 12, 0, 0);
  const ms2 = Date.UTC(e.year, e.month - 1, e.day, 12, 0, 0);
  return Math.round((ms2 - ms1) / 86400000);
}

/**
 * Converts airport local date (YYYY-MM-DD) + time (HH:MM) + offset minutes into UTC ms.
 */
export function localDateTimeToUtcMs(dateStr, timeStr, offsetMinutes) {
  const d = parseDateStr(dateStr);
  const tm = /^(\d{2}):(\d{2})$/.exec(String(timeStr).trim());
  if (!d || !tm) throw new Error(`Invalid local datetime: ${dateStr} ${timeStr}`);
  const hh = Number(tm[1]);
  const mm = Number(tm[2]);
  return Date.UTC(d.year, d.month - 1, d.day, hh, mm, 0) - offsetMinutes * 60000;
}

/**
 * Given departure UTC ms and flight duration in minutes + arrival airport offset minutes,
 * computes arrival local date, local time, and UTC ms.
 */
export function computeArrivalLocal(depUtcMs, durationMin, arrOffsetMinutes) {
  const arrUtcMs = depUtcMs + durationMin * 60000;
  const arrLocalMs = arrUtcMs + arrOffsetMinutes * 60000;
  const dt = new Date(arrLocalMs);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  const hh = String(dt.getUTCHours()).padStart(2, '0');
  const mm = String(dt.getUTCMinutes()).padStart(2, '0');
  return {
    arrUtcMs,
    arrLocalDate: `${y}-${m}-${d}`,
    arrLocalTime: `${hh}:${mm}`,
  };
}

/**
 * Formats duration in minutes to Vietnamese short string, e.g. "2g 05p".
 */
export function formatDuration(durationMin) {
  const total = Math.max(0, Math.round(Number(durationMin) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}g ${String(m).padStart(2, '0')}p`;
}

/**
 * Formats YYYY-MM-DD to DD/MM/YYYY for Vietnamese UI.
 */
export function formatDateVN(dateStr) {
  const p = parseDateStr(dateStr);
  if (!p) return String(dateStr || '');
  return `${String(p.day).padStart(2, '0')}/${String(p.month).padStart(2, '0')}/${p.year}`;
}

/**
 * Extracts hour (0-23) from HH:MM.
 */
export function getHourFromTimeStr(timeStr) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(timeStr || ''));
  return m ? Number(m[1]) : 0;
}

/**
 * Checks whether local time HH:MM falls into slot ('00-06', '06-12', '12-18', '18-24').
 * Lower bound inclusive, upper bound exclusive.
 */
export function matchesTimeSlot(timeStr, slot) {
  const h = getHourFromTimeStr(timeStr);
  switch (slot) {
    case '00-06': return h >= 0 && h < 6;
    case '06-12': return h >= 6 && h < 12;
    case '12-18': return h >= 12 && h < 18;
    case '18-24': return h >= 18 && h < 24;
    default: return false;
  }
}
