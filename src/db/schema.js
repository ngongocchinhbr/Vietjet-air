/**
 * Idempotent SQLite schema for Vietjet Demo.
 * Strictly avoids storing PII in SQLite.
 */

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS seed_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS airports (
  code TEXT PRIMARY KEY,
  city TEXT NOT NULL,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  utc_offset_min INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS airlines (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  short_desc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flight_journeys (
  id TEXT PRIMARY KEY,
  origin_code TEXT NOT NULL,
  dest_code TEXT NOT NULL,
  dep_local_date TEXT NOT NULL,
  dep_local_time TEXT NOT NULL,
  arr_local_date TEXT NOT NULL,
  arr_local_time TEXT NOT NULL,
  dep_utc_ms INTEGER NOT NULL,
  arr_utc_ms INTEGER NOT NULL,
  duration_min INTEGER NOT NULL,
  stops INTEGER NOT NULL,
  primary_airline_code TEXT NOT NULL,
  economy_price INTEGER,
  business_price INTEGER,
  services_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flight_segments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  journey_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  airline_code TEXT NOT NULL,
  flight_number TEXT NOT NULL,
  aircraft TEXT NOT NULL,
  origin_code TEXT NOT NULL,
  dest_code TEXT NOT NULL,
  dep_local_date TEXT NOT NULL,
  dep_local_time TEXT NOT NULL,
  arr_local_date TEXT NOT NULL,
  arr_local_time TEXT NOT NULL,
  dep_utc_ms INTEGER NOT NULL,
  arr_utc_ms INTEGER NOT NULL,
  duration_min INTEGER NOT NULL,
  layover_min INTEGER NOT NULL DEFAULT 0,
  economy_baggage TEXT NOT NULL,
  business_baggage TEXT NOT NULL,
  UNIQUE(journey_id, seq)
);

CREATE TABLE IF NOT EXISTS tours (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  tour_operator TEXT NOT NULL,
  duration_days INTEGER NOT NULL,
  duration_nights INTEGER NOT NULL,
  image_url TEXT NOT NULL,
  summary TEXT NOT NULL,
  included_json TEXT NOT NULL,
  excluded_json TEXT NOT NULL,
  itinerary_json TEXT NOT NULL,
  featured_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tour_departures (
  id TEXT PRIMARY KEY,
  tour_id TEXT NOT NULL,
  departure_date TEXT NOT NULL,
  airline_code TEXT NOT NULL,
  flight_number TEXT NOT NULL,
  aircraft TEXT NOT NULL,
  origin_code TEXT NOT NULL,
  dest_code TEXT NOT NULL,
  dep_local_date TEXT NOT NULL,
  dep_local_time TEXT NOT NULL,
  arr_local_date TEXT NOT NULL,
  arr_local_time TEXT NOT NULL,
  dep_utc_ms INTEGER NOT NULL,
  arr_utc_ms INTEGER NOT NULL,
  duration_min INTEGER NOT NULL,
  return_flight_number TEXT,
  return_aircraft TEXT,
  return_dep_local_date TEXT,
  return_dep_local_time TEXT,
  return_arr_local_date TEXT,
  return_arr_local_time TEXT,
  price_vnd INTEGER NOT NULL,
  seats_sample INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cart_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_type TEXT NOT NULL CHECK(item_type IN ('flight', 'tour')),
  item_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  meta_json TEXT NOT NULL,
  unit_price INTEGER NOT NULL,
  passengers INTEGER NOT NULL CHECK(passengers BETWEEN 1 AND 9),
  earliest_dep_utc_ms INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reg_code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  total_passengers INTEGER NOT NULL,
  total_amount INTEGER NOT NULL,
  email_mode TEXT NOT NULL,
  email_status TEXT NOT NULL,
  email_message TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS registration_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  registration_id INTEGER NOT NULL,
  item_type TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  unit_price INTEGER NOT NULL,
  passengers INTEGER NOT NULL,
  line_total INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fj_route_date ON flight_journeys(origin_code, dest_code, dep_local_date);
CREATE INDEX IF NOT EXISTS idx_fs_journey ON flight_segments(journey_id, seq);
CREATE INDEX IF NOT EXISTS idx_td_tour ON tour_departures(tour_id, departure_date);
`;
