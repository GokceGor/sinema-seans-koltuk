// Uygulama tanımı. Sunucu burada başlatılmıyor (listen yok);
// böylece testlerde bu app'i doğrudan kullanabileceğiz.
const path = require('path');
const express = require('express');
const pool = require('./config/db');

const authRoutes = require('./routes/auth.routes');
const movieRoutes = require('./routes/movies.routes');
const hallRoutes = require('./routes/halls.routes');
const screeningRoutes = require('./routes/screenings.routes');
const reservationRoutes = require('./routes/reservations.routes');

const app = express();

app.use(express.json({ limit: '10kb' }));                       // JSON gövdeleri okur, çok büyükleri reddeder
app.use(express.static(path.join(__dirname, '..', 'public')));  // ön yüz dosyaları

// Sağlık kontrolü: sunucu ve veritabanı ayakta mı?
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'bağlı' });
  } catch (err) {
    res.status(500).json({ status: 'hata', db: 'bağlanamadı' });
  }
});

// Rotalar
app.use('/api/auth', authRoutes);
app.use('/api/movies', movieRoutes);
app.use('/api/halls', hallRoutes);
app.use('/api/screenings', screeningRoutes);
app.use('/api/reservations', reservationRoutes);

// Tanımsız API yolları -> 404 (rotalardan SONRA gelmeli)
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Kaynak bulunamadı' });
});

// Merkezi hata yakalayıcı: iç hata detaylarını istemciye göstermeyiz
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Geçersiz JSON' });
  }
  console.error(err);
  res.status(500).json({ error: 'Sunucu hatası' });
});

module.exports = app;