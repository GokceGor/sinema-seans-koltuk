const jwt = require('jsonwebtoken');

// 1) KİMLİK DOĞRULAMA (authentication): "Bu kişi kim?"
// İstek başlığında "Authorization: Bearer <token>" bekler.
// Token yoksa veya geçersizse -> 401 Unauthorized
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Giriş yapmanız gerekiyor' });
  }

  try {
    // algorithms belirtmek, imzasız ("alg: none") sahte token saldırısını engeller
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    return res.status(401).json({ error: 'Oturum geçersiz veya süresi dolmuş' });
  }
}

// 2) YETKİLENDİRME (authorization): "Bu kişinin buna izni var mı?"
// Giriş yapmış ama rolü uygun değilse -> 403 Forbidden
// Kullanım: router.post('/', authenticate, authorize('admin'), ...)
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Bu işlem için yetkiniz yok' });
    }
    next();
  };
}

module.exports = { authenticate, authorize };