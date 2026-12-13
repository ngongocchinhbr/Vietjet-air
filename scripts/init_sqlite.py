"""
Khởi tạo file database SQLite (data/vietjet.db) cho dự án Vietjet Travel Demo.
Chạy: python scripts/init_sqlite.py
Idempotent: chạy lại nhiều lần không sinh dữ liệu trùng.
"""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SCHEMA_PATH = ROOT_DIR / "data" / "schema.sql"
DB_PATH = ROOT_DIR / "data" / "vietjet.db"

SEED_VERSION = "2026.1"
SEED_HORIZON_DAYS = 90
VN_TZ = timezone(timedelta(hours=7))

AIRPORTS = [
    ("SGN", "TP. Hồ Chí Minh", "Tân Sơn Nhất", "Việt Nam", 420),
    ("HAN", "Hà Nội", "Nội Bài", "Việt Nam", 420),
    ("DAD", "Đà Nẵng", "Đà Nẵng", "Việt Nam", 420),
    ("PQC", "Phú Quốc", "Phú Quốc", "Việt Nam", 420),
    ("CXR", "Nha Trang", "Cam Ranh", "Việt Nam", 420),
    ("DLI", "Đà Lạt", "Liên Khương", "Việt Nam", 420),
    ("BKK", "Bangkok", "Suvarnabhumi", "Thái Lan", 420),
    ("SIN", "Singapore", "Changi", "Singapore", 480),
    ("KUL", "Kuala Lumpur", "KLIA", "Malaysia", 480),
    ("ICN", "Seoul", "Incheon", "Hàn Quốc", 540),
    ("NRT", "Tokyo", "Narita", "Nhật Bản", 540),
    ("TPE", "Đài Bắc", "Taoyuan", "Đài Loan", 480),
]

AIRLINES = [
    ("VJ", "VietJet Air", "#ee1d23", "Hãng hàng không thế hệ mới (Demo)"),
    ("VN", "Vietnam Airlines", "#00558f", "Hãng hàng không quốc gia (Demo)"),
    ("SQ", "Singapore Airlines", "#1d3c6a", "Hãng bay 5 sao châu Á (Demo)"),
    ("QH", "Bamboo Airways", "#15803d", "Hãng hàng không Tre Việt (Demo)"),
    ("TG", "Thai Airways", "#6b21a8", "Hãng bay hoàng gia Thái Lan (Demo)"),
    ("AK", "AirAsia", "#dc2626", "Mạng bay giá rẻ khu vực (Demo)"),
]

