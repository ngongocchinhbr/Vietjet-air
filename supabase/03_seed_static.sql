-- ============================================================================
-- 03_seed_static.sql — Dữ liệu danh mục cố định: sân bay, hãng bay, 8 tour
-- Chạy file này THỨ BA trong Supabase SQL Editor. (Idempotent)
-- ============================================================================

INSERT INTO public.airports (code, city, name, country, utc_offset_min) VALUES
  ('SGN', 'TP. Hồ Chí Minh', 'Tân Sơn Nhất', 'Việt Nam', 420),
  ('HAN', 'Hà Nội', 'Nội Bài', 'Việt Nam', 420),
  ('DAD', 'Đà Nẵng', 'Đà Nẵng', 'Việt Nam', 420),
  ('PQC', 'Phú Quốc', 'Phú Quốc', 'Việt Nam', 420),
  ('CXR', 'Nha Trang', 'Cam Ranh', 'Việt Nam', 420),
  ('DLI', 'Đà Lạt', 'Liên Khương', 'Việt Nam', 420),
  ('BKK', 'Bangkok', 'Suvarnabhumi', 'Thái Lan', 420),
  ('SIN', 'Singapore', 'Changi', 'Singapore', 480),
  ('KUL', 'Kuala Lumpur', 'KLIA', 'Malaysia', 480),
  ('ICN', 'Seoul', 'Incheon', 'Hàn Quốc', 540),
  ('NRT', 'Tokyo', 'Narita', 'Nhật Bản', 540),
  ('TPE', 'Đài Bắc', 'Taoyuan', 'Đài Loan', 480)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.airlines (code, name, color, short_desc) VALUES
  ('VJ', 'VietJet Air', '#ee1d23', 'Hãng hàng không thế hệ mới (Demo)'),
  ('VN', 'Vietnam Airlines', '#00558f', 'Hãng hàng không quốc gia (Demo)'),
  ('SQ', 'Singapore Airlines', '#1d3c6a', 'Hãng bay 5 sao châu Á (Demo)'),
  ('QH', 'Bamboo Airways', '#15803d', 'Hãng hàng không Tre Việt (Demo)'),
  ('TG', 'Thai Airways', '#6b21a8', 'Hãng bay hoàng gia Thái Lan (Demo)'),
  ('AK', 'AirAsia', '#dc2626', 'Mạng bay giá rẻ khu vực (Demo)')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.tours (
  id, title, slug, tour_operator, duration_days, duration_nights,
  image_url, summary, included_json, excluded_json, itinerary_json, featured_order
) VALUES
  (
    'tour-phu-quoc',
    'Đảo Ngọc Phú Quốc & Cáp Treo Hòn Thơm',
    'dao-ngoc-phu-quoc-hon-thom',
    'Vietjet Holidays',
    3, 2,
    'assets/images/tours/phu-quoc.svg',
    'Trải nghiệm biển xanh Bãi Sao, cáp treo vượt biển Hòn Thơm và hoàng hôn Sunset Town.',
    '["Vé máy bay khứ hồi minh họa","Khách sạn 4 sao gần biển (2 đêm)","Cáp treo Hòn Thơm & công viên nước Aquatopia","Xe đưa đón sân bay & HDV tiếng Việt"]'::jsonb,
    '["Chi phí cá nhân & đồ uống ngoài thực đơn","Bảo hiểm nâng cao tự chọn","Phụ thu phòng đơn (nếu có)"]'::jsonb,
    '[
      {"day":1,"title":"Khởi hành đến Phú Quốc - Sunset Town","desc":"Đáp chuyến bay đến sân bay Phú Quốc, nhận phòng khách sạn. Chiều tham quan Cầu Hôn và dạo chợ đêm Vui-Fest.","meals":"Ăn trưa, Ăn tối"},
      {"day":2,"title":"Cáp treo Hòn Thơm - Bãi Sao","desc":"Trải nghiệm cáp treo 3 dây vượt biển dài nhất thế giới, tắm biển Bãi Sao và tham quan nhà thùng nước mắm.","meals":"Ăn sáng, Ăn trưa, Ăn tối"},
      {"day":3,"title":"Dinh Cậu - Mua sắm đặc sản - Bay về","desc":"Tự do tắm biển buổi sáng, ghé Dinh Cậu và cơ sở ngọc trai trước khi ra sân bay làm thủ tục.","meals":"Ăn sáng"}
    ]'::jsonb,
    1
  ),
  (
    'tour-da-nang',
    'Đà Nẵng - Bà Nà Hills - Phố Cổ Hội An',
    'da-nang-ba-na-hoi-an',
    'Saigontourist Demo',
    4, 3,
    'assets/images/tours/da-nang.svg',
    'Khám phá Cầu Vàng trên đỉnh Bà Nà, Ngũ Hành Sơn và vẻ đẹp đèn lồng phố cổ Hội An.',
    '["Vé máy bay khứ hồi minh họa","Khách sạn 4 sao trung tâm Đà Nẵng (3 đêm)","Vé cáp treo Bà Nà Hills & Cầu Vàng","3 bữa sáng + 4 bữa chính đặc sản miền Trung"]'::jsonb,
    '["Vé tham quan hầm rượu Debay & bảo tàng sáp","Chi tiêu cá nhân"]'::jsonb,
    '[
      {"day":1,"title":"Đà Nẵng - Bán đảo Sơn Trà - Biển Mỹ Khê","desc":"Đón đoàn tại sân bay Đà Nẵng, viếng chùa Linh Ứng Bãi Bụt và tự do dạo biển Mỹ Khê.","meals":"Ăn trưa, Ăn tối"},
      {"day":2,"title":"Bà Nà Hills - Cầu Vàng - Làng Pháp","desc":"Lên cáp treo Bà Nà, check-in Cầu Vàng, vườn hoa Le Jardin D’Amour và khu vui chơi Fantasy Park.","meals":"Ăn sáng, Ăn trưa buffet"},
      {"day":3,"title":"Ngũ Hành Sơn - Phố cổ Hội An","desc":"Tham quan làng đá Non Nước, chiều bách bộ phố cổ Hội An, ngắm đèn lồng sông Hoài.","meals":"Ăn sáng, Ăn tối"},
      {"day":4,"title":"Chợ Hàn - Tiễn sân bay","desc":"Mua sắm đặc sản tại chợ Hàn, ra sân bay Đà Nẵng làm thủ tục chuyến bay về.","meals":"Ăn sáng"}
    ]'::jsonb,
    2
  ),
  (
    'tour-ha-noi-ha-long',
    'Hà Nội - Du Thuyền Vịnh Hạ Long - Tràng An',
    'ha-noi-ha-long-trang-an',
    'Vietravel Explorer',
    4, 3,
    'assets/images/tours/ha-noi-ha-long.svg',
    'Hành trình di sản miền Bắc: Phố cổ Hà Nội, du thuyền Vịnh Hạ Long và danh thắng Tràng An.',
    '["Vé máy bay khứ hồi SGN-HAN minh họa","2 đêm khách sạn Hà Nội + 1 đêm Hạ Long","Tàu tham quan Vịnh Hạ Long & thuyền Tràng An","Xe du lịch đời mới suốt tuyến"]'::jsonb,
    '["Đồ uống trên du thuyền","Tiền tip tự nguyện cho HDV & tài xế"]'::jsonb,
    '[
      {"day":1,"title":"Hà Nội - Hồ Hoàn Kiếm - Phố Cổ","desc":"Đáp sân bay Nội Bài, nhận phòng, tham quan Văn Miếu Quốc Tử Giám và dạo phố cổ 36 phố phường.","meals":"Ăn tối"},
      {"day":2,"title":"Ninh Bình - Tràng An - Chùa Bái Đính","desc":"Khởi hành đi Ninh Bình, ngồi thuyền nan khám phá hang động Tràng An và vãn cảnh chùa Bái Đính.","meals":"Ăn sáng, Ăn trưa, Ăn tối"},
      {"day":3,"title":"Vịnh Hạ Long - Hang Sửng Sốt - Đảo Titop","desc":"Lên tàu tham quan di sản thiên nhiên thế giới Vịnh Hạ Long, ngắm vịnh từ đỉnh Titop.","meals":"Ăn sáng, Ăn trưa trên tàu, Ăn tối"},
      {"day":4,"title":"Lăng Bác - Sân bay Nội Bài","desc":"Tham quan Quảng trường Ba Đình, Chùa Một Cột, mua sắm cốm Hà Nội trước giờ bay.","meals":"Ăn sáng, Ăn trưa"}
    ]'::jsonb,
    3
  ),
  (
    'tour-da-lat',
    'Đà Lạt Săn Mây & Thung Lũng Ngàn Hoa',
    'da-lat-san-may-ngan-hoa',
    'Fiditour Heritage',
    3, 2,
    'assets/images/tours/da-lat.svg',
    'Tour nghỉ dưỡng cao nguyên: đồi chè Cầu Đất, Langbiang, vườn hoa và ẩm thực đêm Đà Lạt.',
    '["Vé máy bay chiều đi SGN-DLI minh họa","Khách sạn boutique trung tâm Đà Lạt (2 đêm)","Vé tham quan các điểm theo lịch trình","Xe đưa đón sân bay Liên Khương"]'::jsonb,
    '["Chuyến bay chiều về (khách tự túc phương tiện về)","Chi phí xe Jeep đỉnh Langbiang"]'::jsonb,
    '[
      {"day":1,"title":"Liên Khương - Thác Datanla - Quảng trường Lâm Viên","desc":"Đón đoàn tại sân bay Liên Khương, check-in Quảng trường Lâm Viên và hồ Xuân Hương.","meals":"Ăn trưa, Ăn tối"},
      {"day":2,"title":"Săn mây Cầu Đất - Đồi Thông - Langbiang","desc":"Đón bình minh tại đồi chè Cầu Đất, chiều tham quan khu du lịch Langbiang và giao lưu văn hóa.","meals":"Ăn sáng, Ăn trưa"},
      {"day":3,"title":"Chợ Đà Lạt - Tự do khám phá","desc":"Mua sắm dâu tây, atiso và nông sản địa phương; kết thúc chương trình tại trung tâm Đà Lạt.","meals":"Ăn sáng"}
    ]'::jsonb,
    4
  ),
  (
    'tour-nha-trang',
    'Biển Đảo Nha Trang & VinWonders Hòn Tre',
    'bien-dao-nha-trang-vinwonders',
    'BenThanh Travel Demo',
    3, 2,
    'assets/images/tours/nha-trang.svg',
    'Lặn ngắm san hô Vịnh Nha Trang, vui chơi trọn ngày tại VinWonders và tắm bùn khoáng.',
    '["Vé máy bay khứ hồi HAN-CXR minh họa","Resort/khách sạn 4 sao đường Trần Phú","Vé vui chơi VinWonders Hòn Tre","Tàu tham quan đảo & ăn trưa hải sản"]'::jsonb,
    '["Dịch vụ lặn bình khí chuyên sâu","Chi phí cá nhân"]'::jsonb,
    '[
      {"day":1,"title":"Cam Ranh - Tháp Bà Ponagar - Tắm bùn","desc":"Đáp sân bay Cam Ranh, tham quan Tháp Bà Ponagar và thư giãn tắm bùn khoáng nóng.","meals":"Ăn trưa, Ăn tối"},
      {"day":2,"title":"Tour đảo Nha Trang - VinWonders","desc":"Buổi sáng du ngoạn vịnh biển, chiều trải nghiệm cáp treo và công viên giải trí VinWonders.","meals":"Ăn sáng, Ăn trưa"},
      {"day":3,"title":"Chợ Đầm - Sân bay Cam Ranh","desc":"Tham quan Viện Hải dương học, mua sắm yến sào tại Chợ Đầm trước khi bay về Hà Nội.","meals":"Ăn sáng"}
    ]'::jsonb,
    5
  ),
  (
    'tour-bangkok',
    'Bangkok - Pattaya - Chùa Vàng Wat Arun',
    'bangkok-pattaya-chua-vang',
    'Vietjet Holidays',
    5, 4,
    'assets/images/tours/bangkok.svg',
    'Hành trình Thái Lan sôi động: Đảo San Hô Pattaya, dạo thuyền sông Chao Phraya và chợ đêm Jodd Fairs.',
    '["Vé máy bay khứ hồi SGN-BKK minh họa","Khách sạn 4 sao tại Pattaya & Bangkok","Vé tham quan Cung điện & Chùa Thuyền","HDV suốt tuyến theo đoàn"]'::jsonb,
    '["Chi phí tự túc ngoài chương trình","Hành lý mua thêm ngoài gói mẫu"]'::jsonb,
    '[
      {"day":1,"title":"TP.HCM - Bangkok - Pattaya","desc":"Bay đến Suvarnabhumi, di chuyển về thành phố biển Pattaya nhận phòng và thưởng thức Alcazar Show.","meals":"Ăn tối"},
      {"day":2,"title":"Đảo Coral - Trân Bảo Phật Sơn","desc":"Đi cano ra đảo San Hô tắm biển, chiều viếng núi Phật Vàng Khao Chee Chan.","meals":"Ăn sáng, Ăn trưa, Ăn tối"},
      {"day":3,"title":"Pattaya - Bangkok - Dạo thuyền Chao Phraya","desc":"Trở lại Bangkok, đi thuyền trên sông Chao Phraya ngắm Wat Arun và tự do mua sắm ICONSIAM.","meals":"Ăn sáng, Ăn trưa"},
      {"day":4,"title":"Chùa Phật Vàng - CentralWorld - Jodd Fairs","desc":"Viếng chùa Wat Traimit, tự do shopping tại trung tâm Siam và khám phá ẩm thực chợ đêm.","meals":"Ăn sáng, Ăn trưa"},
      {"day":5,"title":"Bangkok - Bay về TP.HCM","desc":"Ăn sáng tại khách sạn, làm thủ tục trả phòng và ra sân bay Suvarnabhumi bay về.","meals":"Ăn sáng"}
    ]'::jsonb,
    6
  ),
  (
    'tour-singapore',
    'Singapore - Gardens by the Bay & Đảo Sentosa',
    'singapore-gardens-by-the-bay-sentosa',
    'AsiaLink Tours Demo',
    4, 3,
    'assets/images/tours/singapore.svg',
    'Khám phá Đảo Quốc Sư Tử hiện đại: Jewel Changi, Công viên Merlion, Cloud Forest và Sentosa.',
    '["Vé máy bay khứ hồi SGN-SIN minh họa","Khách sạn 4 sao gần ga MRT (3 đêm)","Vé vào Flower Dome & Cloud Forest","Xe đưa đón & HDV tiếng Việt"]'::jsonb,
    '["Vé Universal Studios Singapore (tự chọn)","Chi phí ăn tối ngày tự do"]'::jsonb,
    '[
      {"day":1,"title":"TP.HCM - Jewel Changi - Công viên Merlion","desc":"Đáp sân bay Changi, chiêm ngưỡng thác nước Rain Vortex, chụp ảnh tượng Sư Tử Biển.","meals":"Ăn tối"},
      {"day":2,"title":"Gardens by the Bay - Đảo Sentosa","desc":"Tham quan khu vườn siêu cây, nhà kính Flower Dome, chiều vui chơi tại đảo Sentosa.","meals":"Ăn sáng, Ăn trưa, Ăn tối"},
      {"day":3,"title":"Chinatown - Orchard Road","desc":"Viếng Chùa Răng Phật, khám phá khu phố di sản và tự do mua sắm đại lộ Orchard.","meals":"Ăn sáng, Ăn trưa"},
      {"day":4,"title":"Mua sắm miễn thuế - Changi - Bay về","desc":"Ra sân bay Changi sớm để trải nghiệm tổ hợp mua sắm và bay về TP.HCM.","meals":"Ăn sáng"}
    ]'::jsonb,
    7
  ),
  (
    'tour-seoul',
    'Seoul - Đảo Nami - Cung Điện Gyeongbokgung',
    'seoul-dao-nami-gyeongbokgung',
    'HanaTour VN Demo',
    5, 4,
    'assets/images/tours/seoul.svg',
    'Trải nghiệm văn hóa Hàn Quốc: mặc Hanbok tại cố cung, đảo Nami lãng mạn và phố Myeongdong.',
    '["Vé máy bay chiều đi HAN-ICN minh họa","Khách sạn 4 sao khu trung tâm Seoul","Vé phà đảo Nami & vé tham quan Gyeongbokgung","Trải nghiệm làm Kimchi & mặc Hanbok"]'::jsonb,
    '["Chuyến bay chiều về ICN-HAN (chọn linh hoạt riêng)","Lệ phí hồ sơ thị thực mẫu"]'::jsonb,
    '[
      {"day":1,"title":"Hà Nội - Bay đêm đến Seoul Incheon","desc":"Làm thủ tục tại sân bay Nội Bài, nghỉ đêm trên chuyến bay đi Seoul.","meals":"Ăn nhẹ trên máy bay"},
      {"day":2,"title":"Cung điện Gyeongbokgung - Làng Bukchon Hanok","desc":"Tham quan cố cung triều đại Joseon, mặc Hanbok chụp ảnh và dạo suối Cheonggyecheon.","meals":"Ăn sáng, Ăn trưa, Ăn tối"},
      {"day":3,"title":"Đảo Nami - Tháp Namsan","desc":"Đi phà ra đảo Nami thơ mộng, chiều lên đồi Namsan ngắm toàn cảnh thủ đô Seoul.","meals":"Ăn sáng, Ăn trưa"},
      {"day":4,"title":"Trải nghiệm văn hóa - Phố Myeongdong","desc":"Tham gia lớp làm Kimchi, tự do khám phá ẩm thực đường phố và mỹ phẩm tại Myeongdong.","meals":"Ăn sáng, Ăn tối"},
      {"day":5,"title":"Seoul - Tự do mua sắm - Kết thúc tour","desc":"Ăn sáng, trả phòng khách sạn; kết thúc hành trình theo lịch trình tại Seoul.","meals":"Ăn sáng"}
    ]'::jsonb,
    8
  )
ON CONFLICT (id) DO NOTHING;
