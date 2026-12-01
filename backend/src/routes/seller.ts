import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db/database.js';
import { requireRole } from '../middleware/auth.js';

const bookInputSchema = z.object({
  categoryId: z.number().int().positive().nullable().optional(),
  titleUz: z.string().trim().min(1, "Kitob nomini kiriting").max(160),
  titleRu: z.string().trim().max(160).optional().default(''),
  author: z.string().trim().min(1, 'Muallifni kiriting').max(120),
  descriptionUz: z.string().trim().max(4000).optional().default(''),
  descriptionRu: z.string().trim().max(4000).optional().default(''),
  price: z.number().int().min(100, "Narx kamida 100 so'm bo'lsin").max(100000000),
  discountPrice: z.number().int().min(0).max(100000000).nullable().optional(),
  costPrice: z.number().int().min(0).max(100000000).optional(),
  stock: z.number().int().min(0).max(100000),
  coverUrl: z.string().trim().max(500).optional().default(''),
  isbn: z.string().trim().max(40).optional().default(''),
  pages: z.number().int().min(1).max(10000).optional().default(240),
  bookLanguage: z.enum(['uz', 'ru', 'en']).optional().default('uz'),
  publishYear: z.number().int().min(1900).max(2030).optional().default(2025),
  publisher: z.string().trim().max(120).optional().default('Ladonis Nashriyoti'),
  isActive: z.boolean().optional().default(true),
});

const itemStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']),
});

