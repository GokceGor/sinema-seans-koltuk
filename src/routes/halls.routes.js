const express = require('express');
const { body } = require('express-validator');

const pool = require('../config/db');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();
const ROW_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// GET /api/halls  ->  salonlar ve koltuk sayıları (herkese açık)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      `SELECT h.id, h.name, h.row_count, h.seats_per_row, COUNT(s.id) AS seat_count
         FROM halls h
         LEFT JOIN seats s ON s.hall_id = h.id
        GROUP BY h.id
        ORDER BY h.name`
    );
    res.json(rows);
  })
);

// POST /api/halls  (admin)  ->  201 Created
// Salon eklenirken koltukları da otomatik üretiyoruz: 8 sıra x 12 koltuk = A1..H12
router.post(
  '/',
  authenticate,
  authorize('admin'),
  [
    body('name').trim().isLength({ min: 1, max: 50 }).withMessage('Salon adı 1-50 karakter olmalı'),
    body('row_count').isInt({ min: 1, max: 26 }).withMessage('Sıra sayısı 1-26 olmalı').toInt(),
    body('seats_per_row').isInt({ min: 1, max: 30 }).withMessage('Sıradaki koltuk sayısı 1-30 olmalı').toInt()
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { name, row_count, seats_per_row } = req.body;

    // TRANSACTION: salon ve koltukları ya hep birlikte kaydedilir ya da hiçbiri.
    // Koltuk eklerken hata olursa salon da geri alınır, yarım salon kalmaz.
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [result] = await conn.execute(
        'INSERT INTO halls (name, row_count, seats_per_row) VALUES (?, ?, ?)',
        [name, row_count, seats_per_row]
      );
      const hallId = result.insertId;

      const seats = [];
      for (let r = 0; r < row_count; r++) {
        for (let n = 1; n <= seats_per_row; n++) {
          seats.push([hallId, ROW_LABELS[r], n]);
        }
      }
      // Toplu ekleme: tek sorguda tüm koltuklar (VALUES ? + iç içe dizi)
      await conn.query('INSERT INTO seats (hall_id, row_label, seat_number) VALUES ?', [seats]);

      await conn.commit();
      res.status(201).json({ id: hallId, name, row_count, seats_per_row, seat_count: seats.length });
    } catch (err) {
      await conn.rollback();
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Bu isimde bir salon zaten var' });
      }
      throw err;
    } finally {
      conn.release(); // bağlantıyı havuza geri ver
    }
  })
);

module.exports = router;