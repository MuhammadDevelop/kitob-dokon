import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';
import { ensureSeedCovers } from './seedCovers.js';

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
fs.mkdirSync(config.uploadsDir, { recursive: true });

export const db = new DatabaseSync(config.dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA synchronous = NORMAL;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL DEFAULT 'Foydalanuvchi',
    role TEXT NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer', 'seller', 'admin')),
    store_name TEXT,
    avatar_url TEXT,
    is_blocked INTEGER NOT NULL DEFAULT 0,
    telegram_chat_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS telegram_links (
    phone TEXT PRIMARY KEY,
    chat_id TEXT NOT NULL,
    username TEXT,
    first_name TEXT,
    linked_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS otp_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_codes(phone, created_at);

  CREATE TABLE IF NOT EXISTS link_sessions (
    token TEXT PRIMARY KEY,
    phone TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'linked')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS banners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title_uz TEXT NOT NULL,
    title_ru TEXT NOT NULL,
    subtitle_uz TEXT NOT NULL DEFAULT '',
    subtitle_ru TEXT NOT NULL DEFAULT '',
    cta_uz TEXT NOT NULL DEFAULT 'Katalogni ko''rish',
    cta_ru TEXT NOT NULL DEFAULT 'Смотреть каталог',
    badge_uz TEXT NOT NULL DEFAULT 'YANGILIK',
    badge_ru TEXT NOT NULL DEFAULT 'НОВИНКА',
    image_url TEXT NOT NULL DEFAULT '',
    bg_gradient TEXT NOT NULL DEFAULT 'from-[#5B0B14] via-[#7A111D] to-[#2B0409]',
    link_url TEXT NOT NULL DEFAULT '/?sort=popular',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name_uz TEXT NOT NULL,
    name_ru TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'BookOpen',
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    title_uz TEXT NOT NULL,
    title_ru TEXT NOT NULL,
    author TEXT NOT NULL,
    description_uz TEXT NOT NULL DEFAULT '',
    description_ru TEXT NOT NULL DEFAULT '',
    price INTEGER NOT NULL CHECK (price >= 0),
    discount_price INTEGER CHECK (discount_price IS NULL OR discount_price >= 0),
    cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
    stock INTEGER NOT NULL DEFAULT 10 CHECK (stock >= 0),
    cover_url TEXT NOT NULL DEFAULT '',
    isbn TEXT NOT NULL DEFAULT '',
    pages INTEGER NOT NULL DEFAULT 250,
    book_language TEXT NOT NULL DEFAULT 'uz',
    publish_year INTEGER NOT NULL DEFAULT 2024,
    publisher TEXT NOT NULL DEFAULT 'Ladonis Nashriyoti',
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    rating_avg REAL NOT NULL DEFAULT 0,
    review_count INTEGER NOT NULL DEFAULT 0,
    sales_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_books_seller ON books(seller_id);
  CREATE INDEX IF NOT EXISTS idx_books_category ON books(category_id);
  CREATE INDEX IF NOT EXISTS idx_books_active_featured ON books(is_active, is_featured);

  CREATE TABLE IF NOT EXISTS wishlists (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, book_id)
  );

  CREATE TABLE IF NOT EXISTS cart_items (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, book_id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    order_number TEXT NOT NULL UNIQUE,
    total_amount INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
    delivery_type TEXT NOT NULL DEFAULT 'delivery' CHECK (delivery_type IN ('delivery', 'pickup')),
    delivery_address TEXT NOT NULL DEFAULT '',
    contact_phone TEXT NOT NULL,
    recipient_name TEXT NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'card', 'online')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_id);

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    book_id INTEGER REFERENCES books(id) ON DELETE SET NULL,
    seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title_snapshot TEXT NOT NULL,
    cover_snapshot TEXT NOT NULL DEFAULT '',
    price_snapshot INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    item_status TEXT NOT NULL DEFAULT 'pending' CHECK (item_status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled'))
  );
  CREATE INDEX IF NOT EXISTS idx_order_items_seller ON order_items(seller_id);

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (book_id, user_id)
  );
  CREATE INDEX IF NOT EXISTS idx_reviews_book ON reviews(book_id);

  CREATE TABLE IF NOT EXISTS stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('in', 'out', 'return')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price INTEGER NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
    total_amount INTEGER NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'order')),
    order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
    note TEXT NOT NULL DEFAULT '',
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_stock_movements_book ON stock_movements(book_id);
  CREATE INDEX IF NOT EXISTS idx_stock_movements_created ON stock_movements(created_at);
