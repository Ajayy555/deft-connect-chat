require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const path = require('path');
const { env } = require('./src/config/env');
const errorHandler = require('./src/middlewares/errorHandler');
const { generalLimiter } = require('./src/middlewares/rateLimiter');

// Routes
const authRoutes = require('./src/routes/auth.routes');
const userRoutes = require('./src/routes/user.routes');
const conversationRoutes = require('./src/routes/conversation.routes');
const messageRoutes = require('./src/routes/message.routes');
const notificationRoutes = require('./src/routes/notification.routes');

const app = express();

// Security middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com', '*'],
        mediaSrc: ["'self'", 'blob:', 'data:', 'https://res.cloudinary.com', '*'],
        connectSrc: ["'self'", env.FRONTEND_ORIGIN, 'ws:', 'wss:', 'https://api.cloudinary.com', 'https://res.cloudinary.com'],
      },
    },
  })
);

const allowedOrigins = [
  env.FRONTEND_ORIGIN,
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const isAllowed = allowedOrigins.includes(origin) || origin.endsWith('.vercel.app');
      if (isAllowed) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(mongoSanitize());
app.use(generalLimiter);

// Serve uploaded files — controlled static route with correct headers
app.use(
  '/uploads',
  express.static(path.join(__dirname, 'uploads'), {
    setHeaders: (res, filePath) => {
      const ext = path.extname(filePath).toLowerCase();
      const inlineTypes = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.mp3', '.webm', '.ogg', '.wav', '.mp4'];
      if (!inlineTypes.includes(ext)) {
        res.setHeader('Content-Disposition', 'attachment');
      }
      if (ext === '.webm') {
        res.setHeader('Content-Type', 'audio/webm; codecs=opus');
      } else if (ext === '.ogg') {
        res.setHeader('Content-Type', 'audio/ogg');
      } else if (ext === '.mp3') {
        res.setHeader('Content-Type', 'audio/mpeg');
      } else if (ext === '.wav') {
        res.setHeader('Content-Type', 'audio/wav');
      }
      res.setHeader('Accept-Ranges', 'bytes');
    },
  })
);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/notifications', notificationRoutes);

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Centralized error handler
app.use(errorHandler);

module.exports = app;
