import compress from '@fastify/compress';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';
import { config } from './config.js';
import { seedInitialData } from './db/database.js';
import { adminRoutes } from './routes/admin.js';
import { authRoutes } from './routes/auth.js';
import { buyerRoutes } from './routes/buyer.js';
import { publicRoutes } from './routes/public.js';
import { sellerRoutes } from './routes/seller.js';
import { uploadRoutes } from './routes/upload.js';
import { startTelegramBot, stopTelegramBot } from './services/telegram.js';

async function bootstrap() {
  seedInitialData();

  const app = Fastify({
    logger: { level: config.isProd ? 'info' : 'warn' },
    trustProxy: true,
  });

  await app.register(helmet, {
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  });

  const allowedOrigins = new Set([
    ...config.frontendUrls,
    'https://kitob-dokon-frontend.vercel.app',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      const clean = origin.replace(/\/+$/, '');
      if (allowedOrigins.has(clean) || /^https:\/\/kitob-dokon[a-z0-9-]*\.vercel\.app$/i.test(clean)) {
        return cb(null, true);
      }
      return cb(new Error('Not allowed by CORS'), false);
    },
    credentials: true,
  });

  await app.register(compress, { global: true });
  await app.register(cookie);
  await app.register(multipart, { limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

  await app.register(rateLimit, {
    max: 200,
    timeWindow: '1 minute',
  });

  await app.register(fastifyStatic, {
    root: config.uploadsDir,
    prefix: '/uploads/',
    maxAge: '7d',
  });

  app.get('/', async () => ({ ok: true, service: 'ladonis-api', health: '/api/health' }));

  await app.register(publicRoutes);
  await app.register(authRoutes);
  await app.register(buyerRoutes);
  await app.register(sellerRoutes);
  await app.register(adminRoutes);
  await app.register(uploadRoutes);

  await app.listen({ port: config.port, host: '0.0.0.0' });
  console.log(`[API] LADONIS Bookstore server listening on http://localhost:${config.port}`);

  void startTelegramBot();

  const shutdown = async () => {
    stopTelegramBot();
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
