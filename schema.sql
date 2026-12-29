CREATE DATABASE IF NOT EXISTS sofiya_guesthouse
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE sofiya_guesthouse;

CREATE TABLE IF NOT EXISTS bookings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ref_number VARCHAR(32) NOT NULL UNIQUE,
  guest_name VARCHAR(100) NOT NULL,
  guest_phone VARCHAR(30) NOT NULL,
  guest_notes TEXT NULL,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  guests INT NOT NULL DEFAULT 1,
  nights INT NOT NULL,
  nightly_rate INT NOT NULL,
  total_amount INT NOT NULL,
  status ENUM('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled') NOT NULL DEFAULT 'pending',
  payment_status ENUM('unpaid', 'paid_cash', 'paid_telebirr', 'paid_chapa') NOT NULL DEFAULT 'unpaid',
  payment_ref VARCHAR(64) NULL,
  room_number VARCHAR(20) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
