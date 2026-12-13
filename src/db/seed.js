/**
 * Idempotent 90-day dynamic seed for SQLite.
 * Generates airports, 6 airlines, direct & 1-stop flight journeys/segments for 90 days,
 * and 8 featured tours with multiple upcoming departures.
 */

import {
  getTodayVN,
  addDaysToDateStr,
  localDateTimeToUtcMs,
  computeArrivalLocal,
} from '../services/date-utils.js';

export const SEED_VERSION = '2026.1';
export const SEED_HORIZON_DAYS = 90;

const AIRPORTS = [
  { code: 'SGN', city: 'TP. Hồ Chí Minh', name: 'Tân Sơn Nhất', country: 'Việt Nam', utc_offset_min: 420 },
  { code: 'HAN', city: 'Hà Nội', name: 'Nội Bài', country: 'Việt Nam', utc_offset_min: 420 },
  { code: 'DAD', city: 'Đà Nẵng', name: 'Đà Nẵng', country: 'Việt Nam', utc_offset_min: 420 },
  { code: 'PQC', city: 'Phú Quốc', name: 'Phú Quốc', country: 'Việt Nam', utc_offset_min: 420 },
  { code: 'CXR', city: 'Nha Trang', name: 'Cam Ranh', country: 'Việt Nam', utc_offset_min: 420 },
  { code: 'DLI', city: 'Đà Lạt', name: 'Liên Khương', country: 'Việt Nam', utc_offset_min: 420 },
  { code: 'BKK', city: 'Bangkok', name: 'Suvarnabhumi', country: 'Thái Lan', utc_offset_min: 420 },
  { code: 'SIN', city: 'Singapore', name: 'Changi', country: 'Singapore', utc_offset_min: 480 },
  { code: 'KUL', city: 'Kuala Lumpur', name: 'KLIA', country: 'Malaysia', utc_offset_min: 480 },
  { code: 'ICN', city: 'Seoul', name: 'Incheon', country: 'Hàn Quốc', utc_offset_min: 540 },
  { code: 'NRT', city: 'Tokyo', name: 'Narita', country: 'Nhật Bản', utc_offset_min: 540 },
  { code: 'TPE', city: 'Đài Bắc', name: 'Taoyuan', country: 'Đài Loan', utc_offset_min: 480 },
];

const AIRLINES = [
  { code: 'VJ', name: 'VietJet Air', color: '#ee1d23', short_desc: 'Hãng hàng không thế hệ mới (Demo)' },
  { code: 'VN', name: 'Vietnam Airlines', color: '#00558f', short_desc: 'Hãng hàng không quốc gia (Demo)' },
  { code: 'SQ', name: 'Singapore Airlines', color: '#1d3c6a', short_desc: 'Hãng bay 5 sao châu Á (Demo)' },
  { code: 'QH', name: 'Bamboo Airways', color: '#15803d', short_desc: 'Hãng hàng không Tre Việt (Demo)' },
  { code: 'TG', name: 'Thai Airways', color: '#6b21a8', short_desc: 'Hãng bay hoàng gia Thái Lan (Demo)' },
  { code: 'AK', name: 'AirAsia', color: '#dc2626', short_desc: 'Mạng bay giá rẻ khu vực (Demo)' },
];

