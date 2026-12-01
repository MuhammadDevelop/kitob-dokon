import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../config.js';

export type UserRole = 'buyer' | 'seller' | 'admin';

export interface AuthUser {
  id: number;
  phone: string;
  name: string;
  role: UserRole;
  store_name: string | null;
  avatar_url: string | null;
  is_blocked: number;
}

const jwtKey = new TextEncoder().encode(config.jwtSecret);
export const AUTH_COOKIE_NAME = 'ladonis_token';

export async function signAuthToken(user: { id: number; phone: string; role: UserRole }): Promise<string> {
  return new SignJWT({ sub: String(user.id), phone: user.phone, role: user.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(jwtKey);
}

export async function verifyAuthToken(token: string): Promise<{ userId: number; phone: string; role: UserRole } | null> {
  try {
    const { payload } = await jwtVerify(token, jwtKey);
    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) return null;
    return {
      userId,
      phone: String(payload.phone || ''),
      role: (payload.role as UserRole) || 'buyer',
    };
  } catch {
    return null;
  }
}

export function setAuthCookie(reply: FastifyReply, token: string): void {
  reply.setCookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: config.cookieSameSite,
    secure: config.isProd || config.cookieSameSite === 'none',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearAuthCookie(reply: FastifyReply): void {
  reply.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: config.cookieSameSite,
    secure: config.isProd || config.cookieSameSite === 'none',
    path: '/',
  });
}

export function extractTokenFromRequest(request: FastifyRequest): string | null {
  const cookieToken = request.cookies?.[AUTH_COOKIE_NAME];
  if (cookieToken) return cookieToken;
  const authHeader = request.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(phone: string, code: string): string {
  return crypto
    .createHmac('sha256', config.otpSecret)
    .update(`${phone}:${code}`)
    .digest('hex');
}

export function verifyOtpHash(phone: string, code: string, storedHash: string): boolean {
  const candidate = hashOtp(phone, code);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function generateLinkToken(): string {
  return crypto.randomBytes(18).toString('base64url');
}
