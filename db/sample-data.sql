-- Örnek filmler (arama ve sayfalamayı denemek için).
-- Çalıştırma (bir kez): mysql -u root -p -e "source db/sample-data.sql"
USE sinema;

INSERT INTO movies (title, description, genre, duration_min, release_year) VALUES
('Esaretin Bedeli', 'Haksız yere hapse giren bir bankacının umut ve dostluk hikayesi.', 'Dram', 142, 1994),
('Baba', 'Bir mafya ailesinde gücün babadan oğula geçişi.', 'Suç', 175, 1972),
('Kara Şövalye', 'Batman, Gotham''ı kaosa sürükleyen Joker''e karşı.', 'Aksiyon', 152, 2008),
('Başlangıç', 'Rüyalara girerek fikir çalan bir ekibin son ve en zor işi.', 'Bilim Kurgu', 148, 2010),
('Yıldızlararası', 'İnsanlığa yeni bir yuva arayan astronotların yolculuğu.', 'Bilim Kurgu', 169, 2014),
('Eşkıya', 'Otuz beş yıl sonra cezaevinden çıkan Baran''ın İstanbul''daki arayışı.', 'Dram', 128, 1996),
('Babam ve Oğlum', 'Yıllar sonra köyüne dönen bir babanın oğluyla hesaplaşması.', 'Dram', 108, 2005),
('Kış Uykusu', 'Kapadokya''da bir otel sahibinin çevresiyle gerilen ilişkileri.', 'Dram', 196, 2014),
('Matrix', 'Gerçekliğin bir simülasyon olduğunu öğrenen bir hacker.', 'Bilim Kurgu', 136, 1999),
('Ruhların Kaçışı', 'Ruhlar dünyasına sıkışan küçük bir kızın macerası.', 'Animasyon', 125, 2001),
('Parazit', 'Yoksul bir ailenin zengin bir ailenin hayatına sızması.', 'Gerilim', 132, 2019),
('Oppenheimer', 'Atom bombasının geliştirilmesinin arkasındaki bilim insanı.', 'Biyografi', 180, 2023);