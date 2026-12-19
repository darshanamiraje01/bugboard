const AppError = require('../utils/AppError');

module.exports = (err, req, res, next) => {
  let status = err.statusCode || 500;
  let message = err.message;
  let details = err.details || null;

  if (err.name === 'ValidationError') {
    status = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => e.message);
  } else if (err.name === 'CastError') {
    status = 400;
    message = `Invalid ${err.path}`;
  } else if (err.code === 11000) {
    status = 409;
    message = 'Duplicate value: ' + Object.keys(err.keyValue).join(', ');
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Invalid or expired token';
  } else if (!(err instanceof AppError)) {
    console.error(err);
    status = 500;
    message = 'Something went wrong';
  }

  res.status(status).json({ success: false, message, details });
};