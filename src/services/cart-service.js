/**
 * Cart management, SQLite persistence, authoritative price recalculation,
 * non-PII registration snapshot creation, and EmailJS trigger.
 */

import { queryAll, queryOne, runWriteAndPersist } from '../db/sqlite-client.js';
import { loadAndValidateItineraryByIds } from './flight-service.js';
import { getTourDetail } from './tour-service.js';
import { formatDateVN, getTodayVN } from './date-utils.js';
import { sendRegistrationEmail } from './email-service.js';

export async function getCartItems() {
  const rows = await queryAll('SELECT * FROM cart_items ORDER BY id DESC');
  const nowMs = Date.now();
  return rows.map((row) => {
    let meta = {};
    try {
      meta = JSON.parse(row.meta_json || '{}');
    } catch {
      meta = {};
    }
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
  const row = await queryOne('SELECT COALESCE(SUM(passengers), 0) AS total FROM cart_items');
  return Number(row?.total || 0);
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
  return runWriteAndPersist((db) => {
    const upd = db.prepare('UPDATE cart_items SET passengers = ? WHERE id = ?');
    upd.run([pax, Number(cartItemId)]);
    upd.free();
  });
}

export async function removeCartItem(cartItemId) {
  return runWriteAndPersist((db) => {
    const del = db.prepare('DELETE FROM cart_items WHERE id = ?');
    del.run([Number(cartItemId)]);
    del.free();
  });
}

export async function clearCart() {
  return runWriteAndPersist((db) => {
    db.exec('DELETE FROM cart_items;');
  });
}

export async function getLatestRegistration() {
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
 * Recalculates prices from SQLite, validates expiry, saves non-PII snapshot,
 * clears cart, persists to IndexedDB, and THEN calls EmailJS adapter.
 */
export async function submitRegistration(contact) {
  const items = await getCartItems();
  if (!items.length) {
    throw new Error('Giỏ hàng đang trống. Vui lòng chọn chuyến bay hoặc tour trước khi đăng ký.');
  }

  // Authoritative re-verification against SQLite source tables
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

  // Save non-PII snapshot & clear cart atomically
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

  // Trigger EmailJS AFTER snapshot saved successfully
  const emailResult = await sendRegistrationEmail({
    regCode,
    contact,
    items: verifiedItems,
    totalPassengers,
    totalAmount,
    createdAt,
  });

  // Persist email status (non-PII)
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
