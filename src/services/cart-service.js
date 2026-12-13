/**
 * Cart management, authoritative price recalculation,
 * non-PII registration snapshot creation, and EmailJS trigger.
 * Supports Supabase (when SUPABASE_CONFIG.enabled) or local SQLite (sql.js).
 */

import { queryAll, queryOne, runWriteAndPersist } from '../db/sqlite-client.js';
import {
  isSupabaseEnabled,
  getSessionId,
  sbSelect,
  sbInsert,
  sbUpdate,
  sbDelete,
} from '../db/supabase-client.js';
import { loadAndValidateItineraryByIds } from './flight-service.js';
import { getTourDetail } from './tour-service.js';
import { formatDateVN, getTodayVN } from './date-utils.js';
import { sendRegistrationEmail } from './email-service.js';

function parseMeta(val) {
  if (val && typeof val === 'object') return val;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val || '{}');
    } catch {
      return {};
    }
  }
  return {};
}

export async function getCartItems() {
  let rows;
  if (isSupabaseEnabled()) {
    const sid = getSessionId();
    rows = await sbSelect('cart_items', {
      select: '*',
      session_id: `eq.${sid}`,
      order: 'id.desc',
    });
  } else {
    rows = await queryAll('SELECT * FROM cart_items ORDER BY id DESC');
  }

  const nowMs = Date.now();
  return rows.map((row) => {
    const meta = parseMeta(row.meta_json);
    const isExpired = Number(row.earliest_dep_utc_ms) <= nowMs;
    return {
      ...row,
      meta,
      isExpired,
      lineTotal: Number(row.unit_price) * Number(row.passengers),
    };
  });
}

export async function getCartCount() {
  if (isSupabaseEnabled()) {
    const sid = getSessionId();
    const rows = await sbSelect('cart_items', {
      select: 'passengers',
      session_id: `eq.${sid}`,
    });
    return rows.reduce((sum, r) => sum + Number(r.passengers || 0), 0);
  }
  const row = await queryOne('SELECT COALESCE(SUM(passengers), 0) AS total FROM cart_items');
  return Number(row?.total || 0);
}

async function upsertCartItemSupabase({ itemType, itemKey, title, subtitle, meta, unitPrice, pax, earliestDepUtcMs }) {
  const sid = getSessionId();
  const existingRows = await sbSelect('cart_items', {
    select: 'id,passengers',
    session_id: `eq.${sid}`,
    item_key: `eq.${itemKey}`,
    limit: 1,
  });
  const existing = existingRows[0];

  if (existing) {
    const nextPax = Math.min(9, Number(existing.passengers) + pax);
    await sbUpdate('cart_items', `id=eq.${existing.id}`, {
      passengers: nextPax,
      unit_price: unitPrice,
      earliest_dep_utc_ms: earliestDepUtcMs,
      title,
      subtitle,
      meta_json: meta,
    });
  } else {
    await sbInsert('cart_items', {
      session_id: sid,
      item_type: itemType,
      item_key: itemKey,
      title,
      subtitle,
      meta_json: meta,
      unit_price: unitPrice,
      passengers: pax,
      earliest_dep_utc_ms: earliestDepUtcMs,
    });
  }
}

