import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import parentRoutes from './routes/parent.routes.js';
import leaveRoutes from './routes/leave.routes.js';
import adminRoutes from './routes/admin.routes.js';

import qrRoutes from './routes/qr.routes.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

// ============================================================================
// Security & Request Parsing Middleware
// ============================================================================
const isProduction = process.env.NODE_ENV === 'production';
const clientUrls = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);

const devAllowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
];

const allowedOrigins = Array.from(
  new Set(isProduction ? clientUrls : [...clientUrls, ...devAllowedOrigins])
);

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    const corsError = new Error(`CORS policy violation: origin ${origin} is not allowed`);
    corsError.statusCode = 403;
    return callback(corsError);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ============================================================================
// Database Connectivity Guard for Normal Application Routes
// Prevents processing non-health API requests if MongoDB is offline.
// ============================================================================
app.use((req, res, next) => {
  if (req.path === '/api/health' || req.path === '/health') {
    return next();
  }
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      status: 'error',
      message: 'Database is currently unavailable. Normal requests cannot be processed.',
    });
  }
  next();
});

// ============================================================================
// API Route Registrations
// ============================================================================
app.use('/api/health', healthRoutes);
app.use('/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/parent', parentRoutes);
app.use('/api/admin', adminRoutes);


// ============================================================================
// Fallback & Centralized Error Handling
// ============================================================================
app.use('/api/leaves', leaveRoutes);
app.use('/api/qr', qrRoutes);

app.use(notFound);
app.use(errorHandler);
export default app;
