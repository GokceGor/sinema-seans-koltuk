// Örnek kullanıcıları oluşturur: bir yönetici + bir üye.
// Kayıt ekranı herkesi 'user' yaptığı için ilk admini bu betikle ekliyoruz.
// Çalıştırma: npm run seed  (tekrar çalıştırmak güvenli: varsa şifre ve rol güncellenir)
require('dotenv').config();                 // .env, pool'dan ÖNCE yüklenmeli
const bcrypt = require('bcrypt');
const pool = require('../src/config/db');

async function upsertUser(fullName, email, password, role) {
  const hash = await bcrypt.hash(password, 10);
  await pool.execute(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = VALUES(role)`,
    [fullName, email, hash, role]
  );
  console.log(`${role === 'admin' ? 'Yönetici' : 'Üye'} hazır: ${email}`);
}

async function main() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('.env içinde ADMIN_EMAIL ve ADMIN_PASSWORD tanımlayın');
  }
  await upsertUser('Sistem Yöneticisi', ADMIN_EMAIL, ADMIN_PASSWORD, 'admin');
  // Demo için örnek üye (README'deki örnek kullanıcı bilgileri)
  await upsertUser('Örnek Üye', 'uye@sinema.local', 'Uye12345', 'user');
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());   // bağlantıyı kapat ki betik bitsin
