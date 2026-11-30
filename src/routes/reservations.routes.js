const express = require('express');
const { body, param } = require('express-validator');

const pool = require('../config/db');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();
const MAX_SEATS = 10;

// Tüm rezervasyon uç noktaları giriş gerektirir
router.use(authenticate);

// Rezervasyon + seans + film + salon + koltuklar (A1, A2 ...) tek sorguda
const SELECT_RESERVATION = `
  SELECT r.id, r.user_id, r.created_at,
         s.id AS screening_id, s.starts_at, s.price,
         m.title AS movie_title, h.name AS hall_name,
         GROUP_CONCAT(CONCAT(st.row_label, st.seat_number)
                      ORDER BY st.row_label, st.seat_number SEPARATOR ', ') AS seats,
         COUNT(rs.id) AS seat_count,
         s.price * COUNT(rs.id) AS total_price
    FROM reservations r
    JOIN screenings s         ON s.id = r.screening_id
    JOIN movies m             ON m.id = s.movie_id
    JOIN halls h              ON h.id = s.hall_id
    JOIN reservation_seats rs ON rs.reservation_id = r.id
    JOIN seats st             ON st.id = rs.seat_id`;

const GROUP_BY = `
   GROUP BY r.id, r.user_id, r.created_at, s.id, s.starts_at, s.price, m.title, h.name`;

async function findReservation(id) {
  const [rows] = await pool.execute(`${SELECT_RESERVATION} WHERE r.id = ? ${GROUP_BY}`, [id]);
  return rows[0];
}

// POST /api/reservations  { screening_id, seat_ids: [..] }  ->  201 / 400 / 404 / 409
router.post(
  '/',
  [
    body('screening_id').isInt({ min: 1 }).withMessage('Geçersiz seans id').toInt(),
    body('seat_ids')
      .isArray({ min: 1, max: MAX_SEATS }).withMessage(`1-${MAX_SEATS} arası koltuk seçmelisiniz`),
    body('seat_ids.*').isInt({ min: 1 }).withMessage('Geçersiz koltuk id').toInt()
  ],
  validate,
  asyncHandler(async (req, res) => {
    const screeningId = req.body.screening_id;
    const seatIds = [...new Set(req.body.seat_ids)]; // aynı koltuk iki kez gönderilirse teke indir

    const [screenings] = await pool.execute(
      'SELECT id, hall_id, starts_at > NOW() AS upcoming FROM screenings WHERE id = ?',
      [screeningId]
    );
    const screening = screenings[0];
    if (!screening) return res.status(404).json({ error: 'Seans bulunamadı' });
    if (!screening.upcoming) {
      return res.status(400).json({ error: 'Başlamış veya geçmiş bir seans için rezervasyon yapılamaz' });
    }

    // Seçilen koltuklar gerçekten bu seansın salonuna mı ait?
    const placeholders = seatIds.map(() => '?').join(', ');
    const [validSeats] = await pool.execute(
      `SELECT id FROM seats WHERE hall_id = ? AND id IN (${placeholders})`,
      [screening.hall_id, ...seatIds]
    );
    if (validSeats.length !== seatIds.length) {
      return res.status(400).json({ error: 'Seçilen koltuklardan bazıları bu salona ait değil' });
    }

    // TRANSACTION: rezervasyon ve koltukları birlikte kaydedilir.
    // Çift rezervasyonu reservation_seats tablosundaki UNIQUE(screening_id, seat_id) engeller:
    // iki kişi aynı anda aynı koltuğa basarsa ikincinin INSERT'i ER_DUP_ENTRY ile düşer.
    const conn = await pool.getConnection();
    let reservationId;
    try {
      await conn.beginTransaction();

      const [result] = await conn.execute(
        'INSERT INTO reservations (user_id, screening_id) VALUES (?, ?)',
        [req.user.id, screeningId]
      );
      reservationId = result.insertId;

      const rows = seatIds.map((seatId) => [reservationId, screeningId, seatId]);
      await conn.query(
        'INSERT INTO reservation_seats (reservation_id, screening_id, seat_id) VALUES ?',
        [rows]
      );

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Seçtiğiniz koltuklardan biri dolu, lütfen başka koltuk seçin' });
      }
      throw err;
    } finally {
      conn.release();
    }

    res.status(201).json(await findReservation(reservationId));
  })
);
// GET /api/reservations/me  ->  giriş yapan kullanıcının rezervasyonları
router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(
      `${SELECT_RESERVATION} WHERE r.user_id = ? ${GROUP_BY} ORDER BY s.starts_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  })
);

// DELETE /api/reservations/:id  ->  204 / 400 / 403 / 404
// Kullanıcı yalnızca KENDİ rezervasyonunu iptal edebilir; admin hepsini.
router.delete(
  '/:id',
  [param('id').isInt({ min: 1 }).withMessage('Geçersiz rezervasyon id')],
  validate,
  asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(
      `SELECT r.id, r.user_id, s.starts_at > NOW() AS upcoming
         FROM reservations r
         JOIN screenings s ON s.id = r.screening_id
        WHERE r.id = ?`,
      [req.params.id]
    );
    const reservation = rows[0];
    if (!reservation) return res.status(404).json({ error: 'Rezervasyon bulunamadı' });

    // Sahiplik kontrolü: başkasının rezervasyonunu silmeye çalışan normal kullanıcı -> 403
    if (req.user.role !== 'admin' && reservation.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Bu rezervasyon size ait değil' });
    }
    if (!reservation.upcoming) {
      return res.status(400).json({ error: 'Başlamış bir seansın rezervasyonu iptal edilemez' });
    }

    // reservation_seats kayıtları ON DELETE CASCADE ile otomatik silinir, koltuklar boşa çıkar
    await pool.execute('DELETE FROM reservations WHERE id = ?', [reservation.id]);
    res.status(204).send();
  })
);
module.exports = router;