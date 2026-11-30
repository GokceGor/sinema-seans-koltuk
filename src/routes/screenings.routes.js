const express = require('express');
const { body, param, query } = require('express-validator');

const pool = require('../config/db');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// Tarih biçimi: "2026-12-05 20:30" veya "2026-12-05T20:30" (sinemanın yerel saati)
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}$/;
const toMysqlDatetime = (s) => `${s.replace('T', ' ')}:00`;

const idRule = param('id').isInt({ min: 1 }).withMessage('Geçersiz seans id');

function startsAtRule(optional = false) {
  let rule = body('starts_at');
  if (optional) rule = rule.optional();
  return rule
    .matches(DATETIME_RE).withMessage('Tarih biçimi YYYY-MM-DD HH:MM olmalı')
    .bail()
    .custom((v) => {
      const d = new Date(v.replace(' ', 'T'));
      if (Number.isNaN(d.getTime())) throw new Error('Geçersiz tarih');
      if (d <= new Date()) throw new Error('Seans ileri bir tarihte olmalı');
      return true;
    });
}

const priceRule = (optional = false) => {
  let rule = body('price');
  if (optional) rule = rule.optional();
  return rule.isFloat({ min: 0, max: 10000 }).withMessage('Fiyat 0-10000 arası olmalı').toFloat();
};

// Seans bilgisi + film adı + salon adı (JOIN ile tek sorguda)
const SELECT_SCREENING = `
  SELECT s.id, s.starts_at, s.price,
         m.id AS movie_id, m.title AS movie_title, m.duration_min,
         h.id AS hall_id, h.name AS hall_name
    FROM screenings s
    JOIN movies m ON m.id = s.movie_id
    JOIN halls  h ON h.id = s.hall_id`;

async function findScreening(id) {
  const [rows] = await pool.execute(`${SELECT_SCREENING} WHERE s.id = ?`, [id]);
  return rows[0];
}

// ÇAKIŞMA KONTROLÜ: aynı salonda süreleri üst üste binen iki seans olamaz.
// İki aralık [a1, a2) ve [b1, b2) şu durumda çakışır: a1 < b2  VE  b1 < a2
async function hasOverlap(hallId, startsAt, durationMin, excludeId = 0) {
  const [rows] = await pool.execute(
    `SELECT s.id
       FROM screenings s
       JOIN movies m ON m.id = s.movie_id
      WHERE s.hall_id = ?
        AND s.id <> ?
        AND s.starts_at < DATE_ADD(?, INTERVAL ? MINUTE)
        AND DATE_ADD(s.starts_at, INTERVAL m.duration_min MINUTE) > ?
      LIMIT 1`,
    [hallId, excludeId, startsAt, durationMin, startsAt]
  );
  return rows.length > 0;
}

// GET /api/screenings?movieId=&date=YYYY-MM-DD
// Tarih verilmezse yalnızca gelecekteki seanslar listelenir
router.get(
  '/',
  [
    query('movieId').optional().isInt({ min: 1 }).withMessage('Geçersiz film id'),
    query('date').optional().isDate({ format: 'YYYY-MM-DD', strictMode: true }).withMessage('Tarih biçimi YYYY-MM-DD olmalı')
  ],
  validate,
  asyncHandler(async (req, res) => {
    const where = [];
    const params = [];
    if (req.query.movieId) {
      where.push('s.movie_id = ?');
      params.push(req.query.movieId);
    }
    if (req.query.date) {
      where.push('DATE(s.starts_at) = ?');
      params.push(req.query.date);
    } else {
      where.push('s.starts_at >= NOW()');
    }
    const [rows] = await pool.execute(
      `${SELECT_SCREENING} WHERE ${where.join(' AND ')} ORDER BY s.starts_at`,
      params
    );
    res.json(rows);
  })
);

