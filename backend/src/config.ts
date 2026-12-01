import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 9) return `998${digits}`;
  if (digits.startsWith('998') && digits.length === 12) return digits;
  return digits;
}

const ownerPhone = normalizePhone(process.env.OWNER_PHONE || '998889810206');
const adminPhonesRaw = (process.env.ADMIN_PHONES || ownerPhone)
  .split(',')
  .map((p) => normalizePhone(p.trim()))
  .filter((p) => p.length >= 9);

const isProd = process.env.NODE_ENV === 'production';

const frontendUrls = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '../data');

const uploadsDir = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.resolve(__dirname, '../uploads');

const dbPath = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(dataDir, 'ladonis.sqlite');

const rawSameSite = process.env.COOKIE_SAME_SITE?.toLowerCase();
const cookieSameSite: 'lax' | 'none' | 'strict' =
  rawSameSite === 'none' || rawSameSite === 'strict' || rawSameSite === 'lax'
    ? rawSameSite
    : isProd
      ? 'none'
      : 'lax';

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  frontendUrl: frontendUrls[0] || 'http://localhost:5173',
  frontendUrls,
  cookieSameSite,
  jwtSecret: process.env.JWT_SECRET || 'dev-jwt-secret-change-me-immediately',
  otpSecret: process.env.OTP_SECRET || 'dev-otp-secret-change-me-immediately',
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  ownerPhone,
  adminPhones: new Set<string>([ownerPhone, ...adminPhonesRaw]),
  bundledUploadsDir: path.resolve(__dirname, '../uploads'),
  uploadsDir,
  dbPath,
};
