import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ShieldCheck,
  Palette,
  Image as ImageIcon,
  Users,
  BookOpen,
  Package,
  MessageSquare,
  Tags,
  Upload,
  CheckCircle2,
  Plus,
  Trash2,
  Pencil,
  Star,
  Ban,
  Unlock,
  RotateCcw,
  Eye,
  EyeOff,
  Phone,
  MapPin,
  X,
} from 'lucide-react';
import { api, formatPhoneDisplay, formatSum, mediaUrl, uploadImage } from '../lib/api';
import { useApp } from '../context/AppContext';
import { getStatusLabel } from '../i18n/translations';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import type { Banner, Book, Category, OrderItem, OrderStatus, SiteSettings, UserRole } from '../types';

type AdminTab = 'orders' | 'inventory' | 'store' | 'books' | 'banners' | 'appearance' | 'categories' | 'users' | 'reviews';

const GRADIENTS = [
  { label: 'To‘q qizil va Oltin (LADONIS)', labelRu: 'Бордовый и Золотой', value: 'from-[#5B0B14] via-[#8B111E] to-[#3B060D]', preview: '#7A111D' },
  { label: 'Tungi ko‘k va Qizil', labelRu: 'Тёмно-синий и Бордовый', value: 'from-[#1B1F3B] via-[#3A1026] to-[#6B0F1A]', preview: '#2B1530' },
  { label: 'Bronza va To‘q qizil', labelRu: 'Бронза и Бургунди', value: 'from-[#2D1810] via-[#6B2D0F] to-[#4A0810]', preview: '#5C2210' },
  { label: 'Zumrad va Oltin', labelRu: 'Изумрудный и Золотой', value: 'from-[#072B20] via-[#0F4C3A] to-[#041A13]', preview: '#0F4C3A' },
];

const EMPTY_BOOK_FORM = {
  categoryId: '' as string | number,
  titleUz: '',
  titleRu: '',
  author: '',
  descriptionUz: '',
  descriptionRu: '',
  price: 65000,
  discountPrice: '' as string | number,
  stock: 15,
  coverUrl: '',
  pages: 256,
  bookLanguage: 'uz' as 'uz' | 'ru' | 'en',
  publishYear: 2025,
  publisher: 'Ladonis Nashriyoti',
  isActive: true,
};