// GET /api/screenings/:id  ->  200 veya 404
router.get(
  '/:id',
  [idRule],
  validate,
  asyncHandler(async (req, res) => {
    const screening = await findScreening(req.params.id);
    if (!screening) return res.status(404).json({ error: 'Seans bulunamadı' });
    res.json(screening);
  })
);
// GET /api/screenings/:id/seats  ->  koltuk haritası (her koltuk için dolu/boş)
router.get(
  '/:id/seats',
  [idRule],
  validate,
  asyncHandler(async (req, res) => {
    const screening = await findScreening(req.params.id);
    if (!screening) return res.status(404).json({ error: 'Seans bulunamadı' });

    // Salonun TÜM koltukları + LEFT JOIN ile bu seansta alınmış olanlar.
    // Eşleşme yoksa rs.id NULL gelir -> koltuk boş.
    const [seats] = await pool.execute(
      `SELECT st.id, st.row_label, st.seat_number, (rs.id IS NOT NULL) AS taken
         FROM seats st
         LEFT JOIN reservation_seats rs
                ON rs.seat_id = st.id AND rs.screening_id = ?
        WHERE st.hall_id = ?
        ORDER BY st.row_label, st.seat_number`,
      [screening.id, screening.hall_id]
    );

    res.json({
      screening,
      seats: seats.map((s) => ({ ...s, taken: Boolean(s.taken) }))
    });
  })
);
// POST /api/screenings  (admin)  ->  201 Created
router.post(
  '/',
  authenticate,
  authorize('admin'),
  [
    body('movie_id').isInt({ min: 1 }).withMessage('Geçersiz film id').toInt(),
    body('hall_id').isInt({ min: 1 }).withMessage('Geçersiz salon id').toInt(),
    startsAtRule(),
    priceRule()
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { movie_id, hall_id, price } = req.body;
    const startsAt = toMysqlDatetime(req.body.starts_at);

    const [movies] = await pool.execute('SELECT duration_min FROM movies WHERE id = ?', [movie_id]);
    if (movies.length === 0) return res.status(404).json({ error: 'Film bulunamadı' });

    const [halls] = await pool.execute('SELECT id FROM halls WHERE id = ?', [hall_id]);
    if (halls.length === 0) return res.status(404).json({ error: 'Salon bulunamadı' });

    if (await hasOverlap(hall_id, startsAt, movies[0].duration_min)) {
      return res.status(409).json({ error: 'Bu salonda o saatte başka bir seans var' });
    }

    const [result] = await pool.execute(
      'INSERT INTO screenings (movie_id, hall_id, starts_at, price) VALUES (?, ?, ?, ?)',
      [movie_id, hall_id, startsAt, price]
    );
    res.status(201).json(await findScreening(result.insertId));
  })
);

// PATCH /api/screenings/:id  (admin)  ->  yalnızca gönderilen alanları günceller
router.patch(
  '/:id',
  authenticate,
  authorize('admin'),
  [
    idRule,
    startsAtRule(true),
    priceRule(true),
    body().custom((b) => {
      if (b.starts_at === undefined && b.price === undefined) {
        throw new Error('starts_at veya price alanlarından en az biri gönderilmeli');
      }
      return true;
    })
  ],
  validate,
  asyncHandler(async (req, res) => {
    const current = await findScreening(req.params.id);
    if (!current) return res.status(404).json({ error: 'Seans bulunamadı' });

    // Sütun adları sabit listeden geliyor, kullanıcıdan değil -> SQL injection riski yok
    const sets = [];
    const params = [];

    if (req.body.starts_at !== undefined) {
      const startsAt = toMysqlDatetime(req.body.starts_at);
      if (await hasOverlap(current.hall_id, startsAt, current.duration_min, current.id)) {
        return res.status(409).json({ error: 'Bu salonda o saatte başka bir seans var' });
      }
      sets.push('starts_at = ?');
      params.push(startsAt);
    }
    if (req.body.price !== undefined) {
      sets.push('price = ?');
      params.push(req.body.price);
    }

    await pool.execute(`UPDATE screenings SET ${sets.join(', ')} WHERE id = ?`, [...params, current.id]);
    res.json(await findScreening(current.id));
  })
);

// DELETE /api/screenings/:id  (admin)  ->  204, 404 veya 409
router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  [idRule],
  validate,
  asyncHandler(async (req, res) => {
    const current = await findScreening(req.params.id);
    if (!current) return res.status(404).json({ error: 'Seans bulunamadı' });

    // Bilet satılmış bir seansı silmek, müşterilerin rezervasyonlarını da silerdi -> engelliyoruz
    const [[{ cnt }]] = await pool.execute(
      'SELECT COUNT(*) AS cnt FROM reservations WHERE screening_id = ?',
      [current.id]
    );
    if (cnt > 0) {
      return res.status(409).json({ error: 'Bu seansa ait rezervasyonlar var, silinemez' });
    }

    await pool.execute('DELETE FROM screenings WHERE id = ?', [current.id]);
    res.status(204).send();
  })
);

module.exports = router;