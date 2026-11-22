const { validationResult } = require('express-validator');

// express-validator kurallarından biri başarısızsa 400 Bad Request döner.
module.exports = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Geçersiz girdi',
      details: errors.array().map((e) => ({ field: e.path, message: e.msg }))
    });
  }
  next();
};