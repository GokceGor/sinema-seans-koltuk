-- Örnek seanslar: çalıştırıldığı günden itibaren 5 gün boyunca, 2 salonda günde 3 seans.
-- Tarihler CURDATE()'e göre hesaplanır, böylece demo her zaman ileri tarihli seans gösterir.
-- Önce db/sample-data.sql (filmler) ve Salon 1 / Salon 2 (API'den) eklenmiş olmalı.
-- Çalıştırma: mysql -u root -p -e "source db/sample-screenings.sql"
-- INSERT IGNORE: aynı gün tekrar çalıştırılırsa (salon+saat zaten varsa) hata vermez, atlar.
USE sinema;
SET NAMES utf8mb4; -- Türkçe karakterler hangi istemciden çalıştırılırsa çalıştırılsın doğru kaydedilsin

INSERT IGNORE INTO screenings (movie_id, hall_id, starts_at, price)
SELECT p.movie_id, p.hall_id, TIMESTAMP(CURDATE() + INTERVAL d.n DAY, p.saat), p.price
FROM (SELECT 1 AS n UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5) AS d
JOIN (
  -- Salon 1: Başlangıç (148 dk), Yıldızlararası (169 dk), Esaretin Bedeli (142 dk)
  SELECT 4 AS movie_id, 1 AS hall_id, '13:00:00' AS saat, 150 AS price UNION ALL
  SELECT 5, 1, '16:30:00', 170 UNION ALL
  SELECT 1, 1, '20:00:00', 175 UNION ALL
  -- Salon 2: Ruhların Kaçışı (125 dk), Parazit (132 dk), Matrix (136 dk)
  SELECT 10, 2, '13:00:00', 120 UNION ALL
  SELECT 11, 2, '16:30:00', 140 UNION ALL
  SELECT 9, 2, '20:00:00', 150
) AS p;