DIRECT_TEMPLATES = [
    ("SGN", "HAN", "VJ", "VJ120", "Airbus A321neo", "05:30", 125, 1490000, 3490000),
    ("SGN", "HAN", "VN", "VN208", "Airbus A350-900", "08:15", 125, 1950000, 4250000),
    ("SGN", "HAN", "QH", "QH242", "Boeing 787-9", "13:20", 125, 1790000, 3980000),
    ("SGN", "HAN", "VJ", "VJ176", "Airbus A321", "19:45", 125, 1350000, None),
    ("HAN", "SGN", "VJ", "VJ121", "Airbus A321neo", "05:45", 130, 1450000, 3450000),
    ("HAN", "SGN", "VN", "VN215", "Boeing 787-10", "10:30", 130, 1990000, 4390000),
    ("HAN", "SGN", "QH", "QH245", "Airbus A321", "15:40", 130, 1750000, 3890000),
    ("HAN", "SGN", "VJ", "VJ189", "Airbus A320", "21:10", 130, 1290000, None),
    ("SGN", "DAD", "VJ", "VJ622", "Airbus A321", "06:45", 85, 1090000, None),
    ("SGN", "DAD", "QH", "QH154", "Airbus A320neo", "11:30", 85, 1320000, 2890000),
    ("SGN", "DAD", "VN", "VN126", "Airbus A321", "16:10", 85, 1450000, 3150000),
    ("SGN", "DAD", "VJ", "VJ648", "Airbus A320", "20:50", 85, 990000, None),
    ("DAD", "SGN", "VJ", "VJ623", "Airbus A321", "08:50", 85, 1050000, None),
    ("DAD", "SGN", "QH", "QH155", "Airbus A320neo", "14:15", 85, 1290000, 2850000),
    ("DAD", "SGN", "VN", "VN137", "Airbus A321", "19:20", 85, 1420000, 3100000),
    ("HAN", "DAD", "VN", "VN163", "Airbus A321", "07:20", 80, 1350000, 2950000),
    ("HAN", "DAD", "VJ", "VJ515", "Airbus A320", "14:00", 80, 980000, None),
    ("HAN", "DAD", "QH", "QH107", "Airbus A321", "20:15", 80, 1180000, 2650000),
    ("DAD", "HAN", "VJ", "VJ516", "Airbus A320", "09:30", 80, 960000, None),
    ("DAD", "HAN", "VN", "VN172", "Airbus A321", "17:45", 80, 1380000, 2980000),
    ("SGN", "PQC", "VJ", "VJ322", "Airbus A320", "07:50", 65, 890000, None),
    ("SGN", "PQC", "QH", "QH332", "Airbus A320neo", "13:40", 65, 1120000, 2490000),
    ("SGN", "PQC", "VN", "VN1827", "Airbus A321", "18:30", 65, 1280000, 2790000),
    ("PQC", "SGN", "VJ", "VJ323", "Airbus A320", "09:35", 65, 890000, None),
    ("PQC", "SGN", "VN", "VN1828", "Airbus A321", "20:20", 65, 1250000, 2750000),
    ("HAN", "PQC", "VJ", "VJ453", "Airbus A321", "09:00", 130, 1590000, 3450000),
    ("PQC", "HAN", "VJ", "VJ454", "Airbus A321", "12:10", 130, 1590000, 3450000),
    ("SGN", "CXR", "VJ", "VJ602", "Airbus A320", "08:40", 70, 850000, None),
    ("CXR", "SGN", "QH", "QH411", "Airbus A320", "17:15", 70, 1050000, 2290000),
    ("SGN", "DLI", "VJ", "VJ362", "Airbus A320", "10:15", 55, 790000, None),
    ("DLI", "SGN", "VN", "VN1385", "Airbus A321", "16:30", 55, 1150000, 2450000),
    ("SGN", "BKK", "VJ", "VJ801", "Airbus A321neo", "08:30", 95, 1850000, 4100000),
    ("SGN", "BKK", "TG", "TG551", "Boeing 777-200", "14:20", 95, 2790000, 6850000),
    ("SGN", "BKK", "AK", "AK882", "Airbus A320neo", "19:30", 95, 1720000, None),
    ("BKK", "SGN", "VJ", "VJ802", "Airbus A321neo", "11:15", 95, 1850000, 4100000),
    ("BKK", "SGN", "TG", "TG556", "Boeing 777-200", "19:00", 95, 2750000, 6750000),
    ("HAN", "BKK", "VJ", "VJ901", "Airbus A321", "09:30", 115, 1990000, None),
    ("HAN", "BKK", "TG", "TG565", "Airbus A330-300", "16:40", 115, 2890000, 6950000),
    ("BKK", "HAN", "VJ", "VJ902", "Airbus A321", "13:05", 115, 1990000, None),
    ("SGN", "SIN", "SQ", "SQ177", "Boeing 787-10", "07:10", 125, 3250000, 8950000),
    ("SGN", "SIN", "VJ", "VJ811", "Airbus A321neo", "13:15", 125, 1920000, 4290000),
    ("SIN", "SGN", "SQ", "SQ184", "Boeing 787-10", "16:45", 125, 3250000, 8950000),
    ("SIN", "SGN", "VJ", "VJ812", "Airbus A321neo", "19:40", 125, 1890000, 4250000),
    ("HAN", "SIN", "SQ", "SQ191", "Boeing 737 MAX 8", "10:20", 205, 3650000, 9450000),
    ("SIN", "HAN", "VJ", "VJ916", "Airbus A321", "15:50", 205, 2350000, None),
    ("SGN", "KUL", "AK", "AK521", "Airbus A320", "08:05", 120, 1680000, None),
    ("KUL", "SGN", "AK", "AK524", "Airbus A320", "15:10", 120, 1680000, None),
    ("SGN", "ICN", "VJ", "VJ862", "Airbus A330-300", "01:25", 310, 3450000, 8200000),
    ("SGN", "ICN", "VN", "VN408", "Airbus A350-900", "23:10", 310, 4650000, 11800000),
    ("ICN", "SGN", "VJ", "VJ863", "Airbus A330-300", "10:55", 325, 3550000, 8400000),
    ("HAN", "ICN", "VJ", "VJ960", "Airbus A321neo", "00:50", 265, 3290000, 7850000),
    ("ICN", "HAN", "VN", "VN417", "Boeing 787-9", "18:05", 280, 4450000, 11200000),
    ("SGN", "NRT", "VJ", "VJ822", "Airbus A330-300", "23:25", 365, 4950000, 12500000),
    ("NRT", "SGN", "VN", "VN301", "Boeing 787-9", "09:30", 380, 5950000, 14900000),
    ("SGN", "TPE", "VJ", "VJ842", "Airbus A321", "07:40", 210, 2790000, None),
    ("TPE", "SGN", "VN", "VN571", "Airbus A321", "14:50", 215, 3490000, 7900000),
]

CONNECTING_TEMPLATES = [
    {
        "idPrefix": "CONN-SGNDADHAN",
        "origin": "SGN", "dest": "HAN", "dep": "07:00", "eco": 1620000, "biz": 3750000,
        "seg1": ("VJ", "VJ624", "Airbus A321", "SGN", "DAD", 85),
        "layoverMin": 85,
        "seg2": ("QH", "QH104", "Airbus A320", "DAD", "HAN", 80),
    },
    {
        "idPrefix": "CONN-HANDADSGN",
        "origin": "HAN", "dest": "SGN", "dep": "08:00", "eco": 1640000, "biz": 3790000,
        "seg1": ("VN", "VN165", "Airbus A321", "HAN", "DAD", 80),
        "layoverMin": 90,
        "seg2": ("VJ", "VJ635", "Airbus A321", "DAD", "SGN", 85),
    },
    {
        "idPrefix": "CONN-SGNSINNRT",
        "origin": "SGN", "dest": "NRT", "dep": "07:10", "eco": 6150000, "biz": 15800000,
        "seg1": ("SQ", "SQ177", "Boeing 787-10", "SGN", "SIN", 125),
        "layoverMin": 105,
        "seg2": ("SQ", "SQ638", "Boeing 777-300ER", "SIN", "NRT", 410),
    },
    {
        "idPrefix": "CONN-SGNBKKICN",
        "origin": "SGN", "dest": "ICN", "dep": "14:20", "eco": 4250000, "biz": 10400000,
        "seg1": ("TG", "TG551", "Boeing 777-200", "SGN", "BKK", 95),
        "layoverMin": 110,
        "seg2": ("TG", "TG656", "Airbus A350-900", "BKK", "ICN", 320),
    },
    {
        "idPrefix": "CONN-HANSGNPQC",
        "origin": "HAN", "dest": "PQC", "dep": "10:30", "eco": 2350000, "biz": None,
        "seg1": ("VN", "VN215", "Boeing 787-10", "HAN", "SGN", 130),
        "layoverMin": 95,
        "seg2": ("VJ", "VJ332", "Airbus A320", "SGN", "PQC", 65),
    },
]

