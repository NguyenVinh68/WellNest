-- CSDL riêng cho bộ test API (tests/setup.ts dùng wellnest_test; test sẽ xóa sạch bảng mỗi lần chạy).
CREATE DATABASE IF NOT EXISTS wellnest_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON wellnest_test.* TO 'wellnest'@'localhost';
GRANT ALL PRIVILEGES ON wellnest_test.* TO 'wellnest'@'127.0.0.1';
FLUSH PRIVILEGES;
SELECT 'Da tao xong wellnest_test' AS ket_qua;
