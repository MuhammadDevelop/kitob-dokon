import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { config } from '../config.js';
import { db } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { getLinkedChatId, sendTelegramMessage } from '../services/telegram.js';

const cartAddSchema = z.object({
  bookId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(99).default(1),
});

const cartUpdateSchema = z.object({
  quantity: z.number().int().min(0).max(99),
});

const cartSyncSchema = z.object({
  items: z.array(z.object({ bookId: z.number().int().positive(), quantity: z.number().int().min(1).max(99) })).max(50),
});

const createOrderSchema = z.object({
  deliveryType: z.enum(['delivery', 'pickup']).default('delivery'),
  deliveryAddress: z.string().trim().max(300).default(''),
  contactPhone: z.string().trim().min(7).max(25),
  recipientName: z.string().trim().min(2).max(80),
  paymentMethod: z.enum(['cash', 'card', 'online']).default('cash'),
  notes: z.string().trim().max(500).default(''),
  directItem: z
    .object({
      bookId: z.number().int().positive(),
      quantity: z.number().int().min(1).max(50),
    })
    .optional(),
});

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(1500),
});

function recalculateBookRating(bookId: number): void {
  const agg = db
    .prepare(`SELECT COUNT(*) AS cnt, COALESCE(AVG(rating), 0) AS avg_rating FROM reviews WHERE book_id = ?`)
    .get(bookId) as { cnt: number; avg_rating: number };

  db.prepare(`UPDATE books SET rating_avg = ?, review_count = ?, updated_at = datetime('now') WHERE id = ?`).run(
    Math.round(agg.avg_rating * 10) / 10,
    agg.cnt,
    bookId,
  );
}

