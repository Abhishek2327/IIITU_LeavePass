import 'dotenv/config';
import app from './app.js';
import { connectDB, disconnectDB, maskMongoUri } from './config/db.js';
import { getJwtSecret } from './config/jwt.js';
import { validateOtpKey } from './services/otp.service.js';
import { validateQrPassKey } from './services/qrPass.service.js';

// ============================================================================
// Environment Validation
// ============================================================================
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI || MONGODB_URI.trim() === '') {
  console.error('\n[FATAL CONFIG ERROR] MONGODB_URI is required but was not provided in server/.env');
  console.error('Please configure MONGODB_URI (e.g. mongodb://127.0.0.1:27017/iiitu_leavepass or Atlas URI).\n');
  process.exit(1);
}

try {
  getJwtSecret();
  if (process.env.NODE_ENV === 'production') {
    validateOtpKey();
    validateQrPassKey();
    if (!process.env.CLIENT_URL || process.env.CLIENT_URL.trim() === '') {
      throw new Error('CLIENT_URL is required in production to configure CORS allowed origins.');
    }
  }
} catch (configErr) {
  console.error(`\n[FATAL CONFIG ERROR] ${configErr.message}\n`);
  process.exit(1);
}

// ============================================================================
// Server Bootstrap & Lifecycle Management
// ============================================================================
const startServer = async () => {
  try {
    console.log(`[Server] Connecting to MongoDB at ${maskMongoUri(MONGODB_URI)}...`);

    // Connect to MongoDB before accepting incoming requests
    await connectDB();

    const server = app.listen(PORT, () => {
      console.log(`\n======================================================`);
      console.log(` IIITU LeavePass API Server`);
      console.log(` Mode:        ${process.env.NODE_ENV || 'development'}`);
      console.log(` Port:        ${PORT}`);
      console.log(` Health:      http://localhost:${PORT}/api/health`);
      console.log(` Database:    Connected`);
      console.log(`======================================================\n`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`\n[FATAL ERROR] Port ${PORT} is already in use.`);
        console.error(`Note: On macOS, port 5000 is frequently used by system AirPlay Receiver.`);
        console.error(`Remedy: Set PORT=5001 in server/.env or disable AirPlay Receiver in System Settings > AirDrop & AirPlay.\n`);
      } else {
        console.error(`[Server] Unexpected server error: ${err.message}`);
      }
      process.exit(1);
    });

    // Graceful Shutdown Handlers
    const handleShutdown = async (signal) => {
      console.log(`\n[Server] Received ${signal}. Starting graceful shutdown...`);

      server.close(async () => {
        console.log('[Server] HTTP server closed');
        try {
          await disconnectDB();
          console.log('[Server] Database disconnected cleanly');
          process.exit(0);
        } catch (dbErr) {
          console.error('[Server] Error while disconnecting database:', dbErr.message);
          process.exit(1);
        }
      });

      // Force exit if shutdown takes longer than 10 seconds
      setTimeout(() => {
        console.error('[Server] Graceful shutdown timeout exceeded (10s). Forcing termination.');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGINT', () => handleShutdown('SIGINT'));
    process.on('SIGTERM', () => handleShutdown('SIGTERM'));

    return server;
  } catch (error) {
    console.error(`\n[FATAL STARTUP ERROR] Could not establish initial database connection: ${error.message}`);
    console.error('Exiting process as required by startup invariants.\n');
    process.exit(1);
  }
};

startServer();