TOURS_SEED = [
    {
        "id": "tour-phu-quoc",
        "title": "Đảo Ngọc Phú Quốc & Cáp Treo Hòn Thơm",
        "slug": "dao-ngoc-phu-quoc-hon-thom",
        "tour_operator": "Vietjet Holidays",
        "duration_days": 3, "duration_nights": 2,
        "image_url": "assets/images/tours/phu-quoc.svg",
        "summary": "Trải nghiệm biển xanh Bãi Sao, cáp treo vượt biển Hòn Thơm và hoàng hôn Sunset Town.",
        "included": ["Vé máy bay khứ hồi minh họa", "Khách sạn 4 sao gần biển (2 đêm)", "Cáp treo Hòn Thơm & công viên nước Aquatopia", "Xe đưa đón sân bay & HDV tiếng Việt"],
        "excluded": ["Chi phí cá nhân & đồ uống ngoài thực đơn", "Bảo hiểm nâng cao tự chọn", "Phụ thu phòng đơn (nếu có)"],
        "itinerary": [
            {"day": 1, "title": "Khởi hành đến Phú Quốc - Sunset Town", "desc": "Đáp chuyến bay đến sân bay Phú Quốc, nhận phòng khách sạn. Chiều tham quan Cầu Hôn và dạo chợ đêm Vui-Fest.", "meals": "Ăn trưa, Ăn tối"},
            {"day": 2, "title": "Cáp treo Hòn Thơm - Bãi Sao", "desc": "Trải nghiệm cáp treo 3 dây vượt biển dài nhất thế giới, tắm biển Bãi Sao và tham quan nhà thùng nước mắm.", "meals": "Ăn sáng, Ăn trưa, Ăn tối"},
            {"day": 3, "title": "Dinh Cậu - Mua sắm đặc sản - Bay về", "desc": "Tự do tắm biển buổi sáng, ghé Dinh Cậu và cơ sở ngọc trai trước khi ra sân bay làm thủ tục.", "meals": "Ăn sáng"},
        ],
        "departures": [
            (4, "VJ", "VJ322", "Airbus A320", "SGN", "PQC", "07:50", 65, "VJ325", "Airbus A320", "17:30", 65, 4690000),
            (11, "QH", "QH332", "Airbus A320neo", "SGN", "PQC", "13:40", 65, "QH335", "Airbus A320neo", "19:15", 65, 5190000),
            (22, "VN", "VN1827", "Airbus A321", "SGN", "PQC", "18:30", 65, "VN1828", "Airbus A321", "20:20", 65, 5490000),
        ],
    },
    {
        "id": "tour-da-nang",
        "title": "Đà Nẵng - Bà Nà Hills - Phố Cổ Hội An",
        "slug": "da-nang-ba-na-hoi-an",
        "tour_operator": "Saigontourist Demo",
        "duration_days": 4, "duration_nights": 3,
        "image_url": "assets/images/tours/da-nang.svg",
        "summary": "Khám phá Cầu Vàng trên đỉnh Bà Nà, Ngũ Hành Sơn và vẻ đẹp đèn lồng phố cổ Hội An.",
        "included": ["Vé máy bay khứ hồi minh họa", "Khách sạn 4 sao trung tâm Đà Nẵng (3 đêm)", "Vé cáp treo Bà Nà Hills & Cầu Vàng", "3 bữa sáng + 4 bữa chính đặc sản miền Trung"],
        "excluded": ["Vé tham quan hầm rượu Debay & bảo tàng sáp", "Chi tiêu cá nhân"],
        "itinerary": [
            {"day": 1, "title": "Đà Nẵng - Bán đảo Sơn Trà - Biển Mỹ Khê", "desc": "Đón đoàn tại sân bay Đà Nẵng, viếng chùa Linh Ứng Bãi Bụt và tự do dạo biển Mỹ Khê.", "meals": "Ăn trưa, Ăn tối"},
            {"day": 2, "title": "Bà Nà Hills - Cầu Vàng - Làng Pháp", "desc": "Lên cáp treo Bà Nà, check-in Cầu Vàng, vườn hoa Le Jardin D’Amour và khu vui chơi Fantasy Park.", "meals": "Ăn sáng, Ăn trưa buffet"},
            {"day": 3, "title": "Ngũ Hành Sơn - Phố cổ Hội An", "desc": "Tham quan làng đá Non Nước, chiều bách bộ phố cổ Hội An, ngắm đèn lồng sông Hoài.", "meals": "Ăn sáng, Ăn tối"},
            {"day": 4, "title": "Chợ Hàn - Tiễn sân bay", "desc": "Mua sắm đặc sản tại chợ Hàn, ra sân bay Đà Nẵng làm thủ tục chuyến bay về.", "meals": "Ăn sáng"},
        ],
        "departures": [
            (3, "VJ", "VJ622", "Airbus A321", "SGN", "DAD", "06:45", 85, "VJ639", "Airbus A321", "18:30", 85, 5890000),
            (15, "VN", "VN126", "Airbus A321", "SGN", "DAD", "16:10", 85, "VN137", "Airbus A321", "19:20", 85, 6490000),
            (29, "QH", "QH154", "Airbus A320neo", "SGN", "DAD", "11:30", 85, "QH155", "Airbus A320neo", "14:15", 85, 6150000),
        ],
    },
    {
        "id": "tour-ha-noi-ha-long",
        "title": "Hà Nội - Du Thuyền Vịnh Hạ Long - Tràng An",
        "slug": "ha-noi-ha-long-trang-an",
        "tour_operator": "Vietravel Explorer",
        "duration_days": 4, "duration_nights": 3,
        "image_url": "assets/images/tours/ha-noi-ha-long.svg",
        "summary": "Hành trình di sản miền Bắc: Phố cổ Hà Nội, du thuyền Vịnh Hạ Long và danh thắng Tràng An.",
        "included": ["Vé máy bay khứ hồi SGN-HAN minh họa", "2 đêm khách sạn Hà Nội + 1 đêm Hạ Long", "Tàu tham quan Vịnh Hạ Long & thuyền Tràng An", "Xe du lịch đời mới suốt tuyến"],
        "excluded": ["Đồ uống trên du thuyền", "Tiền tip tự nguyện cho HDV & tài xế"],
        "itinerary": [
            {"day": 1, "title": "Hà Nội - Hồ Hoàn Kiếm - Phố Cổ", "desc": "Đáp sân bay Nội Bài, nhận phòng, tham quan Văn Miếu Quốc Tử Giám và dạo phố cổ 36 phố phường.", "meals": "Ăn tối"},
            {"day": 2, "title": "Ninh Bình - Tràng An - Chùa Bái Đính", "desc": "Khởi hành đi Ninh Bình, ngồi thuyền nan khám phá hang động Tràng An và vãn cảnh chùa Bái Đính.", "meals": "Ăn sáng, Ăn trưa, Ăn tối"},
            {"day": 3, "title": "Vịnh Hạ Long - Hang Sửng Sốt - Đảo Titop", "desc": "Lên tàu tham quan di sản thiên nhiên thế giới Vịnh Hạ Long, ngắm vịnh từ đỉnh Titop.", "meals": "Ăn sáng, Ăn trưa trên tàu, Ăn tối"},
            {"day": 4, "title": "Lăng Bác - Sân bay Nội Bài", "desc": "Tham quan Quảng trường Ba Đình, Chùa Một Cột, mua sắm cốm Hà Nội trước giờ bay.", "meals": "Ăn sáng, Ăn trưa"},
        ],
        "departures": [
            (6, "VN", "VN208", "Airbus A350-900", "SGN", "HAN", "08:15", 125, "VN217", "Boeing 787-10", "17:30", 130, 7890000),
            (18, "VJ", "VJ120", "Airbus A321neo", "SGN", "HAN", "05:30", 125, "VJ189", "Airbus A320", "21:10", 130, 6990000),
            (33, "QH", "QH242", "Boeing 787-9", "SGN", "HAN", "13:20", 125, "QH245", "Airbus A321", "15:40", 130, 7450000),
        ],
    },
    {
        "id": "tour-da-lat",
        "title": "Đà Lạt Săn Mây & Thung Lũng Ngàn Hoa",
        "slug": "da-lat-san-may-ngan-hoa",
        "tour_operator": "Fiditour Heritage",
        "duration_days": 3, "duration_nights": 2,
        "image_url": "assets/images/tours/da-lat.svg",
        "summary": "Tour nghỉ dưỡng cao nguyên: đồi chè Cầu Đất, Langbiang, vườn hoa và ẩm thực đêm Đà Lạt.",
        "included": ["Vé máy bay chiều đi SGN-DLI minh họa", "Khách sạn boutique trung tâm Đà Lạt (2 đêm)", "Vé tham quan các điểm theo lịch trình", "Xe đưa đón sân bay Liên Khương"],
        "excluded": ["Chuyến bay chiều về (khách tự túc phương tiện về)", "Chi phí xe Jeep đỉnh Langbiang"],
        "itinerary": [
            {"day": 1, "title": "Liên Khương - Thác Datanla - Quảng trường Lâm Viên", "desc": "Đón đoàn tại sân bay Liên Khương, check-in Quảng trường Lâm Viên và hồ Xuân Hương.", "meals": "Ăn trưa, Ăn tối"},
            {"day": 2, "title": "Săn mây Cầu Đất - Đồi Thông - Langbiang", "desc": "Đón bình minh tại đồi chè Cầu Đất, chiều tham quan khu du lịch Langbiang và giao lưu văn hóa.", "meals": "Ăn sáng, Ăn trưa"},
            {"day": 3, "title": "Chợ Đà Lạt - Tự do khám phá", "desc": "Mua sắm dâu tây, atiso và nông sản địa phương; kết thúc chương trình tại trung tâm Đà Lạt.", "meals": "Ăn sáng"},
        ],
        "departures": [
            (5, "VJ", "VJ362", "Airbus A320", "SGN", "DLI", "10:15", 55, None, None, None, None, 3290000),
            (14, "VN", "VN1384", "Airbus A321", "SGN", "DLI", "07:20", 55, None, None, None, None, 3690000),
            (25, "VJ", "VJ364", "Airbus A320", "SGN", "DLI", "19:10", 55, None, None, None, None, 3190000),
        ],
    },
    {
        "id": "tour-nha-trang",
        "title": "Biển Đảo Nha Trang & VinWonders Hòn Tre",
        "slug": "bien-dao-nha-trang-vinwonders",
        "tour_operator": "BenThanh Travel Demo",
        "duration_days": 3, "duration_nights": 2,
        "image_url": "assets/images/tours/nha-trang.svg",
        "summary": "Lặn ngắm san hô Vịnh Nha Trang, vui chơi trọn ngày tại VinWonders và tắm bùn khoáng.",
        "included": ["Vé máy bay khứ hồi HAN-CXR minh họa", "Resort/khách sạn 4 sao đường Trần Phú", "Vé vui chơi VinWonders Hòn Tre", "Tàu tham quan đảo & ăn trưa hải sản"],
        "excluded": ["Dịch vụ lặn bình khí chuyên sâu", "Chi phí cá nhân"],
        "itinerary": [
            {"day": 1, "title": "Cam Ranh - Tháp Bà Ponagar - Tắm bùn", "desc": "Đáp sân bay Cam Ranh, tham quan Tháp Bà Ponagar và thư giãn tắm bùn khoáng nóng.", "meals": "Ăn trưa, Ăn tối"},
            {"day": 2, "title": "Tour đảo Nha Trang - VinWonders", "desc": "Buổi sáng du ngoạn vịnh biển, chiều trải nghiệm cáp treo và công viên giải trí VinWonders.", "meals": "Ăn sáng, Ăn trưa"},
            {"day": 3, "title": "Chợ Đầm - Sân bay Cam Ranh", "desc": "Tham quan Viện Hải dương học, mua sắm yến sào tại Chợ Đầm trước khi bay về Hà Nội.", "meals": "Ăn sáng"},
        ],
        "departures": [
            (7, "QH", "QH410", "Airbus A320", "HAN", "CXR", "08:25", 115, "QH415", "Airbus A320", "18:45", 115, 5490000),
            (19, "VJ", "VJ775", "Airbus A321", "HAN", "CXR", "13:10", 115, "VJ782", "Airbus A321", "20:30", 115, 4990000),
            (31, "VN", "VN1553", "Airbus A321", "HAN", "CXR", "06:30", 115, "VN1558", "Airbus A321", "16:50", 115, 5790000),
        ],
    },
    {
        "id": "tour-bangkok",
        "title": "Bangkok - Pattaya - Chùa Vàng Wat Arun",
        "slug": "bangkok-pattaya-chua-vang",
        "tour_operator": "Vietjet Holidays",
        "duration_days": 5, "duration_nights": 4,
        "image_url": "assets/images/tours/bangkok.svg",
        "summary": "Hành trình Thái Lan sôi động: Đảo San Hô Pattaya, dạo thuyền sông Chao Phraya và chợ đêm Jodd Fairs.",
        "included": ["Vé máy bay khứ hồi SGN-BKK minh họa", "Khách sạn 4 sao tại Pattaya & Bangkok", "Vé tham quan Cung điện & Chùa Thuyền", "HDV suốt tuyến theo đoàn"],
        "excluded": ["Chi phí tự túc ngoài chương trình", "Hành lý mua thêm ngoài gói mẫu"],
        "itinerary": [
            {"day": 1, "title": "TP.HCM - Bangkok - Pattaya", "desc": "Bay đến Suvarnabhumi, di chuyển về thành phố biển Pattaya nhận phòng và thưởng thức Alcazar Show.", "meals": "Ăn tối"},
            {"day": 2, "title": "Đảo Coral - Trân Bảo Phật Sơn", "desc": "Đi cano ra đảo San Hô tắm biển, chiều viếng núi Phật Vàng Khao Chee Chan.", "meals": "Ăn sáng, Ăn trưa, Ăn tối"},
            {"day": 3, "title": "Pattaya - Bangkok - Dạo thuyền Chao Phraya", "desc": "Trở lại Bangkok, đi thuyền trên sông Chao Phraya ngắm Wat Arun và tự do mua sắm ICONSIAM.", "meals": "Ăn sáng, Ăn trưa"},
            {"day": 4, "title": "Chùa Phật Vàng - CentralWorld - Jodd Fairs", "desc": "Viếng chùa Wat Traimit, tự do shopping tại trung tâm Siam và khám phá ẩm thực chợ đêm.", "meals": "Ăn sáng, Ăn trưa"},
            {"day": 5, "title": "Bangkok - Bay về TP.HCM", "desc": "Ăn sáng tại khách sạn, làm thủ tục trả phòng và ra sân bay Suvarnabhumi bay về.", "meals": "Ăn sáng"},
        ],
        "departures": [
            (8, "VJ", "VJ801", "Airbus A321neo", "SGN", "BKK", "08:30", 95, "VJ804", "Airbus A321neo", "19:20", 95, 7990000),
            (16, "TG", "TG551", "Boeing 777-200", "SGN", "BKK", "14:20", 95, "TG556", "Boeing 777-200", "19:00", 95, 9490000),
            (27, "AK", "AK882", "Airbus A320neo", "SGN", "BKK", "19:30", 95, "AK883", "Airbus A320neo", "21:55", 95, 7690000),
        ],
    },
    {
        "id": "tour-singapore",
        "title": "Singapore - Gardens by the Bay & Đảo Sentosa",
        "slug": "singapore-gardens-by-the-bay-sentosa",
        "tour_operator": "AsiaLink Tours Demo",
        "duration_days": 4, "duration_nights": 3,
        "image_url": "assets/images/tours/singapore.svg",
        "summary": "Khám phá Đảo Quốc Sư Tử hiện đại: Jewel Changi, Công viên Merlion, Cloud Forest và Sentosa.",
        "included": ["Vé máy bay khứ hồi SGN-SIN minh họa", "Khách sạn 4 sao gần ga MRT (3 đêm)", "Vé vào Flower Dome & Cloud Forest", "Xe đưa đón & HDV tiếng Việt"],
        "excluded": ["Vé Universal Studios Singapore (tự chọn)", "Chi phí ăn tối ngày tự do"],
        "itinerary": [
            {"day": 1, "title": "TP.HCM - Jewel Changi - Công viên Merlion", "desc": "Đáp sân bay Changi, chiêm ngưỡng thác nước Rain Vortex, chụp ảnh tượng Sư Tử Biển.", "meals": "Ăn tối"},
            {"day": 2, "title": "Gardens by the Bay - Đảo Sentosa", "desc": "Tham quan khu vườn siêu cây, nhà kính Flower Dome, chiều vui chơi tại đảo Sentosa.", "meals": "Ăn sáng, Ăn trưa, Ăn tối"},
            {"day": 3, "title": "Chinatown - Orchard Road", "desc": "Viếng Chùa Răng Phật, khám phá khu phố di sản và tự do mua sắm đại lộ Orchard.", "meals": "Ăn sáng, Ăn trưa"},
            {"day": 4, "title": "Mua sắm miễn thuế - Changi - Bay về", "desc": "Ra sân bay Changi sớm để trải nghiệm tổ hợp mua sắm và bay về TP.HCM.", "meals": "Ăn sáng"},
        ],
        "departures": [
            (9, "SQ", "SQ177", "Boeing 787-10", "SGN", "SIN", "07:10", 125, "SQ184", "Boeing 787-10", "16:45", 125, 11900000),
            (20, "VJ", "VJ811", "Airbus A321neo", "SGN", "SIN", "13:15", 125, "VJ812", "Airbus A321neo", "19:40", 125, 9890000),
            (35, "SQ", "SQ185", "Airbus A350-900", "SGN", "SIN", "19:35", 125, "SQ178", "Boeing 787-10", "10:05", 125, 12300000),
        ],
    },
    {
        "id": "tour-seoul",
        "title": "Seoul - Đảo Nami - Cung Điện Gyeongbokgung",
        "slug": "seoul-dao-nami-gyeongbokgung",
        "tour_operator": "HanaTour VN Demo",
        "duration_days": 5, "duration_nights": 4,
        "image_url": "assets/images/tours/seoul.svg",
        "summary": "Trải nghiệm văn hóa Hàn Quốc: mặc Hanbok tại cố cung, đảo Nami lãng mạn và phố Myeongdong.",
        "included": ["Vé máy bay chiều đi HAN-ICN minh họa", "Khách sạn 4 sao khu trung tâm Seoul", "Vé phà đảo Nami & vé tham quan Gyeongbokgung", "Trải nghiệm làm Kimchi & mặc Hanbok"],
        "excluded": ["Chuyến bay chiều về ICN-HAN (chọn linh hoạt riêng)", "Lệ phí hồ sơ thị thực mẫu"],
        "itinerary": [
            {"day": 1, "title": "Hà Nội - Bay đêm đến Seoul Incheon", "desc": "Làm thủ tục tại sân bay Nội Bài, nghỉ đêm trên chuyến bay đi Seoul.", "meals": "Ăn nhẹ trên máy bay"},
            {"day": 2, "title": "Cung điện Gyeongbokgung - Làng Bukchon Hanok", "desc": "Tham quan cố cung triều đại Joseon, mặc Hanbok chụp ảnh và dạo suối Cheonggyecheon.", "meals": "Ăn sáng, Ăn trưa, Ăn tối"},
            {"day": 3, "title": "Đảo Nami - Tháp Namsan", "desc": "Đi phà ra đảo Nami thơ mộng, chiều lên đồi Namsan ngắm toàn cảnh thủ đô Seoul.", "meals": "Ăn sáng, Ăn trưa"},
            {"day": 4, "title": "Trải nghiệm văn hóa - Phố Myeongdong", "desc": "Tham gia lớp làm Kimchi, tự do khám phá ẩm thực đường phố và mỹ phẩm tại Myeongdong.", "meals": "Ăn sáng, Ăn tối"},
            {"day": 5, "title": "Seoul - Tự do mua sắm - Kết thúc tour", "desc": "Ăn sáng, trả phòng khách sạn; kết thúc hành trình theo lịch trình tại Seoul.", "meals": "Ăn sáng"},
        ],
        "departures": [
            (10, "VJ", "VJ960", "Airbus A321neo", "HAN", "ICN", "00:50", 265, None, None, None, None, 13900000),
            (21, "VN", "VN416", "Boeing 787-9", "HAN", "ICN", "23:15", 265, None, None, None, None, 15400000),
            (38, "VJ", "VJ962", "Airbus A330-300", "HAN", "ICN", "01:40", 265, None, None, None, None, 14200000),
        ],
    },
]


