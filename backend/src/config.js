const path = require('path');
const dotenv = require('dotenv');

// Load .env from project root or backend directory if present
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const config = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'civiclink-dev-secret-change-in-env',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  dbDriver: (process.env.DB_DRIVER || 'sqlite').toLowerCase(),
  sqlitePath:
    process.env.SQLITE_PATH ||
    path.resolve(__dirname, '../../database/civiclink.sqlite'),
  mysql: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'civiclink',
  },
  sms: {
    provider: (process.env.SMS_PROVIDER || 'mock').toLowerCase(),
    sandboxUrl: process.env.SMS_SANDBOX_URL || '',
    apiKey: process.env.SMS_API_KEY || '',
    senderId: process.env.SMS_SENDER_ID || 'CivicLink',
  },
};

module.exports = config;