export async function buyerRoutes(app: FastifyInstance): Promise<void> {
  // Wishlist
  app.get('/api/wishlist', { preHandler: requireAuth }, async (request) => {
    const items = db
      .prepare(
        `SELECT b.*, c.slug AS category_slug, c.name_uz AS category_name_uz, c.name_ru AS category_name_ru,
                u.store_name AS seller_store_name
         FROM wishlists w
         JOIN books b ON b.id = w.book_id
         LEFT JOIN categories c ON c.id = b.category_id
         JOIN users u ON u.id = b.seller_id
         WHERE w.user_id = ? AND b.is_active = 1
         ORDER BY w.created_at DESC`,
      )
      .all(request.authUser!.id);
    return { items };
  });

  app.post('/api/wishlist/:bookId/toggle', { preHandler: requireAuth }, async (request, reply) => {
    const bookId = Number((request.params as { bookId: string }).bookId);
    if (!Number.isInteger(bookId) || bookId <= 0) {
      return reply.status(400).send({ error: 'INVALID_ID' });
    }
    const book = db.prepare(`SELECT id FROM books WHERE id = ? AND is_active = 1`).get(bookId);
    if (!book) return reply.status(404).send({ error: 'NOT_FOUND' });

    const exists = db
      .prepare(`SELECT 1 FROM wishlists WHERE user_id = ? AND book_id = ?`)
      .get(request.authUser!.id, bookId);

    if (exists) {
      db.prepare(`DELETE FROM wishlists WHERE user_id = ? AND book_id = ?`).run(request.authUser!.id, bookId);
      return reply.send({ saved: false, bookId });
    } else {
      db.prepare(`INSERT INTO wishlists (user_id, book_id) VALUES (?, ?)`).run(request.authUser!.id, bookId);
      return reply.send({ saved: true, bookId });
    }
  });

  // Cart
  app.get('/api/cart', { preHandler: requireAuth }, async (request) => {
    const items = db
      .prepare(
        `SELECT ci.book_id, ci.quantity,
                b.title_uz, b.title_ru, b.author, b.price, b.discount_price, b.stock, b.cover_url, b.seller_id,
                u.store_name AS seller_store_name
         FROM cart_items ci
         JOIN books b ON b.id = ci.book_id
         JOIN users u ON u.id = b.seller_id
         WHERE ci.user_id = ? AND b.is_active = 1
         ORDER BY ci.updated_at DESC`,
      )
      .all(request.authUser!.id);
    return { items };
  });

  app.post('/api/cart', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = cartAddSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'INVALID_INPUT' });

    const { bookId, quantity } = parsed.data;
    const book = db.prepare(`SELECT id, stock FROM books WHERE id = ? AND is_active = 1`).get(bookId) as
      | { id: number; stock: number }
      | undefined;
    if (!book) return reply.status(404).send({ error: 'NOT_FOUND' });
    if (book.stock <= 0) return reply.status(400).send({ error: 'OUT_OF_STOCK', message: 'Kitob tugagan' });

    const current = db
      .prepare(`SELECT quantity FROM cart_items WHERE user_id = ? AND book_id = ?`)
      .get(request.authUser!.id, bookId) as { quantity: number } | undefined;
    const nextQty = Math.min(book.stock, (current?.quantity || 0) + quantity);

    db.prepare(`
      INSERT INTO cart_items (user_id, book_id, quantity, updated_at)
      VALUES (?, ?, ?, datetime('now'))
      ON CONFLICT(user_id, book_id) DO UPDATE SET quantity = excluded.quantity, updated_at = datetime('now')
    `).run(request.authUser!.id, bookId, nextQty);

    return reply.send({ ok: true, bookId, quantity: nextQty });
  });

  app.patch('/api/cart/:bookId', { preHandler: requireAuth }, async (request, reply) => {
    const bookId = Number((request.params as { bookId: string }).bookId);
    const parsed = cartUpdateSchema.safeParse(request.body);
    if (!Number.isInteger(bookId) || !parsed.success) return reply.status(400).send({ error: 'INVALID_INPUT' });

    if (parsed.data.quantity === 0) {
      db.prepare(`DELETE FROM cart_items WHERE user_id = ? AND book_id = ?`).run(request.authUser!.id, bookId);
      return reply.send({ ok: true, quantity: 0 });
    }

    const book = db.prepare(`SELECT stock FROM books WHERE id = ? AND is_active = 1`).get(bookId) as
      | { stock: number }
      | undefined;
    if (!book) return reply.status(404).send({ error: 'NOT_FOUND' });

    const clamped = Math.min(book.stock, parsed.data.quantity);
    db.prepare(`
      INSERT INTO cart_items (user_id, book_id, quantity, updated_at)
      VALUES (?, ?, ?, datetime('now'))
      ON CONFLICT(user_id, book_id) DO UPDATE SET quantity = excluded.quantity, updated_at = datetime('now')
    `).run(request.authUser!.id, bookId, clamped);

    return reply.send({ ok: true, quantity: clamped });
  });

  app.delete('/api/cart/:bookId', { preHandler: requireAuth }, async (request) => {
    const bookId = Number((request.params as { bookId: string }).bookId);
    db.prepare(`DELETE FROM cart_items WHERE user_id = ? AND book_id = ?`).run(request.authUser!.id, bookId);
    return { ok: true };
  });

  app.post('/api/cart/sync', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = cartSyncSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'INVALID_INPUT' });

    for (const item of parsed.data.items) {
      const book = db.prepare(`SELECT id, stock FROM books WHERE id = ? AND is_active = 1`).get(item.bookId) as
        | { id: number; stock: number }
        | undefined;
      if (!book || book.stock <= 0) continue;
      const qty = Math.min(book.stock, item.quantity);
      db.prepare(`
        INSERT INTO cart_items (user_id, book_id, quantity, updated_at)
        VALUES (?, ?, ?, datetime('now'))
        ON CONFLICT(user_id, book_id) DO UPDATE SET quantity = MIN(?, MAX(cart_items.quantity, excluded.quantity)), updated_at = datetime('now')
      `).run(request.authUser!.id, item.bookId, qty, book.stock);
    }
    return reply.send({ ok: true });
  });

  // Orders
  app.post('/api/orders', { preHandler: requireAuth }, async (request, reply) => {
    const parsed = createOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'INVALID_ORDER', message: "Buyurtma ma'lumotlarini tekshiring" });
    }

    const data = parsed.data;
    if (data.deliveryType === 'delivery' && data.deliveryAddress.length < 4) {
      return reply.status(400).send({ error: 'ADDRESS_REQUIRED', message: 'Yetkazib berish manzilini kiriting' });
    }

    const userId = request.authUser!.id;

    interface OrderLine {
      book_id: number;
      quantity: number;
      title_uz: string;
      cover_url: string;
      price: number;
      discount_price: number | null;
      stock: number;
      seller_id: number;
    }

    let lines: OrderLine[] = [];
    if (data.directItem) {
      const book = db
        .prepare(
          `SELECT id AS book_id, title_uz, cover_url, price, discount_price, stock, seller_id
           FROM books WHERE id = ? AND is_active = 1`,
        )
        .get(data.directItem.bookId) as Omit<OrderLine, 'quantity'> | undefined;
      if (!book) return reply.status(404).send({ error: 'BOOK_NOT_FOUND' });
      lines = [{ ...book, quantity: data.directItem.quantity }];
    } else {
      lines = db
        .prepare(
          `SELECT ci.book_id, ci.quantity, b.title_uz, b.cover_url, b.price, b.discount_price, b.stock, b.seller_id
           FROM cart_items ci
           JOIN books b ON b.id = ci.book_id
           WHERE ci.user_id = ? AND b.is_active = 1`,
        )
        .all(userId) as unknown as OrderLine[];
    }

    if (lines.length === 0) {
      return reply.status(400).send({ error: 'EMPTY_CART', message: "Savatchangiz bo'sh" });
    }

    for (const line of lines) {
      if (line.stock < line.quantity) {
        return reply.status(400).send({
          error: 'INSUFFICIENT_STOCK',
          message: `"${line.title_uz}" kitobidan omborda faqat ${line.stock} dona qolgan`,
        });
      }
    }

    const totalAmount = lines.reduce((sum, l) => sum + (l.discount_price ?? l.price) * l.quantity, 0);
    const orderNumber = `LD-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    db.exec('BEGIN IMMEDIATE');
    try {
      const orderInfo = db
        .prepare(
          `INSERT INTO orders (buyer_id, order_number, total_amount, status, delivery_type, delivery_address, contact_phone, recipient_name, payment_method, notes)
           VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          userId,
          orderNumber,
          totalAmount,
          data.deliveryType,
          data.deliveryAddress,
          data.contactPhone,
          data.recipientName,
          data.paymentMethod,
          data.notes,
        );

      const orderId = Number(orderInfo.lastInsertRowid);
      const insertItem = db.prepare(
        `INSERT INTO order_items (order_id, book_id, seller_id, title_snapshot, cover_snapshot, price_snapshot, quantity, item_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      );
      const decStock = db.prepare(
        `UPDATE books SET stock = stock - ?, sales_count = sales_count + ?, updated_at = datetime('now') WHERE id = ? AND stock >= ?`,
      );
      const insertMovement = db.prepare(
        `INSERT INTO stock_movements (book_id, type, quantity, unit_price, total_amount, source, order_id, note, created_by)
         VALUES (?, 'out', ?, ?, ?, 'order', ?, ?, ?)`,
      );

      for (const l of lines) {
        const unitPrice = l.discount_price ?? l.price;
        insertItem.run(orderId, l.book_id, l.seller_id, l.title_uz, l.cover_url, unitPrice, l.quantity);
        const upd = decStock.run(l.quantity, l.quantity, l.book_id, l.quantity);
        if (upd.changes === 0) {
          throw new Error(`Stock conflict for ${l.title_uz}`);
        }
        insertMovement.run(l.book_id, l.quantity, unitPrice, unitPrice * l.quantity, orderId, `Buyurtma ${orderNumber}`, userId);
      }

      if (!data.directItem) {
        db.prepare(`DELETE FROM cart_items WHERE user_id = ?`).run(userId);
      }

      db.exec('COMMIT');

      // Best-effort Telegram notifications to buyer & sellers
      const buyerChat = db.prepare(`SELECT telegram_chat_id FROM users WHERE id = ?`).get(userId) as
        | { telegram_chat_id: string | null }
        | undefined;
      if (buyerChat?.telegram_chat_id) {
        void sendTelegramMessage(
          buyerChat.telegram_chat_id,
          `🛍 <b>Buyurtma qabul qilindi! / Заказ принят!</b>\n\n` +
            `Raqam / Номер: <code>${orderNumber}</code>\n` +
            `Summa / Сумма: <b>${totalAmount.toLocaleString('ru-RU')} so'm</b>\n` +
            `Holat / Статус: Kutilmoqda / Ожидает подтверждения`,
        );
      }

      const sellerIds = [...new Set(lines.map((l) => l.seller_id))];
      const notifiedChats = new Set<string>();
      const ownerChatId = getLinkedChatId(config.ownerPhone);
      const fullList = lines.map((i) => `• ${i.title_uz} × ${i.quantity} (${(i.discount_price ?? i.price).toLocaleString('ru-RU')} so'm)`).join('\n');

      if (ownerChatId) {
        notifiedChats.add(ownerChatId);
        void sendTelegramMessage(
          ownerChatId,
          `📦 <b>Yangi buyurtma! / Новый заказ!</b>\n` +
            `Buyurtma: <code>${orderNumber}</code>\n` +
            `Xaridor: <b>${data.recipientName}</b> (${data.contactPhone})\n` +
            `Yetkazish: ${data.deliveryType === 'delivery' ? data.deliveryAddress : "Do'kondan olib ketish"}\n` +
            `Summa: <b>${totalAmount.toLocaleString('ru-RU')} so'm</b>\n\n${fullList}`,
        );
      }

      for (const sid of sellerIds) {
        const seller = db.prepare(`SELECT telegram_chat_id FROM users WHERE id = ?`).get(sid) as
          | { telegram_chat_id: string | null }
          | undefined;
        if (seller?.telegram_chat_id && !notifiedChats.has(seller.telegram_chat_id)) {
          notifiedChats.add(seller.telegram_chat_id);
          const sellerItems = lines.filter((l) => l.seller_id === sid);
          const list = sellerItems.map((i) => `• ${i.title_uz} × ${i.quantity}`).join('\n');
          void sendTelegramMessage(
            seller.telegram_chat_id,
            `📦 <b>Yangi buyurtma! / Новый заказ!</b>\n` +
              `Buyurtma: <code>${orderNumber}</code>\n` +
              `Xaridor: ${data.recipientName} (${data.contactPhone})\n\n${list}`,
          );
        }
      }

      const created = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId);
      return reply.status(201).send({ order: created });
    } catch (err) {
      db.exec('ROLLBACK');
      return reply.status(409).send({ error: 'ORDER_FAILED', message: err instanceof Error ? err.message : 'Xatolik' });
    }
  });

  app.get('/api/orders/my', { preHandler: requireAuth }, async (request) => {
    const orders = db
      .prepare(`SELECT * FROM orders WHERE buyer_id = ? ORDER BY created_at DESC`)
      .all(request.authUser!.id) as Array<Record<string, unknown>>;

    const getItems = db.prepare(
      `SELECT oi.*, u.store_name AS seller_store_name
       FROM order_items oi
       JOIN users u ON u.id = oi.seller_id
       WHERE oi.order_id = ?`,
    );

    return {
      orders: orders.map((o) => ({
        ...o,
        items: getItems.all(Number(o.id)),
      })),
    };
  });

  // Reviews
  app.post('/api/books/:id/reviews', { preHandler: requireAuth }, async (request, reply) => {
    const bookId = Number((request.params as { id: string }).id);
    if (!Number.isInteger(bookId) || bookId <= 0) return reply.status(400).send({ error: 'INVALID_ID' });

    const parsed = reviewSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: 'INVALID_REVIEW', message: 'Izoh matni kamida 3 ta belgi bo‘lsin' });

    const book = db.prepare(`SELECT id FROM books WHERE id = ? AND is_active = 1`).get(bookId);
    if (!book) return reply.status(404).send({ error: 'NOT_FOUND' });

    db.prepare(`
      INSERT INTO reviews (book_id, user_id, rating, comment)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(book_id, user_id) DO UPDATE SET
        rating = excluded.rating,
        comment = excluded.comment,
        updated_at = datetime('now')
    `).run(bookId, request.authUser!.id, parsed.data.rating, parsed.data.comment);

    recalculateBookRating(bookId);

    const reviews = db
      .prepare(
        `SELECT r.*, u.name AS user_name FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.book_id = ? ORDER BY r.created_at DESC`,
      )
      .all(bookId);

    return reply.send({ reviews });
  });

  app.delete('/api/reviews/:id', { preHandler: requireAuth }, async (request, reply) => {
    const reviewId = Number((request.params as { id: string }).id);
    const review = db.prepare(`SELECT id, book_id, user_id FROM reviews WHERE id = ?`).get(reviewId) as
      | { id: number; book_id: number; user_id: number }
      | undefined;
    if (!review) return reply.status(404).send({ error: 'NOT_FOUND' });

    if (review.user_id !== request.authUser!.id && request.authUser!.role !== 'admin') {
      return reply.status(403).send({ error: 'FORBIDDEN' });
    }

    db.prepare(`DELETE FROM reviews WHERE id = ?`).run(reviewId);
    recalculateBookRating(review.book_id);
    return reply.send({ ok: true });
  });
}
