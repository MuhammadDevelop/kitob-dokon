import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db, getSiteSettings, saveSiteSettings, DEFAULT_SITE_SETTINGS } from '../db/database.js';
import { requireRole } from '../middleware/auth.js';

const siteSettingsSchema = z.object({
  siteName: z.string().trim().min(1).max(60).optional(),
  logoUrl: z.string().trim().min(1).max(400).optional(),
  taglineUz: z.string().trim().max(240).optional(),
  taglineRu: z.string().trim().max(240).optional(),
  announcementUz: z.string().trim().max(240).optional(),
  announcementRu: z.string().trim().max(240).optional(),
  announcementActive: z.boolean().optional(),
  aboutTitleUz: z.string().trim().max(160).optional(),
  aboutTitleRu: z.string().trim().max(160).optional(),
  aboutTextUz: z.string().trim().max(4000).optional(),
  aboutTextRu: z.string().trim().max(4000).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  contactEmail: z.string().trim().max(120).optional(),
  addressUz: z.string().trim().max(240).optional(),
  addressRu: z.string().trim().max(240).optional(),
  telegramUrl: z.string().trim().max(200).optional(),
  instagramUrl: z.string().trim().max(200).optional(),
  workingHoursUz: z.string().trim().max(120).optional(),
  workingHoursRu: z.string().trim().max(120).optional(),
  themeAccent: z.enum(['crimson-gold', 'royal-emerald', 'midnight-gold']).optional(),
});

