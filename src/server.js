require('dotenv').config();   // .env'yi her şeyden ÖNCE yükle

if (!process.env.JWT_SECRET) {
  console.error('HATA: .env dosyasında JWT_SECRET tanımlı değil');
  process.exit(1);
}

const app = require('./app');
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Sunucu çalışıyor: http://localhost:${PORT}`);
});