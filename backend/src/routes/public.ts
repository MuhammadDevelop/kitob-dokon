import type { FastifyInstance } from 'fastify';
import { db, getSiteSettings } from '../db/database.js';
import { getBotUsername } from '../services/telegram.js';

export async function publicRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/health', async () => ({ ok: true, service: 'ladonis-api' }));

  app.get('/api/site', async () => {
    const settings = getSiteSettings();
    const banners = db
      .prepare(
        `SELECT id, title_uz, title_ru, subtitle_uz, subtitle_ru, cta_uz, cta_ru, badge_uz, badge_ru, image_url, bg_gradient, link_url, sort_order
         FROM banners WHERE is_active = 1 ORDER BY sort_order ASC, id ASC`,
      )
      .all();
    const categories = db
      .prepare(
        `SELECT c.id, c.slug, c.name_uz, c.name_ru, c.icon, c.sort_order,
                (SELECT COUNT(*) FROM books b WHERE b.category_id = c.id AND b.is_active = 1) AS book_count
         FROM categories c ORDER BY c.sort_order ASC, c.id ASC`,
      )
      .all();

    return {
      settings,
      banners,
      categories,
      botUsername: getBotUsername(),
    };
  });

  app.get('/api/books', async (request) => {
    const query = request.query as {
      q?: string;
      category?: string;
      sort?: string;
      minPrice?: string;
      maxPrice?: string;
      featured?: string;
      sellerId?: string;
      lang?: string;
      page?: string;
      limit?: string;
    };

    const conditions: string[] = ['b.is_active = 1'];
    const params: (string | number)[] = [];

    if (query.q && query.q.trim()) {
      const term = `%${query.q.trim()}%`;
      conditions.push(`(b.title_uz LIKE ? OR b.title_ru LIKE ? OR b.author LIKE ? OR b.isbn LIKE ?)`);
      params.push(term, term, term, term);
    }

    if (query.category && query.category !== 'all') {
      conditions.push(`c.slug = ?`);
      params.push(query.category);
    }

    if (query.featured === '1' || query.featured === 'true') {
      conditions.push(`b.is_featured = 1`);
    }

    if (query.sort === 'discount') {
      conditions.push(`b.discount_price IS NOT NULL AND b.discount_price < b.price`);
    }

    if (query.sellerId && Number.isInteger(Number(query.sellerId))) {
      conditions.push(`b.seller_id = ?`);
      params.push(Number(query.sellerId));
    }

    if (query.lang && ['uz', 'ru', 'en'].includes(query.lang)) {
      conditions.push(`b.book_language = ?`);
      params.push(query.lang);
    }

    if (query.minPrice && !Number.isNaN(Number(query.minPrice))) {
      conditions.push(`COALESCE(b.discount_price, b.price) >= ?`);
      params.push(Number(query.minPrice));
    }
    if (query.maxPrice && !Number.isNaN(Number(query.maxPrice))) {
      conditions.push(`COALESCE(b.discount_price, b.price) <= ?`);
      params.push(Number(query.maxPrice));
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderBy = 'b.is_featured DESC, b.sales_count DESC, b.id DESC';
    switch (query.sort) {
      case 'newest':
        orderBy = 'b.created_at DESC, b.id DESC';
        break;
      case 'price_asc':
        orderBy = 'COALESCE(b.discount_price, b.price) ASC';
        break;
      case 'price_desc':
        orderBy = 'COALESCE(b.discount_price, b.price) DESC';
        break;
      case 'rating':
        orderBy = 'b.rating_avg DESC, b.review_count DESC';
        break;
      case 'discount':
        orderBy = '((b.price - COALESCE(b.discount_price, b.price)) * 1.0 / MAX(b.price, 1)) DESC';
        break;
      case 'popular':
      default:
        orderBy = 'b.sales_count DESC, b.rating_avg DESC, b.id DESC';
        break;
    }

    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(48, Math.max(1, Number(query.limit || 24)));
    const offset = (page - 1) * limit;

    const totalRow = db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM books b
         LEFT JOIN categories c ON c.id = b.category_id
         ${whereSql}`,
      )
      .get(...params) as { total: number };

    const items = db
      .prepare(
        `SELECT b.*,
                c.slug AS category_slug, c.name_uz AS category_name_uz, c.name_ru AS category_name_ru,
                u.name AS seller_name, u.store_name AS seller_store_name
         FROM books b
         LEFT JOIN categories c ON c.id = b.category_id
         JOIN users u ON u.id = b.seller_id
         ${whereSql}
         ORDER BY ${orderBy}
         LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset);

    return {
      items,
      total: totalRow.total,
      page,
      limit,
      totalPages: Math.ceil(totalRow.total / limit),
    };
  });

  app.get('/api/books/:id', async (request, reply) => {
    const id = Number((request.params as { id: string }).id);
    if (!Number.isInteger(id) || id <= 0) {
      return reply.status(400).send({ error: 'INVALID_ID' });
    }

    const book = db
      .prepare(
        `SELECT b.*,
                c.slug AS category_slug, c.name_uz AS category_name_uz, c.name_ru AS category_name_ru,
                u.name AS seller_name, u.store_name AS seller_store_name
         FROM books b
         LEFT JOIN categories c ON c.id = b.category_id
         JOIN users u ON u.id = b.seller_id
         WHERE b.id = ? AND b.is_active = 1`,
      )
      .get(id);

    if (!book) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'Kitob topilmadi' });
    }

    const reviews = db
      .prepare(
        `SELECT r.id, r.book_id, r.user_id, r.rating, r.comment, r.created_at, r.updated_at,
                u.name AS user_name
         FROM reviews r
         JOIN users u ON u.id = r.user_id
         WHERE r.book_id = ?
         ORDER BY r.created_at DESC`,
      )
      .all(id);

    const related = db
      .prepare(
        `SELECT b.*, c.slug AS category_slug, c.name_uz AS category_name_uz, c.name_ru AS category_name_ru,
                u.store_name AS seller_store_name
         FROM books b
         LEFT JOIN categories c ON c.id = b.category_id
         JOIN users u ON u.id = b.seller_id
         WHERE b.is_active = 1 AND b.id != ? AND b.category_id = (SELECT category_id FROM books WHERE id = ?)
         ORDER BY b.sales_count DESC
         LIMIT 5`,
      )
      .all(id, id);

    return { book, reviews, related };
  });
}
