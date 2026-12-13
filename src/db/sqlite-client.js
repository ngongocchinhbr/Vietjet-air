/**
 * Singleton SQLite client powered by sql.js (WASM) + IndexedDB persistence.
 * Provides serialized write mutex to avoid race conditions across operations.
 */

import { loadDbBytes, saveDbBytes } from './idb-store.js';
import { SCHEMA_SQL } from './schema.js';
import { runSeedIfNeeded } from './seed.js';

let initPromise = null;
let dbInstance = null;
let writeQueue = Promise.resolve();

function loadSqlJsScript() {
  if (typeof window.initSqlJs === 'function') {
    return Promise.resolve(window.initSqlJs);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-sqljs="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.initSqlJs));
      existing.addEventListener('error', () => reject(new Error('Không thể tải vendor/sql-wasm.js')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'vendor/sql-wasm.js';
    script.dataset.sqljs = 'true';
    script.onload = () => {
      if (typeof window.initSqlJs === 'function') {
        resolve(window.initSqlJs);
      } else {
        reject(new Error('sql-wasm.js đã tải nhưng thiếu initSqlJs.'));
      }
    };
    script.onerror = () => reject(new Error('Không thể tải thư viện SQLite (vendor/sql-wasm.js).'));
    document.head.appendChild(script);
  });
}

async function fetchPrebuiltDbBytes() {
  try {
    const res = await fetch('data/vietjet.db', { cache: 'no-store' });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return buf.byteLength > 0 ? new Uint8Array(buf) : null;
  } catch {
    return null;
  }
}

async function computeBytesSignature(bytes) {
  if (window.crypto?.subtle) {
    try {
      const digest = await window.crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fall through to deterministic FNV-1a fallback
    }
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i++) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= bytes[i] ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${bytes.length}:${h1 >>> 0}:${h2 >>> 0}`;
}

function readMeta(db, key) {
  try {
    const stmt = db.prepare('SELECT value FROM seed_meta WHERE key = ?');
    stmt.bind([key]);
    const val = stmt.step() ? stmt.get()[0] : null;
    stmt.free();
    return val;
  } catch {
    return null;
  }
}

function writeMeta(db, key, value) {
  const stmt = db.prepare('INSERT OR REPLACE INTO seed_meta (key, value) VALUES (?, ?)');
  stmt.run([key, String(value)]);
  stmt.free();
}

function readRowsFromDb(db, sql) {
  try {
    const stmt = db.prepare(sql);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  } catch {
    return [];
  }
}

function extractUserState(db) {
  return {
    cartItems: readRowsFromDb(db, 'SELECT * FROM cart_items ORDER BY id ASC'),
    registrations: readRowsFromDb(db, 'SELECT * FROM registrations ORDER BY id ASC'),
    registrationItems: readRowsFromDb(db, 'SELECT * FROM registration_items ORDER BY id ASC'),
  };
}

function resolveUpdatedCartUnitPrice(db, item) {
  try {
    const meta = JSON.parse(item.meta_json || '{}');
    if (item.item_type === 'tour' && meta.departureId) {
      const stmt = db.prepare('SELECT price_vnd FROM tour_departures WHERE id = ?');
      stmt.bind([meta.departureId]);
      const row = stmt.step() ? stmt.getAsObject() : null;
      stmt.free();
      if (row && row.price_vnd !== null && row.price_vnd !== undefined) {
        return Number(row.price_vnd);
      }
    } else if (item.item_type === 'flight' && Array.isArray(meta.journeyIds) && meta.journeyIds.length) {
      const col = meta.cabin === 'business' ? 'business_price' : 'economy_price';
      const placeholders = meta.journeyIds.map(() => '?').join(',');
      const stmt = db.prepare(`SELECT ${col} AS price FROM flight_journeys WHERE id IN (${placeholders})`);
      stmt.bind(meta.journeyIds);
      let sum = 0;
      let count = 0;
      let valid = true;
      while (stmt.step()) {
        const r = stmt.getAsObject();
        if (r.price === null || r.price === undefined) {
          valid = false;
          break;
        }
        sum += Number(r.price);
        count++;
      }
      stmt.free();
      if (valid && count === meta.journeyIds.length) {
        return sum;
      }
    }
  } catch {
    // Keep existing unit_price if meta cannot be parsed
  }
  return Number(item.unit_price);
}

function restoreUserState(db, backup) {
  if (!backup) return;
  db.exec('BEGIN TRANSACTION;');
  try {
    db.exec('DELETE FROM cart_items; DELETE FROM registration_items; DELETE FROM registrations;');

    const insCart = db.prepare(
      `INSERT INTO cart_items (
        id, item_type, item_key, title, subtitle, meta_json, unit_price, passengers, earliest_dep_utc_ms, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const c of backup.cartItems) {
      const refreshedPrice = resolveUpdatedCartUnitPrice(db, c);
      insCart.run([
        c.id, c.item_type, c.item_key, c.title, c.subtitle,
        c.meta_json, refreshedPrice, c.passengers, c.earliest_dep_utc_ms, c.created_at,
      ]);
    }
    insCart.free();

    const insReg = db.prepare(
      `INSERT INTO registrations (
        id, reg_code, created_at, total_passengers, total_amount, email_mode, email_status, email_message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const r of backup.registrations) {
      insReg.run([
        r.id, r.reg_code, r.created_at, r.total_passengers, r.total_amount,
        r.email_mode, r.email_status, r.email_message,
      ]);
    }
    insReg.free();

    const insRegItem = db.prepare(
      `INSERT INTO registration_items (
        id, registration_id, item_type, title, subtitle, unit_price, passengers, line_total
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const ri of backup.registrationItems) {
      insRegItem.run([
        ri.id, ri.registration_id, ri.item_type, ri.title, ri.subtitle,
        ri.unit_price, ri.passengers, ri.line_total,
      ]);
    }
    insRegItem.free();

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export async function getDb() {
  if (dbInstance) return dbInstance;
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const initSqlJs = await loadSqlJsScript();
        const SQL = await initSqlJs({
          locateFile: (file) => `vendor/${file}`,
        });
        const [existingBytes, prebuiltBytes] = await Promise.all([
          loadDbBytes(),
          fetchPrebuiltDbBytes(),
        ]);
        const prebuiltSig = prebuiltBytes ? await computeBytesSignature(prebuiltBytes) : null;

        let db;
        let shouldPersist = false;

        if (existingBytes) {
          const cachedDb = new SQL.Database(existingBytes);
          const storedSig = readMeta(cachedDb, 'db_file_sha256');
          if (prebuiltBytes && prebuiltSig && prebuiltSig !== storedSig) {
            // File data/vietjet.db on disk changed: reload catalog from .db and preserve cart/registrations
            const backup = extractUserState(cachedDb);
            cachedDb.close();
            db = new SQL.Database(prebuiltBytes);
            db.exec(SCHEMA_SQL);
            restoreUserState(db, backup);
            writeMeta(db, 'db_file_sha256', prebuiltSig);
            shouldPersist = true;
          } else {
            db = cachedDb;
            db.exec(SCHEMA_SQL);
          }
        } else {
          db = prebuiltBytes ? new SQL.Database(prebuiltBytes) : new SQL.Database();
          db.exec(SCHEMA_SQL);
          if (prebuiltSig) {
            writeMeta(db, 'db_file_sha256', prebuiltSig);
          }
          shouldPersist = true;
        }

        const beforeBytesLen = existingBytes ? existingBytes.byteLength : 0;
        runSeedIfNeeded(db);
        const exported = db.export();
        if (shouldPersist || !existingBytes || exported.byteLength !== beforeBytesLen) {
          await saveDbBytes(exported);
        }
        dbInstance = db;
        return dbInstance;
      } catch (err) {
        initPromise = null;
        throw err;
      }
    })();
  }
  return initPromise;
}

/**
 * Executes a parameterized SELECT query and returns an array of plain objects.
 */
export async function queryAll(sql, params = []) {
  const db = await getDb();
  const stmt = db.prepare(sql);
  try {
    if (params.length) stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

/**
 * Executes a parameterized SELECT query and returns the first row or null.
 */
export async function queryOne(sql, params = []) {
  const rows = await queryAll(sql, params);
  return rows.length ? rows[0] : null;
}

/**
 * Runs a write callback inside a serialized mutex, exports SQLite bytes,
 * and awaits IndexedDB persistence BEFORE resolving.
 */
export async function runWriteAndPersist(fn) {
  const next = writeQueue.then(async () => {
    const db = await getDb();
    const result = await fn(db);
    const bytes = db.export();
    await saveDbBytes(bytes);
    return result;
  });
  writeQueue = next.catch(() => {});
  return next;
}
