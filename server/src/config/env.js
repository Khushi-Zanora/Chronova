import dotenv from 'dotenv';

dotenv.config();

const isTest = process.env.NODE_ENV === 'test';

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chronova',
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET ||
    (isTest ? 'test-access-secret-min-32-chars-long-value' : 'dev-only-access-secret-change-me-32chars'),
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET ||
    (isTest ? 'test-refresh-secret-min-32-chars-long-value' : 'dev-only-refresh-secret-change-me-32chars'),
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  cookieSecure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  ai: {
    provider: process.env.AI_PROVIDER || 'openai',
    apiKey: isTest ? '' : (process.env.AI_API_KEY || ''),
    model: process.env.AI_MODEL || 'gpt-4o-mini',
    baseUrl: process.env.AI_BASE_URL || '',
  },
};

export function validateEnv() {
  if (env.isProduction) {
    const required = ['MONGO_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'CLIENT_URL'];
    const missing = required.filter((key) => !process.env[key]);
    if (missing.length > 0) {
      throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
    }
    if (env.jwtAccessSecret.length < 32 || env.jwtRefreshSecret.length < 32) {
      throw new Error('JWT secrets must be at least 32 characters in production.');
    }
  }
}
