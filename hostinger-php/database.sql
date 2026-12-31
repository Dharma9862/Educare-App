-- Educare Hostinger MySQL Schema (Import into phpMyAdmin)
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('Owner','Teacher','Student') NOT NULL DEFAULT 'Student',
  roll_no VARCHAR(60) NULL,
  target_exam VARCHAR(120) NULL,
  dob VARCHAR(20) NULL,
  plan_id VARCHAR(40) NOT NULL DEFAULT 'starter',
  storage_limit_bytes BIGINT NOT NULL DEFAULT 1073741824,
  enabled_features JSON NULL,
  upi_id VARCHAR(120) NULL,
  payee_name VARCHAR(120) NULL,
  qr_file VARCHAR(255) NULL,
  use_platform_gateway TINYINT(1) NOT NULL DEFAULT 1,
  wallet_credits INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sessions (
  token VARCHAR(128) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS classrooms (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(16) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  owner_id VARCHAR(64) NOT NULL,
  teacher_name VARCHAR(120) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS classroom_members (
  classroom_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (classroom_id, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS courses (
  id VARCHAR(64) PRIMARY KEY,
  teacher_id VARCHAR(64) NOT NULL,
  teacher_name VARCHAR(120) NOT NULL,
  classroom_id VARCHAR(64) NULL,
  title VARCHAR(160) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  price_inr INT NOT NULL DEFAULT 0,
  description TEXT NULL,
  sales_count INT NOT NULL DEFAULT 0,
  total_earned INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS enrollments (
  enrollment_id VARCHAR(40) PRIMARY KEY,
  course_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_course_user (course_id, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS payments (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  user_name VARCHAR(120) NOT NULL,
  user_email VARCHAR(190) NOT NULL,
  teacher_id VARCHAR(64) NULL,
  teacher_name VARCHAR(120) NULL,
  method VARCHAR(40) NOT NULL,
  utr_ref VARCHAR(64) NULL UNIQUE,
  razorpay_order_id VARCHAR(80) NULL,
  razorpay_payment_id VARCHAR(80) NULL,
  item_type ENUM('plan','course','fee') NOT NULL,
  item_id VARCHAR(64) NOT NULL,
  item_title VARCHAR(160) NOT NULL,
  final_amount INT NOT NULL DEFAULT 0,
  enrollment_id VARCHAR(40) NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'pending_approval',
  verification_score INT NULL,
  verification_note VARCHAR(255) NULL,
  reject_reason VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS teacher_payouts (
  id VARCHAR(64) PRIMARY KEY,
  payment_id VARCHAR(64) NOT NULL,
  teacher_id VARCHAR(64) NOT NULL,
  teacher_name VARCHAR(120) NOT NULL,
  teacher_upi_id VARCHAR(120) NULL,
  student_name VARCHAR(120) NOT NULL,
  item_title VARCHAR(160) NOT NULL,
  gross_inr INT NOT NULL,
  commission_pct INT NOT NULL DEFAULT 2,
  commission_inr INT NOT NULL DEFAULT 0,
  net_payout_inr INT NOT NULL,
  status ENUM('pending','settled') NOT NULL DEFAULT 'pending',
  settlement_ref VARCHAR(80) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS live_classes (
  id VARCHAR(64) PRIMARY KEY,
  classroom_id VARCHAR(64) NOT NULL,
  title VARCHAR(160) NOT NULL,
  teacher VARCHAR(120) NOT NULL,
  subject VARCHAR(80) NOT NULL DEFAULT 'General',
  time_label VARCHAR(80) NOT NULL DEFAULT 'Live Now',
  duration VARCHAR(40) NOT NULL DEFAULT '60 mins',
  duration_minutes INT NOT NULL DEFAULT 60,
  ends_at BIGINT NULL,
  auto_ended TINYINT(1) NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'live',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  sender_name VARCHAR(120) NOT NULL,
  sender_role VARCHAR(32) NOT NULL,
  scope VARCHAR(24) NOT NULL DEFAULT 'all',
  target_user_id VARCHAR(64) NULL,
  classroom_id VARCHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS settings (
  setting_key VARCHAR(64) PRIMARY KEY,
  setting_value TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS fee_installments (
  id VARCHAR(64) PRIMARY KEY,
  teacher_id VARCHAR(64) NOT NULL,
  title VARCHAR(160) NOT NULL,
  month_label VARCHAR(60) NOT NULL DEFAULT '',
  amount INT NOT NULL DEFAULT 0,
  due_date VARCHAR(40) NOT NULL DEFAULT '',
  status ENUM('pending','paid') NOT NULL DEFAULT 'pending',
  paid_date VARCHAR(40) NULL,
  receipt_id VARCHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO settings (setting_key, setting_value) VALUES
  ('platform_commission_pct', '2'),
  ('play_store_url', ''),
  ('apk_download_url', '');

SET FOREIGN_KEY_CHECKS = 1;
