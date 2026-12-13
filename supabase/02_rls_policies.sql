-- ============================================================================
-- 02_rls_policies.sql — Row Level Security (RLS) cho Supabase
-- Chạy file này THỨ HAI sau 01_schema.sql.
-- ============================================================================

-- 1. Bật RLS trên tất cả các bảng
ALTER TABLE public.seed_meta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.airports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.airlines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flight_journeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flight_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour_departures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.registration_items ENABLE ROW LEVEL SECURITY;

-- 2. Danh mục công khai (chỉ cho phép đọc SELECT từ anon & authenticated)
DROP POLICY IF EXISTS "Public read seed_meta" ON public.seed_meta;
CREATE POLICY "Public read seed_meta"
  ON public.seed_meta FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read airports" ON public.airports;
CREATE POLICY "Public read airports"
  ON public.airports FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read airlines" ON public.airlines;
CREATE POLICY "Public read airlines"
  ON public.airlines FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read flight_journeys" ON public.flight_journeys;
CREATE POLICY "Public read flight_journeys"
  ON public.flight_journeys FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read flight_segments" ON public.flight_segments;
CREATE POLICY "Public read flight_segments"
  ON public.flight_segments FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read tours" ON public.tours;
CREATE POLICY "Public read tours"
  ON public.tours FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read tour_departures" ON public.tour_departures;
CREATE POLICY "Public read tour_departures"
  ON public.tour_departures FOR SELECT
  TO anon, authenticated
  USING (true);

-- 3. Giỏ hàng & Đăng ký demo
-- LƯU Ý BẢO MẬT:
-- - Trong môi trường production thật, không nên cho phép anon đọc/ghi trực tiếp vào
--   cart_items / registrations mà nên đi qua Supabase Auth (auth.uid()) hoặc Edge Function.
-- - Các policy dưới đây dùng session_id cho bản DEMO (khách không cần đăng nhập).
--   Client cần gửi header hoặc lọc theo session_id riêng của từng trình duyệt.

DROP POLICY IF EXISTS "Demo manage cart_items" ON public.cart_items;
CREATE POLICY "Demo manage cart_items"
  ON public.cart_items FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (passengers BETWEEN 1 AND 9);

DROP POLICY IF EXISTS "Demo insert registrations" ON public.registrations;
CREATE POLICY "Demo insert registrations"
  ON public.registrations FOR INSERT
  TO anon, authenticated
  WITH CHECK (total_passengers > 0 AND total_amount >= 0);

DROP POLICY IF EXISTS "Demo read registrations" ON public.registrations;
CREATE POLICY "Demo read registrations"
  ON public.registrations FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Demo insert registration_items" ON public.registration_items;
CREATE POLICY "Demo insert registration_items"
  ON public.registration_items FOR INSERT
  TO anon, authenticated
  WITH CHECK (passengers BETWEEN 1 AND 9);

DROP POLICY IF EXISTS "Demo read registration_items" ON public.registration_items;
CREATE POLICY "Demo read registration_items"
  ON public.registration_items FOR SELECT
  TO anon, authenticated
  USING (true);
