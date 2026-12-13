-- ============================================================================
-- 01_schema.sql — Schema PostgreSQL cho Supabase (Vietjet Travel Demo)
-- Chạy file này ĐẦU TIÊN trong Supabase SQL Editor.
-- Lưu ý: Không lưu thông tin định danh cá nhân (PII) trong database.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.seed_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.airports (
  code TEXT PRIMARY KEY,
  city TEXT NOT NULL,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  utc_offset_min INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS public.airlines (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  short_desc TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.flight_journeys (
  id TEXT PRIMARY KEY,
  origin_code TEXT NOT NULL REFERENCES public.airports(code),
  dest_code TEXT NOT NULL REFERENCES public.airports(code),
  dep_local_date DATE NOT NULL,
  dep_local_time TEXT NOT NULL,
  arr_local_date DATE NOT NULL,
  arr_local_time TEXT NOT NULL,
  dep_utc_ms BIGINT NOT NULL,
  arr_utc_ms BIGINT NOT NULL,
  duration_min INTEGER NOT NULL,
  stops INTEGER NOT NULL DEFAULT 0,
  primary_airline_code TEXT NOT NULL REFERENCES public.airlines(code),
  economy_price BIGINT,
  business_price BIGINT,
  services_json JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS public.flight_segments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  journey_id TEXT NOT NULL REFERENCES public.flight_journeys(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  airline_code TEXT NOT NULL REFERENCES public.airlines(code),
  flight_number TEXT NOT NULL,
  aircraft TEXT NOT NULL,
  origin_code TEXT NOT NULL REFERENCES public.airports(code),
  dest_code TEXT NOT NULL REFERENCES public.airports(code),
  dep_local_date DATE NOT NULL,
  dep_local_time TEXT NOT NULL,
  arr_local_date DATE NOT NULL,
  arr_local_time TEXT NOT NULL,
  dep_utc_ms BIGINT NOT NULL,
  arr_utc_ms BIGINT NOT NULL,
  duration_min INTEGER NOT NULL,
  layover_min INTEGER NOT NULL DEFAULT 0,
  economy_baggage TEXT NOT NULL,
  business_baggage TEXT NOT NULL,
  UNIQUE (journey_id, seq)
);

CREATE TABLE IF NOT EXISTS public.tours (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  tour_operator TEXT NOT NULL,
  duration_days INTEGER NOT NULL,
  duration_nights INTEGER NOT NULL,
  image_url TEXT NOT NULL,
  summary TEXT NOT NULL,
  included_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  excluded_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  itinerary_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  featured_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS public.tour_departures (
  id TEXT PRIMARY KEY,
  tour_id TEXT NOT NULL REFERENCES public.tours(id) ON DELETE CASCADE,
  departure_date DATE NOT NULL,
  airline_code TEXT NOT NULL REFERENCES public.airlines(code),
  flight_number TEXT NOT NULL,
  aircraft TEXT NOT NULL,
  origin_code TEXT NOT NULL REFERENCES public.airports(code),
  dest_code TEXT NOT NULL REFERENCES public.airports(code),
  dep_local_date DATE NOT NULL,
  dep_local_time TEXT NOT NULL,
  arr_local_date DATE NOT NULL,
  arr_local_time TEXT NOT NULL,
  dep_utc_ms BIGINT NOT NULL,
  arr_utc_ms BIGINT NOT NULL,
  duration_min INTEGER NOT NULL,
  return_flight_number TEXT,
  return_aircraft TEXT,
  return_dep_local_date DATE,
  return_dep_local_time TEXT,
  return_arr_local_date DATE,
  return_arr_local_time TEXT,
  price_vnd BIGINT NOT NULL,
  seats_sample INTEGER NOT NULL DEFAULT 12
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id TEXT NOT NULL DEFAULT 'default',
  item_type TEXT NOT NULL CHECK (item_type IN ('flight', 'tour')),
  item_key TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  unit_price BIGINT NOT NULL,
  passengers INTEGER NOT NULL CHECK (passengers BETWEEN 1 AND 9),
  earliest_dep_utc_ms BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, item_key)
);

-- Bảng snapshot đăng ký KHÔNG chứa PII (không họ tên, email, SĐT)
CREATE TABLE IF NOT EXISTS public.registrations (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id TEXT NOT NULL DEFAULT 'default',
  reg_code TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  total_passengers INTEGER NOT NULL,
  total_amount BIGINT NOT NULL,
  email_mode TEXT NOT NULL,
  email_status TEXT NOT NULL,
  email_message TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.registration_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  registration_id BIGINT NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('flight', 'tour')),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  unit_price BIGINT NOT NULL,
  passengers INTEGER NOT NULL,
  line_total BIGINT NOT NULL
);

-- Indexes phục vụ truy vấn nhanh
CREATE INDEX IF NOT EXISTS idx_fj_route_date
  ON public.flight_journeys (origin_code, dest_code, dep_local_date);

CREATE INDEX IF NOT EXISTS idx_fj_dep_utc
  ON public.flight_journeys (dep_utc_ms);

CREATE INDEX IF NOT EXISTS idx_fs_journey
  ON public.flight_segments (journey_id, seq);

CREATE INDEX IF NOT EXISTS idx_td_tour_date
  ON public.tour_departures (tour_id, departure_date);

CREATE INDEX IF NOT EXISTS idx_cart_session
  ON public.cart_items (session_id);

CREATE INDEX IF NOT EXISTS idx_reg_items_reg_id
  ON public.registration_items (registration_id);
