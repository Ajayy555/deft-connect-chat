const rateLimit = require('express-rate-limit');

const isTest = process.env.NODE_ENV === 'test';

// Strict limiter for login — 5 attempts per 10 minutes per IP (disabled in test env)
const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
  message: {
    success: false,
    message: 'Too many login attempts, please try again after 10 minutes',
  },
  skipSuccessfulRequests: false,
});

// General API limiter — 200 req/min per IP (disabled in test env)
const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
  message: {
    success: false,
    message: 'Too many requests, please slow down',
  },
});

module.exports = { loginLimiter, generalLimiter };
