# Hướng dẫn chạy các file `.sql` trên Supabase

Mở **Supabase Dashboard → SQL Editor → New query** và chạy lần lượt theo đúng thứ tự từ 1 đến 4:

1. `01_schema.sql` — Tạo 10 bảng PostgreSQL (`seed_meta`, `airports`, `airlines`, `flight_journeys`, `flight_segments`, `tours`, `tour_departures`, `cart_items`, `registrations`, `registration_items`) và các index.
2. `02_rls_policies.sql` — Bật Row Level Security (RLS) và tạo policy đọc công khai cho danh mục + policy demo cho giỏ hàng/đăng ký.
3. `03_seed_static.sql` — Nạp 12 sân bay, 6 hãng hàng không và 8 tour du lịch nổi bật.
4. `04_seed_flights_and_tours.sql` — Sinh tự động 90 ngày dữ liệu mẫu tính từ ngày hiện tại giờ Việt Nam (`5.490` hành trình bay, `5.940` chặng bay, `24` lịch khởi hành tour).

## Kiểm tra nhanh sau khi chạy xong
Chạy câu lệnh dưới đây trong SQL Editor để xác nhận số lượng dòng:

```sql
SELECT 'airports' AS tbl, COUNT(*) FROM public.airports
UNION ALL SELECT 'airlines', COUNT(*) FROM public.airlines
UNION ALL SELECT 'tours', COUNT(*) FROM public.tours
UNION ALL SELECT 'tour_departures', COUNT(*) FROM public.tour_departures
UNION ALL SELECT 'flight_journeys', COUNT(*) FROM public.flight_journeys
UNION ALL SELECT 'flight_segments', COUNT(*) FROM public.flight_segments;
```

Kết quả mong đợi: `airports = 12`, `airlines = 6`, `tours = 8`, `tour_departures = 24`, `flight_journeys = 5490`, `flight_segments = 5940`.