def to_utc_ms(date_str: str, time_str: str, offset_min: int) -> int:
    y, m, d = map(int, date_str.split("-"))
    hh, mm = map(int, time_str.split(":"))
    dt_utc = datetime(y, m, d, hh, mm, tzinfo=timezone.utc) - timedelta(minutes=offset_min)
    return int(dt_utc.timestamp() * 1000)


def arrival_local(dep_utc_ms: int, duration_min: int, arr_offset_min: int) -> tuple[int, str, str]:
    arr_utc_ms = dep_utc_ms + duration_min * 60_000
    arr_local_dt = datetime.fromtimestamp(arr_utc_ms / 1000, tz=timezone.utc) + timedelta(minutes=arr_offset_min)
    return arr_utc_ms, arr_local_dt.strftime("%Y-%m-%d"), arr_local_dt.strftime("%H:%M")


def local_dt_from_utc_ms(utc_ms: int, offset_min: int) -> tuple[str, str]:
    dt = datetime.fromtimestamp(utc_ms / 1000, tz=timezone.utc) + timedelta(minutes=offset_min)
    return dt.strftime("%Y-%m-%d"), dt.strftime("%H:%M")


def build_database() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")

    now_vn = datetime.now(VN_TZ)
    today_str = now_vn.strftime("%Y-%m-%d")
    max_date_str = (now_vn + timedelta(days=SEED_HORIZON_DAYS - 1)).strftime("%Y-%m-%d")
    airport_offset = {a[0]: a[4] for a in AIRPORTS}

    conn = sqlite3.connect(DB_PATH)
    try:
        conn.executescript(schema_sql)

        with conn:
            conn.executemany(
                "INSERT OR IGNORE INTO airports (code, city, name, country, utc_offset_min) VALUES (?, ?, ?, ?, ?)",
                AIRPORTS,
            )
            conn.executemany(
                "INSERT OR IGNORE INTO airlines (code, name, color, short_desc) VALUES (?, ?, ?, ?)",
                AIRLINES,
            )

            journey_rows = []
            segment_rows = []

            for d in range(SEED_HORIZON_DAYS):
                dep_date = (now_vn + timedelta(days=d)).strftime("%Y-%m-%d")
                day_factor = 120000 if (d % 7) in (4, 5) else (d % 3) * 40000

                for origin, dest, airline, num, aircraft, dep_time, dur, eco, biz in DIRECT_TEMPLATES:
                    j_id = f"FLT-{num}-{dep_date}"
                    dep_utc = to_utc_ms(dep_date, dep_time, airport_offset[origin])
                    arr_utc, arr_date, arr_time = arrival_local(dep_utc, dur, airport_offset[dest])
                    eco_p = eco + day_factor if eco is not None else None
                    biz_p = biz + day_factor * 2 if biz is not None else None
                    services = (
                        ["7kg xách tay", "20kg ký gửi (mẫu)", "Suất ăn nhẹ"]
                        if airline in ("SQ", "TG", "VN")
                        else ["7kg xách tay", "Đổi lịch linh hoạt (mẫu)"]
                    )
                    journey_rows.append((
                        j_id, origin, dest, dep_date, dep_time, arr_date, arr_time,
                        dep_utc, arr_utc, dur, 0, airline, eco_p, biz_p, json.dumps(services, ensure_ascii=False),
                    ))
                    eco_bag = "7kg xách tay (ký gửi mua thêm)" if airline in ("VJ", "AK") else "7kg xách tay + 23kg ký gửi"
                    biz_bag = "14kg xách tay + 40kg ký gửi + Phòng chờ mẫu"
                    segment_rows.append((
                        j_id, 1, airline, num, aircraft, origin, dest,
                        dep_date, dep_time, arr_date, arr_time,
                        dep_utc, arr_utc, dur, 0, eco_bag, biz_bag,
                    ))

                for ct in CONNECTING_TEMPLATES:
                    j_id = f"{ct['idPrefix']}-{dep_date}"
                    s1_al, s1_num, s1_air, s1_o, s1_d, s1_dur = ct["seg1"]
                    s2_al, s2_num, s2_air, s2_o, s2_d, s2_dur = ct["seg2"]
                    lay = ct["layoverMin"]

                    s1_dep_utc = to_utc_ms(dep_date, ct["dep"], airport_offset[s1_o])
                    s1_arr_utc, s1_arr_date, s1_arr_time = arrival_local(s1_dep_utc, s1_dur, airport_offset[s1_d])

                    s2_dep_utc = s1_arr_utc + lay * 60_000
                    s2_dep_date, s2_dep_time = local_dt_from_utc_ms(s2_dep_utc, airport_offset[s2_o])
                    s2_arr_utc, s2_arr_date, s2_arr_time = arrival_local(s2_dep_utc, s2_dur, airport_offset[s2_d])

                    total_dur = s1_dur + lay + s2_dur
                    eco_p = ct["eco"] + day_factor if ct["eco"] is not None else None
                    biz_p = ct["biz"] + day_factor * 2 if ct["biz"] is not None else None
                    services = ["1 điểm dừng", "Hành lý nối chuyến mẫu", "7kg xách tay"]

                    journey_rows.append((
                        j_id, ct["origin"], ct["dest"], dep_date, ct["dep"], s2_arr_date, s2_arr_time,
                        s1_dep_utc, s2_arr_utc, total_dur, 1, s1_al, eco_p, biz_p,
                        json.dumps(services, ensure_ascii=False),
                    ))
                    segment_rows.append((
                        j_id, 1, s1_al, s1_num, s1_air, s1_o, s1_d,
                        dep_date, ct["dep"], s1_arr_date, s1_arr_time,
                        s1_dep_utc, s1_arr_utc, s1_dur, lay,
                        "7kg xách tay + 20kg ký gửi", "14kg xách tay + 40kg ký gửi",
                    ))
                    segment_rows.append((
                        j_id, 2, s2_al, s2_num, s2_air, s2_o, s2_d,
                        s2_dep_date, s2_dep_time, s2_arr_date, s2_arr_time,
                        s2_dep_utc, s2_arr_utc, s2_dur, 0,
                        "7kg xách tay + 20kg ký gửi", "14kg xách tay + 40kg ký gửi",
                    ))

            conn.executemany(
                """INSERT OR IGNORE INTO flight_journeys (
                    id, origin_code, dest_code, dep_local_date, dep_local_time,
                    arr_local_date, arr_local_time, dep_utc_ms, arr_utc_ms,
                    duration_min, stops, primary_airline_code, economy_price, business_price, services_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                journey_rows,
            )
            conn.executemany(
                """INSERT OR IGNORE INTO flight_segments (
                    journey_id, seq, airline_code, flight_number, aircraft,
                    origin_code, dest_code, dep_local_date, dep_local_time,
                    arr_local_date, arr_local_time, dep_utc_ms, arr_utc_ms,
                    duration_min, layover_min, economy_baggage, business_baggage
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                segment_rows,
            )

            tour_rows = []
            dep_rows = []
            for idx, t in enumerate(TOURS_SEED, start=1):
                tour_rows.append((
                    t["id"], t["title"], t["slug"], t["tour_operator"],
                    t["duration_days"], t["duration_nights"], t["image_url"], t["summary"],
                    json.dumps(t["included"], ensure_ascii=False),
                    json.dumps(t["excluded"], ensure_ascii=False),
                    json.dumps(t["itinerary"], ensure_ascii=False),
                    idx,
                ))
                for offset, al, num, air, orig, dest, dep_t, dur, r_num, r_air, r_dep_t, r_dur, price in t["departures"]:
                    d_date = (now_vn + timedelta(days=offset)).strftime("%Y-%m-%d")
                    dep_utc = to_utc_ms(d_date, dep_t, airport_offset[orig])
                    arr_utc, arr_date, arr_time = arrival_local(dep_utc, dur, airport_offset[dest])

                    r_dep_date = r_arr_date = r_arr_time = None
                    if r_num:
                        r_dep_date = (now_vn + timedelta(days=offset + t["duration_days"] - 1)).strftime("%Y-%m-%d")
                        r_dep_utc = to_utc_ms(r_dep_date, r_dep_t, airport_offset[dest])
                        _, r_arr_date, r_arr_time = arrival_local(r_dep_utc, r_dur, airport_offset[orig])

                    dep_id = f"DEP-{t['id'].replace('tour-', '').upper()}-{d_date}"
                    dep_rows.append((
                        dep_id, t["id"], d_date, al, num, air, orig, dest,
                        d_date, dep_t, arr_date, arr_time, dep_utc, arr_utc, dur,
                        r_num, r_air, r_dep_date, r_dep_t, r_arr_date, r_arr_time,
                        price, 12,
                    ))

            conn.executemany(
                """INSERT OR IGNORE INTO tours (
                    id, title, slug, tour_operator, duration_days, duration_nights,
                    image_url, summary, included_json, excluded_json, itinerary_json, featured_order
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                tour_rows,
            )
            conn.executemany(
                """INSERT OR IGNORE INTO tour_departures (
                    id, tour_id, departure_date, airline_code, flight_number, aircraft,
                    origin_code, dest_code, dep_local_date, dep_local_time,
                    arr_local_date, arr_local_time, dep_utc_ms, arr_utc_ms, duration_min,
                    return_flight_number, return_aircraft, return_dep_local_date,
                    return_dep_local_time, return_arr_local_date, return_arr_local_time,
                    price_vnd, seats_sample
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                dep_rows,
            )

            conn.executemany(
                "INSERT OR REPLACE INTO seed_meta (key, value) VALUES (?, ?)",
                [
                    ("seed_version", SEED_VERSION),
                    ("seed_date_vn", today_str),
                    ("max_date_vn", max_date_str),
                ],
            )

        print(f"Database SQLite đã sẵn sàng tại: {DB_PATH}")
        for tbl in ["airports", "airlines", "flight_journeys", "flight_segments", "tours", "tour_departures", "cart_items", "registrations"]:
            cnt = conn.execute(f"SELECT COUNT(*) FROM {tbl}").fetchone()[0]
            print(f"  - {tbl}: {cnt} dòng")
    finally:
        conn.close()


if __name__ == "__main__":
    build_database()
