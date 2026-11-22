// Express 4, async fonksiyonlarda oluşan hataları kendisi yakalamaz.
// Bu sarmalayıcı hatayı next()'e iletir; böylece app.js'teki merkezi hata yakalayıcıya düşer.
module.exports = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);