const DIRECT_TEMPLATES = [
  // SGN <-> HAN (covers all 4 time slots)
  { origin: 'SGN', dest: 'HAN', airline: 'VJ', num: 'VJ120', aircraft: 'Airbus A321neo', dep: '05:30', dur: 125, eco: 1490000, biz: 3490000 },
  { origin: 'SGN', dest: 'HAN', airline: 'VN', num: 'VN208', aircraft: 'Airbus A350-900', dep: '08:15', dur: 125, eco: 1950000, biz: 4250000 },
  { origin: 'SGN', dest: 'HAN', airline: 'QH', num: 'QH242', aircraft: 'Boeing 787-9', dep: '13:20', dur: 125, eco: 1790000, biz: 3980000 },
  { origin: 'SGN', dest: 'HAN', airline: 'VJ', num: 'VJ176', aircraft: 'Airbus A321', dep: '19:45', dur: 125, eco: 1350000, biz: null },

  { origin: 'HAN', dest: 'SGN', airline: 'VJ', num: 'VJ121', aircraft: 'Airbus A321neo', dep: '05:45', dur: 130, eco: 1450000, biz: 3450000 },
  { origin: 'HAN', dest: 'SGN', airline: 'VN', num: 'VN215', aircraft: 'Boeing 787-10', dep: '10:30', dur: 130, eco: 1990000, biz: 4390000 },
  { origin: 'HAN', dest: 'SGN', airline: 'QH', num: 'QH245', aircraft: 'Airbus A321', dep: '15:40', dur: 130, eco: 1750000, biz: 3890000 },
  { origin: 'HAN', dest: 'SGN', airline: 'VJ', num: 'VJ189', aircraft: 'Airbus A320', dep: '21:10', dur: 130, eco: 1290000, biz: null },

  // SGN <-> DAD
  { origin: 'SGN', dest: 'DAD', airline: 'VJ', num: 'VJ622', aircraft: 'Airbus A321', dep: '06:45', dur: 85, eco: 1090000, biz: null },
  { origin: 'SGN', dest: 'DAD', airline: 'QH', num: 'QH154', aircraft: 'Airbus A320neo', dep: '11:30', dur: 85, eco: 1320000, biz: 2890000 },
  { origin: 'SGN', dest: 'DAD', airline: 'VN', num: 'VN126', aircraft: 'Airbus A321', dep: '16:10', dur: 85, eco: 1450000, biz: 3150000 },
  { origin: 'SGN', dest: 'DAD', airline: 'VJ', num: 'VJ648', aircraft: 'Airbus A320', dep: '20:50', dur: 85, eco: 990000, biz: null },

  { origin: 'DAD', dest: 'SGN', airline: 'VJ', num: 'VJ623', aircraft: 'Airbus A321', dep: '08:50', dur: 85, eco: 1050000, biz: null },
  { origin: 'DAD', dest: 'SGN', airline: 'QH', num: 'QH155', aircraft: 'Airbus A320neo', dep: '14:15', dur: 85, eco: 1290000, biz: 2850000 },
  { origin: 'DAD', dest: 'SGN', airline: 'VN', num: 'VN137', aircraft: 'Airbus A321', dep: '19:20', dur: 85, eco: 1420000, biz: 3100000 },

  // HAN <-> DAD
  { origin: 'HAN', dest: 'DAD', airline: 'VN', num: 'VN163', aircraft: 'Airbus A321', dep: '07:20', dur: 80, eco: 1350000, biz: 2950000 },
  { origin: 'HAN', dest: 'DAD', airline: 'VJ', num: 'VJ515', aircraft: 'Airbus A320', dep: '14:00', dur: 80, eco: 980000, biz: null },
  { origin: 'HAN', dest: 'DAD', airline: 'QH', num: 'QH107', aircraft: 'Airbus A321', dep: '20:15', dur: 80, eco: 1180000, biz: 2650000 },
  { origin: 'DAD', dest: 'HAN', airline: 'VJ', num: 'VJ516', aircraft: 'Airbus A320', dep: '09:30', dur: 80, eco: 960000, biz: null },
  { origin: 'DAD', dest: 'HAN', airline: 'VN', num: 'VN172', aircraft: 'Airbus A321', dep: '17:45', dur: 80, eco: 1380000, biz: 2980000 },

  // SGN <-> PQC
  { origin: 'SGN', dest: 'PQC', airline: 'VJ', num: 'VJ322', aircraft: 'Airbus A320', dep: '07:50', dur: 65, eco: 890000, biz: null },
  { origin: 'SGN', dest: 'PQC', airline: 'QH', num: 'QH332', aircraft: 'Airbus A320neo', dep: '13:40', dur: 65, eco: 1120000, biz: 2490000 },
  { origin: 'SGN', dest: 'PQC', airline: 'VN', num: 'VN1827', aircraft: 'Airbus A321', dep: '18:30', dur: 65, eco: 1280000, biz: 2790000 },
  { origin: 'PQC', dest: 'SGN', airline: 'VJ', num: 'VJ323', aircraft: 'Airbus A320', dep: '09:35', dur: 65, eco: 890000, biz: null },
  { origin: 'PQC', dest: 'SGN', airline: 'VN', num: 'VN1828', aircraft: 'Airbus A321', dep: '20:20', dur: 65, eco: 1250000, biz: 2750000 },

  // HAN <-> PQC & SGN <-> CXR & SGN <-> DLI
  { origin: 'HAN', dest: 'PQC', airline: 'VJ', num: 'VJ453', aircraft: 'Airbus A321', dep: '09:00', dur: 130, eco: 1590000, biz: 3450000 },
  { origin: 'PQC', dest: 'HAN', airline: 'VJ', num: 'VJ454', aircraft: 'Airbus A321', dep: '12:10', dur: 130, eco: 1590000, biz: 3450000 },
  { origin: 'SGN', dest: 'CXR', airline: 'VJ', num: 'VJ602', aircraft: 'Airbus A320', dep: '08:40', dur: 70, eco: 850000, biz: null },
  { origin: 'CXR', dest: 'SGN', airline: 'QH', num: 'QH411', aircraft: 'Airbus A320', dep: '17:15', dur: 70, eco: 1050000, biz: 2290000 },
  { origin: 'SGN', dest: 'DLI', airline: 'VJ', num: 'VJ362', aircraft: 'Airbus A320', dep: '10:15', dur: 55, eco: 790000, biz: null },
  { origin: 'DLI', dest: 'SGN', airline: 'VN', num: 'VN1385', aircraft: 'Airbus A321', dep: '16:30', dur: 55, eco: 1150000, biz: 2450000 },

  // International: SGN/HAN <-> BKK, SIN, KUL, ICN, NRT, TPE
  { origin: 'SGN', dest: 'BKK', airline: 'VJ', num: 'VJ801', aircraft: 'Airbus A321neo', dep: '08:30', dur: 95, eco: 1850000, biz: 4100000 },
  { origin: 'SGN', dest: 'BKK', airline: 'TG', num: 'TG551', aircraft: 'Boeing 777-200', dep: '14:20', dur: 95, eco: 2790000, biz: 6850000 },
  { origin: 'SGN', dest: 'BKK', airline: 'AK', num: 'AK882', aircraft: 'Airbus A320neo', dep: '19:30', dur: 95, eco: 1720000, biz: null },
  { origin: 'BKK', dest: 'SGN', airline: 'VJ', num: 'VJ802', aircraft: 'Airbus A321neo', dep: '11:15', dur: 95, eco: 1850000, biz: 4100000 },
  { origin: 'BKK', dest: 'SGN', airline: 'TG', num: 'TG556', aircraft: 'Boeing 777-200', dep: '19:00', dur: 95, eco: 2750000, biz: 6750000 },

  { origin: 'HAN', dest: 'BKK', airline: 'VJ', num: 'VJ901', aircraft: 'Airbus A321', dep: '09:30', dur: 115, eco: 1990000, biz: null },
  { origin: 'HAN', dest: 'BKK', airline: 'TG', num: 'TG565', aircraft: 'Airbus A330-300', dep: '16:40', dur: 115, eco: 2890000, biz: 6950000 },
  { origin: 'BKK', dest: 'HAN', airline: 'VJ', num: 'VJ902', aircraft: 'Airbus A321', dep: '13:05', dur: 115, eco: 1990000, biz: null },

  { origin: 'SGN', dest: 'SIN', airline: 'SQ', num: 'SQ177', aircraft: 'Boeing 787-10', dep: '07:10', dur: 125, eco: 3250000, biz: 8950000 },
  { origin: 'SGN', dest: 'SIN', airline: 'VJ', num: 'VJ811', aircraft: 'Airbus A321neo', dep: '13:15', dur: 125, eco: 1920000, biz: 4290000 },
  { origin: 'SIN', dest: 'SGN', airline: 'SQ', num: 'SQ184', aircraft: 'Boeing 787-10', dep: '16:45', dur: 125, eco: 3250000, biz: 8950000 },
  { origin: 'SIN', dest: 'SGN', airline: 'VJ', num: 'VJ812', aircraft: 'Airbus A321neo', dep: '19:40', dur: 125, eco: 1890000, biz: 4250000 },

  { origin: 'HAN', dest: 'SIN', airline: 'SQ', num: 'SQ191', aircraft: 'Boeing 737 MAX 8', dep: '10:20', dur: 205, eco: 3650000, biz: 9450000 },
  { origin: 'SIN', dest: 'HAN', airline: 'VJ', num: 'VJ916', aircraft: 'Airbus A321', dep: '15:50', dur: 205, eco: 2350000, biz: null },

  { origin: 'SGN', dest: 'KUL', airline: 'AK', num: 'AK521', aircraft: 'Airbus A320', dep: '08:05', dur: 120, eco: 1680000, biz: null },
  { origin: 'KUL', dest: 'SGN', airline: 'AK', num: 'AK524', aircraft: 'Airbus A320', dep: '15:10', dur: 120, eco: 1680000, biz: null },

  // Overnight flights showing "+1 ngày"
  { origin: 'SGN', dest: 'ICN', airline: 'VJ', num: 'VJ862', aircraft: 'Airbus A330-300', dep: '01:25', dur: 310, eco: 3450000, biz: 8200000 },
  { origin: 'SGN', dest: 'ICN', airline: 'VN', num: 'VN408', aircraft: 'Airbus A350-900', dep: '23:10', dur: 310, eco: 4650000, biz: 11800000 },
  { origin: 'ICN', dest: 'SGN', airline: 'VJ', num: 'VJ863', aircraft: 'Airbus A330-300', dep: '10:55', dur: 325, eco: 3550000, biz: 8400000 },

  { origin: 'HAN', dest: 'ICN', airline: 'VJ', num: 'VJ960', aircraft: 'Airbus A321neo', dep: '00:50', dur: 265, eco: 3290000, biz: 7850000 },
  { origin: 'ICN', dest: 'HAN', airline: 'VN', num: 'VN417', aircraft: 'Boeing 787-9', dep: '18:05', dur: 280, eco: 4450000, biz: 11200000 },

  { origin: 'SGN', dest: 'NRT', airline: 'VJ', num: 'VJ822', aircraft: 'Airbus A330-300', dep: '23:25', dur: 365, eco: 4950000, biz: 12500000 },
  { origin: 'NRT', dest: 'SGN', airline: 'VN', num: 'VN301', aircraft: 'Boeing 787-9', dep: '09:30', dur: 380, eco: 5950000, biz: 14900000 },

  { origin: 'SGN', dest: 'TPE', airline: 'VJ', num: 'VJ842', aircraft: 'Airbus A321', dep: '07:40', dur: 210, eco: 2790000, biz: null },
  { origin: 'TPE', dest: 'SGN', airline: 'VN', num: 'VN571', aircraft: 'Airbus A321', dep: '14:50', dur: 215, eco: 3490000, biz: 7900000 },
];

