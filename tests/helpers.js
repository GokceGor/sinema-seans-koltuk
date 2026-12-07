// Testlerde tekrar eden işler: admin oluşturma, kayıt + giriş
const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const pool = require('../src/config/db');

async function login(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token;
}

// Admin kayıt ekranından oluşturulamadığı için doğrudan veritabanına ekliyoruz
async function createAdmin(email, password = 'Admin12345') {
  const hash = await bcrypt.hash(password, 4); // testte hız için düşük maliyet
  await pool.execute(
    "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
    ['Test Admin', email, hash]
  );
  return login(email, password);
}

async function registerAndLogin(email, password = 'Sifre12345') {
  await request(app).post('/api/auth/register').send({ full_name: 'Test Kullanici', email, password });
  return login(email, password);
}

// Seans tarihi her zaman ileride olsun diye: gelecek yılın 15 Haziran'ı
const futureDate = (time = '20:00') => `${new Date().getFullYear() + 1}-06-15 ${time}`;

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = { request, app, pool, login, createAdmin, registerAndLogin, futureDate, bearer };