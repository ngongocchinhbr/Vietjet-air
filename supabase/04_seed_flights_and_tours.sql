-- ============================================================================
-- 04_seed_flights_and_tours.sql — Sinh dữ liệu mẫu 90 ngày trên PostgreSQL/Supabase
-- Chạy file này THỨ TƯ sau 03_seed_static.sql. (Idempotent)
-- Sinh: 5.490 flight_journeys, 5.940 flight_segments, 24 tour_departures.
-- ============================================================================

DO $$
DECLARE
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
  v_max_date DATE := v_today + 89;
BEGIN
  DROP TABLE IF EXISTS tmp_direct_calc;
  DROP TABLE IF EXISTS tmp_conn_calc;

  -- 1. Tính toán các chuyến bay thẳng (56 tuyến x 90 ngày = 5.040 journeys)
  CREATE TEMP TABLE tmp_direct_calc ON COMMIT DROP AS
  WITH direct_tpl(origin_code, dest_code, airline_code, flight_number, aircraft, dep_time, duration_min, eco_base, biz_base) AS (
    VALUES
      ('SGN','HAN','VJ','VJ120','Airbus A321neo','05:30',125,1490000::BIGINT,3490000::BIGINT),
      ('SGN','HAN','VN','VN208','Airbus A350-900','08:15',125,1950000::BIGINT,4250000::BIGINT),
      ('SGN','HAN','QH','QH242','Boeing 787-9','13:20',125,1790000::BIGINT,3980000::BIGINT),
      ('SGN','HAN','VJ','VJ176','Airbus A321','19:45',125,1350000::BIGINT,NULL::BIGINT),
      ('HAN','SGN','VJ','VJ121','Airbus A321neo','05:45',130,1450000::BIGINT,3450000::BIGINT),
      ('HAN','SGN','VN','VN215','Boeing 787-10','10:30',130,1990000::BIGINT,4390000::BIGINT),
      ('HAN','SGN','QH','QH245','Airbus A321','15:40',130,1750000::BIGINT,3890000::BIGINT),
      ('HAN','SGN','VJ','VJ189','Airbus A320','21:10',130,1290000::BIGINT,NULL::BIGINT),
      ('SGN','DAD','VJ','VJ622','Airbus A321','06:45',85,1090000::BIGINT,NULL::BIGINT),
      ('SGN','DAD','QH','QH154','Airbus A320neo','11:30',85,1320000::BIGINT,2890000::BIGINT),
      ('SGN','DAD','VN','VN126','Airbus A321','16:10',85,1450000::BIGINT,3150000::BIGINT),
      ('SGN','DAD','VJ','VJ648','Airbus A320','20:50',85,990000::BIGINT,NULL::BIGINT),
      ('DAD','SGN','VJ','VJ623','Airbus A321','08:50',85,1050000::BIGINT,NULL::BIGINT),
      ('DAD','SGN','QH','QH155','Airbus A320neo','14:15',85,1290000::BIGINT,2850000::BIGINT),
      ('DAD','SGN','VN','VN137','Airbus A321','19:20',85,1420000::BIGINT,3100000::BIGINT),
      ('HAN','DAD','VN','VN163','Airbus A321','07:20',80,1350000::BIGINT,2950000::BIGINT),
      ('HAN','DAD','VJ','VJ515','Airbus A320','14:00',80,980000::BIGINT,NULL::BIGINT),
      ('HAN','DAD','QH','QH107','Airbus A321','20:15',80,1180000::BIGINT,2650000::BIGINT),
      ('DAD','HAN','VJ','VJ516','Airbus A320','09:30',80,960000::BIGINT,NULL::BIGINT),
      ('DAD','HAN','VN','VN172','Airbus A321','17:45',80,1380000::BIGINT,2980000::BIGINT),
      ('SGN','PQC','VJ','VJ322','Airbus A320','07:50',65,890000::BIGINT,NULL::BIGINT),
      ('SGN','PQC','QH','QH332','Airbus A320neo','13:40',65,1120000::BIGINT,2490000::BIGINT),
      ('SGN','PQC','VN','VN1827','Airbus A321','18:30',65,1280000::BIGINT,2790000::BIGINT),
      ('PQC','SGN','VJ','VJ323','Airbus A320','09:35',65,890000::BIGINT,NULL::BIGINT),
      ('PQC','SGN','VN','VN1828','Airbus A321','20:20',65,1250000::BIGINT,2750000::BIGINT),
      ('HAN','PQC','VJ','VJ453','Airbus A321','09:00',130,1590000::BIGINT,3450000::BIGINT),
      ('PQC','HAN','VJ','VJ454','Airbus A321','12:10',130,1590000::BIGINT,3450000::BIGINT),
      ('SGN','CXR','VJ','VJ602','Airbus A320','08:40',70,850000::BIGINT,NULL::BIGINT),
      ('CXR','SGN','QH','QH411','Airbus A320','17:15',70,1050000::BIGINT,2290000::BIGINT),
      ('SGN','DLI','VJ','VJ362','Airbus A320','10:15',55,790000::BIGINT,NULL::BIGINT),
      ('DLI','SGN','VN','VN1385','Airbus A321','16:30',55,1150000::BIGINT,2450000::BIGINT),
      ('SGN','BKK','VJ','VJ801','Airbus A321neo','08:30',95,1850000::BIGINT,4100000::BIGINT),
      ('SGN','BKK','TG','TG551','Boeing 777-200','14:20',95,2790000::BIGINT,6850000::BIGINT),
      ('SGN','BKK','AK','AK882','Airbus A320neo','19:30',95,1720000::BIGINT,NULL::BIGINT),
      ('BKK','SGN','VJ','VJ802','Airbus A321neo','11:15',95,1850000::BIGINT,4100000::BIGINT),
      ('BKK','SGN','TG','TG556','Boeing 777-200','19:00',95,2750000::BIGINT,6750000::BIGINT),
      ('HAN','BKK','VJ','VJ901','Airbus A321','09:30',115,1990000::BIGINT,NULL::BIGINT),
      ('HAN','BKK','TG','TG565','Airbus A330-300','16:40',115,2890000::BIGINT,6950000::BIGINT),
      ('BKK','HAN','VJ','VJ902','Airbus A321','13:05',115,1990000::BIGINT,NULL::BIGINT),
      ('SGN','SIN','SQ','SQ177','Boeing 787-10','07:10',125,3250000::BIGINT,8950000::BIGINT),
      ('SGN','SIN','VJ','VJ811','Airbus A321neo','13:15',125,1920000::BIGINT,4290000::BIGINT),
      ('SIN','SGN','SQ','SQ184','Boeing 787-10','16:45',125,3250000::BIGINT,8950000::BIGINT),
      ('SIN','SGN','VJ','VJ812','Airbus A321neo','19:40',125,1890000::BIGINT,4250000::BIGINT),
      ('HAN','SIN','SQ','SQ191','Boeing 737 MAX 8','10:20',205,3650000::BIGINT,9450000::BIGINT),
      ('SIN','HAN','VJ','VJ916','Airbus A321','15:50',205,2350000::BIGINT,NULL::BIGINT),
      ('SGN','KUL','AK','AK521','Airbus A320','08:05',120,1680000::BIGINT,NULL::BIGINT),
      ('KUL','SGN','AK','AK524','Airbus A320','15:10',120,1680000::BIGINT,NULL::BIGINT),
      ('SGN','ICN','VJ','VJ862','Airbus A330-300','01:25',310,3450000::BIGINT,8200000::BIGINT),
      ('SGN','ICN','VN','VN408','Airbus A350-900','23:10',310,4650000::BIGINT,11800000::BIGINT),
      ('ICN','SGN','VJ','VJ863','Airbus A330-300','10:55',325,3550000::BIGINT,8400000::BIGINT),
      ('HAN','ICN','VJ','VJ960','Airbus A321neo','00:50',265,3290000::BIGINT,7850000::BIGINT),
      ('ICN','HAN','VN','VN417','Boeing 787-9','18:05',280,4450000::BIGINT,11200000::BIGINT),
      ('SGN','NRT','VJ','VJ822','Airbus A330-300','23:25',365,4950000::BIGINT,12500000::BIGINT),
      ('NRT','SGN','VN','VN301','Boeing 787-9','09:30',380,5950000::BIGINT,14900000::BIGINT),
      ('SGN','TPE','VJ','VJ842','Airbus A321','07:40',210,2790000::BIGINT,NULL::BIGINT),
      ('TPE','SGN','VN','VN571','Airbus A321','14:50',215,3490000::BIGINT,7900000::BIGINT)
  ),
  days AS (
    SELECT d, (v_today + d) AS dep_date,
      CASE WHEN (d % 7) IN (4, 5) THEN 120000::BIGINT ELSE ((d % 3) * 40000)::BIGINT END AS day_factor
    FROM generate_series(0, 89) AS d
  )
  SELECT
    'FLT-' || t.flight_number || '-' || to_char(dy.dep_date, 'YYYY-MM-DD') AS id,
    t.origin_code,
    t.dest_code,
    dy.dep_date AS dep_local_date,
    t.dep_time AS dep_local_time,
    ((dy.dep_date::timestamp + t.dep_time::time) - make_interval(mins => ao.utc_offset_min)) AS dep_utc_ts,
    ((dy.dep_date::timestamp + t.dep_time::time) - make_interval(mins => ao.utc_offset_min)
      + make_interval(mins => t.duration_min + ad.utc_offset_min)) AS arr_local_ts,
    t.duration_min,
    t.airline_code,
    t.flight_number,
    t.aircraft,
    CASE WHEN t.eco_base IS NOT NULL THEN t.eco_base + dy.day_factor ELSE NULL END AS economy_price,
    CASE WHEN t.biz_base IS NOT NULL THEN t.biz_base + dy.day_factor * 2 ELSE NULL END AS business_price,
    CASE WHEN t.airline_code IN ('SQ','TG','VN')
      THEN '["7kg xách tay","20kg ký gửi (mẫu)","Suất ăn nhẹ"]'::jsonb
      ELSE '["7kg xách tay","Đổi lịch linh hoạt (mẫu)"]'::jsonb
    END AS services_json,
    CASE WHEN t.airline_code IN ('VJ','AK')
      THEN '7kg xách tay (ký gửi mua thêm)'
      ELSE '7kg xách tay + 23kg ký gửi'
    END AS economy_baggage
  FROM direct_tpl t
  CROSS JOIN days dy
  JOIN public.airports ao ON ao.code = t.origin_code
  JOIN public.airports ad ON ad.code = t.dest_code;

  INSERT INTO public.flight_journeys (
    id, origin_code, dest_code, dep_local_date, dep_local_time,
    arr_local_date, arr_local_time, dep_utc_ms, arr_utc_ms,
    duration_min, stops, primary_airline_code, economy_price, business_price, services_json
  )
  SELECT
    id, origin_code, dest_code, dep_local_date, dep_local_time,
    arr_local_ts::date, to_char(arr_local_ts, 'HH24:MI'),
    (EXTRACT(EPOCH FROM (dep_utc_ts AT TIME ZONE 'UTC')) * 1000)::BIGINT,
    (EXTRACT(EPOCH FROM ((dep_utc_ts + make_interval(mins => duration_min)) AT TIME ZONE 'UTC')) * 1000)::BIGINT,
    duration_min, 0, airline_code, economy_price, business_price, services_json
  FROM tmp_direct_calc
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.flight_segments (
    journey_id, seq, airline_code, flight_number, aircraft,
    origin_code, dest_code, dep_local_date, dep_local_time,
    arr_local_date, arr_local_time, dep_utc_ms, arr_utc_ms,
    duration_min, layover_min, economy_baggage, business_baggage
  )
  SELECT
    id, 1, airline_code, flight_number, aircraft,
    origin_code, dest_code, dep_local_date, dep_local_time,
    arr_local_ts::date, to_char(arr_local_ts, 'HH24:MI'),
    (EXTRACT(EPOCH FROM (dep_utc_ts AT TIME ZONE 'UTC')) * 1000)::BIGINT,
    (EXTRACT(EPOCH FROM ((dep_utc_ts + make_interval(mins => duration_min)) AT TIME ZONE 'UTC')) * 1000)::BIGINT,
    duration_min, 0, economy_baggage, '14kg xách tay + 40kg ký gửi + Phòng chờ mẫu'
  FROM tmp_direct_calc
  ON CONFLICT (journey_id, seq) DO NOTHING;

  -- 2. Tính toán các chuyến bay nối chuyến 1 điểm dừng (5 tuyến x 90 ngày = 450 journeys, 900 segments)
  CREATE TEMP TABLE tmp_conn_calc ON COMMIT DROP AS
  WITH conn_tpl(
    id_prefix, origin_code, dest_code, dep_time, eco_base, biz_base,
    s1_al, s1_num, s1_air, s1_o, s1_d, s1_dur,
    layover_min,
    s2_al, s2_num, s2_air, s2_o, s2_d, s2_dur
  ) AS (
    VALUES
      ('CONN-SGNDADHAN','SGN','HAN','07:00',1620000::BIGINT,3750000::BIGINT,'VJ','VJ624','Airbus A321','SGN','DAD',85,85,'QH','QH104','Airbus A320','DAD','HAN',80),
      ('CONN-HANDADSGN','HAN','SGN','08:00',1640000::BIGINT,3790000::BIGINT,'VN','VN165','Airbus A321','HAN','DAD',80,90,'VJ','VJ635','Airbus A321','DAD','SGN',85),
      ('CONN-SGNSINNRT','SGN','NRT','07:10',6150000::BIGINT,15800000::BIGINT,'SQ','SQ177','Boeing 787-10','SGN','SIN',125,105,'SQ','SQ638','Boeing 777-300ER','SIN','NRT',410),
      ('CONN-SGNBKKICN','SGN','ICN','14:20',4250000::BIGINT,10400000::BIGINT,'TG','TG551','Boeing 777-200','SGN','BKK',95,110,'TG','TG656','Airbus A350-900','BKK','ICN',320),
      ('CONN-HANSGNPQC','HAN','PQC','10:30',2350000::BIGINT,NULL::BIGINT,'VN','VN215','Boeing 787-10','HAN','SGN',130,95,'VJ','VJ332','Airbus A320','SGN','PQC',65)
  ),
  days AS (
    SELECT d, (v_today + d) AS dep_date,
      CASE WHEN (d % 7) IN (4, 5) THEN 120000::BIGINT ELSE ((d % 3) * 40000)::BIGINT END AS day_factor
    FROM generate_series(0, 89) AS d
  ),
  calc AS (
    SELECT
      ct.id_prefix || '-' || to_char(dy.dep_date, 'YYYY-MM-DD') AS journey_id,
      ct.*,
      dy.dep_date,
      ((dy.dep_date::timestamp + ct.dep_time::time) - make_interval(mins => a1o.utc_offset_min)) AS s1_dep_utc,
      a1d.utc_offset_min AS a1d_off,
      a2o.utc_offset_min AS a2o_off,
      a2d.utc_offset_min AS a2d_off,
      CASE WHEN ct.eco_base IS NOT NULL THEN ct.eco_base + dy.day_factor ELSE NULL END AS economy_price,
      CASE WHEN ct.biz_base IS NOT NULL THEN ct.biz_base + dy.day_factor * 2 ELSE NULL END AS business_price
    FROM conn_tpl ct
    CROSS JOIN days dy
    JOIN public.airports a1o ON a1o.code = ct.s1_o
    JOIN public.airports a1d ON a1d.code = ct.s1_d
    JOIN public.airports a2o ON a2o.code = ct.s2_o
    JOIN public.airports a2d ON a2d.code = ct.s2_d
  )
  SELECT
    *,
    (s1_dep_utc + make_interval(mins => s1_dur)) AS s1_arr_utc,
    (s1_dep_utc + make_interval(mins => s1_dur + a1d_off)) AS s1_arr_local,
    (s1_dep_utc + make_interval(mins => s1_dur + layover_min)) AS s2_dep_utc,
    (s1_dep_utc + make_interval(mins => s1_dur + layover_min + a2o_off)) AS s2_dep_local,
    (s1_dep_utc + make_interval(mins => s1_dur + layover_min + s2_dur)) AS s2_arr_utc,
    (s1_dep_utc + make_interval(mins => s1_dur + layover_min + s2_dur + a2d_off)) AS s2_arr_local,
    (s1_dur + layover_min + s2_dur) AS total_dur
  FROM calc;

  INSERT INTO public.flight_journeys (
    id, origin_code, dest_code, dep_local_date, dep_local_time,
    arr_local_date, arr_local_time, dep_utc_ms, arr_utc_ms,
    duration_min, stops, primary_airline_code, economy_price, business_price, services_json
  )
  SELECT
    journey_id, origin_code, dest_code, dep_date, dep_time,
    s2_arr_local::date, to_char(s2_arr_local, 'HH24:MI'),
    (EXTRACT(EPOCH FROM (s1_dep_utc AT TIME ZONE 'UTC')) * 1000)::BIGINT,
    (EXTRACT(EPOCH FROM (s2_arr_utc AT TIME ZONE 'UTC')) * 1000)::BIGINT,
    total_dur, 1, s1_al, economy_price, business_price,
    '["1 điểm dừng","Hành lý nối chuyến mẫu","7kg xách tay"]'::jsonb
  FROM tmp_conn_calc
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.flight_segments (
    journey_id, seq, airline_code, flight_number, aircraft,
    origin_code, dest_code, dep_local_date, dep_local_time,
    arr_local_date, arr_local_time, dep_utc_ms, arr_utc_ms,
    duration_min, layover_min, economy_baggage, business_baggage
  )
  SELECT
    journey_id, 1, s1_al, s1_num, s1_air, s1_o, s1_d,
    dep_date, dep_time, s1_arr_local::date, to_char(s1_arr_local, 'HH24:MI'),
    (EXTRACT(EPOCH FROM (s1_dep_utc AT TIME ZONE 'UTC')) * 1000)::BIGINT,
    (EXTRACT(EPOCH FROM (s1_arr_utc AT TIME ZONE 'UTC')) * 1000)::BIGINT,
    s1_dur, layover_min, '7kg xách tay + 20kg ký gửi', '14kg xách tay + 40kg ký gửi'
  FROM tmp_conn_calc
  ON CONFLICT (journey_id, seq) DO NOTHING;

  INSERT INTO public.flight_segments (
    journey_id, seq, airline_code, flight_number, aircraft,
    origin_code, dest_code, dep_local_date, dep_local_time,
    arr_local_date, arr_local_time, dep_utc_ms, arr_utc_ms,
    duration_min, layover_min, economy_baggage, business_baggage
  )
  SELECT
    journey_id, 2, s2_al, s2_num, s2_air, s2_o, s2_d,
    s2_dep_local::date, to_char(s2_dep_local, 'HH24:MI'),
    s2_arr_local::date, to_char(s2_arr_local, 'HH24:MI'),
    (EXTRACT(EPOCH FROM (s2_dep_utc AT TIME ZONE 'UTC')) * 1000)::BIGINT,
    (EXTRACT(EPOCH FROM (s2_arr_utc AT TIME ZONE 'UTC')) * 1000)::BIGINT,
    s2_dur, 0, '7kg xách tay + 20kg ký gửi', '14kg xách tay + 40kg ký gửi'
  FROM tmp_conn_calc
  ON CONFLICT (journey_id, seq) DO NOTHING;

  -- 3. Sinh 24 lịch khởi hành cho 8 tour nổi bật
  WITH dep_tpl(
    tour_id, day_offset, airline_code, flight_number, aircraft,
    origin_code, dest_code, dep_time, duration_min,
    ret_num, ret_air, ret_dep_time, ret_dur, price_vnd
  ) AS (
    VALUES
      ('tour-phu-quoc', 4, 'VJ', 'VJ322', 'Airbus A320', 'SGN', 'PQC', '07:50', 65, 'VJ325', 'Airbus A320', '17:30', 65, 4690000::BIGINT),
      ('tour-phu-quoc', 11, 'QH', 'QH332', 'Airbus A320neo', 'SGN', 'PQC', '13:40', 65, 'QH335', 'Airbus A320neo', '19:15', 65, 5190000::BIGINT),
      ('tour-phu-quoc', 22, 'VN', 'VN1827', 'Airbus A321', 'SGN', 'PQC', '18:30', 65, 'VN1828', 'Airbus A321', '20:20', 65, 5490000::BIGINT),
      ('tour-da-nang', 3, 'VJ', 'VJ622', 'Airbus A321', 'SGN', 'DAD', '06:45', 85, 'VJ639', 'Airbus A321', '18:30', 85, 5890000::BIGINT),
      ('tour-da-nang', 15, 'VN', 'VN126', 'Airbus A321', 'SGN', 'DAD', '16:10', 85, 'VN137', 'Airbus A321', '19:20', 85, 6490000::BIGINT),
      ('tour-da-nang', 29, 'QH', 'QH154', 'Airbus A320neo', 'SGN', 'DAD', '11:30', 85, 'QH155', 'Airbus A320neo', '14:15', 85, 6150000::BIGINT),
      ('tour-ha-noi-ha-long', 6, 'VN', 'VN208', 'Airbus A350-900', 'SGN', 'HAN', '08:15', 125, 'VN217', 'Boeing 787-10', '17:30', 130, 7890000::BIGINT),
      ('tour-ha-noi-ha-long', 18, 'VJ', 'VJ120', 'Airbus A321neo', 'SGN', 'HAN', '05:30', 125, 'VJ189', 'Airbus A320', '21:10', 130, 6990000::BIGINT),
      ('tour-ha-noi-ha-long', 33, 'QH', 'QH242', 'Boeing 787-9', 'SGN', 'HAN', '13:20', 125, 'QH245', 'Airbus A321', '15:40', 130, 7450000::BIGINT),
      ('tour-da-lat', 5, 'VJ', 'VJ362', 'Airbus A320', 'SGN', 'DLI', '10:15', 55, NULL, NULL, NULL, NULL::INTEGER, 3290000::BIGINT),
      ('tour-da-lat', 14, 'VN', 'VN1384', 'Airbus A321', 'SGN', 'DLI', '07:20', 55, NULL, NULL, NULL, NULL::INTEGER, 3690000::BIGINT),
      ('tour-da-lat', 25, 'VJ', 'VJ364', 'Airbus A320', 'SGN', 'DLI', '19:10', 55, NULL, NULL, NULL, NULL::INTEGER, 3190000::BIGINT),
      ('tour-nha-trang', 7, 'QH', 'QH410', 'Airbus A320', 'HAN', 'CXR', '08:25', 115, 'QH415', 'Airbus A320', '18:45', 115, 5490000::BIGINT),
      ('tour-nha-trang', 19, 'VJ', 'VJ775', 'Airbus A321', 'HAN', 'CXR', '13:10', 115, 'VJ782', 'Airbus A321', '20:30', 115, 4990000::BIGINT),
      ('tour-nha-trang', 31, 'VN', 'VN1553', 'Airbus A321', 'HAN', 'CXR', '06:30', 115, 'VN1558', 'Airbus A321', '16:50', 115, 5790000::BIGINT),
      ('tour-bangkok', 8, 'VJ', 'VJ801', 'Airbus A321neo', 'SGN', 'BKK', '08:30', 95, 'VJ804', 'Airbus A321neo', '19:20', 95, 7990000::BIGINT),
      ('tour-bangkok', 16, 'TG', 'TG551', 'Boeing 777-200', 'SGN', 'BKK', '14:20', 95, 'TG556', 'Boeing 777-200', '19:00', 95, 9490000::BIGINT),
      ('tour-bangkok', 27, 'AK', 'AK882', 'Airbus A320neo', 'SGN', 'BKK', '19:30', 95, 'AK883', 'Airbus A320neo', '21:55', 95, 7690000::BIGINT),
      ('tour-singapore', 9, 'SQ', 'SQ177', 'Boeing 787-10', 'SGN', 'SIN', '07:10', 125, 'SQ184', 'Boeing 787-10', '16:45', 125, 11900000::BIGINT),
      ('tour-singapore', 20, 'VJ', 'VJ811', 'Airbus A321neo', 'SGN', 'SIN', '13:15', 125, 'VJ812', 'Airbus A321neo', '19:40', 125, 9890000::BIGINT),
      ('tour-singapore', 35, 'SQ', 'SQ185', 'Airbus A350-900', 'SGN', 'SIN', '19:35', 125, 'SQ178', 'Boeing 787-10', '10:05', 125, 12300000::BIGINT),
      ('tour-seoul', 10, 'VJ', 'VJ960', 'Airbus A321neo', 'HAN', 'ICN', '00:50', 265, NULL, NULL, NULL, NULL::INTEGER, 13900000::BIGINT),
      ('tour-seoul', 21, 'VN', 'VN416', 'Boeing 787-9', 'HAN', 'ICN', '23:15', 265, NULL, NULL, NULL, NULL::INTEGER, 15400000::BIGINT),
      ('tour-seoul', 38, 'VJ', 'VJ962', 'Airbus A330-300', 'HAN', 'ICN', '01:40', 265, NULL, NULL, NULL, NULL::INTEGER, 14200000::BIGINT)
  ),
  calc AS (
    SELECT
      'DEP-' || UPPER(REPLACE(d.tour_id, 'tour-', '')) || '-' || to_char(v_today + d.day_offset, 'YYYY-MM-DD') AS dep_id,
      d.*,
      (v_today + d.day_offset) AS dep_date,
      ((v_today + d.day_offset)::timestamp + d.dep_time::time - make_interval(mins => ao.utc_offset_min)) AS dep_utc_ts,
      ((v_today + d.day_offset)::timestamp + d.dep_time::time - make_interval(mins => ao.utc_offset_min)
        + make_interval(mins => d.duration_min + ad.utc_offset_min)) AS arr_local_ts,
      CASE WHEN d.ret_num IS NOT NULL
        THEN (v_today + d.day_offset + t.duration_days - 1)
        ELSE NULL
      END AS ret_dep_date,
      CASE WHEN d.ret_num IS NOT NULL
        THEN ((v_today + d.day_offset + t.duration_days - 1)::timestamp + d.ret_dep_time::time
          - make_interval(mins => ad.utc_offset_min)
          + make_interval(mins => d.ret_dur + ao.utc_offset_min))
        ELSE NULL
      END AS ret_arr_local_ts
    FROM dep_tpl d
    JOIN public.tours t ON t.id = d.tour_id
    JOIN public.airports ao ON ao.code = d.origin_code
    JOIN public.airports ad ON ad.code = d.dest_code
  )
  INSERT INTO public.tour_departures (
    id, tour_id, departure_date, airline_code, flight_number, aircraft,
    origin_code, dest_code, dep_local_date, dep_local_time,
    arr_local_date, arr_local_time, dep_utc_ms, arr_utc_ms, duration_min,
    return_flight_number, return_aircraft, return_dep_local_date,
    return_dep_local_time, return_arr_local_date, return_arr_local_time,
    price_vnd, seats_sample
  )
  SELECT
    dep_id, tour_id, dep_date, airline_code, flight_number, aircraft,
    origin_code, dest_code, dep_date, dep_time,
    arr_local_ts::date, to_char(arr_local_ts, 'HH24:MI'),
    (EXTRACT(EPOCH FROM (dep_utc_ts AT TIME ZONE 'UTC')) * 1000)::BIGINT,
    (EXTRACT(EPOCH FROM ((dep_utc_ts + make_interval(mins => duration_min)) AT TIME ZONE 'UTC')) * 1000)::BIGINT,
    duration_min,
    ret_num, ret_air, ret_dep_date, ret_dep_time,
    ret_arr_local_ts::date,
    CASE WHEN ret_arr_local_ts IS NOT NULL THEN to_char(ret_arr_local_ts, 'HH24:MI') ELSE NULL END,
    price_vnd, 12
  FROM calc
  ON CONFLICT (id) DO NOTHING;

  -- 4. Cập nhật seed_meta
  INSERT INTO public.seed_meta (key, value) VALUES
    ('seed_version', '2026.1'),
    ('seed_date_vn', to_char(v_today, 'YYYY-MM-DD')),
    ('max_date_vn', to_char(v_max_date, 'YYYY-MM-DD'))
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
END $$;
