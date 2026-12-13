/**
 * Cấu hình kết nối Supabase cho frontend (chỉ dùng Project URL và Publishable Key công khai).
 * Tuyệt đối KHÔNG lưu Postgres Password hay Service Role / Secret Key trong file này.
 */
export const SUPABASE_CONFIG = {
  enabled: true,
  url: 'https://qporsxtysqsttvtmoifx.supabase.co',
  publishableKey: 'sb_publishable_kbTe7my9NYVB5aYktn9P7Q_9wEcoDkD',
};
