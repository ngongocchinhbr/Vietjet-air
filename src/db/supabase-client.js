/**
 * Lightweight Supabase PostgREST client using browser fetch (no external SDK required).
 */

import { SUPABASE_CONFIG } from '../config/supabase-config.js';

const SESSION_STORAGE_KEY = 'vietjet_demo_supabase_session_id';

export function isSupabaseEnabled() {
  return Boolean(
    SUPABASE_CONFIG.enabled &&
    SUPABASE_CONFIG.url &&
    SUPABASE_CONFIG.publishableKey
  );
}

/**
 * Returns a stable per-browser-profile session_id for cart_items and registrations.
 */
export function getSessionId() {
  try {
    let sid = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!sid) {
      sid = (window.crypto && typeof window.crypto.randomUUID === 'function')
        ? `sess_${window.crypto.randomUUID()}`
        : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(SESSION_STORAGE_KEY, sid);
    }
    return sid;
  } catch {
    return 'default';
  }
}

function buildHeaders(extra = {}) {
  const key = SUPABASE_CONFIG.publishableKey;
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function requestRest(path, { method = 'GET', body = undefined, headers = {} } = {}) {
  const base = SUPABASE_CONFIG.url.replace(/\/+$/, '');
  const url = `${base}/rest/v1/${path.replace(/^\/+/, '')}`;
  const res = await fetch(url, {
    method,
    cache: 'no-store',
    headers: buildHeaders(headers),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    let detail = '';
    try {
      const errJson = await res.json();
      detail = errJson?.message || errJson?.error || JSON.stringify(errJson);
    } catch {
      detail = await res.text().catch(() => '');
    }
    throw new Error(`Supabase lỗi (${res.status}): ${detail || res.statusText}`);
  }

  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export async function sbSelect(table, queryParams = {}) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(queryParams)) {
    if (v !== undefined && v !== null && v !== '') {
      params.append(k, String(v));
    }
  }
  const qs = params.toString();
  const rows = await requestRest(qs ? `${table}?${qs}` : table, { method: 'GET' });
  return Array.isArray(rows) ? rows : [];
}

export async function sbInsert(table, payload, { returnRows = true, upsertOnConflict = null } = {}) {
  const preferParts = [];
  if (returnRows) preferParts.push('return=representation');
  if (upsertOnConflict) preferParts.push('resolution=merge-duplicates');

  const path = upsertOnConflict ? `${table}?on_conflict=${encodeURIComponent(upsertOnConflict)}` : table;
  return requestRest(path, {
    method: 'POST',
    body: payload,
    headers: preferParts.length ? { Prefer: preferParts.join(',') } : {},
  });
}

export async function sbUpdate(table, filtersQuery, patchBody, { returnRows = false } = {}) {
  const headers = returnRows ? { Prefer: 'return=representation' } : {};
  return requestRest(`${table}?${filtersQuery}`, {
    method: 'PATCH',
    body: patchBody,
    headers,
  });
}

export async function sbDelete(table, filtersQuery) {
  return requestRest(`${table}?${filtersQuery}`, {
    method: 'DELETE',
  });
}
