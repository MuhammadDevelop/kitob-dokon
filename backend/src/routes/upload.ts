import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { config } from '../config.js';
import { requireRole } from '../middleware/auth.js';

function detectImageExt(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  // GIF
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') return 'gif';
  // WEBP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return null;
}

export async function uploadRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/upload', { preHandler: requireRole(['seller', 'admin']) }, async (request, reply) => {
    const data = await request.file();
    if (!data) {
      return reply.status(400).send({ error: 'NO_FILE', message: 'Fayl tanlanmadi' });
    }

    const buffer = await data.toBuffer();
    if (buffer.length > 5 * 1024 * 1024) {
      return reply.status(413).send({ error: 'FILE_TOO_LARGE', message: 'Rasm hajmi 5MB dan oshmasligi kerak' });
    }

    const ext = detectImageExt(buffer);
    if (!ext) {
      return reply.status(400).send({
        error: 'INVALID_IMAGE',
        message: 'Faqat JPG, PNG, WEBP yoki GIF formatidagi rasmlar qabul qilinadi',
      });
    }

    const filename = `${crypto.randomUUID()}.${ext}`;
    const dest = path.join(config.uploadsDir, filename);
    fs.writeFileSync(dest, buffer);

    return reply.status(201).send({ url: `/uploads/${filename}` });
  });
}