export async function addFlightToCart({ tripType, journeyIds, cabin, passengers }) {
  const pax = Math.max(1, Math.min(9, Math.round(Number(passengers) || 1)));
  if (cabin !== 'economy' && cabin !== 'business') {
    throw new Error('Hạng dịch vụ không hợp lệ.');
  }

  const check = await loadAndValidateItineraryByIds(tripType, journeyIds);
  if (!check.ok) {
    throw new Error(check.error);
  }
  const it = check.itinerary;
  const unitPrice = cabin === 'business' ? it.businessTotal : it.economyTotal;
  if (unitPrice === null || unitPrice === undefined) {
    throw new Error('Hành trình đã chọn không hỗ trợ hạng dịch vụ này.');
  }

  const tripLabelMap = {
    oneway: 'Một chiều',
    roundtrip: 'Khứ hồi',
    multi: 'Nhiều thành phố',
  };
  const routeSummary = it.legs.map((l) => `${l.origin_code}→${l.dest_code}`).join(' • ');
  const cabinLabel = cabin === 'business' ? 'Thương gia' : 'Phổ thông';
  const airlinesText = it.airlines.map((a) => a.name).join(', ');
  const firstDate = formatDateVN(it.legs[0].dep_local_date);

  const title = `Chuyến bay ${routeSummary} (${tripLabelMap[tripType]})`;
  const subtitle = `Hạng ${cabinLabel} • ${airlinesText} • Khởi hành ${firstDate}`;
  const itemKey = `flight:${tripType}:${journeyIds.join(',')}:${cabin}`;
  const meta = {
    tripType,
    journeyIds,
    cabin,
    cabinLabel,
    airlines: airlinesText,
    depDate: it.legs[0].dep_local_date,
  };

  if (isSupabaseEnabled()) {
    return upsertCartItemSupabase({
      itemType: 'flight',
      itemKey,
      title,
      subtitle,
      meta,
      unitPrice,
      pax,
      earliestDepUtcMs: it.firstDepUtcMs,
    });
  }

  return runWriteAndPersist((db) => {
    const stmt = db.prepare('SELECT id, passengers FROM cart_items WHERE item_key = ?');
    stmt.bind([itemKey]);
    const existing = stmt.step() ? stmt.getAsObject() : null;
    stmt.free();

    const nowIso = new Date().toISOString();
    if (existing) {
      const nextPax = Math.min(9, Number(existing.passengers) + pax);
      const upd = db.prepare(
        'UPDATE cart_items SET passengers = ?, unit_price = ?, earliest_dep_utc_ms = ?, title = ?, subtitle = ?, meta_json = ? WHERE id = ?'
      );
      upd.run([nextPax, unitPrice, it.firstDepUtcMs, title, subtitle, JSON.stringify(meta), existing.id]);
      upd.free();
    } else {
      const ins = db.prepare(
        `INSERT INTO cart_items (
          item_type, item_key, title, subtitle, meta_json, unit_price, passengers, earliest_dep_utc_ms, created_at
        ) VALUES ('flight', ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      ins.run([itemKey, title, subtitle, JSON.stringify(meta), unitPrice, pax, it.firstDepUtcMs, nowIso]);
      ins.free();
    }
  });
}

export async function addTourToCart({ tourId, departureId, passengers }) {
  const pax = Math.max(1, Math.min(9, Math.round(Number(passengers) || 1)));
  const detail = await getTourDetail(tourId, departureId);
  if (!detail.ok || !detail.selectedDeparture) {
    throw new Error(detail.error || 'Lịch khởi hành tour không khả dụng.');
  }

  const { tour, selectedDeparture: dep } = detail;
  const itemKey = `tour:${tour.id}:${dep.id}`;
  const title = `Tour: ${tour.title}`;
  const subtitle = `${tour.tour_operator} • ${dep.airline_name} • Khởi hành ${formatDateVN(dep.departure_date)} (${tour.duration_days}N${tour.duration_nights}Đ)`;
  const unitPrice = Number(dep.price_vnd);
  const meta = {
    tourId: tour.id,
    departureId: dep.id,
    tourOperator: tour.tour_operator,
    airlineName: dep.airline_name,
    departureDate: dep.departure_date,
  };

  if (isSupabaseEnabled()) {
    return upsertCartItemSupabase({
      itemType: 'tour',
      itemKey,
      title,
      subtitle,
      meta,
      unitPrice,
      pax,
      earliestDepUtcMs: Number(dep.dep_utc_ms),
    });
  }

  return runWriteAndPersist((db) => {
    const stmt = db.prepare('SELECT id, passengers FROM cart_items WHERE item_key = ?');
    stmt.bind([itemKey]);
    const existing = stmt.step() ? stmt.getAsObject() : null;
    stmt.free();

    const nowIso = new Date().toISOString();
    if (existing) {
      const nextPax = Math.min(9, Number(existing.passengers) + pax);
      const upd = db.prepare(
        'UPDATE cart_items SET passengers = ?, unit_price = ?, earliest_dep_utc_ms = ?, title = ?, subtitle = ?, meta_json = ? WHERE id = ?'
      );
      upd.run([nextPax, unitPrice, Number(dep.dep_utc_ms), title, subtitle, JSON.stringify(meta), existing.id]);
      upd.free();
    } else {
      const ins = db.prepare(
        `INSERT INTO cart_items (
          item_type, item_key, title, subtitle, meta_json, unit_price, passengers, earliest_dep_utc_ms, created_at
        ) VALUES ('tour', ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      ins.run([itemKey, title, subtitle, JSON.stringify(meta), unitPrice, pax, Number(dep.dep_utc_ms), nowIso]);
      ins.free();
    }
  });
}

export async function updateCartItemPassengers(cartItemId, passengers) {
  const pax = Math.max(1, Math.min(9, Math.round(Number(passengers) || 1)));
  if (isSupabaseEnabled()) {
    const sid = getSessionId();
    return sbUpdate('cart_items', `id=eq.${Number(cartItemId)}&session_id=eq.${encodeURIComponent(sid)}`, {
      passengers: pax,
    });
  }
  return runWriteAndPersist((db) => {
    const upd = db.prepare('UPDATE cart_items SET passengers = ? WHERE id = ?');
    upd.run([pax, Number(cartItemId)]);
    upd.free();
  });
}

export async function removeCartItem(cartItemId) {
  if (isSupabaseEnabled()) {
    const sid = getSessionId();
    return sbDelete('cart_items', `id=eq.${Number(cartItemId)}&session_id=eq.${encodeURIComponent(sid)}`);
  }
  return runWriteAndPersist((db) => {
    const del = db.prepare('DELETE FROM cart_items WHERE id = ?');
    del.run([Number(cartItemId)]);
    del.free();
  });
}

export async function clearCart() {
  if (isSupabaseEnabled()) {
    const sid = getSessionId();
    return sbDelete('cart_items', `session_id=eq.${encodeURIComponent(sid)}`);
  }
  return runWriteAndPersist((db) => {
    db.exec('DELETE FROM cart_items;');
  });
}

export async function getLatestRegistration() {
  if (isSupabaseEnabled()) {
    const sid = getSessionId();
    const regs = await sbSelect('registrations', {
      select: '*,items:registration_items(*)',
      session_id: `eq.${sid}`,
      order: 'id.desc',
      limit: 1,
    });
    return regs[0] || null;
  }
  const reg = await queryOne('SELECT * FROM registrations ORDER BY id DESC LIMIT 1');
  if (!reg) return null;
  const items = await queryAll(
    'SELECT * FROM registration_items WHERE registration_id = ? ORDER BY id ASC',
    [reg.id]
  );
  return { ...reg, items };
}

function generateRegCode() {
  const datePart = getTodayVN().replace(/-/g, '');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 4; i++) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }
  return `VJ-DEMO-${datePart}-${rand}`;
}

