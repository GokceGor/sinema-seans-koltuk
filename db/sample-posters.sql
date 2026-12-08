-- Örnek filmlere özgün (telifsiz) SVG afişleri bağlar.
-- Afiş dosyaları: public/img/posters/  (Express bunları /img/posters/... adresinden sunar)
-- Çalıştırma: mysql -u root -p -e "source db/sample-posters.sql"
USE sinema;
SET NAMES utf8mb4;

UPDATE movies SET poster_url = '/img/posters/esaretin-bedeli.svg' WHERE title = 'Esaretin Bedeli';
UPDATE movies SET poster_url = '/img/posters/baba.svg'            WHERE title = 'Baba';
UPDATE movies SET poster_url = '/img/posters/kara-sovalye.svg'    WHERE title = 'Kara Şövalye';
UPDATE movies SET poster_url = '/img/posters/baslangic.svg'       WHERE title = 'Başlangıç';
UPDATE movies SET poster_url = '/img/posters/yildizlararasi.svg'  WHERE title = 'Yıldızlararası';
UPDATE movies SET poster_url = '/img/posters/eskiya.svg'          WHERE title = 'Eşkıya';
UPDATE movies SET poster_url = '/img/posters/babam-ve-oglum.svg'  WHERE title = 'Babam ve Oğlum';
UPDATE movies SET poster_url = '/img/posters/kis-uykusu.svg'      WHERE title = 'Kış Uykusu';
UPDATE movies SET poster_url = '/img/posters/matrix.svg'          WHERE title = 'Matrix';
UPDATE movies SET poster_url = '/img/posters/ruhlarin-kacisi.svg' WHERE title = 'Ruhların Kaçışı';
UPDATE movies SET poster_url = '/img/posters/parazit.svg'         WHERE title = 'Parazit';
UPDATE movies SET poster_url = '/img/posters/oppenheimer.svg'     WHERE title = 'Oppenheimer';