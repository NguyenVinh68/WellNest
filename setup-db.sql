CREATE DATABASE IF NOT EXISTS wellnest CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'wellnest'@'localhost' IDENTIFIED BY 'wellnest_dev';
CREATE USER IF NOT EXISTS 'wellnest'@'127.0.0.1' IDENTIFIED BY 'wellnest_dev';
GRANT ALL PRIVILEGES ON wellnest.* TO 'wellnest'@'localhost';
GRANT ALL PRIVILEGES ON wellnest.* TO 'wellnest'@'127.0.0.1';
FLUSH PRIVILEGES;
