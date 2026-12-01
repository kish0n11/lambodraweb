-- Lambodra database schema (MySQL 8+, utf8mb4)

CREATE TABLE IF NOT EXISTS properties (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(120)  NOT NULL,
  location     VARCHAR(160)  NOT NULL,
  city         VARCHAR(60)   NOT NULL,
  price_inr    BIGINT UNSIGNED NOT NULL,
  area_sqft    INT UNSIGNED  NOT NULL,
  facing       VARCHAR(30)   NULL,
  status       ENUM('new','premium','standard') NOT NULL DEFAULT 'standard',
  description  TEXT          NULL,
  image_url    VARCHAR(255)  NULL,
  latitude     DECIMAL(9,6)  NULL,
  longitude    DECIMAL(9,6)  NULL,
  is_featured  TINYINT(1)    NOT NULL DEFAULT 0,
  created_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  -- indexes that match the filters/sorts used by GET /api/properties
  INDEX idx_city (city),
  INDEX idx_status (status),
  INDEX idx_price (price_inr),
  INDEX idx_featured_created (is_featured, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS enquiries (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  property_id  INT UNSIGNED  NULL,
  name         VARCHAR(100)  NOT NULL,
  phone        VARCHAR(20)   NOT NULL,
  message      TEXT          NULL,
  status       ENUM('new','contacted','closed') NOT NULL DEFAULT 'new',
  created_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_enquiry_status (status, created_at),
  -- deleting a property keeps the enquiry (property_id becomes NULL)
  CONSTRAINT fk_enquiry_property FOREIGN KEY (property_id)
    REFERENCES properties(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admins (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email          VARCHAR(120) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
