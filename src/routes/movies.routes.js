const express = require('express');
const { query, param, body } = require('express-validator');   // YENİ: body

const pool = require('../config/db');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');   // YENİ
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// LIKE içinde % ve _ joker karakterdir. Kullanıcı "%" yazarsa her şey eşleşmesin diye kaçışlıyoruz.
const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');

// YENİ: ekleme ve güncellemede kullanılan ortak doğrulama kuralları
const idRule = param('id').isInt({ min: 1 }).withMessage('Geçersiz film id');
const movieRules = [
  body('title').trim().isLength({ min: 1, max: 200 }).withMessage('Başlık 1-200 karakter olmalı'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 2000 }).withMessage('Açıklama en fazla 2000 karakter'),
  body('genre').optional({ values: 'falsy' }).trim().isLength({ max: 50 }).withMessage('Tür en fazla 50 karakter'),
  body('duration_min').isInt({ min: 1, max: 600 }).withMessage('Süre 1-600 dakika olmalı').toInt(),
  body('release_year').optional({ values: 'falsy' }).isInt({ min: 1888, max: 2100 }).withMessage('Geçersiz yıl').toInt(),
  // Afiş: ya http(s):// ile başlayan bir adres ya da sitedeki /img/posters/ klasöründen bir resim.
  // "javascript:..." gibi tehlikeli adresler bu kurala takılır.
  body('poster_url').optional({ values: 'falsy' }).trim()
    .isLength({ max: 500 }).withMessage('Afiş adresi en fazla 500 karakter olabilir')
    .matches(/^(https?:\/\/\S+|\/img\/posters\/[\w-]+\.(svg|png|jpe?g|webp))$/i)
    .withMessage('Afiş adresi http(s):// ya da /img/posters/ ile başlamalı')
];

// YENİ: istek gövdesinden yalnızca izin verilen alanları al (fazladan gönderilen alanlar yok sayılır)
const pickMovie = (b) => [
  b.title,
  b.description || null,
  b.genre || null,
  b.duration_min,
  b.release_year || null,
  b.poster_url || null
];

async function findMovie(id) {
  const [rows] = await pool.execute('SELECT * FROM movies WHERE id = ?', [id]);
  return rows[0];
}

// GET /api/movies?search=&genre=&page=1&limit=10
// Herkese açık: arama + tür filtresi + sayfalama
router.get(
  '/',
  [
    query('search').optional().trim().isLength({ max: 100 }).withMessage('Arama en fazla 100 karakter'),
    query('genre').optional().trim().isLength({ max: 50 }).withMessage('Tür en fazla 50 karakter'),
    query('page').optional().isInt({ min: 1 }).withMessage('page pozitif tam sayı olmalı'),
    query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit 1-50 arası olmalı')
  ],
  validate,
  asyncHandler(async (req, res) => {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const where = [];
    const params = [];
    if (req.query.search) {
      where.push('title LIKE ?');
      params.push(`%${escapeLike(req.query.search)}%`);
    }
    if (req.query.genre) {
      where.push('genre = ?');
      params.push(req.query.genre);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM movies ${whereSql}`,
      params
    );

    // LIMIT/OFFSET için query(): MySQL 8 hazır ifadeleri LIMIT ? ile sorun çıkarabiliyor.
    // query() de değerleri güvenli şekilde kaçışlar.
    const [rows] = await pool.query(
      `SELECT id, title, genre, duration_min, release_year, poster_url
         FROM movies ${whereSql}
        ORDER BY title
        LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      data: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  })
);

// GET /api/movies/:id  ->  200 veya 404
router.get(
  '/:id',
  [idRule],
  validate,
  asyncHandler(async (req, res) => {
    const movie = await findMovie(req.params.id);
    if (!movie) return res.status(404).json({ error: 'Film bulunamadı' });
    res.json(movie);
  })
);

// YENİ — POST /api/movies  (admin)  ->  201 Created
// Sıra önemli: önce authenticate (401), sonra authorize (403), sonra doğrulama (400)
router.post(
  '/',
  authenticate,
  authorize('admin'),
  movieRules,
  validate,
  asyncHandler(async (req, res) => {
    const [result] = await pool.execute(
      `INSERT INTO movies (title, description, genre, duration_min, release_year, poster_url)
       VALUES (?, ?, ?, ?, ?, ?)`,
      pickMovie(req.body)
    );
    res.status(201).json(await findMovie(result.insertId));
  })
);

// YENİ — PUT /api/movies/:id  (admin)  ->  200 veya 404
router.put(
  '/:id',
  authenticate,
  authorize('admin'),
  [idRule, ...movieRules],
  validate,
  asyncHandler(async (req, res) => {
    const [result] = await pool.execute(
      `UPDATE movies
          SET title = ?, description = ?, genre = ?, duration_min = ?, release_year = ?, poster_url = ?
        WHERE id = ?`,
      [...pickMovie(req.body), req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Film bulunamadı' });
    res.json(await findMovie(req.params.id));
  })
);

// YENİ — DELETE /api/movies/:id  (admin)  ->  204 No Content veya 404
router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  [idRule],
  validate,
  asyncHandler(async (req, res) => {
    const [result] = await pool.execute('DELETE FROM movies WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Film bulunamadı' });
    res.status(204).send();
  })
);

module.exports = router;