export async function sellerRoutes(app: FastifyInstance): Promise<void> {
  const guard = requireRole(['seller', 'admin']);

  app.get('/api/seller/stats', { preHandler: guard }, async (request) => {
    const isAdmin = request.authUser!.role === 'admin';
    const sellerId = request.authUser!.id;

    const bookStats = (
      isAdmin
        ? db.prepare(
            `SELECT COUNT(*) AS total_books, COALESCE(SUM(stock), 0) AS total_stock, COALESCE(SUM(sales_count), 0) AS total_sold FROM books`,
          ).get()
        : db.prepare(
            `SELECT COUNT(*) AS total_books, COALESCE(SUM(stock), 0) AS total_stock, COALESCE(SUM(sales_count), 0) AS total_sold FROM books WHERE seller_id = ?`,
          ).get(sellerId)
    ) as { total_books: number; total_stock: number; total_sold: number };

    const revenueStats = (
      isAdmin
        ? db.prepare(
            `SELECT COUNT(DISTINCT order_id) AS total_orders,
                    COALESCE(SUM(CASE WHEN item_status != 'cancelled' THEN price_snapshot * quantity ELSE 0 END), 0) AS total_revenue,
                    COUNT(CASE WHEN item_status = 'pending' THEN 1 END) AS pending_items
             FROM order_items`,
          ).get()
        : db.prepare(
            `SELECT COUNT(DISTINCT order_id) AS total_orders,
                    COALESCE(SUM(CASE WHEN item_status != 'cancelled' THEN price_snapshot * quantity ELSE 0 END), 0) AS total_revenue,
                    COUNT(CASE WHEN item_status = 'pending' THEN 1 END) AS pending_items
             FROM order_items WHERE seller_id = ?`,
          ).get(sellerId)
    ) as { total_orders: number; total_revenue: number; pending_items: number };

    return { ...bookStats, ...revenueStats };
  });

  app.get('/api/seller/books', { preHandler: guard }, async (request) => {
    const isAdmin = request.authUser!.role === 'admin';
    const books = isAdmin
      ? db
          .prepare(
            `SELECT b.*, c.name_uz AS category_name_uz, c.name_ru AS category_name_ru
             FROM books b
             LEFT JOIN categories c ON c.id = b.category_id
             ORDER BY b.updated_at DESC, b.id DESC`,
          )
          .all()
      : db
          .prepare(
            `SELECT b.*, c.name_uz AS category_name_uz, c.name_ru AS category_name_ru
             FROM books b
             LEFT JOIN categories c ON c.id = b.category_id
             WHERE b.seller_id = ?
             ORDER BY b.updated_at DESC, b.id DESC`,
          )
          .all(request.authUser!.id);
    return { items: books };
  });

  app.post('/api/seller/books', { preHandler: guard }, async (request, reply) => {
    const parsed = bookInputSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || "Ma'lumotlarni to'g'ri kiriting",
        details: parsed.error.flatten(),
      });
    }
    const d = parsed.data;
    const discount = d.discountPrice && d.discountPrice > 0 && d.discountPrice < d.price ? d.discountPrice : null;
    const costPrice = d.costPrice !== undefined ? d.costPrice : Math.round(d.price * 0.65);
    const titleRu = d.titleRu.trim() || d.titleUz;
    const descRu = d.descriptionRu.trim() || d.descriptionUz;

    const info = db
      .prepare(
        `INSERT INTO books (
          seller_id, category_id, title_uz, title_ru, author, description_uz, description_ru,
          price, discount_price, cost_price, stock, cover_url, isbn, pages, book_language, publish_year, publisher, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        request.authUser!.id,
        d.categoryId ?? null,
        d.titleUz,
        titleRu,
        d.author,
        d.descriptionUz,
        descRu,
        d.price,
        discount,
        costPrice,
        d.stock,
        d.coverUrl || '/uploads/covers/otkan-kunlar.svg',
        d.isbn,
        d.pages,
        d.bookLanguage,
        d.publishYear,
        d.publisher,
        d.isActive ? 1 : 0,
      );

    const newBookId = Number(info.lastInsertRowid);
    if (d.stock > 0) {
      db.prepare(
        `INSERT INTO stock_movements (book_id, type, quantity, unit_price, total_amount, source, note, created_by)
         VALUES (?, 'in', ?, ?, ?, 'manual', ?, ?)`,
      ).run(newBookId, d.stock, costPrice, d.stock * costPrice, 'Yangi kitob kirimi', request.authUser!.id);
    }

    const book = db.prepare(`SELECT * FROM books WHERE id = ?`).get(newBookId);
    return reply.status(201).send({ book });
  });

  app.put('/api/seller/books/:id', { preHandler: guard }, async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    const existing = db.prepare(`SELECT id, seller_id FROM books WHERE id = ?`).get(id) as
      | { id: number; seller_id: number }
      | undefined;
    if (!existing) return reply.status(404).send({ error: 'NOT_FOUND' });

    if (existing.seller_id !== request.authUser!.id && request.authUser!.role !== 'admin') {
      return reply.status(403).send({ error: 'FORBIDDEN' });
    }

    const parsed = bookInputSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || "Ma'lumotlarni to'g'ri kiriting",
        details: parsed.error.flatten(),
      });
    }
    const d = parsed.data;
    const discount = d.discountPrice && d.discountPrice > 0 && d.discountPrice < d.price ? d.discountPrice : null;
    const costPrice = d.costPrice !== undefined ? d.costPrice : Math.round(d.price * 0.65);
    const titleRu = d.titleRu.trim() || d.titleUz;
    const descRu = d.descriptionRu.trim() || d.descriptionUz;

    db.prepare(
      `UPDATE books SET
        category_id = ?, title_uz = ?, title_ru = ?, author = ?, description_uz = ?, description_ru = ?,
        price = ?, discount_price = ?, cost_price = ?, stock = ?, cover_url = ?, isbn = ?, pages = ?,
        book_language = ?, publish_year = ?, publisher = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      d.categoryId ?? null,
      d.titleUz,
      titleRu,
      d.author,
      d.descriptionUz,
      descRu,
      d.price,
      discount,
      costPrice,
      d.stock,
      d.coverUrl || '/uploads/covers/otkan-kunlar.svg',
      d.isbn,
      d.pages,
      d.bookLanguage,
      d.publishYear,
      d.publisher,
      d.isActive ? 1 : 0,
      id,
    );

    const book = db.prepare(`SELECT * FROM books WHERE id = ?`).get(id);
    return reply.send({ book });
  });

  app.delete('/api/seller/books/:id', { preHandler: guard }, async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    const existing = db.prepare(`SELECT id, seller_id FROM books WHERE id = ?`).get(id) as
      | { id: number; seller_id: number }
      | undefined;
    if (!existing) return reply.status(404).send({ error: 'NOT_FOUND' });

    if (existing.seller_id !== request.authUser!.id && request.authUser!.role !== 'admin') {
      return reply.status(403).send({ error: 'FORBIDDEN' });
    }

    db.prepare(`DELETE FROM books WHERE id = ?`).run(id);
    return reply.send({ ok: true });
  });

  app.get('/api/seller/orders', { preHandler: guard }, async (request) => {
    const isAdmin = request.authUser!.role === 'admin';
    const items = isAdmin
      ? db
          .prepare(
            `SELECT oi.*, o.order_number, o.delivery_type, o.delivery_address, o.contact_phone,
                    o.recipient_name, o.payment_method, o.notes, o.created_at
             FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
             ORDER BY o.created_at DESC, oi.id DESC`,
          )
          .all()
      : db
          .prepare(
            `SELECT oi.*, o.order_number, o.delivery_type, o.delivery_address, o.contact_phone,
                    o.recipient_name, o.payment_method, o.notes, o.created_at
             FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
             WHERE oi.seller_id = ?
             ORDER BY o.created_at DESC, oi.id DESC`,
          )
          .all(request.authUser!.id);
    return { items };
  });

  app.patch('/api/seller/order-items/:itemId', { preHandler: guard }, async (request, reply) => {
    const itemId = Number((request.params as { itemId: string }).itemId);
    const parsed = itemStatusSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'INVALID_STATUS' });

    const item = db.prepare(`SELECT id, order_id, seller_id FROM order_items WHERE id = ?`).get(itemId) as
      | { id: number; order_id: number; seller_id: number }
      | undefined;
    if (!item) return reply.status(404).send({ error: 'NOT_FOUND' });

    if (item.seller_id !== request.authUser!.id && request.authUser!.role !== 'admin') {
      return reply.status(403).send({ error: 'FORBIDDEN' });
    }

    db.prepare(`UPDATE order_items SET item_status = ? WHERE id = ?`).run(parsed.data.status, itemId);

    const statuses = db
      .prepare(`SELECT DISTINCT item_status FROM order_items WHERE order_id = ?`)
      .all(item.order_id) as Array<{ item_status: string }>;
    if (statuses.length === 1) {
      db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(
        statuses[0].item_status,
        item.order_id,
      );
    }

    return reply.send({ ok: true, status: parsed.data.status });
  });
}
