const express = require('express');
const { query, param } = require('express-validator');

const pool = require('../config/db');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// LIKE içinde % ve _ joker karakterdir. Kullanıcı "%" yazarsa her şey eşleşmesin diye kaçışlıyoruz.
const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');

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

    // WHERE koşullarını ve parametreleri AYRI ayrı biriktiriyoruz;
    // kullanıcı girdisi asla SQL metnine yapıştırılmıyor.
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

    // Not: LIMIT/OFFSET için execute() yerine query() kullanıyoruz; MySQL 8'in
    // hazır ifadeleri LIMIT ? ile sorun çıkarabiliyor. query() de değerleri
    // güvenli şekilde kaçışlar, yani yine parametreli sorgudur.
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
  [param('id').isInt({ min: 1 }).withMessage('Geçersiz film id')],
  validate,
  asyncHandler(async (req, res) => {
    const [rows] = await pool.execute('SELECT * FROM movies WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Film bulunamadı' });
    }
    res.json(rows[0]);
  })
);

module.exports = router;