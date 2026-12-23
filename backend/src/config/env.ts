import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '5000', 10),
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campus_sync_ai',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
  AI_SERVICE_URL: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_campussync_ai_32chars_min',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_campussync_ai_32chars_min',
  AI_SERVICE_SECRET: process.env.AI_SERVICE_SECRET || 'dev_ai_service_secret_campussync_ai',
  ACCESS_TOKEN_EXPIRY: process.env.ACCESS_TOKEN_EXPIRY || '15m',
  REFRESH_TOKEN_EXPIRY: process.env.REFRESH_TOKEN_EXPIRY || '7d',
  DEFAULT_TIMEZONE: process.env.DEFAULT_TIMEZONE || 'Asia/Kolkata',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  EMAIL_FROM_NAME: process.env.EMAIL_FROM_NAME || 'CampusSync AI',
  EMAIL_FROM_ADDRESS: process.env.EMAIL_FROM_ADDRESS || 'noreply@campussync.example',
  SMS_PROVIDER: process.env.SMS_PROVIDER || '',
  SMS_API_KEY: process.env.SMS_API_KEY || '',
  WHATSAPP_PROVIDER: process.env.WHATSAPP_PROVIDER || '',
  WHATSAPP_ACCESS_TOKEN: process.env.WHATSAPP_ACCESS_TOKEN || '',
  NOTIFICATION_MODE: process.env.NOTIFICATION_MODE || (process.env.NODE_ENV === 'production' ? 'production' : 'development'),
  DEMO_PASSWORD: process.env.DEMO_PASSWORD || 'Demo@2026!',
  MAX_FAILED_LOGINS: parseInt(process.env.MAX_FAILED_LOGINS || '5', 10),
  LOCKOUT_MINUTES: parseInt(process.env.LOCKOUT_MINUTES || '15', 10),
};