// 1-stop connecting journey templates (2 segments)
const CONNECTING_TEMPLATES = [
  {
    idPrefix: 'CONN-SGNDADHAN',
    origin: 'SGN',
    dest: 'HAN',
    dep: '07:00',
    eco: 1620000,
    biz: 3750000,
    seg1: { airline: 'VJ', num: 'VJ624', aircraft: 'Airbus A321', origin: 'SGN', dest: 'DAD', dur: 85 },
    layoverMin: 85,
    seg2: { airline: 'QH', num: 'QH104', aircraft: 'Airbus A320', origin: 'DAD', dest: 'HAN', dur: 80 },
  },
  {
    idPrefix: 'CONN-HANDADSGN',
    origin: 'HAN',
    dest: 'SGN',
    dep: '08:00',
    eco: 1640000,
    biz: 3790000,
    seg1: { airline: 'VN', num: 'VN165', aircraft: 'Airbus A321', origin: 'HAN', dest: 'DAD', dur: 80 },
    layoverMin: 90,
    seg2: { airline: 'VJ', num: 'VJ635', aircraft: 'Airbus A321', origin: 'DAD', dest: 'SGN', dur: 85 },
  },
  {
    idPrefix: 'CONN-SGNSINNRT',
    origin: 'SGN',
    dest: 'NRT',
    dep: '07:10',
    eco: 6150000,
    biz: 15800000,
    seg1: { airline: 'SQ', num: 'SQ177', aircraft: 'Boeing 787-10', origin: 'SGN', dest: 'SIN', dur: 125 },
    layoverMin: 105,
    seg2: { airline: 'SQ', num: 'SQ638', aircraft: 'Boeing 777-300ER', origin: 'SIN', dest: 'NRT', dur: 410 },
  },
  {
    idPrefix: 'CONN-SGNBKKICN',
    origin: 'SGN',
    dest: 'ICN',
    dep: '14:20',
    eco: 4250000,
    biz: 10400000,
    seg1: { airline: 'TG', num: 'TG551', aircraft: 'Boeing 777-200', origin: 'SGN', dest: 'BKK', dur: 95 },
    layoverMin: 110,
    seg2: { airline: 'TG', num: 'TG656', aircraft: 'Airbus A350-900', origin: 'BKK', dest: 'ICN', dur: 320 },
  },
  {
    idPrefix: 'CONN-HANSGNPQC',
    origin: 'HAN',
    dest: 'PQC',
    dep: '10:30',
    eco: 2350000,
    biz: null,
    seg1: { airline: 'VN', num: 'VN215', aircraft: 'Boeing 787-10', origin: 'HAN', dest: 'SGN', dur: 130 },
    layoverMin: 95,
    seg2: { airline: 'VJ', num: 'VJ332', aircraft: 'Airbus A320', origin: 'SGN', dest: 'PQC', dur: 65 },
  },
];

