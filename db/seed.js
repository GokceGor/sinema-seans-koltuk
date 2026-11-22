// İlk yönetici hesabını oluşturur. Kayıt ekranı herkesi 'user' yaptığı için
// admini bu betikle ekliyoruz.  Çalıştırma: npm run seed
require('dotenv').config();                 // .env, pool'dan ÖNCE yüklenmeli
const bcrypt = require('bcrypt');
const pool = require('../src/config/db');

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('.env içinde ADMIN_EMAIL ve ADMIN_PASSWORD tanımlayın');
  }

  const hash = await bcrypt.hash(password, 10);

  // Varsa günceller, yoksa ekler: betik kaç kez çalışırsa çalışsın tek admin olur
  await pool.execute(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES (?, ?, ?, 'admin')
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), role = 'admin'`,
    ['Sistem Yöneticisi', email, hash]
  );
  console.log(`Admin hazır: ${email}`);
}

main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());   // bağlantıyı kapat ki betik bitsin