`);

export interface SiteSettings {
  siteName: string;
  logoUrl: string;
  taglineUz: string;
  taglineRu: string;
  announcementUz: string;
  announcementRu: string;
  announcementActive: boolean;
  aboutTitleUz: string;
  aboutTitleRu: string;
  aboutTextUz: string;
  aboutTextRu: string;
  contactPhone: string;
  contactEmail: string;
  addressUz: string;
  addressRu: string;
  telegramUrl: string;
  instagramUrl: string;
  workingHoursUz: string;
  workingHoursRu: string;
  themeAccent: 'crimson-gold' | 'royal-emerald' | 'midnight-gold';
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'LADONIS',
  logoUrl: '/uploads/ladonis-logo.jpg',
  taglineUz: "Bilim va adabiyotning premium olami — O'zbekiston bo'ylab tezkor yetkazib berish",
  taglineRu: 'Премиальный мир знаний и литературы — быстрая доставка по всему Узбекистану',
  announcementUz: "✨ 200 000 so'mdan yuqori buyurtmalarga O'zbekiston bo'ylab BEPUL yetkazib berish!",
  announcementRu: '✨ БЕСПЛАТНАЯ доставка по Узбекистану при заказе от 200 000 сум!',
  announcementActive: true,
  aboutTitleUz: 'LADONIS Kitob Marketpleysi haqida',
  aboutTitleRu: 'О книжном маркетплейсе LADONIS',
  aboutTextUz:
    "LADONIS — kitobxonlar va ishonchli kitob do'konlarini birlashtiruvchi zamonaviy savdo maydonchasi. Bizda jahon va o'zbek adabiyoti durdonalari, biznes, psixologiya, IT hamda bolalar uchun eng sara nashrlar jamlangan. Har bir buyurtma sifat nazoratidan o'tadi va 24 soat ichida yetkazib berishga topshiriladi.",
  aboutTextRu:
    'LADONIS — современная торговая площадка, объединяющая читателей и проверенные книжные магазины. У нас собраны шедевры мировой и узбекской литературы, книги по бизнесу, психологии, IT и лучшие издания для детей. Каждый заказ проходит контроль качества и передается в доставку в течение 24 часов.',
  contactPhone: '+998 71 200 45 45',
  contactEmail: 'info@ladonis.uz',
  addressUz: "Toshkent sh., Amir Temur shoh ko'chasi, 108-uy",
  addressRu: 'г. Ташкент, проспект Амира Темура, 108',
  telegramUrl: 'https://t.me/ladonis_bot',
  instagramUrl: 'https://instagram.com/ladonis.books',
  workingHoursUz: 'Har kuni: 09:00 — 22:00',
  workingHoursRu: 'Ежедневно: 09:00 — 22:00',
  themeAccent: 'crimson-gold',
};

export function getSiteSettings(): SiteSettings {
  const row = db.prepare(`SELECT value_json FROM site_settings WHERE key = 'main'`).get() as { value_json: string } | undefined;
  if (!row) return DEFAULT_SITE_SETTINGS;
  try {
    return { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(row.value_json) };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export function saveSiteSettings(partial: Partial<SiteSettings>): SiteSettings {
  const merged = { ...getSiteSettings(), ...partial };
  db.prepare(`
    INSERT INTO site_settings (key, value_json, updated_at)
    VALUES ('main', ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
  `).run(JSON.stringify(merged));
  return merged;
}

export function seedInitialData(): void {
  ensureSeedCovers(config.uploadsDir);

  const targetLogo = path.join(config.uploadsDir, 'ladonis-logo.jpg');
  const bundledLogo = path.join(config.bundledUploadsDir, 'ladonis-logo.jpg');
  if (!fs.existsSync(targetLogo) && fs.existsSync(bundledLogo)) {
    fs.copyFileSync(bundledLogo, targetLogo);
  }

  // Ensure default site settings
  const hasSettings = db.prepare(`SELECT 1 FROM site_settings WHERE key = 'main'`).get();
  if (!hasSettings) {
    saveSiteSettings(DEFAULT_SITE_SETTINGS);
  }

  // Ensure link_sessions.phone is nullable if migrated from older schema
  const lsCols = db.prepare(`PRAGMA table_info(link_sessions)`).all() as Array<{ name: string; notnull: number }>;
  const phoneCol = lsCols.find((c) => c.name === 'phone');
  if (phoneCol && phoneCol.notnull === 1) {
    db.exec(`
      DROP TABLE IF EXISTS link_sessions;
      CREATE TABLE link_sessions (
        token TEXT PRIMARY KEY,
        phone TEXT,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'linked')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        expires_at TEXT NOT NULL
      );
    `);
  }

  // Ensure owner/admin phones from .env are promoted and strictly enforced
  for (const phone of config.adminPhones) {
    const existing = db.prepare(`SELECT id FROM users WHERE phone = ?`).get(phone) as { id: number } | undefined;
    if (existing) {
      db.prepare(`UPDATE users SET role = 'admin', store_name = COALESCE(store_name, 'LADONIS Official'), updated_at = datetime('now') WHERE id = ?`).run(existing.id);
    } else {
      db.prepare(`INSERT INTO users (phone, name, role, store_name) VALUES (?, 'LADONIS Sotuvchi', 'admin', 'LADONIS Official')`).run(phone);
    }
  }

  const ownerRow = db.prepare(`SELECT id FROM users WHERE phone = ?`).get(config.ownerPhone) as { id: number };

  // Enforce single-seller security: reassign books/orders to current owner and downgrade non-owner sellers
  db.prepare(`UPDATE books SET seller_id = ? WHERE seller_id != ?`).run(ownerRow.id, ownerRow.id);
  db.prepare(`UPDATE order_items SET seller_id = ? WHERE seller_id != ?`).run(ownerRow.id, ownerRow.id);
  const allowedAdminList = [...config.adminPhones];
  const placeholders = allowedAdminList.map(() => '?').join(',');
  db.prepare(`UPDATE users SET role = 'buyer', store_name = NULL WHERE role IN ('seller', 'admin') AND phone NOT IN (${placeholders})`).run(...allowedAdminList);

  // Safely add cost_price column if migrating from older schema
  const bookCols = db.prepare(`PRAGMA table_info(books)`).all() as Array<{ name: string }>;
  if (!bookCols.some((c) => c.name === 'cost_price')) {
    db.exec(`ALTER TABLE books ADD COLUMN cost_price INTEGER NOT NULL DEFAULT 0`);
    db.exec(`UPDATE books SET cost_price = CAST(price * 0.65 AS INTEGER) WHERE cost_price = 0`);
  }

  // Ensure initial stock_movements ledger exists for existing inventory
  const movCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM stock_movements`).get() as { cnt: number }).cnt;
  if (movCount === 0) {
    const existingBooks = db.prepare(`SELECT id, stock, price, discount_price, cost_price, sales_count FROM books`).all() as Array<{
      id: number;
      stock: number;
      price: number;
      discount_price: number | null;
      cost_price: number;
      sales_count: number;
    }>;
    const insMov = db.prepare(
      `INSERT INTO stock_movements (book_id, type, quantity, unit_price, total_amount, source, note, created_by)
       VALUES (?, ?, ?, ?, ?, 'manual', ?, ?)`,
    );
    for (const eb of existingBooks) {
      const unitCost = eb.cost_price > 0 ? eb.cost_price : Math.round(eb.price * 0.65);
      if (eb.cost_price === 0) {
        db.prepare(`UPDATE books SET cost_price = ? WHERE id = ?`).run(unitCost, eb.id);
      }
      const initialReceived = eb.stock + eb.sales_count;
      if (initialReceived > 0) {
        insMov.run(eb.id, 'in', initialReceived, unitCost, initialReceived * unitCost, "Boshlang'ich ombor kirimi", ownerRow.id);
      }
      if (eb.sales_count > 0) {
        const sellPrice = eb.discount_price ?? eb.price;
        insMov.run(eb.id, 'out', eb.sales_count, sellPrice, eb.sales_count * sellPrice, 'Oldingi sotuvlar', ownerRow.id);
      }
    }
  }

  const catCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM categories`).get() as { cnt: number }).cnt;
  if (catCount > 0) return;

  // Ensure demo buyer exists for sample reviews
  let buyerRow = db.prepare(`SELECT id FROM users WHERE phone = '998907778899'`).get() as { id: number } | undefined;
  if (!buyerRow) {
    const bInfo = db.prepare(`INSERT INTO users (phone, name, role, store_name) VALUES (?, ?, ?, ?)`).run(
      '998907778899',
      'Dilshod Tursunov',
      'buyer',
      null,
    );
    buyerRow = { id: Number(bInfo.lastInsertRowid) };
  }

  // Categories
  const categories = [
    { slug: 'badiiy', uz: 'Badiiy adabiyot', ru: 'Художественная литература', icon: 'BookOpen', order: 1 },
    { slug: 'biznes', uz: 'Biznes va moliya', ru: 'Бизнес и финансы', icon: 'Briefcase', order: 2 },
    { slug: 'psixologiya', uz: 'Psixologiya', ru: 'Психология', icon: 'Brain', order: 3 },
    { slug: 'it', uz: 'IT va Dasturlash', ru: 'IT и программирование', icon: 'Code2', order: 4 },
    { slug: 'ilmiy', uz: 'Ilmiy-ommabop', ru: 'Научно-популярная', icon: 'Atom', order: 5 },
    { slug: 'bolalar', uz: 'Bolalar kitoblari', ru: 'Детские книги', icon: 'Sparkles', order: 6 },
    { slug: 'tarix', uz: 'Tarix va falsafa', ru: 'История и философия', icon: 'Landmark', order: 7 },
  ];
  const insertCat = db.prepare(`INSERT INTO categories (slug, name_uz, name_ru, icon, sort_order) VALUES (?, ?, ?, ?, ?)`);
  for (const c of categories) {
    insertCat.run(c.slug, c.uz, c.ru, c.icon, c.order);
  }

  // Banners
  const insertBanner = db.prepare(`
    INSERT INTO banners (title_uz, title_ru, subtitle_uz, subtitle_ru, cta_uz, cta_ru, badge_uz, badge_ru, image_url, bg_gradient, link_url, sort_order, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);
  insertBanner.run(
    "Kuzgi Kitob Festivali — 40% gacha chegirmalar!",
    'Осенний Книжный Фестиваль — скидки до 40%!',
    "O'zbek va jahon klassikasi, eng sara biznes bestsellerlar LADONIS markaziy do'konida.",
    'Узбекская и мировая классика, лучшие бизнес-бестселлеры в центральном магазине LADONIS.',
    'Chegirmalarni ko‘rish',
    'Смотреть скидки',
    'AKSIYA -40%',
    'АКЦИЯ -40%',
    '/uploads/ladonis-logo.jpg',
    'from-[#5B0B14] via-[#8B111E] to-[#3B060D]',
    '/?sort=discount',
    1,
  );
  insertBanner.run(
    'IT va Shaxsiy Rivojlanish To‘plami',
    'Коллекция книг по IT и саморазвитию',
    'Dasturchilar, menejerlar va yangi marralarni zabt etuvchilar uchun eng dolzarb nashrlar.',
    'Самые актуальные издания для разработчиков, менеджеров и всех, кто стремится к росту.',
    'Tanishish',
    'Открыть подборку',
    'YANGI NASHRLAR',
    'НОВИНКИ',
    '',
    'from-[#1B1F3B] via-[#3A1026] to-[#6B0F1A]',
    '/?category=it',
    2,
  );
  insertBanner.run(
    'Sotuvchilar uchun qulay hamkorlik!',
    'Удобное партнерство для продавцов книг!',
    'Telegram orqali 1 daqiqada ro‘yxatdan o‘ting va minglab kitobxonlarga o‘z kitoblaringizni soting.',
    'Зарегистрируйтесь через Telegram за 1 минуту и продавайте свои книги тысячам читателей.',
    'Sotuvchi bo‘lish',
    'Стать продавцом',
    'HAMKORLIK',
    'ПАРТНЁРСТВО',
    '',
    'from-[#2D1810] via-[#6B2D0F] to-[#4A0810]',
    '/seller',
    3,
  );

  // Helper to get category & seller ids
  const catId = (slug: string) => (db.prepare(`SELECT id FROM categories WHERE slug = ?`).get(slug) as { id: number }).id;
  const seller1 = ownerRow.id;
  const seller2 = ownerRow.id;
  const buyer1 = buyerRow.id;

  const books = [
    {
      seller: seller1, cat: catId('badiiy'),
      tUz: "O'tkan kunlar", tRu: 'Минувшие дни', author: 'Abdulla Qodiriy',
      dUz: "O'zbek romanchiligining ilk va eng buyuk durdonasi. Otabek va Kumush muhabbati orqali XIX asr Turkiston hayoti mahorat bilan tasvirlangan.",
      dRu: 'Первый и величайший шедевр узбекского романного искусства. История любви Отабека и Кумуш на фоне жизни Туркестана XIX века.',
      price: 68000, disc: 52000, stock: 34, cover: '/uploads/covers/otkan-kunlar.svg',
      isbn: '978-9943-25-110-1', pages: 416, lang: 'uz', year: 2024, pub: 'Yangi Asr Avlodi', feat: 1, sales: 218,
    },
    {
      seller: seller1, cat: catId('badiiy'),
      tUz: 'Ufq (Trilogiya)', tRu: 'Горизонт (Трилогия)', author: 'Said Ahmad',
      dUz: "Inson matonati, sadoqat va hayot sinovlari haqida o'zbek adabiyotining mashhur trilogiyasi.",
      dRu: 'Знаменитая трилогия узбекской литературы о стойкости духа, преданности и жизненных испытаниях.',
      price: 95000, disc: 79000, stock: 18, cover: '/uploads/covers/ufq.svg',
      isbn: '978-9943-25-244-3', pages: 640, lang: 'uz', year: 2024, pub: 'Sharq Nashriyoti', feat: 1, sales: 142,
    },
    {
      seller: seller2, cat: catId('psixologiya'),
      tUz: 'Atom odatlar', tRu: 'Атомные привычки', author: 'James Clear',
      dUz: "Kichik o'zgarishlar qanday qilib ulkan natijalarga olib kelishini ilmiy asosda ko'rsatib beruvchi xalqaro bestseller.",
      dRu: 'Международный бестселлер, научно доказывающий, как крошечные изменения приводят к выдающимся результатам.',
      price: 89000, disc: 69000, stock: 50, cover: '/uploads/covers/atomic-habits.svg',
      isbn: '978-9943-88-012-4', pages: 320, lang: 'uz', year: 2025, pub: 'Asaxiy Books', feat: 1, sales: 410,
    },
    {
      seller: seller2, cat: catId('biznes'),
      tUz: 'Boy ota, kambagʻal ota', tRu: 'Богатый папа, бедный папа', author: 'Robert Kiyosaki',
      dUz: "Moliyaviy savodxonlik, investitsiya va passiv daromad yaratish asoslarini oddiy tilda tushuntiruvchi mashhur kitob.",
      dRu: 'Легендарная книга о финансовой грамотности, инвестициях и создании пассивного дохода простым языком.',
      price: 75000, disc: 59000, stock: 42, cover: '/uploads/covers/boy-ota.svg',
      isbn: '978-9943-65-301-8', pages: 288, lang: 'uz', year: 2024, pub: 'Factor Books', feat: 1, sales: 325,
    },
    {
      seller: seller1, cat: catId('ilmiy'),
      tUz: 'Sapiens: Insoniyatning qisqacha tarixi', tRu: 'Sapiens. Краткая история человечества', author: 'Yuval Noah Harari',
      dUz: "Insoniyatning paydo bo'lishidan tortib zamonaviy texnologik inqilobgacha bo'lgan hayratlanarli sayohati.",
      dRu: 'Захватывающее путешествие человечества от появления вида Homo sapiens до технологической революции.',
      price: 125000, disc: 98000, stock: 22, cover: '/uploads/covers/sapiens.svg',
      isbn: '978-9943-88-105-3', pages: 512, lang: 'uz', year: 2025, pub: 'Asaxiy Books', feat: 1, sales: 196,
    },
    {
      seller: seller1, cat: catId('badiiy'),
      tUz: 'Usta va Margarita', tRu: 'Мастер и Маргарита', author: 'Михаил Булгаков',
      dUz: 'XX asr jahon adabiyotining eng sirli va falsafiy asarlaridan biri. Asl rus tilidagi sovg‘abop nashr.',
      dRu: 'Один из самых загадочных и философских романов мировой литературы XX века. Подарочное издание.',
      price: 110000, disc: 88000, stock: 27, cover: '/uploads/covers/master-margarita.svg',
      isbn: '978-5-17-118345-2', pages: 480, lang: 'ru', year: 2024, pub: 'АСТ Классика', feat: 1, sales: 184,
    },
    {
      seller: seller2, cat: catId('badiiy'),
      tUz: 'Jinoyat va jazo', tRu: 'Преступление и наказание', author: 'Фёдор Достоевский',
      dUz: 'Inson ruhi, vijdon azobi va axloqiy tanlov haqidagi buyuk psixologik roman.',
      dRu: 'Великий психологический роман о глубинах человеческой души, муках совести и нравственном выборе.',
      price: 92000, disc: null, stock: 19, cover: '/uploads/covers/prestuplenie.svg',
      isbn: '978-5-389-04926-0', pages: 608, lang: 'ru', year: 2024, pub: 'Азбука', feat: 0, sales: 95,
    },
    {
      seller: seller2, cat: catId('it'),
      tUz: 'Clean Code (Toza kod)', tRu: 'Чистый код', author: 'Robert C. Martin',
      dUz: "Professional dasturchilar uchun arxitektura, refaktoring va barqaror dasturiy ta'minot yaratish qo'llanmasi.",
      dRu: 'Настольное руководство для профессиональных программистов по созданию чистого и поддерживаемого кода.',
      price: 165000, disc: 139000, stock: 15, cover: '/uploads/covers/clean-code.svg',
      isbn: '978-5-4461-0960-9', pages: 464, lang: 'en', year: 2024, pub: 'Piter / Ladonis', feat: 1, sales: 167,
    },
    {
      seller: seller1, cat: catId('bolalar'),
      tUz: 'Kichkina shahzoda', tRu: 'Маленький принц', author: 'Antuan de Sent-Ekzyuperi',
      dUz: "Ham bolalar, ham kattalar qalbidan joy olgan do'stlik va mehr haqidagi hikoya. Rangli illyustratsiyalar bilan.",
      dRu: 'Трогательная притча о дружбе, любви и ответственности с цветными иллюстрациями для детей и взрослых.',
      price: 55000, disc: 44000, stock: 60, cover: '/uploads/covers/kichkina-shahzoda.svg',
      isbn: '978-9943-25-777-9', pages: 128, lang: 'uz', year: 2025, pub: 'Zamin Nashr', feat: 1, sales: 289,
    },
    {
      seller: seller1, cat: catId('tarix'),
      tUz: 'Temur tuzuklari', tRu: 'Уложение Темура', author: 'Amir Temur',
      dUz: 'Buyuk sarkarda va davlat arbobi Amir Temurning davlat boshqaruvi, adolat va harbiy strategiya haqidagi merosi.',
      dRu: 'Историческое наследие Амира Темура о государственном управлении, справедливости и военной стратегии.',
      price: 145000, disc: 118000, stock: 16, cover: '/uploads/covers/temur-tuzuklari.svg',
      isbn: '978-9943-01-998-4', pages: 352, lang: 'uz', year: 2024, pub: "O'zbekiston", feat: 1, sales: 153,
    },
    {
      seller: seller2, cat: catId('psixologiya'),
      tUz: "Ta'sir psixologiyasi", tRu: 'Психология влияния', author: 'Роберт Чалдини',
      dUz: 'Ishontirish, muzokaralar va qaror qabul qilish psixologiyasi bo‘yicha jahon klassikasi.',
      dRu: 'Мировая классика по психологии убеждения, переговоров и принятия решений.',
      price: 108000, disc: 89000, stock: 24, cover: '/uploads/covers/psixologiya-vliyaniya.svg',
      isbn: '978-5-4461-1455-9', pages: 416, lang: 'ru', year: 2024, pub: 'Питер', feat: 0, sales: 112,
    },
    {
      seller: seller1, cat: catId('badiiy'),
      tUz: 'Alximik', tRu: 'Алхимик', author: 'Paulo Koelyo',
      dUz: "O'z taqdiri va orzusi sari yo'lga chiqqan cho'pon Santyagoning falsafiy sarguzashtlari.",
      dRu: 'Философская история о пастухе Сантьяго, отправившемся на поиски своей мечты и предназначения.',
      price: 64000, disc: 49000, stock: 38, cover: '/uploads/covers/alximik.svg',
      isbn: '978-9943-25-912-4', pages: 224, lang: 'uz', year: 2025, pub: 'Yangi Asr Avlodi', feat: 0, sales: 204,
    },
  ];

  const insertBook = db.prepare(`
    INSERT INTO books (
      seller_id, category_id, title_uz, title_ru, author, description_uz, description_ru,
      price, discount_price, stock, cover_url, isbn, pages, book_language, publish_year,
      publisher, is_featured, is_active, rating_avg, review_count, sales_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 5.0, 1, ?)
  `);
  const insertReview = db.prepare(`
    INSERT INTO reviews (book_id, user_id, rating, comment) VALUES (?, ?, ?, ?)
  `);

  books.forEach((b, idx) => {
    const info = insertBook.run(
      b.seller, b.cat, b.tUz, b.tRu, b.author, b.dUz, b.dRu,
      b.price, b.disc, b.stock, b.cover, b.isbn, b.pages, b.lang, b.year, b.pub, b.feat, b.sales,
    );
    const bookId = Number(info.lastInsertRowid);
    if (idx < 6) {
      insertReview.run(
        bookId,
        buyer1,
        5,
        idx % 2 === 0
          ? "Juda sifatli nashr va tez yetkazib berildi! Qadoqlanishi ham a'lo darajada."
          : 'Отличное издание и быстрая доставка! Упаковано аккуратно, рекомендую магазин.',
      );
    } else {
      db.prepare(`UPDATE books SET rating_avg = 4.8, review_count = 0 WHERE id = ?`).run(bookId);
    }
  });
}