/**
 * Recalculates prices from database, validates expiry, saves non-PII snapshot,
 * clears cart, and THEN calls EmailJS adapter.
 */
export async function submitRegistration(contact) {
  const items = await getCartItems();
  if (!items.length) {
    throw new Error('Giỏ hàng đang trống. Vui lòng chọn chuyến bay hoặc tour trước khi đăng ký.');
  }

  const verifiedItems = [];
  for (const item of items) {
    if (item.isExpired) {
      throw new Error(`Mục "${item.title}" đã qua ngày/giờ khởi hành. Vui lòng xóa mục hết hạn trước khi đăng ký.`);
    }
    if (item.item_type === 'flight') {
      const check = await loadAndValidateItineraryByIds(item.meta.tripType, item.meta.journeyIds);
      if (!check.ok) {
        throw new Error(`Mục "${item.title}" không còn hợp lệ: ${check.error}`);
      }
      const price = item.meta.cabin === 'business'
        ? check.itinerary.businessTotal
        : check.itinerary.economyTotal;
      if (price === null || price === undefined) {
        throw new Error(`Hạng vé của "${item.title}" không còn khả dụng.`);
      }
      verifiedItems.push({
        itemType: 'flight',
        title: item.title,
        subtitle: item.subtitle,
        unitPrice: Number(price),
        passengers: Number(item.passengers),
        lineTotal: Number(price) * Number(item.passengers),
      });
    } else if (item.item_type === 'tour') {
      const detail = await getTourDetail(item.meta.tourId, item.meta.departureId);
      if (!detail.ok || !detail.selectedDeparture) {
        throw new Error(`Mục "${item.title}" không còn lịch khởi hành hợp lệ.`);
      }
      const price = Number(detail.selectedDeparture.price_vnd);
      verifiedItems.push({
        itemType: 'tour',
        title: item.title,
        subtitle: item.subtitle,
        unitPrice: price,
        passengers: Number(item.passengers),
        lineTotal: price * Number(item.passengers),
      });
    }
  }

  const totalPassengers = verifiedItems.reduce((s, x) => s + x.passengers, 0);
  const totalAmount = verifiedItems.reduce((s, x) => s + x.lineTotal, 0);
  const regCode = generateRegCode();
  const createdAt = new Date().toISOString();

  if (isSupabaseEnabled()) {
    const sid = getSessionId();
    const createdRegs = await sbInsert('registrations', {
      session_id: sid,
      reg_code: regCode,
      created_at: createdAt,
      total_passengers: totalPassengers,
      total_amount: totalAmount,
      email_mode: 'pending',
      email_status: 'sending',
      email_message: 'Đang xử lý gửi xác nhận...',
    });
    const regRow = Array.isArray(createdRegs) ? createdRegs[0] : createdRegs;
    const regId = regRow?.id;
    if (!regId) {
      throw new Error('Không thể lưu mã đăng ký lên Supabase.');
    }

    await sbInsert(
      'registration_items',
      verifiedItems.map((vi) => ({
        registration_id: regId,
        item_type: vi.itemType,
        title: vi.title,
        subtitle: vi.subtitle,
        unit_price: vi.unitPrice,
        passengers: vi.passengers,
        line_total: vi.lineTotal,
      })),
      { returnRows: false }
    );

    await clearCart();

    const emailResult = await sendRegistrationEmail({
      regCode,
      contact,
      items: verifiedItems,
      totalPassengers,
      totalAmount,
      createdAt,
    });

    // Update email status best-effort (email or status-update error never cancels saved registration)
    try {
      await sbUpdate('registrations', `id=eq.${regId}`, {
        email_mode: emailResult.mode,
        email_status: emailResult.status,
        email_message: emailResult.message,
      });
    } catch {
      // Non-fatal if UPDATE policy is not enabled
    }

    return {
      regCode,
      createdAt,
      totalPassengers,
      totalAmount,
      items: verifiedItems,
      emailResult,
    };
  }

  // Local SQLite path
  const regId = await runWriteAndPersist((db) => {
    db.exec('BEGIN TRANSACTION;');
    try {
      const insReg = db.prepare(
        `INSERT INTO registrations (
          reg_code, created_at, total_passengers, total_amount, email_mode, email_status, email_message
        ) VALUES (?, ?, ?, ?, 'pending', 'sending', 'Đang xử lý gửi xác nhận...')`
      );
      insReg.run([regCode, createdAt, totalPassengers, totalAmount]);
      insReg.free();

      const idRes = db.exec('SELECT last_insert_rowid()');
      const newId = Number(idRes[0].values[0][0]);

      const insItem = db.prepare(
        `INSERT INTO registration_items (
          registration_id, item_type, title, subtitle, unit_price, passengers, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const vi of verifiedItems) {
        insItem.run([newId, vi.itemType, vi.title, vi.subtitle, vi.unitPrice, vi.passengers, vi.lineTotal]);
      }
      insItem.free();

      db.exec('DELETE FROM cart_items;');
      db.exec('COMMIT;');
      return newId;
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  });

  const emailResult = await sendRegistrationEmail({
    regCode,
    contact,
    items: verifiedItems,
    totalPassengers,
    totalAmount,
    createdAt,
  });

  await runWriteAndPersist((db) => {
    const upd = db.prepare(
      'UPDATE registrations SET email_mode = ?, email_status = ?, email_message = ? WHERE id = ?'
    );
    upd.run([emailResult.mode, emailResult.status, emailResult.message, regId]);
    upd.free();
  });

  return {
    regCode,
    createdAt,
    totalPassengers,
    totalAmount,
    items: verifiedItems,
    emailResult,
  };
}
