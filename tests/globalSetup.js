// Tüm testlerden ÖNCE bir kez çalışır (jest "globalSetup").
// Test veritabanını sıfırdan kurar: sil -> oluştur -> db/schema.sql tablolarını yükle.
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

module.exports = async () => {
  require('dotenv').config({ quiet: true });
  const dbName = process.env.TEST_DB_NAME || 'sinema_test';

  // GÜVENLİK: yanlışlıkla gerçek veritabanını silmeyelim
  if (!dbName.endsWith('_test')) {
    throw new Error(`Test veritabanı adı "_test" ile bitmeli (şu an: ${dbName})`);
  }

  // schema.sql içindeki "CREATE DATABASE ... sinema" ve "USE sinema;" satırlarını atlayıp
  // yalnızca tabloları alıyoruz; böylece aynı şema test veritabanına da kurulabiliyor.
  const schema = fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8');
  const tables = schema.slice(schema.indexOf('CREATE TABLE'));

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true
  });

  await conn.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
  await conn.query(`CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci`);
  await conn.query(`USE \`${dbName}\``);
  await conn.query(tables);
  await conn.end();
};