export default function AdminDashboard() {
  const { user, lang, t, siteData, refetchSite, setAuthOpen } = useApp();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('orders');
  const [savedNotice, setSavedNotice] = useState('');

  // Book modal state
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editingBookId, setEditingBookId] = useState<number | null>(null);
  const [bookForm, setBookForm] = useState(EMPTY_BOOK_FORM);
  const [bookError, setBookError] = useState('');
  const [uploadingBookCover, setUploadingBookCover] = useState(false);

  const isAdmin = user?.role === 'admin';

  const showNotice = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => (await api.get('/admin/stats')).data,
    enabled: Boolean(isAdmin),
  });

  const { data: cmsData } = useQuery<{ settings: SiteSettings; defaultLogoUrl: string }>({
    queryKey: ['admin-site-settings'],
    queryFn: async () => (await api.get('/admin/site-settings')).data,
    enabled: Boolean(isAdmin),
  });

  const { data: bannersData } = useQuery<{ items: Banner[] }>({
    queryKey: ['admin-banners'],
    queryFn: async () => (await api.get('/admin/banners')).data,
    enabled: Boolean(isAdmin && tab === 'banners'),
  });

  const { data: catsData } = useQuery<{ items: Category[] }>({
    queryKey: ['admin-categories'],
    queryFn: async () => (await api.get('/admin/categories')).data,
    enabled: Boolean(isAdmin && (tab === 'categories' || tab === 'banners' || tab === 'books')),
  });

  const { data: usersData } = useQuery<{
    items: Array<{ id: number; phone: string; name: string; role: UserRole; store_name: string | null; is_blocked: number }>;
  }>({
    queryKey: ['admin-users'],
    queryFn: async () => (await api.get('/admin/users')).data,
    enabled: Boolean(isAdmin && tab === 'users'),
  });

  const { data: booksData } = useQuery<{ items: Book[] }>({
    queryKey: ['admin-books'],
    queryFn: async () => (await api.get('/admin/books')).data,
    enabled: Boolean(isAdmin && tab === 'books'),
  });

  const { data: ordersData } = useQuery<{
    items: Array<{
      id: number;
      order_number: string;
      buyer_name: string;
      buyer_phone: string;
      recipient_name: string;
      contact_phone: string;
      delivery_type: string;
      delivery_address: string;
      payment_method: string;
      total_amount: number;
      status: OrderStatus;
      created_at: string;
      items: OrderItem[];
    }>;
  }>({
    queryKey: ['admin-orders'],
    queryFn: async () => (await api.get('/admin/orders')).data,
    enabled: Boolean(isAdmin && tab === 'orders'),
  });

  const { data: reviewsData } = useQuery<{
    items: Array<{ id: number; user_name: string; book_title_uz: string; rating: number; comment: string; created_at: string }>;
  }>({
    queryKey: ['admin-reviews'],
    queryFn: async () => (await api.get('/admin/reviews')).data,
    enabled: Boolean(isAdmin && tab === 'reviews'),
  });

  const [settingsForm, setSettingsForm] = useState<SiteSettings | null>(null);
  useEffect(() => {
    if (cmsData?.settings) setSettingsForm(cmsData.settings);
  }, [cmsData]);

  const [bannerEditId, setBannerEditId] = useState<number | null>(null);
  const [bannerForm, setBannerForm] = useState({
    titleUz: '',
    titleRu: '',
    subtitleUz: '',
    subtitleRu: '',
    ctaUz: "Kitoblarni ko'rish",
    ctaRu: 'Смотреть книги',
    badgeUz: 'AKSIYA',
    badgeRu: 'АКЦИЯ',
    imageUrl: '',
    bgGradient: GRADIENTS[0].value,
    linkUrl: '/',
    sortOrder: 0,
    isActive: true,
  });

  const [catForm, setCatForm] = useState({ nameUz: '', nameRu: '' });

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1 flex flex-col items-center justify-center py-20 px-4 text-center space-y-4">
          <ShieldCheck className="w-12 h-12 text-[var(--brand-primary)]" />
          <h1 className="text-xl font-extrabold">
            {lang === 'uz' ? 'Faqat Admin / Sotuvchi uchun ruxsat etilgan' : 'Доступ только для Администратора'}
          </h1>
          {!user && (
            <button
              onClick={() => setAuthOpen(true)}
              className="px-6 py-2.5 rounded-xl text-white font-bold text-sm"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {t('login')}
            </button>
          )}
        </main>
      </div>
    );
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    await api.put('/admin/site-settings', settingsForm);
    refetchSite();
    showNotice(lang === 'uz' ? "Sayt ko'rinishi saqlandi!" : 'Настройки сайта сохранены!');
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !settingsForm) return;
    const url = await uploadImage(file);
    const updated = { ...settingsForm, logoUrl: url };
    setSettingsForm(updated);
    await api.put('/admin/site-settings', updated);
    refetchSite();
    showNotice(lang === 'uz' ? 'Yangi logo saqlandi!' : 'Новый логотип сохранён!');
  };

  const handleBannerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bannerEditId) {
      await api.put(`/admin/banners/${bannerEditId}`, bannerForm);
    } else {
      await api.post('/admin/banners', bannerForm);
    }
    setBannerEditId(null);
    setBannerForm({
      titleUz: '',
      titleRu: '',
      subtitleUz: '',
      subtitleRu: '',
      ctaUz: "Kitoblarni ko'rish",
      ctaRu: 'Смотреть книги',
      badgeUz: 'AKSIYA',
      badgeRu: 'АКЦИЯ',
      imageUrl: '',
      bgGradient: GRADIENTS[0].value,
      linkUrl: '/',
      sortOrder: 0,
      isActive: true,
    });
    await queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
    refetchSite();
    showNotice(lang === 'uz' ? 'Banner saqlandi!' : 'Баннер сохранён!');
  };

  const openNewBook = () => {
    setBookError('');
    setEditingBookId(null);
    setBookForm({
      ...EMPTY_BOOK_FORM,
      categoryId: siteData?.categories?.[0]?.id || '',
    });
    setBookModalOpen(true);
  };

  const openEditBook = (b: Book) => {
    setBookError('');
    setEditingBookId(b.id);
    setBookForm({
      categoryId: b.category_id || '',
      titleUz: b.title_uz,
      titleRu: b.title_ru,
      author: b.author,
      descriptionUz: b.description_uz,
      descriptionRu: b.description_ru,
      price: b.price,
      discountPrice: b.discount_price || '',
      stock: b.stock,
      coverUrl: b.cover_url,
      pages: b.pages,
      bookLanguage: b.book_language,
      publishYear: b.publish_year,
      publisher: b.publisher,
      isActive: b.is_active === 1,
    });
    setBookModalOpen(true);
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setBookError('');
    try {
      const payload = {
        categoryId: bookForm.categoryId ? Number(bookForm.categoryId) : null,
        titleUz: bookForm.titleUz,
        titleRu: bookForm.titleRu || bookForm.titleUz,
        author: bookForm.author,
        descriptionUz: bookForm.descriptionUz,
        descriptionRu: bookForm.descriptionRu || bookForm.descriptionUz,
        price: Number(bookForm.price),
        discountPrice: bookForm.discountPrice ? Number(bookForm.discountPrice) : null,
        stock: Number(bookForm.stock),
        coverUrl: bookForm.coverUrl,
        pages: Number(bookForm.pages) || 240,
        bookLanguage: bookForm.bookLanguage,
        publishYear: Number(bookForm.publishYear) || 2025,
        publisher: bookForm.publisher,
        isActive: bookForm.isActive,
      };
      if (editingBookId) {
        await api.put(`/seller/books/${editingBookId}`, payload);
      } else {
        await api.post('/seller/books', payload);
      }
      setBookModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin-books'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      await queryClient.invalidateQueries({ queryKey: ['books'] });
      showNotice(lang === 'uz' ? 'Kitob saqlandi!' : 'Книга сохранена!');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setBookError(msg || (lang === 'uz' ? "Saqlashda xatolik" : 'Ошибка сохранения'));
    }
  };

  const menuItems: Array<{
    key: AdminTab;
    title: string;
    desc: string;
    badge?: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: 'orders',
      title: lang === 'uz' ? 'Buyurtmalar' : 'Заказы',
      desc: lang === 'uz' ? 'Mijozlardan kelgan zakazlar' : 'Входящие заказы клиентов',
      badge: stats?.totalOrders,
      icon: Package,
    },
    {
      key: 'books',
      title: lang === 'uz' ? 'Kitoblar' : 'Книги',
      desc: lang === 'uz' ? "Qo'shish, narx va rasm" : 'Добавить, цены и фото',
      badge: stats?.totalBooks,
      icon: BookOpen,
    },
    {
      key: 'banners',
      title: lang === 'uz' ? 'Bannerlar' : 'Баннеры',
      desc: lang === 'uz' ? 'Bosh sahifa reklamalari' : 'Реклама на главной',
      icon: ImageIcon,
    },
    {
      key: 'appearance',
      title: lang === 'uz' ? 'Logo va Sayt dizayni' : 'Лого и Дизайн',
      desc: lang === 'uz' ? 'Logo, rang, aloqa, haqida' : 'Логотип, цвета, о нас',
      icon: Palette,
    },
    {
      key: 'categories',
      title: lang === 'uz' ? "Bo'limlar" : 'Категории',
      desc: lang === 'uz' ? 'Kitob kategoriyalari' : 'Разделы каталога',
      icon: Tags,
    },
    {
      key: 'users',
      title: lang === 'uz' ? 'Mijozlar' : 'Клиенты',
      desc: lang === 'uz' ? "Ro'yxatdan o'tganlar" : 'Список пользователей',
      badge: stats?.totalUsers,
      icon: Users,
    },
    {
      key: 'reviews',
      title: lang === 'uz' ? 'Izohlar' : 'Отзывы',
      desc: lang === 'uz' ? 'Mijozlar fikrlari' : 'Комментарии к книгам',
      badge: stats?.totalReviews,
      icon: MessageSquare,
    },
  ];

  const categoriesList = catsData?.items || siteData?.categories || [];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2]">
      <Navbar />

      {/* Toast Notification */}
      {savedNotice && (
        <div className="fixed bottom-5 right-5 z-50 px-5 py-3 rounded-2xl bg-emerald-700 text-white font-bold text-sm shadow-xl flex items-center gap-2 animate-bounce">
          <CheckCircle2 className="w-5 h-5" />
          {savedNotice}
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-6 space-y-6">
        {/* Top Friendly Header */}
        <div className="bg-white rounded-3xl border border-[#EDE4D3] p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#2B0409] text-[#F5E096] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold">
                {lang === 'uz' ? 'Boshqaruv Markazi' : 'Панель Управления'}
              </h1>
              <p className="text-xs sm:text-sm text-[#6D5D4E]">
                {lang === 'uz'
                  ? 'Buyurtmalar, kitoblar, bannerlar va sayt logosini shu yerdan oson boshqaring'
                  : 'Управляйте заказами, книгами, баннерами и логотипом в одном месте'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-right">
            <div className="px-4 py-2 rounded-2xl bg-[#FDFBF7] border border-[#EDE4D3]">
              <div className="text-[11px] text-[#7D6C5B] font-semibold">
                {lang === 'uz' ? 'Umumiy savdo' : 'Общие продажи'}
              </div>
              <div className="text-base font-extrabold text-[var(--brand-primary)]">
                {formatSum(stats?.totalRevenue ?? 0, lang)}
              </div>
            </div>
            <button
              onClick={openNewBook}
              className="px-4 py-3 rounded-xl text-white font-bold text-sm flex items-center gap-2 shadow hover:opacity-95"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">{lang === 'uz' ? "Yangi kitob qo'shish" : 'Добавить книгу'}</span>
            </button>
          </div>
        </div>

        {/* Main 2-Column Layout: Easy Menu + Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Menu */}
          <aside className="lg:col-span-3 flex lg:flex-col gap-2 overflow-x-auto no-scrollbar pb-1">
            {menuItems.map((m) => {
              const Icon = m.icon;
              const active = tab === m.key;
              return (
                <button
                  key={m.key}
                  onClick={() => setTab(m.key)}
                  className={`shrink-0 text-left p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 ${
                    active
                      ? 'text-white border-transparent shadow-md'
                      : 'bg-white border-[#EDE4D3] text-[#2D241E] hover:border-[var(--brand-primary)]'
                  }`}
                  style={active ? { backgroundColor: 'var(--brand-primary)' } : undefined}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#F5E096]' : 'text-[var(--brand-primary)]'}`} />
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{m.title}</div>
                      <div className={`text-[11px] truncate hidden lg:block ${active ? 'text-white/80' : 'text-[#7D6C5B]'}`}>
                        {m.desc}
                      </div>
                    </div>
                  </div>
                  {typeof m.badge === 'number' && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-extrabold ${
                        active ? 'bg-white/20 text-white' : 'bg-[#F7F3EB] text-[#4E4035]'
                      }`}
                    >
                      {m.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Right Workspace */}
          <section className="lg:col-span-9 space-y-5">
            {/* 1. BUYURTMALAR */}
            {tab === 'orders' && (
              <div className="space-y-4">
                <h2 className="text-lg font-extrabold">{lang === 'uz' ? 'Kelgan buyurtmalar' : 'Поступившие заказы'}</h2>
                {(ordersData?.items?.length || 0) === 0 ? (
                  <div className="bg-white rounded-3xl border border-[#EDE4D3] p-12 text-center space-y-2">
                    <Package className="w-10 h-10 mx-auto text-[#C7B49B]" />
                    <p className="font-bold">{lang === 'uz' ? 'Hozircha buyurtmalar yo‘q' : 'Заказов пока нет'}</p>
                    <p className="text-xs text-[#7D6C5B]">
                      {lang === 'uz'
                        ? 'Haridorlar saytdan buyurtma bergan zahoti bu yerda va Telegramingizda chiqadi.'
                        : 'Новые заказы сразу появятся здесь и в вашем Telegram.'}
                    </p>
                  </div>
                ) : (
                  ordersData!.items.map((o) => (
                    <div key={o.id} className="bg-white rounded-3xl border border-[#EDE4D3] p-5 space-y-4 shadow-xs">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F2EADE] pb-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-extrabold text-sm text-[var(--brand-primary)]">
                              {o.order_number}
                            </span>
                            <span className="text-xs text-[#8C7355]">{new Date(o.created_at).toLocaleString()}</span>
                          </div>
                          <div className="font-extrabold text-base">{o.recipient_name || o.buyer_name}</div>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C4D42]">
                            <a href={`tel:${o.contact_phone || o.buyer_phone}`} className="inline-flex items-center gap-1 font-bold text-[#0088cc] hover:underline">
                              <Phone className="w-3.5 h-3.5" /> {o.contact_phone || formatPhoneDisplay(o.buyer_phone)}
                            </a>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                              {o.delivery_type === 'pickup'
                                ? lang === 'uz' ? "Do'kondan olib ketish" : 'Самовывоз'
                                : o.delivery_address}
                            </span>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-xs text-[#7D6C5B]">{lang === 'uz' ? 'Jami summa' : 'Итого'}</div>
                          <div className="text-lg font-extrabold text-[var(--brand-primary)]">
                            {formatSum(o.total_amount, lang)}
                          </div>
                        </div>
                      </div>

                      {/* Ordered Books */}
                      {o.items?.length > 0 && (
                        <div className="space-y-2">
                          {o.items.map((it) => (
                            <div key={it.id} className="flex items-center gap-3 text-sm bg-[#FDFBF7] p-2.5 rounded-xl border border-[#F2EADE]">
                              <img
                                src={mediaUrl(it.cover_snapshot)}
                                alt=""
                                className="w-10 h-13 object-cover rounded-lg border"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="font-bold truncate">{it.title_snapshot}</div>
                                <div className="text-xs text-[#7D6C5B]">
                                  {it.quantity} dona × {formatSum(it.price_snapshot, lang)}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 1-Click Status Buttons */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-xs font-bold text-[#7D6C5B] mr-1">
                          {lang === 'uz' ? 'Holati:' : 'Статус:'}
                        </span>
                        {(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]).map((st) => {
                          const active = o.status === st;
                          return (
                            <button
                              key={st}
                              onClick={async () => {
                                await api.patch(`/admin/orders/${o.id}`, { status: st });
                                await queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
                                showNotice(lang === 'uz' ? 'Buyurtma holati yangilandi!' : 'Статус заказа обновлён!');
                              }}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border ${
                                active
                                  ? st === 'cancelled'
                                    ? 'bg-red-600 text-white border-transparent'
                                    : st === 'delivered'
                                    ? 'bg-emerald-600 text-white border-transparent'
                                    : 'bg-[var(--brand-primary)] text-white border-transparent'
                                  : 'bg-white border-[#DFD2BC] text-[#5C4D42] hover:bg-[#F7F3EB]'
                              }`}
                            >
                              {getStatusLabel(st, lang)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* 2. KITOBLAR (CRUD) */}
            {tab === 'books' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold">{lang === 'uz' ? 'Barcha kitoblar' : 'Все книги'}</h2>
                  <button
                    onClick={openNewBook}
                    className="px-4 py-2 rounded-xl text-white font-bold text-xs sm:text-sm flex items-center gap-1.5"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <Plus className="w-4 h-4" /> {lang === 'uz' ? "Kitob qo'shish" : 'Добавить книгу'}
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {(booksData?.items || []).map((b) => (
                    <div key={b.id} className="bg-white rounded-2xl border border-[#EDE4D3] p-4 flex gap-3.5 shadow-xs">
                      <img
                        src={mediaUrl(b.cover_url)}
                        alt=""
                        className="w-18 h-24 object-cover rounded-xl border border-[#E5DAC6] shrink-0"
                      />
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="font-bold text-sm truncate">{lang === 'uz' ? b.title_uz : b.title_ru}</div>
                          <div className="text-xs text-[#7D6C5B] truncate">{b.author}</div>
                          <div className="mt-1 flex items-center gap-2 text-xs">
                            <span className="font-extrabold text-[var(--brand-primary)]">
                              {formatSum(b.discount_price ?? b.price, lang)}
                            </span>
                            <span className="text-[#7D6C5B]">• {b.stock} dona</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-2">
                          <button
                            onClick={() => openEditBook(b)}
                            className="px-2.5 py-1 rounded-lg bg-[#F7F3EB] hover:bg-[#EFE6D5] text-xs font-bold inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" /> {t('edit')}
                          </button>
                          <button
                            onClick={async () => {
                              await api.patch(`/admin/books/${b.id}`, { isFeatured: !b.is_featured });
                              await queryClient.invalidateQueries({ queryKey: ['admin-books'] });
                              await queryClient.invalidateQueries({ queryKey: ['books'] });
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                              b.is_featured ? 'gold-shimmer text-[#2B0409]' : 'bg-[#F7F3EB] text-[#7D6C5B]'
                            }`}
                          >
                            TOP
                          </button>
                          <button
                            onClick={async () => {
                              await api.patch(`/admin/books/${b.id}`, { isActive: !b.is_active });
                              await queryClient.invalidateQueries({ queryKey: ['admin-books'] });
                              await queryClient.invalidateQueries({ queryKey: ['books'] });
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                              b.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {b.is_active ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            {b.is_active ? (lang === 'uz' ? "Ko'rinadi" : 'Видна') : lang === 'uz' ? 'Yashirin' : 'Скрыта'}
                          </button>
                          <button
                            onClick={async () => {
                              if (!confirm(lang === 'uz' ? "Bu kitobni o'chirasizmi?" : 'Удалить книгу?')) return;
                              await api.delete(`/admin/books/${b.id}`);
                              await queryClient.invalidateQueries({ queryKey: ['admin-books'] });
                              await queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
                              await queryClient.invalidateQueries({ queryKey: ['books'] });
                              showNotice(lang === 'uz' ? "Kitob o'chirildi" : 'Книга удалена');
                            }}
                            className="p-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 ml-auto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. BANNERLAR */}
            {tab === 'banners' && (
              <div className="space-y-5">
                <form onSubmit={handleBannerSubmit} className="bg-white rounded-3xl border border-[#EDE4D3] p-5 sm:p-6 space-y-4">
                  <h2 className="text-base font-extrabold">
                    {bannerEditId
                      ? lang === 'uz' ? 'Bannerni tahrirlash' : 'Редактировать баннер'
                      : lang === 'uz' ? "Yangi banner qo'shish (Bosh sahifa uchun)" : 'Добавить новый баннер'}
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Katta sarlavha (O'zbekcha) *</label>
                      <input
                        required
                        placeholder="Masalan: Kuzgi katta chegirmalar!"
                        value={bannerForm.titleUz}
                        onChange={(e) => setBannerForm({ ...bannerForm, titleUz: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Заголовок (Русский, ixtiyoriy)</label>
                      <input
                        placeholder="Большие осенние скидки!"
                        value={bannerForm.titleRu}
                        onChange={(e) => setBannerForm({ ...bannerForm, titleRu: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Qisqa izoh (O'zbekcha)</label>
                      <input
                        placeholder="Barcha kitoblarga 30% gacha chegirma..."
                        value={bannerForm.subtitleUz}
                        onChange={(e) => setBannerForm({ ...bannerForm, subtitleUz: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Описание (Русский, ixtiyoriy)</label>
                      <input
                        value={bannerForm.subtitleRu}
                        onChange={(e) => setBannerForm({ ...bannerForm, subtitleRu: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Qayerga olib borsin?</label>
                      <select
                        value={bannerForm.linkUrl}
                        onChange={(e) => setBannerForm({ ...bannerForm, linkUrl: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#DFD2BC] text-xs font-semibold bg-white"
                      >
                        <option value="/">{lang === 'uz' ? 'Barcha kitoblarga' : 'Все книги'}</option>
                        <option value="/?sort=discount">{lang === 'uz' ? 'Chegirmali kitoblarga' : 'Скидки'}</option>
                        <option value="/?sort=newest">{lang === 'uz' ? 'Yangi kitoblarga' : 'Новинки'}</option>
                        {categoriesList.map((c) => (
                          <option key={c.id} value={`/?category=${c.slug}`}>
                            {lang === 'uz' ? `${c.name_uz} bo'limiga` : `Раздел: ${c.name_ru}`}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Fon rangi</label>
                      <select
                        value={bannerForm.bgGradient}
                        onChange={(e) => setBannerForm({ ...bannerForm, bgGradient: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-[#DFD2BC] text-xs font-semibold bg-white"
                      >
                        {GRADIENTS.map((g) => (
                          <option key={g.value} value={g.value}>
                            {lang === 'uz' ? g.label : g.labelRu}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Rasm (ixtiyoriy)</label>
                      <label className="cursor-pointer w-full px-3 py-2 rounded-xl bg-[#F7F3EB] border border-[#DFD2BC] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#EFE6D5]">
                        <Upload className="w-3.5 h-3.5" />
                        {bannerForm.imageUrl ? (lang === 'uz' ? 'Rasm yuklandi ✓' : 'Загружено ✓') : lang === 'uz' ? 'Rasm tanlash' : 'Выбрать фото'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              const url = await uploadImage(f);
                              setBannerForm((b) => ({ ...b, imageUrl: url }));
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bannerForm.isActive}
                        onChange={(e) => setBannerForm({ ...bannerForm, isActive: e.target.checked })}
                      />
                      {lang === 'uz' ? "Saytda ko'rinsin" : 'Показывать на сайте'}
                    </label>
                    <div className="flex gap-2">
                      {bannerEditId && (
                        <button
                          type="button"
                          onClick={() => setBannerEditId(null)}
                          className="px-4 py-2 rounded-xl bg-[#F7F3EB] text-xs font-bold"
                        >
                          {t('cancel')}
                        </button>
                      )}
                      <button
                        type="submit"
                        className="px-6 py-2.5 rounded-xl text-white font-bold text-sm"
                        style={{ backgroundColor: 'var(--brand-primary)' }}
                      >
                        {bannerEditId ? t('save') : lang === 'uz' ? "Banner qo'shish" : 'Добавить баннер'}
                      </button>
                    </div>
                  </div>
                </form>

                {/* Existing Banners with Visual Preview */}
                <div className="space-y-3">
                  {(bannersData?.items || []).map((b) => (
                    <div key={b.id} className="bg-white rounded-2xl border border-[#EDE4D3] overflow-hidden shadow-xs">
                      <div className={`bg-gradient-to-r ${b.bg_gradient} text-white p-4 flex items-center justify-between gap-4`}>
                        <div className="min-w-0">
                          <span className="inline-block px-2 py-0.5 rounded bg-white/20 text-[10px] font-bold mb-1">
                            {b.badge_uz}
                          </span>
                          <div className="font-extrabold text-base truncate">{lang === 'uz' ? b.title_uz : b.title_ru}</div>
                          <div className="text-xs text-white/80 truncate">{lang === 'uz' ? b.subtitle_uz : b.subtitle_ru}</div>
                        </div>
                        {b.image_url && (
                          <img src={mediaUrl(b.image_url, '')} alt="" className="w-20 h-14 object-cover rounded-lg border border-[#D4AF37] shrink-0" />
                        )}
                      </div>
                      <div className="px-4 py-2.5 flex items-center justify-between bg-[#FDFBF7] text-xs">
                        <span className={`font-bold ${b.is_active ? 'text-emerald-700' : 'text-amber-700'}`}>
                          {b.is_active ? (lang === 'uz' ? '● Saytda ko‘rinmoqda' : '● Активен') : lang === 'uz' ? '○ Yashirilgan' : '○ Скрыт'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setBannerEditId(b.id);
                              setBannerForm({
                                titleUz: b.title_uz,
                                titleRu: b.title_ru,
                                subtitleUz: b.subtitle_uz,
                                subtitleRu: b.subtitle_ru,
                                ctaUz: b.cta_uz,
                                ctaRu: b.cta_ru,
                                badgeUz: b.badge_uz,
                                badgeRu: b.badge_ru,
                                imageUrl: b.image_url,
                                bgGradient: b.bg_gradient,
                                linkUrl: b.link_url,
                                sortOrder: b.sort_order,
                                isActive: b.is_active === 1,
                              });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white border border-[#DFD2BC] font-bold inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3.5 h-3.5" /> {t('edit')}
                          </button>
                          <button
                            onClick={async () => {
                              await api.delete(`/admin/banners/${b.id}`);
                              await queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
                              refetchSite();
                              showNotice(lang === 'uz' ? "Banner o'chirildi" : 'Баннер удалён');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 font-bold inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> {t('delete')}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. LOGO VA SAYT KO'RINISHI */}
            {tab === 'appearance' && settingsForm && (
              <form onSubmit={handleSaveSettings} className="space-y-5">
                {/* Card A: Logo & Theme */}
                <div className="bg-white rounded-3xl border border-[#EDE4D3] p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-extrabold">{lang === 'uz' ? '1. Logotip va Sayt rangi' : '1. Логотип и Цвета'}</h2>
                      <p className="text-xs text-[#7D6C5B]">
                        {lang === 'uz' ? 'Yangi logo yuklasangiz darhol saytda yangilanadi' : 'Новый логотип сразу обновится на сайте'}
                      </p>
                    </div>
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl text-white font-bold text-sm shadow"
                      style={{ backgroundColor: 'var(--brand-primary)' }}
                    >
                      {t('save')}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-[#FDFBF7] border border-[#E5DAC6] flex items-center gap-4">
                      <img
                        src={mediaUrl(settingsForm.logoUrl, '/ladonis-logo.jpg')}
                        alt="Logo"
                        className="w-28 h-16 object-cover rounded-xl border-2 border-[#D4AF37] bg-[#2B0409] shrink-0"
                      />
                      <div className="space-y-2">
                        <label className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-bold shadow-xs">
                          <Upload className="w-3.5 h-3.5" />
                          {lang === 'uz' ? 'Yangi logo yuklash' : 'Загрузить логотип'}
                          <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                        </label>
                        {cmsData?.defaultLogoUrl && settingsForm.logoUrl !== cmsData.defaultLogoUrl && (
                          <button
                            type="button"
                            onClick={() => setSettingsForm({ ...settingsForm, logoUrl: cmsData.defaultLogoUrl })}
                            className="flex items-center gap-1 text-xs font-semibold text-[#6D5D4E] hover:text-black"
                          >
                            <RotateCcw className="w-3 h-3" /> {lang === 'uz' ? 'Asl LADONIS logosi' : 'Вернуть исходный'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FDFBF7] border border-[#E5DAC6] grid grid-cols-3 gap-2">
                      {[
                        { key: 'crimson-gold', label: 'Qizil + Oltin', color: '#7A111D' },
                        { key: 'royal-emerald', label: 'Yashil + Oltin', color: '#0F4C3A' },
                        { key: 'midnight-gold', label: "Ko'k + Oltin", color: '#18223D' },
                      ].map((th) => (
                        <button
                          key={th.key}
                          type="button"
                          onClick={() =>
                            setSettingsForm({
                              ...settingsForm,
                              themeAccent: th.key as SiteSettings['themeAccent'],
                            })
                          }
                          className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-1.5 ${
                            settingsForm.themeAccent === th.key
                              ? 'border-[var(--brand-primary)] bg-white shadow-sm'
                              : 'border-[#E5DAC6] opacity-75'
                          }`}
                        >
                          <span className="w-6 h-6 rounded-full border border-[#D4AF37]" style={{ backgroundColor: th.color }} />
                          <span>{th.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Card B: Name & Announcement */}
                <div className="bg-white rounded-3xl border border-[#EDE4D3] p-5 sm:p-6 space-y-4">
                  <h2 className="text-base font-extrabold">{lang === 'uz' ? "2. Sayt nomi va Yuqori e'lon" : '2. Название и Объявление'}</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Sayt nomi</label>
                      <input
                        value={settingsForm.siteName}
                        onChange={(e) => setSettingsForm({ ...settingsForm, siteName: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Qisqa shior (UZ)</label>
                      <input
                        value={settingsForm.taglineUz}
                        onChange={(e) => setSettingsForm({ ...settingsForm, taglineUz: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Слоган (RU)</label>
                      <input
                        value={settingsForm.taglineRu}
                        onChange={(e) => setSettingsForm({ ...settingsForm, taglineRu: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#FDFBF7] border border-[#E5DAC6] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#6D5D4E]">
                        {lang === 'uz' ? "Eng yuqoridagi aksiya yozuvi" : 'Верхняя полоса объявления'}
                      </span>
                      <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsForm.announcementActive}
                          onChange={(e) => setSettingsForm({ ...settingsForm, announcementActive: e.target.checked })}
                        />
                        {lang === 'uz' ? "Ko'rsatilsin" : 'Показывать'}
                      </label>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        value={settingsForm.announcementUz}
                        onChange={(e) => setSettingsForm({ ...settingsForm, announcementUz: e.target.value })}
                        placeholder="O'zbekcha matn..."
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] bg-white text-sm"
                      />
                      <input
                        value={settingsForm.announcementRu}
                        onChange={(e) => setSettingsForm({ ...settingsForm, announcementRu: e.target.value })}
                        placeholder="Русский текст..."
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] bg-white text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Card C: About & Contacts */}
                <div className="bg-white rounded-3xl border border-[#EDE4D3] p-5 sm:p-6 space-y-4">
                  <h2 className="text-base font-extrabold">{lang === 'uz' ? "3. Sayt haqida va Aloqa ma'lumotlari" : '3. О сайте и Контакты'}</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-[#6D5D4E]">Sayt haqida sarlavha (UZ)</label>
                      <input
                        value={settingsForm.aboutTitleUz}
                        onChange={(e) => setSettingsForm({ ...settingsForm, aboutTitleUz: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                      <label className="block text-xs font-bold text-[#6D5D4E]">Sayt haqida matn (UZ)</label>
                      <textarea
                        rows={3}
                        value={settingsForm.aboutTextUz}
                        onChange={(e) => setSettingsForm({ ...settingsForm, aboutTextUz: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-[#6D5D4E]">Заголовок «О нас» (RU)</label>
                      <input
                        value={settingsForm.aboutTitleRu}
                        onChange={(e) => setSettingsForm({ ...settingsForm, aboutTitleRu: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                      <label className="block text-xs font-bold text-[#6D5D4E]">Текст «О нас» (RU)</label>
                      <textarea
                        rows={3}
                        value={settingsForm.aboutTextRu}
                        onChange={(e) => setSettingsForm({ ...settingsForm, aboutTextRu: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Telefon raqam</label>
                      <input
                        value={settingsForm.contactPhone}
                        onChange={(e) => setSettingsForm({ ...settingsForm, contactPhone: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Manzil (UZ)</label>
                      <input
                        value={settingsForm.addressUz}
                        onChange={(e) => setSettingsForm({ ...settingsForm, addressUz: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Ish vaqti (UZ)</label>
                      <input
                        value={settingsForm.workingHoursUz}
                        onChange={(e) => setSettingsForm({ ...settingsForm, workingHoursUz: e.target.value })}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      className="px-7 py-3 rounded-xl text-white font-bold text-sm shadow"
                      style={{ backgroundColor: 'var(--brand-primary)' }}
                    >
                      {t('save')}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* 5. KATEGORIYALAR */}
            {tab === 'categories' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await api.post('/admin/categories', catForm);
                    setCatForm({ nameUz: '', nameRu: '' });
                    await queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
                    refetchSite();
                    showNotice(lang === 'uz' ? "Bo'lim qo'shildi!" : 'Категория добавлена!');
                  }}
                  className="md:col-span-5 bg-white rounded-3xl border border-[#EDE4D3] p-5 space-y-3 h-fit"
                >
                  <h3 className="font-extrabold text-sm">{lang === 'uz' ? "Yangi bo'lim qo'shish" : 'Новая категория'}</h3>
                  <input
                    required
                    placeholder="Bo'lim nomi (O'zbekcha), masalan: Detektiv"
                    value={catForm.nameUz}
                    onChange={(e) => setCatForm({ ...catForm, nameUz: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                  <input
                    placeholder="Название (Русский, ixtiyoriy)"
                    value={catForm.nameRu}
                    onChange={(e) => setCatForm({ ...catForm, nameRu: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl text-white font-bold text-sm flex items-center justify-center gap-1"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <Plus className="w-4 h-4" /> {t('save')}
                  </button>
                </form>

                <div className="md:col-span-7 bg-white rounded-3xl border border-[#EDE4D3] divide-y divide-[#F2EADE]">
                  {categoriesList.map((c) => (
                    <div key={c.id} className="p-4 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-sm">{c.name_uz}</div>
                        <div className="text-xs text-[#8C7355]">{c.name_ru}</div>
                      </div>
                      <button
                        onClick={async () => {
                          await api.delete(`/admin/categories/${c.id}`);
                          await queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
                          refetchSite();
                        }}
                        className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 6. MIJOZLAR */}
            {tab === 'users' && (
              <div className="bg-white rounded-3xl border border-[#EDE4D3] divide-y divide-[#F2EADE]">
                {(usersData?.items || []).map((u) => (
                  <div key={u.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">{u.name}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.role === 'admin' ? 'bg-[#2B0409] text-[#F5E096]' : 'bg-[#F7F3EB] text-[#6D5D4E]'
                          }`}
                        >
                          {u.role === 'admin' ? 'Sotuvchi / Admin' : 'Haridor'}
                        </span>
                      </div>
                      <div className="text-xs text-[#7D6C5B] font-mono mt-0.5">{formatPhoneDisplay(u.phone)}</div>
                    </div>

                    {u.role !== 'admin' && (
                      <button
                        onClick={async () => {
                          await api.patch(`/admin/users/${u.id}`, { isBlocked: !u.is_blocked });
                          await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
                        }}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold ${
                          u.is_blocked ? 'bg-red-100 text-red-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {u.is_blocked ? <Unlock className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                        {u.is_blocked ? (lang === 'uz' ? 'Blokdan chiqarish' : 'Разблокировать') : lang === 'uz' ? 'Bloklash' : 'Заблокировать'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* 7. IZOHLAR */}
            {tab === 'reviews' && (
              <div className="space-y-3">
                {(reviewsData?.items || []).map((r) => (
                  <div key={r.id} className="bg-white rounded-2xl border border-[#EDE4D3] p-4 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold">{r.user_name}</span>
                        <span>•</span>
                        <span className="text-[#6D5D4E]">{r.book_title_uz}</span>
                        <span className="flex items-center gap-0.5 font-bold text-[#F59E0B]">
                          <Star className="w-3.5 h-3.5 fill-current" /> {r.rating}
                        </span>
                      </div>
                      <p className="text-sm text-[#3A3028]">{r.comment}</p>
                    </div>
                    <button
                      onClick={async () => {
                        await api.delete(`/reviews/${r.id}`);
                        await queryClient.invalidateQueries({ queryKey: ['admin-reviews'] });
                      }}
                      className="p-2 rounded-lg bg-red-50 text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Book Add/Edit Modal */}
      {bookModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E5DAC6]">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-[#EDE4D3] flex items-center justify-between z-10">
              <h2 className="text-lg font-extrabold">{editingBookId ? t('edit') : t('addBook')}</h2>
              <button onClick={() => setBookModalOpen(false)} className="p-1.5 rounded-full hover:bg-[#F7F3EB]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBook} className="p-6 space-y-4">
              {bookError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
                  {bookError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Kitob nomi (O'zbekcha) *</label>
                  <input
                    required
                    value={bookForm.titleUz}
                    onChange={(e) => setBookForm({ ...bookForm, titleUz: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Muallif *</label>
                  <input
                    required
                    value={bookForm.author}
                    onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Narxi (so'm) *</label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={bookForm.price}
                    onChange={(e) => setBookForm({ ...bookForm, price: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Chegirma narx (ixtiyoriy)</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Masalan: 49000"
                    value={bookForm.discountPrice}
                    onChange={(e) => setBookForm({ ...bookForm, discountPrice: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Bo'limi</label>
                  <select
                    value={bookForm.categoryId}
                    onChange={(e) => setBookForm({ ...bookForm, categoryId: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm bg-white"
                  >
                    {categoriesList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'uz' ? c.name_uz : c.name_ru}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Omborda nechta bor?</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={bookForm.stock}
                    onChange={(e) => setBookForm({ ...bookForm, stock: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center gap-4 p-3 rounded-2xl bg-[#FDFBF7] border border-[#E5DAC6]">
                {bookForm.coverUrl && (
                  <img src={mediaUrl(bookForm.coverUrl, '')} alt="" className="w-12 h-16 object-cover rounded-lg border" />
                )}
                <div className="flex-1 space-y-1">
                  <label className="block text-xs font-bold text-[#6D5D4E]">Kitob rasmi (muqova)</label>
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#DFD2BC] text-xs font-bold hover:bg-[#F7F3EB]">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingBookCover ? '...' : lang === 'uz' ? 'Rasm tanlash' : 'Выбрать фото'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setUploadingBookCover(true);
                        try {
                          const url = await uploadImage(f);
                          setBookForm((bf) => ({ ...bf, coverUrl: url }));
                        } finally {
                          setUploadingBookCover(false);
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Kitob haqida qisqacha (ixtiyoriy)</label>
                <textarea
                  rows={3}
                  value={bookForm.descriptionUz}
                  onChange={(e) => setBookForm({ ...bookForm, descriptionUz: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#EDE4D3]">
                <button
                  type="button"
                  onClick={() => setBookModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#F7F3EB] text-sm font-bold"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl text-white text-sm font-bold"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                >
                  {t('save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
