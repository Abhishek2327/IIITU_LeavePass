import mongoose from 'mongoose';

/**
 * Maps Mongoose readyState numerical flags to human-readable status strings.
 */
export const getDatabaseStatus = () => {
  switch (mongoose.connection.readyState) {
    case 1:
      return 'connected';
    case 2:
      return 'connecting';
    case 3:
      return 'disconnecting';
    case 0:
    default:
      return 'disconnected';
  }
};

/**
 * Sanitizes MongoDB connection URI for safe console logging (masks credentials).
 */
export const maskMongoUri = (uri) => {
  if (!uri) return '';
  return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:******@');
};

/**
 * Establishes Mongoose connection using MONGODB_URI.
 * Prevents duplicate connections, logs sanitized status, and attaches event listeners.
 */
export const connectDB = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri.trim() === '') {
    throw new Error('FATAL: MONGODB_URI environment variable is not defined. Please check server/.env');
  }

  // Prevent duplicate connection attempts if already connected or connecting
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (mongoose.connection.readyState === 2) {
    await new Promise((resolve) => mongoose.connection.once('connected', resolve));
    return mongoose.connection;
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000, // Fast failure if host is unreachable
      autoIndex: true,
    });

    console.log(`[MongoDB] Connected successfully: ${maskMongoUri(uri)} (Host: ${conn.connection.host})`);
    return conn.connection;
  } catch (error) {
    console.error(`[MongoDB] Initial connection failed: ${error.message}`);
    throw error;
  }
};

/**
 * Gracefully closes the MongoDB connection.
 */
export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[MongoDB] Connection closed successfully');
  }
};

// Global Mongoose event listeners
mongoose.connection.on('error', (err) => {
  console.error('[MongoDB] Runtime error:', err.message);
});

mongoose.connection.on('disconnected', () => {
  console.warn('[MongoDB] Connection lost/disconnected');
});

mongoose.connection.on('reconnected', () => {
  console.log('[MongoDB] Reconnected successfully');
});
