# 🎬 Sinema Seans ve Koltuk Seçimi

![CI](https://github.com/GokceGor/sinema-seans-koltuk/actions/workflows/ci.yml/badge.svg)

**BMB315 Web Programlama · 2026–2027 Güz Dönem Ödevi**
Gökçe Gör · 2230656814

Kullanıcıların vizyondaki filmleri inceleyip bir seans seçtiği, salon planı üzerinden koltuğunu seçerek rezervasyon yaptığı; yöneticinin film, salon ve seansları yönettiği bir web uygulaması.

- **Konu:** Sinema Seans ve Koltuk Seçimi
- **Ana varlıklar:** film, salon, seans, koltuk rezervasyonu
- **Teknoloji yığını:** HTML / CSS / JavaScript (Vanilla) + Node.js / Express + MySQL
- **Ek özellik:** GitHub Actions ile CI. Her push'ta testler otomatik çalışır.

---

## Özellikler

**Kullanıcı (üye)**
- Kayıt olma ve giriş yapma (JWT)
- Film listesi: başlığa göre **arama**, **türe göre filtreleme** ve **sayfalama**
- Film detayı ve güne göre gruplanmış yaklaşan seanslar
- **Salon planından koltuk seçimi:** boş, seçili ve dolu koltuklar ayrı renkte; tek seferde en fazla 10 koltuk
- Aynı koltuğa iki kişi aynı anda basarsa ikincisi **409** alır ve plan güncellenir
- "Rezervasyonlarım" sayfası: biletleri görme ve yaklaşan biletleri iptal etme

**Yönetici (admin)**
- Film ekleme, düzenleme, silme
- Salon ekleme. Koltuklar (A1, A2, ...) **otomatik** ve **transaction** içinde üretilir.
- Seans ekleme. Aynı salonda süreleri **çakışan** seans eklenemez.
- Seansın saatini ve fiyatını değiştirme (**PATCH**), seans silme. Rezervasyonu olan seans silinemez.

---

## Kullanılan teknolojiler

| Katman | Teknoloji |
|---|---|
| Ön yüz | Semantik HTML5, CSS (Grid/Flexbox, duyarlı tasarım), Vanilla JavaScript (`fetch`) |
| Sunucu | Node.js, Express 5 |
| Veritabanı | MySQL 8 (`mysql2`, parametreli sorgular) |
| Kimlik doğrulama | `bcrypt` (şifre hash), `jsonwebtoken` (JWT) |
| Doğrulama | `express-validator` (sunucu tarafı) |
| Test | Jest + Supertest (18 test) |
| CI | GitHub Actions (MySQL 8.4 servis konteyneri ile) |

---

## Kurulum ve çalıştırma

### Gereksinimler
- **Node.js 18+** (geliştirmede v26 kullanıldı)
- **MySQL 8**

### 1) Bağımlılıkları kur
```bash
npm install
```

### 2) Ortam değişkenleri
`.env.example` dosyasını `.env` adıyla kopyalayın ve kendi değerlerinizi girin:
```bash
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
```
| Değişken | Açıklama |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` | MySQL bağlantısı |
| `DB_NAME` | Veritabanı adı (`sinema`) |
| `JWT_SECRET` | Token imzalama anahtarı. Uzun ve rastgele olmalı: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `JWT_EXPIRES_IN` | Token süresi (ör. `2h`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | `npm run seed` ile oluşturulacak yönetici hesabı |

### 3) Veritabanı şeması ve örnek filmler
```bash
mysql -u root -p -e "source db/schema.sql"
mysql -u root -p -e "source db/sample-data.sql"
```

### 4) Örnek kullanıcılar
```bash
npm run seed
```

### 5) Sunucuyu başlat
```bash
npm run dev        # geliştirme (dosya değişince yeniden başlar)
# veya
npm start
```
Tarayıcıda **http://localhost:3000** adresini açın.

### 6) Salonlar, seanslar ve afişler (demo verisi)
1. Yönetici hesabıyla giriş yapın → **Yönetim → Salonlar**:
   - `Salon 1`: 8 sıra × 12 koltuk
   - `Salon 2`: 6 sıra × 10 koltuk
2. Ardından örnek seansları ve afişleri yükleyin:
```bash
mysql -u root -p -e "source db/sample-screenings.sql"   # bugünden itibaren 5 günlük seans
mysql -u root -p -e "source db/sample-posters.sql"      # filmlere afiş bağlar
```

---

## Örnek kullanıcı bilgileri

| Rol | E-posta | Şifre |
|---|---|---|
| Yönetici | `admin@sinema.local` | `Admin12345` |
| Üye | `uye@sinema.local` | `Uye12345` |

Yönetici bilgileri `.env` dosyasındaki `ADMIN_EMAIL` / `ADMIN_PASSWORD` değerlerinden gelir. Yeni üyeler **Giriş / Kayıt** ekranından oluşturulabilir. Kayıt ekranından gelen herkes `user` rolü alır, istekte `role: admin` gönderilse bile.

---

## Testler ve CI

```bash
npm test
```
- Testler gerçek veritabanına **dokunmaz**. Her çalıştırmada `sinema_test` adlı ayrı bir veritabanı `db/schema.sql` ile sıfırdan kurulur.
- **18 test**: kayıt/giriş, bcrypt, 401/403/404/409 durumları, arama/sayfalama, admin CRUD, afiş adresi doğrulaması, koltukların otomatik üretimi, seans çakışması, çift rezervasyon ve transaction geri alma, sahiplik kontrolü.
- **GitHub Actions** (`.github/workflows/ci.yml`): `main` dalına her push'ta ve her pull request'te GitHub sunucusunda MySQL 8.4 başlatılır, `npm ci` ve `npm test` çalıştırılır. Sonuç commit'in yanında ✅ ya da ❌ olarak görünür.

---

## Proje yapısı

```
├── .github/workflows/ci.yml   # GitHub Actions
├── db/
│   ├── schema.sql             # 7 tablo, yabancı anahtarlar, benzersizlik kısıtları
│   ├── sample-data.sql        # örnek filmler
│   ├── sample-screenings.sql  # tarihi otomatik hesaplanan örnek seanslar
│   ├── sample-posters.sql     # filmlere afiş bağlama
│   └── seed.js                # örnek yönetici + üye
├── public/                    # ön yüz (Express static)
│   ├── index.html             # film listesi
│   ├── movie.html             # film detayı + seanslar
│   ├── seats.html             # koltuk seçimi
│   ├── my-reservations.html   # rezervasyonlarım
│   ├── admin.html             # yönetim paneli
│   ├── login.html             # giriş / kayıt
│   ├── css/style.css
│   ├── js/                    # sayfa betikleri + ortak api.js / ui.js
│   └── img/posters/           # özgün SVG afişler
├── src/
│   ├── app.js                 # Express uygulaması (testler bunu kullanır)
│   ├── server.js              # sunucuyu başlatır
│   ├── config/db.js           # MySQL bağlantı havuzu
│   ├── middleware/            # authenticate, authorize, validate
│   ├── routes/                # auth, movies, halls, screenings, reservations
│   └── utils/asyncHandler.js
└── tests/                     # Jest + Supertest
```

---

## Veritabanı

| Tablo | Açıklama | İlişkiler |
|---|---|---|
| `users` | Kullanıcılar (`admin` / `user`) | |
| `movies` | Filmler | |
| `halls` | Salonlar | |
| `seats` | Koltuklar (`UNIQUE(hall_id, row_label, seat_number)`) | → `halls` |
| `screenings` | Seanslar (`UNIQUE(hall_id, starts_at)`) | → `movies`, `halls` |
| `reservations` | Rezervasyon | → `users`, `screenings` |
| `reservation_seats` | Rezervasyondaki koltuklar | → `reservations`, `screenings`, `seats` |

**Çift rezervasyon koruması:** `reservation_seats` tablosundaki `UNIQUE(screening_id, seat_id)` kısıtı sayesinde aynı seansta aynı koltuk iki kez satılamaz. İki istek aynı anda gelse bile ikinci `INSERT` veritabanında reddedilir, API **409** döner. Rezervasyon ve koltukları **transaction** içinde yazılır, hata olursa hiçbiri kaydedilmez.

---

## REST API

| Metot | Yol | Yetki | Açıklama | Başarı |
|---|---|---|---|---|
| POST | `/api/auth/register` | Herkes | Kayıt | 201 |
| POST | `/api/auth/login` | Herkes | Giriş, JWT döner | 200 |
| GET | `/api/auth/me` | Giriş | Oturumdaki kullanıcı | 200 |
| GET | `/api/movies?search=&genre=&page=&limit=` | Herkes | Arama + filtre + sayfalama | 200 |
| GET | `/api/movies/:id` | Herkes | Film detayı | 200 |
| POST | `/api/movies` | Admin | Film ekle | 201 |
| PUT | `/api/movies/:id` | Admin | Film güncelle | 200 |
| DELETE | `/api/movies/:id` | Admin | Film sil | 204 |
| GET | `/api/halls` | Herkes | Salonlar | 200 |
| POST | `/api/halls` | Admin | Salon + koltuklar (transaction) | 201 |
| GET | `/api/screenings?movieId=&date=` | Herkes | Seanslar | 200 |
| GET | `/api/screenings/:id` | Herkes | Seans detayı | 200 |
| GET | `/api/screenings/:id/seats` | Herkes | Koltuk haritası (dolu/boş) | 200 |
| POST | `/api/screenings` | Admin | Seans ekle (çakışma kontrolü) | 201 |
| PATCH | `/api/screenings/:id` | Admin | Saat ve/veya fiyat güncelle | 200 |
| DELETE | `/api/screenings/:id` | Admin | Seans sil | 204 |
| POST | `/api/reservations` | Giriş | Rezervasyon (transaction) | 201 |
| GET | `/api/reservations/me` | Giriş | Rezervasyonlarım | 200 |
| DELETE | `/api/reservations/:id` | Sahibi / Admin | İptal | 204 |
| GET | `/api/health` | Herkes | Sunucu + veritabanı durumu | 200 |

**Hata kodları:** `400` geçersiz girdi · `401` giriş yok ya da token geçersiz · `403` yetki yok · `404` bulunamadı · `409` çakışma (dolu koltuk, çakışan seans, aynı e-posta / salon adı, rezervasyonlu seansı silme)

---

## Güvenlik önlemleri

- **SQL Injection:** Tüm sorgular parametreli (`?`). Kullanıcı girdisi SQL metnine eklenmez. `LIKE` aramasında `%` ve `_` karakterleri kaçışlanır.
- **Sunucu tarafı doğrulama:** Her uç noktada `express-validator`. Hatalar alan bazında `400` ile döner.
- **XSS:** Ön yüzde veritabanı/kullanıcı verisi `innerHTML` ile değil, `textContent` / metin düğümü olarak basılır (`public/js/ui.js` → `el()`). Afiş adresinde yalnızca `http(s)://` ve `/img/posters/` kabul edilir, `javascript:` reddedilir.
- **Şifreler:** `bcrypt` ile hash'lenir, düz metin saklanmaz.
- **JWT:** `HS256` algoritması sabitlenmiş, süreli token.
- **Yetkilendirme:** Rol bazlı (`authorize('admin')`) ve kaynak bazlı (yalnızca kendi rezervasyonunu iptal edebilme, IDOR önlemi).
- **Kayıtta rol yükseltme engeli:** İstemciden gelen `role` alanı yok sayılır.
- **Hesap tespiti engeli:** Yanlış e-posta ve yanlış şifre için aynı mesaj döner.
- **Açık yönlendirme engeli:** Giriş sonrası `?next=` yalnızca site içi yolları kabul eder.
- **Gizli bilgiler:** `.env` içinde. `.gitignore` ile depoya alınmaz, şablon `.env.example`.
- **Diğer:** JSON gövde boyutu sınırı (10 KB), merkezi hata yakalayıcı iç hata detayını istemciye göstermez.

---

## Ekran görüntüleri

**Film listesi:** arama, tür filtresi, sayfalama
![Film listesi](docs/screenshots/01-film-listesi.jpg)

**Film detayı:** güne göre gruplu seanslar
![Film detayı](docs/screenshots/02-film-detay.jpg)

**Koltuk seçimi:** boş / seçili / dolu koltuklar ve özet
![Koltuk seçimi](docs/screenshots/03-koltuk-secimi.jpg)

**Rezervasyonlarım**
![Rezervasyonlarım](docs/screenshots/04-rezervasyonlarim.jpg)

**Yönetim paneli**
![Yönetim paneli](docs/screenshots/05-yonetim-paneli.jpg)

---

## Yapay zekâ aracı kullanımı

Bu projede **Claude (Anthropic)** yapay zekâ asistanı, eşli programlama (pair programming) yardımcısı olarak kullanıldı:

- **Planlama:** Ödev gereksinimlerinin maddelere ayrılması, veritabanı şemasının ve API uç noktalarının tasarlanması, haftalık iş ve commit planı.
- **Kod:** Express rotaları, middleware'ler, test dosyaları, GitHub Actions iş akışı ve ön yüz sayfaları için kod önerileri. Kodlar adım adım projeye eklendi, her adımda çalıştırılıp denendi (PowerShell / tarayıcı) ve ayrı commit'lerle kaydedildi.
- **Hata ayıklama:** Karşılaşılan hataların (ör. boş kalan dosya, eksik virgül, yanlış sıralanan rota) nedenlerinin bulunması.
- **Açıklama:** Kullanılan kavramların (JWT, bcrypt, transaction, LEFT JOIN, 401/403 farkı, race condition, XSS, IDOR vb.) açıklanması.
- **Görseller:** `public/img/posters/` içindeki film afişleri, yapay zekânın **kodla (SVG) çizdiği özgün** görsellerdir. Gerçek film afişlerinden ya da karakterlerden öğe içermez.

Tüm kod tarafımdan incelendi, çalıştırıldı ve test edildi. Projenin işleyişini ve kodu açıklayabilirim.
