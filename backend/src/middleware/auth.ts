import type { FastifyReply, FastifyRequest } from 'fastify';
import { db } from '../db/database.js';
import { extractTokenFromRequest, verifyAuthToken, type AuthUser, type UserRole } from '../services/auth.js';

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUser;
  }
}

export async function attachOptionalUser(request: FastifyRequest): Promise<void> {
  const token = extractTokenFromRequest(request);
  if (!token) return;
  const payload = await verifyAuthToken(token);
  if (!payload) return;

  const user = db
    .prepare(`SELECT id, phone, name, role, store_name, avatar_url, is_blocked FROM users WHERE id = ?`)
    .get(payload.userId) as AuthUser | undefined;

  if (user && !user.is_blocked) {
    request.authUser = user;
  }
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  await attachOptionalUser(request);
  if (!request.authUser) {
    return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Tizimga kirish talab qilinadi' });
  }
}

export function requireRole(allowed: UserRole[]) {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    await requireAuth(request, reply);
    if (reply.sent) return;
    if (!request.authUser || !allowed.includes(request.authUser.role)) {
      return reply.status(403).send({ error: 'FORBIDDEN', message: 'Ruxsat yetarli emas' });
    }
  };
}
