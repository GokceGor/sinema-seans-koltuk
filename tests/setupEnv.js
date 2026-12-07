// Her test dosyasından ÖNCE çalışır (jest "setupFiles").
// Testler gerçek veritabanına (sinema) DEĞİL, ayrı bir test veritabanına bağlanır.
require('dotenv').config({ quiet: true });

process.env.DB_NAME = process.env.TEST_DB_NAME || 'sinema_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-icin-gizli-anahtar';