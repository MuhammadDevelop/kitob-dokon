export type Lang = 'uz' | 'ru';
export type UserRole = 'buyer' | 'seller' | 'admin';

export interface User {
  id: number;
  phone: string;
  name: string;
  role: UserRole;
  store_name: string | null;
  avatar_url: string | null;
  is_blocked: number;
}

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

export interface Banner {
  id: number;
  title_uz: string;
  title_ru: string;
  subtitle_uz: string;
  subtitle_ru: string;
  cta_uz: string;
  cta_ru: string;
  badge_uz: string;
  badge_ru: string;
  image_url: string;
  bg_gradient: string;
  link_url: string;
  sort_order: number;
  is_active: number;
}

export interface Category {
  id: number;
  slug: string;
  name_uz: string;
  name_ru: string;
  icon: string;
  sort_order: number;
  book_count?: number;
}

export interface Book {
  id: number;
  seller_id: number;
  category_id: number | null;
  category_slug?: string;
  category_name_uz?: string;
  category_name_ru?: string;
  seller_name?: string;
  seller_store_name?: string | null;
  title_uz: string;
  title_ru: string;
  author: string;
  description_uz: string;
  description_ru: string;
  price: number;
  discount_price: number | null;
  cost_price?: number;
  stock: number;
  cover_url: string;
  isbn: string;
  pages: number;
  book_language: 'uz' | 'ru' | 'en';
  publish_year: number;
  publisher: string;
  is_featured: number;
  is_active: number;
  rating_avg: number;
  review_count: number;
  sales_count: number;
  created_at: string;
}

export interface Review {
  id: number;
  book_id: number;
  user_id: number;
  user_name: string;
  rating: number;
  comment: string;
  created_at: string;
  updated_at: string;
}

export interface CartItem {
  book_id: number;
  quantity: number;
  title_uz: string;
  title_ru: string;
  author: string;
  price: number;
  discount_price: number | null;
  cost_price?: number;
  stock: number;
  cover_url: string;
  seller_id: number;
  seller_store_name?: string | null;
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  id: number;
  order_id: number;
  book_id: number | null;
  seller_id: number;
  title_snapshot: string;
  cover_snapshot: string;
  price_snapshot: number;
  quantity: number;
  item_status: OrderStatus;
  seller_store_name?: string | null;
}

export interface Order {
  id: number;
  buyer_id: number;
  order_number: string;
  total_amount: number;
  status: OrderStatus;
  delivery_type: 'delivery' | 'pickup';
  delivery_address: string;
  contact_phone: string;
  recipient_name: string;
  payment_method: 'cash' | 'card' | 'online';
  notes: string;
  created_at: string;
  items: OrderItem[];
}
