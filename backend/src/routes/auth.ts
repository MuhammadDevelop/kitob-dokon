import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { config, normalizePhone } from '../config.js';
import { db } from '../db/database.js';
import { attachOptionalUser, requireAuth } from '../middleware/auth.js';
import {
  clearAuthCookie,
  generateLinkToken,
  setAuthCookie,
  signAuthToken,
  verifyOtpHash,
  type UserRole,
} from '../services/auth.js';
import { getBotUsername } from '../services/telegram.js';

const verifyOtpSchema = z.object({
  sessionToken: z.string().min(8).max(100),
  code: z.string().regex(/^\d{6}$/),
  name: z.string().trim().min(2).max(60).optional(),
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  storeName: z.string().trim().min(2).max(80).optional().nullable(),
});

export async function authRoutes(app: FastifyInstance): Promise<void> {
  // Step 1: Website initiates a Telegram login session without asking for phone on site
  app.post(
    '/api/auth/start-session',
    {
      config: {
        rateLimit: { max: 20, timeWindow: '2 minutes' },
      },
    },
    async () => {
      const sessionToken = generateLinkToken();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

      // Clean expired sessions opportunistically
      db.prepare(`DELETE FROM link_sessions WHERE expires_at <= ?`).run(new Date().toISOString());
      db.prepare(`INSERT INTO link_sessions (token, phone, status, expires_at) VALUES (?, NULL, 'pending', ?)`).run(
        sessionToken,
        expiresAt,
      );

      const botUsername = getBotUsername();
      return {
        sessionToken,
        botUsername,
        deepLink: `https://t.me/${botUsername}?start=login_${sessionToken}`,
      };
    },
  );

  // Step 2: Poll session status until user shares contact in Telegram & receives OTP
  app.get('/api/auth/link-status/:token', async (request, reply) => {
    const { token } = request.params as { token: string };
    const session = db
      .prepare(`SELECT token, phone, status, expires_at FROM link_sessions WHERE token = ?`)
      .get(token) as { token: string; phone: string | null; status: string; expires_at: string } | undefined;

    if (!session) {
      return reply.status(404).send({ status: 'not_found' });
    }
    if (new Date(session.expires_at).getTime() <= Date.now()) {
      return reply.send({ status: 'expired' });
    }

    const existingUser = session.phone
      ? db.prepare(`SELECT id, name FROM users WHERE phone = ?`).get(session.phone)
      : undefined;

    return reply.send({
      status: session.status,
      phone: session.phone,
      isExistingUser: Boolean(existingUser),
    });
  });

  // Step 3: Verify 6-digit OTP code from Telegram
  app.post(
    '/api/auth/verify-otp',
    {
      config: {
        rateLimit: { max: 12, timeWindow: '5 minutes' },
      },
    },
    async (request, reply) => {
      const parsed = verifyOtpSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'INVALID_INPUT', message: "Kod 6 xonali raqam bo'lishi kerak" });
      }

      const session = db
        .prepare(`SELECT token, phone, status, expires_at FROM link_sessions WHERE token = ?`)
        .get(parsed.data.sessionToken) as
        | { token: string; phone: string | null; status: string; expires_at: string }
        | undefined;

      if (!session || new Date(session.expires_at).getTime() <= Date.now()) {
        return reply.status(400).send({
          error: 'SESSION_EXPIRED',
          message: 'Sessiya muddati tugadi. Botga qayta kiring.',
        });
      }

      if (session.status !== 'linked' || !session.phone) {
        return reply.status(400).send({
          error: 'TELEGRAM_NOT_LINKED',
          message: "Avval Telegram botda «Telefon raqamni yuborish» tugmasini bosing",
        });
      }

      const phone = normalizePhone(session.phone);
      const otpRecord = db
        .prepare(
          `SELECT id, code_hash, attempts, expires_at FROM otp_codes WHERE phone = ? AND used_at IS NULL ORDER BY id DESC LIMIT 1`,
        )
        .get(phone) as { id: number; code_hash: string; attempts: number; expires_at: string } | undefined;

      if (!otpRecord) {
        return reply.status(400).send({ error: 'OTP_NOT_FOUND', message: 'Tasdiqlash kodi topilmadi, botga qayta Start bering' });
      }

      if (new Date(otpRecord.expires_at).getTime() <= Date.now()) {
        return reply.status(400).send({ error: 'OTP_EXPIRED', message: 'Kod muddati tugagan, botdan yangi kod oling' });
      }

      if (otpRecord.attempts >= 5) {
        return reply.status(429).send({
          error: 'TOO_MANY_ATTEMPTS',
          message: 'Juda ko‘p noto‘g‘ri urinish. Botga qayta Start bering',
        });
      }

      const valid = verifyOtpHash(phone, parsed.data.code, otpRecord.code_hash);
      if (!valid) {
        db.prepare(`UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?`).run(otpRecord.id);
        return reply.status(400).send({ error: 'INVALID_OTP', message: "Tasdiqlash kodi noto'g'ri" });
      }

      db.prepare(`UPDATE otp_codes SET used_at = datetime('now') WHERE id = ?`).run(otpRecord.id);
      db.prepare(`DELETE FROM link_sessions WHERE token = ?`).run(session.token);

      const tgLink = db.prepare(`SELECT chat_id, first_name FROM telegram_links WHERE phone = ?`).get(phone) as
        | { chat_id: string; first_name: string | null }
        | undefined;
      const chatId = tgLink?.chat_id || null;

      let user = db
        .prepare(`SELECT id, phone, name, role, store_name, avatar_url, is_blocked FROM users WHERE phone = ?`)
        .get(phone) as
        | {
            id: number;
            phone: string;
            name: string;
            role: UserRole;
            store_name: string | null;
            avatar_url: string | null;
            is_blocked: number;
          }
        | undefined;

      let isNewUser = false;
      // Strict single-owner/seller security: ONLY OWNER_PHONE / ADMIN_PHONES get admin/seller privileges
      const isAuthorizedOwner = config.adminPhones.has(phone);

      if (!user) {
        isNewUser = true;
        const role: UserRole = isAuthorizedOwner ? 'admin' : 'buyer';
        const name = parsed.data.name || tgLink?.first_name || (isAuthorizedOwner ? 'LADONIS Sotuvchi' : 'Kitobxon');
        const storeName = isAuthorizedOwner ? 'LADONIS Official' : null;

        const info = db
          .prepare(`INSERT INTO users (phone, name, role, store_name, telegram_chat_id) VALUES (?, ?, ?, ?, ?)`)
          .run(phone, name, role, storeName, chatId);

        user = db
          .prepare(`SELECT id, phone, name, role, store_name, avatar_url, is_blocked FROM users WHERE id = ?`)
          .get(Number(info.lastInsertRowid)) as typeof user;
      } else {
        if (user.is_blocked) {
          return reply.status(403).send({ error: 'BLOCKED', message: 'Sizning hisobingiz bloklangan' });
        }
        const enforcedRole: UserRole = isAuthorizedOwner ? 'admin' : 'buyer';
        if (user.role !== enforcedRole) {
          db.prepare(`UPDATE users SET role = ?, updated_at = datetime('now') WHERE id = ?`).run(enforcedRole, user.id);
          user.role = enforcedRole;
        }
        if (chatId) {
          db.prepare(`UPDATE users SET telegram_chat_id = ?, updated_at = datetime('now') WHERE id = ?`).run(chatId, user.id);
        }
      }

      if (!user) {
        return reply.status(500).send({ error: 'USER_ERROR' });
      }

      const token = await signAuthToken({ id: user.id, phone: user.phone, role: user.role });
      setAuthCookie(reply, token);

      return reply.send({ user, isNewUser, token });
    },
  );

  app.post('/api/auth/logout', async (_request, reply) => {
    clearAuthCookie(reply);
    return reply.send({ ok: true });
  });

  app.get('/api/auth/me', async (request, reply) => {
    await attachOptionalUser(request);
    return reply.send({ user: request.authUser || null });
  });

  app.patch('/api/auth/profile', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = profileSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'INVALID_PROFILE' });
    }

    const user = request.authUser!;
    const nextName = parsed.data.name ?? user.name;
    const nextStore =
      user.role === 'admin' && parsed.data.storeName !== undefined ? parsed.data.storeName : user.store_name;

    db.prepare(`UPDATE users SET name = ?, store_name = ?, updated_at = datetime('now') WHERE id = ?`).run(
      nextName,
      nextStore,
      user.id,
    );

    const updated = db
      .prepare(`SELECT id, phone, name, role, store_name, avatar_url, is_blocked FROM users WHERE id = ?`)
      .get(user.id) as unknown as typeof user;

    return reply.send({ user: updated });
  });
}
