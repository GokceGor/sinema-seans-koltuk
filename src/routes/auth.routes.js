const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');

const pool = require('../config/db');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();
const SALT_ROUNDS = 10;

// POST /api/auth/register  ->  201 Created
router.post(
  '/register',
  [
    body('full_name').trim().isLength({ min: 2, max: 100 }).withMessage('Ad soyad 2-100 karakter olmalı'),
    body('email').trim().isEmail().withMessage('Geçerli bir e-posta girin').normalizeEmail(),
    body('password').isLength({ min: 8, max: 72 }).withMessage('Şifre 8-72 karakter olmalı')
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { full_name, email, password } = req.body;

    // Parametreli sorgu (?): girdi SQL metnine eklenmez, ayrı gönderilir -> SQL Injection önlenir
    const [existing] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Bu e-posta zaten kayıtlı' });
    }

    const hash = await bcrypt.hash(password, SALT_ROUNDS);

    // Rol HER ZAMAN 'user'. İstemciden gelen "role" alanı bilerek yok sayılır;
    // aksi halde biri {"role":"admin"} göndererek kendini yönetici yapabilirdi.
    const [result] = await pool.execute(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [full_name, email, hash, 'user']
    );

    res.status(201).json({ id: result.insertId, full_name, email, role: 'user' });
  })
);

// POST /api/auth/login  ->  200 OK + JWT
router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('Geçerli bir e-posta girin').normalizeEmail(),
    body('password').notEmpty().withMessage('Şifre gerekli')
  ],
  validate,
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const [rows] = await pool.execute(
      'SELECT id, full_name, email, password_hash, role FROM users WHERE email = ?',
      [email]
    );
    const user = rows[0];

    // E-posta mı yanlış şifre mi, bilerek AYNI mesajı veriyoruz;
    // böylece saldırgan hangi e-postaların kayıtlı olduğunu öğrenemez.
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) {
      return res.status(401).json({ error: 'E-posta veya şifre hatalı' });
    }

    const token = jwt.sign(
      { sub: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '2h', algorithm: 'HS256' }
    );

    res.json({
      token,
      user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role }
    });
  })
);

// GET /api/auth/me  ->  giriş yapmış kullanıcının bilgileri (token gerekli)
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(
      'SELECT id, full_name, email, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Kullanıcı bulunamadı' });
    res.json(rows[0]);
  })
);

module.exports = router;