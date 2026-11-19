-- Sinema Seans ve Koltuk Seçimi - veritabanı şeması (MySQL 8)
-- Çalıştırma: mysql -u root -p < db/schema.sql

CREATE DATABASE IF NOT EXISTS sinema
  CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;
USE sinema;

-- Kullanıcılar (iki rol: admin / user)
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,            -- bcrypt hash, düz şifre ASLA
  role          ENUM('admin','user') NOT NULL DEFAULT 'user',
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Filmler
CREATE TABLE movies (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(200) NOT NULL,
  description  TEXT,
  genre        VARCHAR(50),
  duration_min SMALLINT UNSIGNED NOT NULL,
  release_year SMALLINT UNSIGNED,
  poster_url   VARCHAR(500),
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Salonlar
CREATE TABLE halls (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(50) NOT NULL UNIQUE,
  row_count     TINYINT UNSIGNED NOT NULL,        -- örn. 8 sıra (A..H)
  seats_per_row TINYINT UNSIGNED NOT NULL         -- örn. 12 koltuk
);

-- Koltuklar (salon oluşturulunca otomatik üretilir)
CREATE TABLE seats (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  hall_id     INT NOT NULL,
  row_label   CHAR(1) NOT NULL,                   -- 'A', 'B', ...
  seat_number TINYINT UNSIGNED NOT NULL,          -- 1, 2, ...
  UNIQUE KEY uq_seat (hall_id, row_label, seat_number),
  FOREIGN KEY (hall_id) REFERENCES halls(id) ON DELETE CASCADE
);

-- Seanslar: hangi film, hangi salonda, ne zaman
CREATE TABLE screenings (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  movie_id  INT NOT NULL,
  hall_id   INT NOT NULL,
  starts_at DATETIME NOT NULL,
  price     DECIMAL(8,2) NOT NULL,
  FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE CASCADE,
  FOREIGN KEY (hall_id)  REFERENCES halls(id)  ON DELETE RESTRICT,
  UNIQUE KEY uq_hall_time (hall_id, starts_at)    -- aynı salona aynı anda iki seans olmaz
);

-- Rezervasyon (bir kullanıcının bir seans için yaptığı işlem)
CREATE TABLE reservations (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id      INT NOT NULL,
  screening_id INT NOT NULL,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)      REFERENCES users(id)      ON DELETE CASCADE,
  FOREIGN KEY (screening_id) REFERENCES screenings(id) ON DELETE CASCADE
);

-- Rezervasyondaki koltuklar
-- UNIQUE (screening_id, seat_id): aynı seansta aynı koltuk İKİ KEZ satılamaz.
-- Çift rezervasyonu uygulama kodu değil, veritabanı garanti eder.
CREATE TABLE reservation_seats (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  reservation_id INT NOT NULL,
  screening_id   INT NOT NULL,
  seat_id        INT NOT NULL,
  UNIQUE KEY uq_screening_seat (screening_id, seat_id),
  FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE CASCADE,
  FOREIGN KEY (screening_id)   REFERENCES screenings(id)   ON DELETE CASCADE,
  FOREIGN KEY (seat_id)        REFERENCES seats(id)        ON DELETE CASCADE
);

CREATE INDEX idx_movies_title ON movies(title);
CREATE INDEX idx_screenings_movie ON screenings(movie_id, starts_at);