const TOURS_SEED = [
  {
    id: 'tour-phu-quoc',
    title: 'Đảo Ngọc Phú Quốc & Cáp Treo Hòn Thơm',
    slug: 'dao-ngoc-phu-quoc-hon-thom',
    tour_operator: 'Vietjet Holidays',
    duration_days: 3,
    duration_nights: 2,
    image_url: 'assets/images/tours/phu-quoc.svg',
    summary: 'Trải nghiệm biển xanh Bãi Sao, cáp treo vượt biển Hòn Thơm và hoàng hôn Sunset Town.',
    included: ['Vé máy bay khứ hồi minh họa', 'Khách sạn 4 sao gần biển (2 đêm)', 'Cáp treo Hòn Thơm & công viên nước Aquatopia', 'Xe đưa đón sân bay & HDV tiếng Việt'],
    excluded: ['Chi phí cá nhân & đồ uống ngoài thực đơn', 'Bảo hiểm nâng cao tự chọn', 'Phụ thu phòng đơn (nếu có)'],
    itinerary: [
      { day: 1, title: 'Khởi hành đến Phú Quốc - Sunset Town', desc: 'Đáp chuyến bay đến sân bay Phú Quốc, nhận phòng khách sạn. Chiều tham quan Cầu Hôn và dạo chợ đêm Vui-Fest.', meals: 'Ăn trưa, Ăn tối' },
      { day: 2, title: 'Cáp treo Hòn Thơm - Bãi Sao', desc: 'Trải nghiệm cáp treo 3 dây vượt biển dài nhất thế giới, tắm biển Bãi Sao và tham quan nhà thùng nước mắm.', meals: 'Ăn sáng, Ăn trưa, Ăn tối' },
      { day: 3, title: 'Dinh Cậu - Mua sắm đặc sản - Bay về', desc: 'Tự do tắm biển buổi sáng, ghé Dinh Cậu và cơ sở ngọc trai trước khi ra sân bay làm thủ tục.', meals: 'Ăn sáng' },
    ],
    departures: [
      { offset: 4, airline: 'VJ', num: 'VJ322', aircraft: 'Airbus A320', origin: 'SGN', dest: 'PQC', depTime: '07:50', dur: 65, retNum: 'VJ325', retAir: 'Airbus A320', retDepTime: '17:30', retDur: 65, price: 4690000 },
      { offset: 11, airline: 'QH', num: 'QH332', aircraft: 'Airbus A320neo', origin: 'SGN', dest: 'PQC', depTime: '13:40', dur: 65, retNum: 'QH335', retAir: 'Airbus A320neo', retDepTime: '19:15', retDur: 65, price: 5190000 },
      { offset: 22, airline: 'VN', num: 'VN1827', aircraft: 'Airbus A321', origin: 'SGN', dest: 'PQC', depTime: '18:30', dur: 65, retNum: 'VN1828', retAir: 'Airbus A321', retDepTime: '20:20', retDur: 65, price: 5490000 },
    ],
  },
  {
    id: 'tour-da-nang',
    title: 'Đà Nẵng - Bà Nà Hills - Phố Cổ Hội An',
    slug: 'da-nang-ba-na-hoi-an',
    tour_operator: 'Saigontourist Demo',
    duration_days: 4,
    duration_nights: 3,
    image_url: 'assets/images/tours/da-nang.svg',
    summary: 'Khám phá Cầu Vàng trên đỉnh Bà Nà, Ngũ Hành Sơn và vẻ đẹp đèn lồng phố cổ Hội An.',
    included: ['Vé máy bay khứ hồi minh họa', 'Khách sạn 4 sao trung tâm Đà Nẵng (3 đêm)', 'Vé cáp treo Bà Nà Hills & Cầu Vàng', '3 bữa sáng + 4 bữa chính đặc sản miền Trung'],
    excluded: ['Vé tham quan hầm rượu Debay & bảo tàng sáp', 'Chi tiêu cá nhân'],
    itinerary: [
      { day: 1, title: 'Đà Nẵng - Bán đảo Sơn Trà - Biển Mỹ Khê', desc: 'Đón đoàn tại sân bay Đà Nẵng, viếng chùa Linh Ứng Bãi Bụt và tự do dạo biển Mỹ Khê.', meals: 'Ăn trưa, Ăn tối' },
      { day: 2, title: 'Bà Nà Hills - Cầu Vàng - Làng Pháp', desc: 'Lên cáp treo Bà Nà, check-in Cầu Vàng, vườn hoa Le Jardin D’Amour và khu vui chơi Fantasy Park.', meals: 'Ăn sáng, Ăn trưa buffet' },
      { day: 3, title: 'Ngũ Hành Sơn - Phố cổ Hội An', desc: 'Tham quan làng đá Non Nước, chiều bách bộ phố cổ Hội An, ngắm đèn lồng sông Hoài.', meals: 'Ăn sáng, Ăn tối' },
      { day: 4, title: 'Chợ Hàn - Tiễn sân bay', desc: 'Mua sắm đặc sản tại chợ Hàn, ra sân bay Đà Nẵng làm thủ tục chuyến bay về.', meals: 'Ăn sáng' },
    ],
    departures: [
      { offset: 3, airline: 'VJ', num: 'VJ622', aircraft: 'Airbus A321', origin: 'SGN', dest: 'DAD', depTime: '06:45', dur: 85, retNum: 'VJ639', retAir: 'Airbus A321', retDepTime: '18:30', retDur: 85, price: 5890000 },
      { offset: 15, airline: 'VN', num: 'VN126', aircraft: 'Airbus A321', origin: 'SGN', dest: 'DAD', depTime: '16:10', dur: 85, retNum: 'VN137', retAir: 'Airbus A321', retDepTime: '19:20', retDur: 85, price: 6490000 },
      { offset: 29, airline: 'QH', num: 'QH154', aircraft: 'Airbus A320neo', origin: 'SGN', dest: 'DAD', depTime: '11:30', dur: 85, retNum: 'QH155', retAir: 'Airbus A320neo', retDepTime: '14:15', retDur: 85, price: 6150000 },
    ],
  },
  {
    id: 'tour-ha-noi-ha-long',
    title: 'Hà Nội - Du Thuyền Vịnh Hạ Long - Tràng An',
    slug: 'ha-noi-ha-long-trang-an',
    tour_operator: 'Vietravel Explorer',
    duration_days: 4,
    duration_nights: 3,
    image_url: 'assets/images/tours/ha-noi-ha-long.svg',
    summary: 'Hành trình di sản miền Bắc: Phố cổ Hà Nội, du thuyền Vịnh Hạ Long và danh thắng Tràng An.',
    included: ['Vé máy bay khứ hồi SGN-HAN minh họa', '2 đêm khách sạn Hà Nội + 1 đêm Hạ Long', 'Tàu tham quan Vịnh Hạ Long & thuyền Tràng An', 'Xe du lịch đời mới suốt tuyến'],
    excluded: ['Đồ uống trên du thuyền', 'Tiền tip tự nguyện cho HDV & tài xế'],
    itinerary: [
      { day: 1, title: 'Hà Nội - Hồ Hoàn Kiếm - Phố Cổ', desc: 'Đáp sân bay Nội Bài, nhận phòng, tham quan Văn Miếu Quốc Tử Giám và dạo phố cổ 36 phố phường.', meals: 'Ăn tối' },
      { day: 2, title: 'Ninh Bình - Tràng An - Chùa Bái Đính', desc: 'Khởi hành đi Ninh Bình, ngồi thuyền nan khám phá hang động Tràng An và vãn cảnh chùa Bái Đính.', meals: 'Ăn sáng, Ăn trưa, Ăn tối' },
      { day: 3, title: 'Vịnh Hạ Long - Hang Sửng Sốt - Đảo Titop', desc: 'Lên tàu tham quan di sản thiên nhiên thế giới Vịnh Hạ Long, ngắm vịnh từ đỉnh Titop.', meals: 'Ăn sáng, Ăn trưa trên tàu, Ăn tối' },
      { day: 4, title: 'Lăng Bác - Sân bay Nội Bài', desc: 'Tham quan Quảng trường Ba Đình, Chùa Một Cột, mua sắm cốm Hà Nội trước giờ bay.', meals: 'Ăn sáng, Ăn trưa' },
    ],
    departures: [
      { offset: 6, airline: 'VN', num: 'VN208', aircraft: 'Airbus A350-900', origin: 'SGN', dest: 'HAN', depTime: '08:15', dur: 125, retNum: 'VN217', retAir: 'Boeing 787-10', retDepTime: '17:30', retDur: 130, price: 7890000 },
      { offset: 18, airline: 'VJ', num: 'VJ120', aircraft: 'Airbus A321neo', origin: 'SGN', dest: 'HAN', depTime: '05:30', dur: 125, retNum: 'VJ189', retAir: 'Airbus A320', retDepTime: '21:10', retDur: 130, price: 6990000 },
      { offset: 33, airline: 'QH', num: 'QH242', aircraft: 'Boeing 787-9', origin: 'SGN', dest: 'HAN', depTime: '13:20', dur: 125, retNum: 'QH245', retAir: 'Airbus A321', retDepTime: '15:40', retDur: 130, price: 7450000 },
    ],
  },
  {
    id: 'tour-da-lat',
    title: 'Đà Lạt Săn Mây & Thung Lũng Ngàn Hoa',
    slug: 'da-lat-san-may-ngan-hoa',
    tour_operator: 'Fiditour Heritage',
    duration_days: 3,
    duration_nights: 2,
    image_url: 'assets/images/tours/da-lat.svg',
    summary: 'Tour nghỉ dưỡng cao nguyên: đồi chè Cầu Đất, Langbiang, vườn hoa và ẩm thực đêm Đà Lạt.',
    included: ['Vé máy bay chiều đi SGN-DLI minh họa', 'Khách sạn boutique trung tâm Đà Lạt (2 đêm)', 'Vé tham quan các điểm theo lịch trình', 'Xe đưa đón sân bay Liên Khương'],
    excluded: ['Chuyến bay chiều về (khách tự túc phương tiện về)', 'Chi phí xe Jeep đỉnh Langbiang'],
    itinerary: [
      { day: 1, title: 'Liên Khương - Thác Datanla - Quảng trường Lâm Viên', desc: 'Đón đoàn tại sân bay Liên Khương, check-in Quảng trường Lâm Viên và hồ Xuân Hương.', meals: 'Ăn trưa, Ăn tối' },
      { day: 2, title: 'Săn mây Cầu Đất - Đồi Thông - Langbiang', desc: 'Đón bình minh tại đồi chè Cầu Đất, chiều tham quan khu du lịch Langbiang và giao lưu văn hóa.', meals: 'Ăn sáng, Ăn trưa' },
      { day: 3, title: 'Chợ Đà Lạt - Tự do khám phá', desc: 'Mua sắm dâu tây, atiso và nông sản địa phương; kết thúc chương trình tại trung tâm Đà Lạt.', meals: 'Ăn sáng' },
    ],
    departures: [
      { offset: 5, airline: 'VJ', num: 'VJ362', aircraft: 'Airbus A320', origin: 'SGN', dest: 'DLI', depTime: '10:15', dur: 55, retNum: null, retAir: null, retDepTime: null, retDur: null, price: 3290000 },
      { offset: 14, airline: 'VN', num: 'VN1384', aircraft: 'Airbus A321', origin: 'SGN', dest: 'DLI', depTime: '07:20', dur: 55, retNum: null, retAir: null, retDepTime: null, retDur: null, price: 3690000 },
      { offset: 25, airline: 'VJ', num: 'VJ364', aircraft: 'Airbus A320', origin: 'SGN', dest: 'DLI', depTime: '19:10', dur: 55, retNum: null, retAir: null, retDepTime: null, retDur: null, price: 3190000 },
    ],
  },
  {
    id: 'tour-nha-trang',
    title: 'Biển Đảo Nha Trang & VinWonders Hòn Tre',
    slug: 'bien-dao-nha-trang-vinwonders',
    tour_operator: 'BenThanh Travel Demo',
    duration_days: 3,
    duration_nights: 2,
    image_url: 'assets/images/tours/nha-trang.svg',
    summary: 'Lặn ngắm san hô Vịnh Nha Trang, vui chơi trọn ngày tại VinWonders và tắm bùn khoáng.',
    included: ['Vé máy bay khứ hồi HAN-CXR minh họa', 'Resort/khách sạn 4 sao đường Trần Phú', 'Vé vui chơi VinWonders Hòn Tre', 'Tàu tham quan đảo & ăn trưa hải sản'],
    excluded: ['Dịch vụ lặn bình khí chuyên sâu', 'Chi phí cá nhân'],
    itinerary: [
      { day: 1, title: 'Cam Ranh - Tháp Bà Ponagar - Tắm bùn', desc: 'Đáp sân bay Cam Ranh, tham quan Tháp Bà Ponagar và thư giãn tắm bùn khoáng nóng.', meals: 'Ăn trưa, Ăn tối' },
      { day: 2, title: 'Tour đảo Nha Trang - VinWonders', desc: 'Buổi sáng du ngoạn vịnh biển, chiều trải nghiệm cáp treo và công viên giải trí VinWonders.', meals: 'Ăn sáng, Ăn trưa' },
      { day: 3, title: 'Chợ Đầm - Sân bay Cam Ranh', desc: 'Tham quan Viện Hải dương học, mua sắm yến sào tại Chợ Đầm trước khi bay về Hà Nội.', meals: 'Ăn sáng' },
    ],
    departures: [
      { offset: 7, airline: 'QH', num: 'QH410', aircraft: 'Airbus A320', origin: 'HAN', dest: 'CXR', depTime: '08:25', dur: 115, retNum: 'QH415', retAir: 'Airbus A320', retDepTime: '18:45', retDur: 115, price: 5490000 },
      { offset: 19, airline: 'VJ', num: 'VJ775', aircraft: 'Airbus A321', origin: 'HAN', dest: 'CXR', depTime: '13:10', dur: 115, retNum: 'VJ782', retAir: 'Airbus A321', retDepTime: '20:30', retDur: 115, price: 4990000 },
      { offset: 31, airline: 'VN', num: 'VN1553', aircraft: 'Airbus A321', origin: 'HAN', dest: 'CXR', depTime: '06:30', dur: 115, retNum: 'VN1558', retAir: 'Airbus A321', retDepTime: '16:50', retDur: 115, price: 5790000 },
    ],
  },
  {
    id: 'tour-bangkok',
    title: 'Bangkok - Pattaya - Chùa Vàng Wat Arun',
    slug: 'bangkok-pattaya-chua-vang',
    tour_operator: 'Vietjet Holidays',
    duration_days: 5,
    duration_nights: 4,
    image_url: 'assets/images/tours/bangkok.svg',
    summary: 'Hành trình Thái Lan sôi động: Đảo San Hô Pattaya, dạo thuyền sông Chao Phraya và chợ đêm Jodd Fairs.',
    included: ['Vé máy bay khứ hồi SGN-BKK minh họa', 'Khách sạn 4 sao tại Pattaya & Bangkok', 'Vé tham quan Cung điện & Chùa Thuyền', 'HDV suốt tuyến theo đoàn'],
    excluded: ['Chi phí tự túc ngoài chương trình', 'Hành lý mua thêm ngoài gói mẫu'],
    itinerary: [
      { day: 1, title: 'TP.HCM - Bangkok - Pattaya', desc: 'Bay đến Suvarnabhumi, di chuyển về thành phố biển Pattaya nhận phòng và thưởng thức Alcazar Show.', meals: 'Ăn tối' },
      { day: 2, title: 'Đảo Coral - Trân Bảo Phật Sơn', desc: 'Đi cano ra đảo San Hô tắm biển, chiều viếng núi Phật Vàng Khao Chee Chan.', meals: 'Ăn sáng, Ăn trưa, Ăn tối' },
      { day: 3, title: 'Pattaya - Bangkok - Dạo thuyền Chao Phraya', desc: 'Trở lại Bangkok, đi thuyền trên sông Chao Phraya ngắm Wat Arun và tự do mua sắm ICONSIAM.', meals: 'Ăn sáng, Ăn trưa' },
      { day: 4, title: 'Chùa Phật Vàng - CentralWorld - Jodd Fairs', desc: 'Viếng chùa Wat Traimit, tự do shopping tại trung tâm Siam và khám phá ẩm thực chợ đêm.', meals: 'Ăn sáng, Ăn trưa' },
      { day: 5, title: 'Bangkok - Bay về TP.HCM', desc: 'Ăn sáng tại khách sạn, làm thủ tục trả phòng và ra sân bay Suvarnabhumi bay về.', meals: 'Ăn sáng' },
    ],
    departures: [
      { offset: 8, airline: 'VJ', num: 'VJ801', aircraft: 'Airbus A321neo', origin: 'SGN', dest: 'BKK', depTime: '08:30', dur: 95, retNum: 'VJ804', retAir: 'Airbus A321neo', retDepTime: '19:20', retDur: 95, price: 7990000 },
      { offset: 16, airline: 'TG', num: 'TG551', aircraft: 'Boeing 777-200', origin: 'SGN', dest: 'BKK', depTime: '14:20', dur: 95, retNum: 'TG556', retAir: 'Boeing 777-200', retDepTime: '19:00', retDur: 95, price: 9490000 },
      { offset: 27, airline: 'AK', num: 'AK882', aircraft: 'Airbus A320neo', origin: 'SGN', dest: 'BKK', depTime: '19:30', dur: 95, retNum: 'AK883', retAir: 'Airbus A320neo', retDepTime: '21:55', retDur: 95, price: 7690000 },
    ],
  },
  {
    id: 'tour-singapore',
    title: 'Singapore - Gardens by the Bay & Đảo Sentosa',
    slug: 'singapore-gardens-by-the-bay-sentosa',
    tour_operator: 'AsiaLink Tours Demo',
    duration_days: 4,
    duration_nights: 3,
    image_url: 'assets/images/tours/singapore.svg',
    summary: 'Khám phá Đảo Quốc Sư Tử hiện đại: Jewel Changi, Công viên Merlion, Cloud Forest và Sentosa.',
    included: ['Vé máy bay khứ hồi SGN-SIN minh họa', 'Khách sạn 4 sao gần ga MRT (3 đêm)', 'Vé vào Flower Dome & Cloud Forest', 'Xe đưa đón & HDV tiếng Việt'],
    excluded: ['Vé Universal Studios Singapore (tự chọn)', 'Chi phí ăn tối ngày tự do'],
    itinerary: [
      { day: 1, title: 'TP.HCM - Jewel Changi - Công viên Merlion', desc: 'Đáp sân bay Changi, chiêm ngưỡng thác nước Rain Vortex, chụp ảnh tượng Sư Tử Biển.', meals: 'Ăn tối' },
      { day: 2, title: 'Gardens by the Bay - Đảo Sentosa', desc: 'Tham quan khu vườn siêu cây, nhà kính Flower Dome, chiều vui chơi tại đảo Sentosa.', meals: 'Ăn sáng, Ăn trưa, Ăn tối' },
      { day: 3, title: 'Chinatown - Orchard Road', desc: 'Viếng Chùa Răng Phật, khám phá khu phố di sản và tự do mua sắm đại lộ Orchard.', meals: 'Ăn sáng, Ăn trưa' },
      { day: 4, title: 'Mua sắm miễn thuế - Changi - Bay về', desc: 'Ra sân bay Changi sớm để trải nghiệm tổ hợp mua sắm và bay về TP.HCM.', meals: 'Ăn sáng' },
    ],
    departures: [
      { offset: 9, airline: 'SQ', num: 'SQ177', aircraft: 'Boeing 787-10', origin: 'SGN', dest: 'SIN', depTime: '07:10', dur: 125, retNum: 'SQ184', retAir: 'Boeing 787-10', retDepTime: '16:45', retDur: 125, price: 11900000 },
      { offset: 20, airline: 'VJ', num: 'VJ811', aircraft: 'Airbus A321neo', origin: 'SGN', dest: 'SIN', depTime: '13:15', dur: 125, retNum: 'VJ812', retAir: 'Airbus A321neo', retDepTime: '19:40', retDur: 125, price: 9890000 },
      { offset: 35, airline: 'SQ', num: 'SQ185', aircraft: 'Airbus A350-900', origin: 'SGN', dest: 'SIN', depTime: '19:35', dur: 125, retNum: 'SQ178', retAir: 'Boeing 787-10', retDepTime: '10:05', retDur: 125, price: 12300000 },
    ],
  },
  {
    id: 'tour-seoul',
    title: 'Seoul - Đảo Nami - Cung Điện Gyeongbokgung',
    slug: 'seoul-dao-nami-gyeongbokgung',
    tour_operator: 'HanaTour VN Demo',
    duration_days: 5,
    duration_nights: 4,
    image_url: 'assets/images/tours/seoul.svg',
    summary: 'Trải nghiệm văn hóa Hàn Quốc: mặc Hanbok tại cố cung, đảo Nami lãng mạn và phố Myeongdong.',
    included: ['Vé máy bay chiều đi HAN-ICN minh họa', 'Khách sạn 4 sao khu trung tâm Seoul', 'Vé phà đảo Nami & vé tham quan Gyeongbokgung', 'Trải nghiệm làm Kimchi & mặc Hanbok'],
    excluded: ['Chuyến bay chiều về ICN-HAN (chọn linh hoạt riêng)', 'Lệ phí hồ sơ thị thực mẫu'],
    itinerary: [
      { day: 1, title: 'Hà Nội - Bay đêm đến Seoul Incheon', desc: 'Làm thủ tục tại sân bay Nội Bài, nghỉ đêm trên chuyến bay đi Seoul.', meals: 'Ăn nhẹ trên máy bay' },
      { day: 2, title: 'Cung điện Gyeongbokgung - Làng Bukchon Hanok', desc: 'Tham quan cố cung triều đại Joseon, mặc Hanbok chụp ảnh và dạo suối Cheonggyecheon.', meals: 'Ăn sáng, Ăn trưa, Ăn tối' },
      { day: 3, title: 'Đảo Nami - Tháp Namsan', desc: 'Đi phà ra đảo Nami thơ mộng, chiều lên đồi Namsan ngắm toàn cảnh thủ đô Seoul.', meals: 'Ăn sáng, Ăn trưa' },
      { day: 4, title: 'Trải nghiệm văn hóa - Phố Myeongdong', desc: 'Tham gia lớp làm Kimchi, tự do khám phá ẩm thực đường phố và mỹ phẩm tại Myeongdong.', meals: 'Ăn sáng, Ăn tối' },
      { day: 5, title: 'Seoul - Tự do mua sắm - Kết thúc tour', desc: 'Ăn sáng, trả phòng khách sạn; kết thúc hành trình theo lịch trình tại Seoul.', meals: 'Ăn sáng' },
    ],
    departures: [
      { offset: 10, airline: 'VJ', num: 'VJ960', aircraft: 'Airbus A321neo', origin: 'HAN', dest: 'ICN', depTime: '00:50', dur: 265, retNum: null, retAir: null, retDepTime: null, retDur: null, price: 13900000 },
      { offset: 21, airline: 'VN', num: 'VN416', aircraft: 'Boeing 787-9', origin: 'HAN', dest: 'ICN', depTime: '23:15', dur: 265, retNum: null, retAir: null, retDepTime: null, retDur: null, price: 15400000 },
      { offset: 38, airline: 'VJ', num: 'VJ962', aircraft: 'Airbus A330-300', origin: 'HAN', dest: 'ICN', depTime: '01:40', dur: 265, retNum: null, retAir: null, retDepTime: null, retDur: null, price: 14200000 },
    ],
  },
];