const bannerSchema = z.object({
  titleUz: z.string().trim().min(2).max(160),
  titleRu: z.string().trim().max(160).optional().default(''),
  subtitleUz: z.string().trim().max(300).optional().default(''),
  subtitleRu: z.string().trim().max(300).optional().default(''),
  ctaUz: z.string().trim().max(60).optional().default("Ko'rish"),
  ctaRu: z.string().trim().max(60).optional().default('Смотреть'),
  badgeUz: z.string().trim().max(40).optional().default('AKSIYA'),
  badgeRu: z.string().trim().max(40).optional().default('АКЦИЯ'),
  imageUrl: z.string().trim().max(400).optional().default(''),
  bgGradient: z.string().trim().max(120).optional().default('from-[#5B0B14] via-[#8B111E] to-[#3B060D]'),
  linkUrl: z.string().trim().max(200).optional().default('/'),
  sortOrder: z.number().int().min(0).max(999).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

const categorySchema = z.object({
  slug: z.string().trim().max(40).optional().default(''),
  nameUz: z.string().trim().min(2).max(80),
  nameRu: z.string().trim().max(80).optional().default(''),
  icon: z.string().trim().max(40).optional().default('BookOpen'),
  sortOrder: z.number().int().min(0).max(999).optional().default(0),
});

export async function adminRoutes(app: FastifyInstance): Promise<void> {
  const guard = requireRole(['admin']);

  app.get('/api/admin/stats', { preHandler: guard }, async () => {
    const users = db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number };
    const sellers = db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'seller'`).get() as { cnt: number };
    const books = db.prepare(`SELECT COUNT(*) AS cnt FROM books`).get() as { cnt: number };
    const orders = db
      .prepare(`SELECT COUNT(*) AS cnt, COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) AS revenue FROM orders`)
      .get() as { cnt: number; revenue: number };
    const reviews = db.prepare(`SELECT COUNT(*) AS cnt FROM reviews`).get() as { cnt: number };
    return {
      totalUsers: users.cnt,
      totalSellers: sellers.cnt,
      totalBooks: books.cnt,
      totalOrders: orders.cnt,
      totalRevenue: orders.revenue,
      totalReviews: reviews.cnt,
    };
  });

  // Site Settings & Appearance CMS
  app.get('/api/admin/site-settings', { preHandler: guard }, async () => {
    return { settings: getSiteSettings(), defaultLogoUrl: DEFAULT_SITE_SETTINGS.logoUrl };
  });

  app.put('/api/admin/site-settings', { preHandler: guard }, async (request, reply) => {
    const parsed = siteSettingsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    }
    const updated = saveSiteSettings(parsed.data);
    return reply.send({ settings: updated });
  });

  // Banners CMS
  app.get('/api/admin/banners', { preHandler: guard }, async () => {
    const items = db.prepare(`SELECT * FROM banners ORDER BY sort_order ASC, id ASC`).all();
    return { items };
  });

  app.post('/api/admin/banners', { preHandler: guard }, async (request, reply) => {
    const parsed = bannerSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    const b = parsed.data;
    const titleRu = b.titleRu.trim() || b.titleUz;
    const subtitleRu = b.subtitleRu.trim() || b.subtitleUz;
    const info = db
      .prepare(
        `INSERT INTO banners (title_uz, title_ru, subtitle_uz, subtitle_ru, cta_uz, cta_ru, badge_uz, badge_ru, image_url, bg_gradient, link_url, sort_order, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        b.titleUz, titleRu, b.subtitleUz, subtitleRu, b.ctaUz, b.ctaRu,
        b.badgeUz, b.badgeRu, b.imageUrl, b.bgGradient, b.linkUrl, b.sortOrder, b.isActive ? 1 : 0,
      );
    return reply.status(201).send({ banner: db.prepare(`SELECT * FROM banners WHERE id = ?`).get(Number(info.lastInsertRowid)) });
  });

  app.put('/api/admin/banners/:id', { preHandler: guard }, async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    const parsed = bannerSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'VALIDATION_ERROR' });
    const b = parsed.data;
    const titleRu = b.titleRu.trim() || b.titleUz;
    const subtitleRu = b.subtitleRu.trim() || b.subtitleUz;
    const res = db
      .prepare(
        `UPDATE banners SET title_uz = ?, title_ru = ?, subtitle_uz = ?, subtitle_ru = ?, cta_uz = ?, cta_ru = ?,
         badge_uz = ?, badge_ru = ?, image_url = ?, bg_gradient = ?, link_url = ?, sort_order = ?, is_active = ? WHERE id = ?`,
      )
      .run(
        b.titleUz, titleRu, b.subtitleUz, subtitleRu, b.ctaUz, b.ctaRu,
        b.badgeUz, b.badgeRu, b.imageUrl, b.bgGradient, b.linkUrl, b.sortOrder, b.isActive ? 1 : 0, id,
      );
    if (res.changes === 0) return reply.status(404).send({ error: 'NOT_FOUND' });
    return reply.send({ banner: db.prepare(`SELECT * FROM banners WHERE id = ?`).get(id) });
  });

  app.delete('/api/admin/banners/:id', { preHandler: guard }, async (request) => {
    const id = Number((request.params as { id: string }).id);
    db.prepare(`DELETE FROM banners WHERE id = ?`).run(id);
    return { ok: true };
  });

  // Categories CMS
  app.get('/api/admin/categories', { preHandler: guard }, async () => {
    return { items: db.prepare(`SELECT * FROM categories ORDER BY sort_order ASC, id ASC`).all() };
  });

  app.post('/api/admin/categories', { preHandler: guard }, async (request, reply) => {
    const parsed = categorySchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'VALIDATION_ERROR' });
    const c = parsed.data;
    const rawSlug = (c.slug || c.nameUz).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cat-${Date.now()}`;
    const nameRu = c.nameRu.trim() || c.nameUz;
    try {
      const info = db
        .prepare(`INSERT INTO categories (slug, name_uz, name_ru, icon, sort_order) VALUES (?, ?, ?, ?, ?)`)
        .run(rawSlug, c.nameUz, nameRu, c.icon, c.sortOrder);
      return reply.status(201).send({ category: db.prepare(`SELECT * FROM categories WHERE id = ?`).get(Number(info.lastInsertRowid)) });
    } catch {
      return reply.status(409).send({ error: 'SLUG_EXISTS' });
    }
  });

  app.put('/api/admin/categories/:id', { preHandler: guard }, async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    const parsed = categorySchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'VALIDATION_ERROR' });
    const c = parsed.data;
    db.prepare(`UPDATE categories SET slug = ?, name_uz = ?, name_ru = ?, icon = ?, sort_order = ? WHERE id = ?`).run(
      c.slug, c.nameUz, c.nameRu, c.icon, c.sortOrder, id,
    );
    return reply.send({ category: db.prepare(`SELECT * FROM categories WHERE id = ?`).get(id) });
  });

  app.delete('/api/admin/categories/:id', { preHandler: guard }, async (request) => {
    const id = Number((request.params as { id: string }).id);
    db.prepare(`DELETE FROM categories WHERE id = ?`).run(id);
    return { ok: true };
  });

  // Users management
  app.get('/api/admin/users', { preHandler: guard }, async () => {
    const items = db
      .prepare(`SELECT id, phone, name, role, store_name, is_blocked, created_at FROM users ORDER BY created_at DESC`)
      .all();
    return { items };
  });

  app.patch('/api/admin/users/:id', { preHandler: guard }, async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    const parsed = z
      .object({
        role: z.enum(['buyer', 'seller', 'admin']).optional(),
        isBlocked: z.boolean().optional(),
        storeName: z.string().trim().max(80).nullable().optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'VALIDATION_ERROR' });

    if (id === request.authUser!.id && (parsed.data.isBlocked === true || (parsed.data.role && parsed.data.role !== 'admin'))) {
      return reply.status(400).send({ error: 'CANNOT_SELF_DEMOTE', message: "O'zingizni bloklay olmaysiz yoki rolingizni tushira olmaysiz" });
    }

    const user = db.prepare(`SELECT * FROM users WHERE id = ?`).get(id) as Record<string, unknown> | undefined;
    if (!user) return reply.status(404).send({ error: 'NOT_FOUND' });

    const role = parsed.data.role ?? (user.role as string);
    const blocked = parsed.data.isBlocked !== undefined ? (parsed.data.isBlocked ? 1 : 0) : (user.is_blocked as number);
    const storeName = parsed.data.storeName !== undefined ? parsed.data.storeName : (user.store_name as string | null);

    db.prepare(`UPDATE users SET role = ?, is_blocked = ?, store_name = ?, updated_at = datetime('now') WHERE id = ?`).run(
      role, blocked, storeName, id,
    );
    return reply.send({ user: db.prepare(`SELECT id, phone, name, role, store_name, is_blocked, created_at FROM users WHERE id = ?`).get(id) });
  });

  // All books moderation
  app.get('/api/admin/books', { preHandler: guard }, async () => {
    const items = db
      .prepare(
        `SELECT b.*, c.name_uz AS category_name_uz, c.name_ru AS category_name_ru, u.name AS seller_name, u.store_name AS seller_store_name
         FROM books b
         LEFT JOIN categories c ON c.id = b.category_id
         JOIN users u ON u.id = b.seller_id
         ORDER BY b.created_at DESC`,
      )
      .all();
    return { items };
  });

  app.patch('/api/admin/books/:id', { preHandler: guard }, async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    const parsed = z.object({ isFeatured: z.boolean().optional(), isActive: z.boolean().optional() }).safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'VALIDATION_ERROR' });

    const existing = db.prepare(`SELECT is_featured, is_active FROM books WHERE id = ?`).get(id) as
      | { is_featured: number; is_active: number }
      | undefined;
    if (!existing) return reply.status(404).send({ error: 'NOT_FOUND' });

    const feat = parsed.data.isFeatured !== undefined ? (parsed.data.isFeatured ? 1 : 0) : existing.is_featured;
    const act = parsed.data.isActive !== undefined ? (parsed.data.isActive ? 1 : 0) : existing.is_active;

    db.prepare(`UPDATE books SET is_featured = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?`).run(feat, act, id);
    return reply.send({ ok: true });
  });

  app.delete('/api/admin/books/:id', { preHandler: guard }, async (request) => {
    const id = Number((request.params as { id: string }).id);
    db.prepare(`DELETE FROM books WHERE id = ?`).run(id);
    return { ok: true };
  });

  // All orders
  app.get('/api/admin/orders', { preHandler: guard }, async () => {
    const orders = db
      .prepare(
        `SELECT o.*, u.name AS buyer_name, u.phone AS buyer_phone
         FROM orders o JOIN users u ON u.id = o.buyer_id ORDER BY o.created_at DESC`,
      )
      .all() as Array<Record<string, unknown>>;
    const getItems = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`);
    return {
      items: orders.map((o) => ({ ...o, items: getItems.all(Number(o.id)) })),
    };
  });

  app.patch('/api/admin/orders/:id', { preHandler: guard }, async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    const parsed = z.object({ status: z.enum(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']) }).safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'INVALID_STATUS' });

    const existingOrder = db.prepare(`SELECT id, order_number, status FROM orders WHERE id = ?`).get(id) as
      | { id: number; order_number: string; status: string }
      | undefined;
    if (!existingOrder) return reply.status(404).send({ error: 'NOT_FOUND' });

    db.exec('BEGIN IMMEDIATE');
    try {
      // If cancelling a previously non-cancelled order, restore stock and log return
      if (parsed.data.status === 'cancelled' && existingOrder.status !== 'cancelled') {
        const items = db
          .prepare(`SELECT book_id, price_snapshot, quantity FROM order_items WHERE order_id = ?`)
          .all(id) as Array<{ book_id: number | null; price_snapshot: number; quantity: number }>;
        for (const it of items) {
          if (it.book_id) {
            db.prepare(
              `UPDATE books SET stock = stock + ?, sales_count = MAX(0, sales_count - ?), updated_at = datetime('now') WHERE id = ?`,
            ).run(it.quantity, it.quantity, it.book_id);
            db.prepare(
              `INSERT INTO stock_movements (book_id, type, quantity, unit_price, total_amount, source, order_id, note, created_by)
               VALUES (?, 'return', ?, ?, ?, 'order', ?, ?, ?)`,
            ).run(
              it.book_id,
              it.quantity,
              it.price_snapshot,
              it.price_snapshot * it.quantity,
              id,
              `Bekor qilindi: ${existingOrder.order_number}`,
              request.authUser!.id,
            );
          }
        }
      }

      db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(parsed.data.status, id);
      db.prepare(`UPDATE order_items SET item_status = ? WHERE order_id = ?`).run(parsed.data.status, id);
      db.exec('COMMIT');
      return reply.send({ ok: true });
    } catch (err) {
      db.exec('ROLLBACK');
      return reply.status(500).send({ error: 'ORDER_UPDATE_FAILED', message: err instanceof Error ? err.message : 'Error' });
    }
  });

  // Inventory & Kirim-Chiqim Ledger
  app.get('/api/admin/inventory', { preHandler: guard }, async (request) => {
    const query = request.query as { type?: string; bookId?: string };

    const summary = db
      .prepare(
        `SELECT
           (SELECT COALESCE(SUM(stock), 0) FROM books) AS current_stock,
           (SELECT COALESCE(SUM(sales_count), 0) FROM books) AS total_sold,
           COALESCE(SUM(CASE WHEN type IN ('in', 'return') THEN quantity ELSE 0 END), 0) AS total_in_qty,
           COALESCE(SUM(CASE WHEN type = 'in' THEN total_amount ELSE 0 END), 0) AS total_in_amount,
           COALESCE(SUM(CASE WHEN type = 'out' THEN quantity ELSE 0 END), 0) AS total_out_qty,
           COALESCE(SUM(CASE WHEN type = 'out' THEN total_amount ELSE 0 END), 0) AS total_out_amount,
           COALESCE(SUM(CASE WHEN type = 'return' THEN total_amount ELSE 0 END), 0) AS total_return_amount
         FROM stock_movements`,
      )
      .get() as {
      current_stock: number;
      total_sold: number;
      total_in_qty: number;
      total_in_amount: number;
      total_out_qty: number;
      total_out_amount: number;
      total_return_amount: number;
    };

    const perBook = db
      .prepare(
        `SELECT b.id, b.title_uz, b.title_ru, b.author, b.cover_url, b.price, b.discount_price, b.cost_price, b.stock, b.sales_count,
                COALESCE(SUM(CASE WHEN m.type = 'in' THEN m.quantity ELSE 0 END), 0) AS in_qty,
                COALESCE(SUM(CASE WHEN m.type = 'in' THEN m.total_amount ELSE 0 END), 0) AS in_amount,
                COALESCE(SUM(CASE WHEN m.type = 'out' THEN m.quantity ELSE 0 END), 0) AS out_qty,
                COALESCE(SUM(CASE WHEN m.type = 'out' THEN m.total_amount ELSE 0 END), 0) AS out_amount
         FROM books b
         LEFT JOIN stock_movements m ON m.book_id = b.id
         GROUP BY b.id
         ORDER BY b.updated_at DESC, b.id DESC`,
      )
      .all();

    const conditions: string[] = [];
    const params: (string | number)[] = [];
    if (query.type && ['in', 'out', 'return'].includes(query.type)) {
      conditions.push(`m.type = ?`);
      params.push(query.type);
    }
    if (query.bookId && Number.isInteger(Number(query.bookId))) {
      conditions.push(`m.book_id = ?`);
      params.push(Number(query.bookId));
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const movements = db
      .prepare(
        `SELECT m.*, b.title_uz, b.title_ru, b.cover_url, u.name AS created_by_name
         FROM stock_movements m
         JOIN books b ON b.id = m.book_id
         LEFT JOIN users u ON u.id = m.created_by
         ${whereSql}
         ORDER BY m.created_at DESC, m.id DESC
         LIMIT 150`,
      )
      .all(...params);

    const netRevenue = summary.total_out_amount - summary.total_return_amount;
    const netProfit = netRevenue - summary.total_in_amount;

    return {
      summary: {
        ...summary,
        net_revenue: netRevenue,
        net_profit: netProfit,
      },
      perBook,
      movements,
    };
  });

  app.post('/api/admin/stock-movements', { preHandler: guard }, async (request, reply) => {
    const parsed = z
      .object({
        bookId: z.number().int().positive(),
        type: z.enum(['in', 'out', 'return']),
        quantity: z.number().int().min(1).max(100000),
        unitPrice: z.number().int().min(0).max(100000000),
        note: z.string().trim().max(300).optional().default(''),
      })
      .safeParse(request.body);

    if (!parsed.success) {
      return reply.status(400).send({ error: 'VALIDATION_ERROR', message: "Ma'lumotlarni to'g'ri kiriting" });
    }

    const { bookId, type, quantity, unitPrice, note } = parsed.data;

    db.exec('BEGIN IMMEDIATE');
    try {
      const book = db.prepare(`SELECT id, title_uz, stock FROM books WHERE id = ?`).get(bookId) as
        | { id: number; title_uz: string; stock: number }
        | undefined;
      if (!book) {
        db.exec('ROLLBACK');
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'Kitob topilmadi' });
      }

      if (type === 'out') {
        const upd = db
          .prepare(
            `UPDATE books SET stock = stock - ?, sales_count = sales_count + ?, updated_at = datetime('now') WHERE id = ? AND stock >= ?`,
          )
          .run(quantity, quantity, bookId, quantity);
        if (upd.changes === 0) {
          db.exec('ROLLBACK');
          return reply.status(400).send({
            error: 'INSUFFICIENT_STOCK',
            message: `Omborda "${book.title_uz}" kitobidan faqat ${book.stock} dona qolgan!`,
          });
        }
      } else if (type === 'in') {
        db.prepare(
          `UPDATE books SET stock = stock + ?, cost_price = CASE WHEN ? > 0 THEN ? ELSE cost_price END, updated_at = datetime('now') WHERE id = ?`,
        ).run(quantity, unitPrice, unitPrice, bookId);
      } else {
        db.prepare(
          `UPDATE books SET stock = stock + ?, sales_count = MAX(0, sales_count - ?), updated_at = datetime('now') WHERE id = ?`,
        ).run(quantity, quantity, bookId);
      }

      const totalAmount = quantity * unitPrice;
      const defaultNote =
        type === 'in'
          ? 'Omborga kirim qilindi'
          : type === 'out'
          ? "Do'kondan sotildi (Chiqim)"
          : 'Mijozdan qaytarildi';

      const info = db
        .prepare(
          `INSERT INTO stock_movements (book_id, type, quantity, unit_price, total_amount, source, note, created_by)
           VALUES (?, ?, ?, ?, ?, 'manual', ?, ?)`,
        )
        .run(bookId, type, quantity, unitPrice, totalAmount, note || defaultNote, request.authUser!.id);

      db.exec('COMMIT');
      const movement = db.prepare(`SELECT * FROM stock_movements WHERE id = ?`).get(Number(info.lastInsertRowid));
      return reply.status(201).send({ movement });
    } catch (err) {
      db.exec('ROLLBACK');
      return reply.status(500).send({ error: 'STOCK_ERROR', message: err instanceof Error ? err.message : 'Xatolik' });
    }
  });

  // Reviews moderation
  app.get('/api/admin/reviews', { preHandler: guard }, async () => {
    const items = db
      .prepare(
        `SELECT r.*, u.name AS user_name, u.phone AS user_phone, b.title_uz AS book_title_uz, b.title_ru AS book_title_ru
         FROM reviews r
         JOIN users u ON u.id = r.user_id
         JOIN books b ON b.id = r.book_id
         ORDER BY r.created_at DESC`,
      )
      .all();
    return { items };
  });
}