export function runSeedIfNeeded(db) {
  const todayVN = getTodayVN();

  // Check if seed already present and up-to-date
  const metaStmt = db.prepare('SELECT value FROM seed_meta WHERE key = ?');
  let existingVersion = null;
  let existingMaxDate = null;

  metaStmt.bind(['seed_version']);
  if (metaStmt.step()) existingVersion = metaStmt.get()[0];
  metaStmt.reset();

  metaStmt.bind(['max_date_vn']);
  if (metaStmt.step()) existingMaxDate = metaStmt.get()[0];
  metaStmt.free();

  if (existingVersion === SEED_VERSION && existingMaxDate && existingMaxDate >= todayVN) {
    return;
  }

  const airportOffset = new Map(AIRPORTS.map((a) => [a.code, a.utc_offset_min]));
  const maxDateVN = addDaysToDateStr(todayVN, SEED_HORIZON_DAYS - 1);

  db.exec('BEGIN TRANSACTION;');
  try {
    const insAirport = db.prepare(
      'INSERT OR IGNORE INTO airports (code, city, name, country, utc_offset_min) VALUES (?, ?, ?, ?, ?)'
    );
    for (const a of AIRPORTS) {
      insAirport.run([a.code, a.city, a.name, a.country, a.utc_offset_min]);
    }
    insAirport.free();

    const insAirline = db.prepare(
      'INSERT OR IGNORE INTO airlines (code, name, color, short_desc) VALUES (?, ?, ?, ?)'
    );
    for (const al of AIRLINES) {
      insAirline.run([al.code, al.name, al.color, al.short_desc]);
    }
    insAirline.free();

    const insJourney = db.prepare(
      `INSERT OR IGNORE INTO flight_journeys (
        id, origin_code, dest_code, dep_local_date, dep_local_time,
        arr_local_date, arr_local_time, dep_utc_ms, arr_utc_ms,
        duration_min, stops, primary_airline_code, economy_price, business_price, services_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const insSegment = db.prepare(
      `INSERT OR IGNORE INTO flight_segments (
        journey_id, seq, airline_code, flight_number, aircraft,
        origin_code, dest_code, dep_local_date, dep_local_time,
        arr_local_date, arr_local_time, dep_utc_ms, arr_utc_ms,
        duration_min, layover_min, economy_baggage, business_baggage
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const dayCount = SEED_HORIZON_DAYS;
    for (let d = 0; d < dayCount; d++) {
      const depDate = addDaysToDateStr(todayVN, d);
      // Small deterministic day-of-week price variation for realism
      const dayFactor = ((d % 7) === 4 || (d % 7) === 5) ? 120000 : ((d % 3) * 40000);

      for (const tpl of DIRECT_TEMPLATES) {
        const jId = `FLT-${tpl.num}-${depDate}`;
        const origOffset = airportOffset.get(tpl.origin);
        const destOffset = airportOffset.get(tpl.dest);
        const depUtcMs = localDateTimeToUtcMs(depDate, tpl.dep, origOffset);
        const arr = computeArrivalLocal(depUtcMs, tpl.dur, destOffset);

        const ecoPrice = tpl.eco !== null ? tpl.eco + dayFactor : null;
        const bizPrice = tpl.biz !== null ? tpl.biz + dayFactor * 2 : null;
        const services = tpl.airline === 'SQ' || tpl.airline === 'TG' || tpl.airline === 'VN'
          ? ['7kg xách tay', '20kg ký gửi (mẫu)', 'Suất ăn nhẹ']
          : ['7kg xách tay', 'Đổi lịch linh hoạt (mẫu)'];

        insJourney.run([
          jId, tpl.origin, tpl.dest, depDate, tpl.dep,
          arr.arrLocalDate, arr.arrLocalTime, depUtcMs, arr.arrUtcMs,
          tpl.dur, 0, tpl.airline, ecoPrice, bizPrice, JSON.stringify(services),
        ]);

        const ecoBag = tpl.airline === 'VJ' || tpl.airline === 'AK'
          ? '7kg xách tay (ký gửi mua thêm)'
          : '7kg xách tay + 23kg ký gửi';
        const bizBag = '14kg xách tay + 40kg ký gửi + Phòng chờ mẫu';

        insSegment.run([
          jId, 1, tpl.airline, tpl.num, tpl.aircraft,
          tpl.origin, tpl.dest, depDate, tpl.dep,
          arr.arrLocalDate, arr.arrLocalTime, depUtcMs, arr.arrUtcMs,
          tpl.dur, 0, ecoBag, bizBag,
        ]);
      }

      // Connecting 1-stop flights
      for (const ct of CONNECTING_TEMPLATES) {
        const jId = `${ct.idPrefix}-${depDate}`;
        const o1 = airportOffset.get(ct.seg1.origin);
        const m1 = airportOffset.get(ct.seg1.dest);
        const o2 = airportOffset.get(ct.seg2.origin);
        const d2 = airportOffset.get(ct.seg2.dest);

        const seg1DepUtc = localDateTimeToUtcMs(depDate, ct.dep, o1);
        const seg1Arr = computeArrivalLocal(seg1DepUtc, ct.seg1.dur, m1);

        const seg2DepUtc = seg1Arr.arrUtcMs + ct.layoverMin * 60000;
        const seg2DepLocalDt = new Date(seg2DepUtc + o2 * 60000);
        const seg2DepDate = `${seg2DepLocalDt.getUTCFullYear()}-${String(seg2DepLocalDt.getUTCMonth() + 1).padStart(2, '0')}-${String(seg2DepLocalDt.getUTCDate()).padStart(2, '0')}`;
        const seg2DepTime = `${String(seg2DepLocalDt.getUTCHours()).padStart(2, '0')}:${String(seg2DepLocalDt.getUTCMinutes()).padStart(2, '0')}`;
        const seg2Arr = computeArrivalLocal(seg2DepUtc, ct.seg2.dur, d2);

        const totalDur = ct.seg1.dur + ct.layoverMin + ct.seg2.dur;
        const ecoPrice = ct.eco !== null ? ct.eco + dayFactor : null;
        const bizPrice = ct.biz !== null ? ct.biz + dayFactor * 2 : null;
        const services = ['1 điểm dừng', 'Hành lý nối chuyến mẫu', '7kg xách tay'];

        insJourney.run([
          jId, ct.origin, ct.dest, depDate, ct.dep,
          seg2Arr.arrLocalDate, seg2Arr.arrLocalTime, seg1DepUtc, seg2Arr.arrUtcMs,
          totalDur, 1, ct.seg1.airline, ecoPrice, bizPrice, JSON.stringify(services),
        ]);

        insSegment.run([
          jId, 1, ct.seg1.airline, ct.seg1.num, ct.seg1.aircraft,
          ct.seg1.origin, ct.seg1.dest, depDate, ct.dep,
          seg1Arr.arrLocalDate, seg1Arr.arrLocalTime, seg1DepUtc, seg1Arr.arrUtcMs,
          ct.seg1.dur, ct.layoverMin, '7kg xách tay + 20kg ký gửi', '14kg xách tay + 40kg ký gửi',
        ]);

        insSegment.run([
          jId, 2, ct.seg2.airline, ct.seg2.num, ct.seg2.aircraft,
          ct.seg2.origin, ct.seg2.dest, seg2DepDate, seg2DepTime,
          seg2Arr.arrLocalDate, seg2Arr.arrLocalTime, seg2DepUtc, seg2Arr.arrUtcMs,
          ct.seg2.dur, 0, '7kg xách tay + 20kg ký gửi', '14kg xách tay + 40kg ký gửi',
        ]);
      }
    }

    insJourney.free();
    insSegment.free();

    // Tours & Departures
    const insTour = db.prepare(
      `INSERT OR IGNORE INTO tours (
        id, title, slug, tour_operator, duration_days, duration_nights,
        image_url, summary, included_json, excluded_json, itinerary_json, featured_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const insDep = db.prepare(
      `INSERT OR IGNORE INTO tour_departures (
        id, tour_id, departure_date, airline_code, flight_number, aircraft,
        origin_code, dest_code, dep_local_date, dep_local_time,
        arr_local_date, arr_local_time, dep_utc_ms, arr_utc_ms, duration_min,
        return_flight_number, return_aircraft, return_dep_local_date,
        return_dep_local_time, return_arr_local_date, return_arr_local_time,
        price_vnd, seats_sample
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    TOURS_SEED.forEach((t, idx) => {
      insTour.run([
        t.id, t.title, t.slug, t.tour_operator, t.duration_days, t.duration_nights,
        t.image_url, t.summary, JSON.stringify(t.included), JSON.stringify(t.excluded),
        JSON.stringify(t.itinerary), idx + 1,
      ]);

      for (const dep of t.departures) {
        const depDate = addDaysToDateStr(todayVN, dep.offset);
        const origOffset = airportOffset.get(dep.origin);
        const destOffset = airportOffset.get(dep.dest);
        const depUtcMs = localDateTimeToUtcMs(depDate, dep.depTime, origOffset);
        const arr = computeArrivalLocal(depUtcMs, dep.dur, destOffset);

        let retDepDate = null;
        let retArrDate = null;
        let retArrTime = null;
        if (dep.retNum) {
          retDepDate = addDaysToDateStr(depDate, t.duration_days - 1);
          const retDepUtc = localDateTimeToUtcMs(retDepDate, dep.retDepTime, destOffset);
          const retArr = computeArrivalLocal(retDepUtc, dep.retDur, origOffset);
          retArrDate = retArr.arrLocalDate;
          retArrTime = retArr.arrLocalTime;
        }

        const depId = `DEP-${t.id.replace('tour-', '').toUpperCase()}-${depDate}`;
        insDep.run([
          depId, t.id, depDate, dep.airline, dep.num, dep.aircraft,
          dep.origin, dep.dest, depDate, dep.depTime,
          arr.arrLocalDate, arr.arrLocalTime, depUtcMs, arr.arrUtcMs, dep.dur,
          dep.retNum, dep.retAir, retDepDate, dep.retDepTime, retArrDate, retArrTime,
          dep.price, 12,
        ]);
      }
    });

    insTour.free();
    insDep.free();

    const upMeta = db.prepare('INSERT OR REPLACE INTO seed_meta (key, value) VALUES (?, ?)');
    upMeta.run(['seed_version', SEED_VERSION]);
    upMeta.run(['seed_date_vn', todayVN]);
    upMeta.run(['max_date_vn', maxDateVN]);
    upMeta.free();

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
