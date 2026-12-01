import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Sparkles, BookOpen, ShieldCheck, Truck, Award } from 'lucide-react';
import { api, mediaUrl } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Navbar } from '../components/Navbar';
import { HeroCarousel } from '../components/HeroCarousel';
import { BookCard } from '../components/BookCard';
import { Footer } from '../components/Footer';
import type { Book } from '../types';

export default function HomePage() {
  const { lang, t, siteData } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [sort, setSort] = useState(searchParams.get('sort') || 'popular');
  const [bookLang, setBookLang] = useState('');

  useEffect(() => {
    const paramCat = searchParams.get('category');
    const paramSort = searchParams.get('sort');
    const paramQ = searchParams.get('q');
    if (paramCat !== null) setCategory(paramCat);
    if (paramSort !== null) setSort(paramSort);
    if (paramQ !== null) setQ(paramQ);
  }, [searchParams]);

  const { data: booksData, isLoading } = useQuery<{ items: Book[]; total: number }>({
    queryKey: ['books', q, category, sort, bookLang],
    queryFn: async () => {
      const params: Record<string, string> = { sort, limit: '24' };
      if (q.trim()) params.q = q.trim();
      if (category !== 'all') params.category = category;
      if (bookLang) params.lang = bookLang;
      return (await api.get('/books', { params })).data;
    },
    staleTime: 20_000,
  });

  const categories = siteData?.categories || [];
  const banners = siteData?.banners || [];
  const settings = siteData?.settings;

  const sortOptions = [
    { key: 'popular', label: t('sortPopular') },
    { key: 'discount', label: t('sortDiscount') },
    { key: 'newest', label: t('sortNewest') },
    { key: 'rating', label: t('sortRating') },
    { key: 'price_asc', label: t('sortPriceAsc') },
    { key: 'price_desc', label: t('sortPriceDesc') },
  ];

  const handleCategoryChange = (slug: string) => {
    setCategory(slug);
    const next = new URLSearchParams(searchParams);
    if (slug === 'all') next.delete('category');
    else next.set('category', slug);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar searchQuery={q} onSearch={setQ} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-5 space-y-7">
        {/* Hero Banner Carousel */}
        {!q && <HeroCarousel banners={banners} />}

        {/* Category Pills */}
        <section className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            onClick={() => handleCategoryChange('all')}
            className={`shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-bold border transition ${
              category === 'all'
                ? 'text-white border-transparent shadow-sm'
                : 'bg-white border-[#E5DAC6] text-[#4E4035] hover:border-[var(--brand-primary)]'
            }`}
            style={category === 'all' ? { backgroundColor: 'var(--brand-primary)' } : undefined}
          >
            {t('allCategories')}
          </button>
          {categories.map((cat) => {
            const active = category === cat.slug;
            return (
              <button
                key={cat.id}
                onClick={() => handleCategoryChange(cat.slug)}
                className={`shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-bold border transition flex items-center gap-1.5 ${
                  active
                    ? 'text-white border-transparent shadow-sm'
                    : 'bg-white border-[#E5DAC6] text-[#4E4035] hover:border-[var(--brand-primary)]'
                }`}
                style={active ? { backgroundColor: 'var(--brand-primary)' } : undefined}
              >
                <span>{lang === 'uz' ? cat.name_uz : cat.name_ru}</span>
                {typeof cat.book_count === 'number' && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${active ? 'bg-white/20' : 'bg-[#F7F3EB]'}`}>
                    {cat.book_count}
                  </span>
                )}
              </button>
            );
          })}
        </section>

        {/* Sort & Language Filter Bar */}
        <section className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-[#EDE4D3]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {sortOptions.map((opt) => (
              <button
                key={opt.key}
                onClick={() => setSort(opt.key)}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  sort === opt.key
                    ? 'bg-[#FDF4F4] text-[var(--brand-primary)] border border-[var(--brand-primary)]/30'
                    : 'text-[#6D5D4E] hover:bg-[#F7F3EB]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#7D6C5B] font-semibold">{t('bookLang')}:</span>
            <select
              value={bookLang}
              onChange={(e) => setBookLang(e.target.value)}
              className="bg-[#F7F3EB] border border-[#E5DAC6] rounded-lg px-2.5 py-1.5 font-semibold text-[#1E1B18] focus:outline-none"
            >
              <option value="">{lang === 'uz' ? 'Barchasi' : 'Все'}</option>
              <option value="uz">O'zbekcha</option>
              <option value="ru">Русский</option>
              <option value="en">English</option>
            </select>
          </div>
        </section>

        {/* Books Grid */}
        <section>
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div key={idx} className="bg-white rounded-2xl border border-[#EDE4D3] overflow-hidden animate-pulse">
                  <div className="aspect-[3/4] bg-[#F3ECE0]" />
                  <div className="p-3.5 space-y-2">
                    <div className="h-3 bg-[#F3ECE0] rounded w-1/2" />
                    <div className="h-4 bg-[#F3ECE0] rounded w-4/5" />
                    <div className="h-5 bg-[#F3ECE0] rounded w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : (booksData?.items?.length || 0) === 0 ? (
            <div className="bg-white rounded-3xl border border-[#EDE4D3] p-12 text-center space-y-3">
              <BookOpen className="w-12 h-12 mx-auto text-[#B59B7B]" />
              <h3 className="font-bold text-lg">
                {lang === 'uz' ? 'Mos kitoblar topilmadi' : 'Подходящие книги не найдены'}
              </h3>
              <p className="text-sm text-[#7D6C5B]">
                {lang === 'uz'
                  ? "Qidiruv so'zini yoki filtrlarni o'zgartirib ko'ring."
                  : 'Попробуйте изменить поисковый запрос или фильтры.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
              {booksData!.items.map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
            </div>
          )}
        </section>

        {/* Advantages + Dynamic About Section */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
          <div className="bg-white rounded-2xl p-5 border border-[#EDE4D3] flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#FDF4F4] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm">{lang === 'uz' ? 'Tezkor yetkazib berish' : 'Быстрая доставка'}</h4>
              <p className="text-xs text-[#6D5D4E] mt-1">
                {lang === 'uz'
                  ? "Toshkent bo'ylab 24 soatda, viloyatlarga 2-3 kunda yetkazamiz."
                  : 'По Ташкенту за 24 часа, по регионам Узбекистана за 2-3 дня.'}
              </p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-[#EDE4D3] flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#FEF9E7] text-[#B38728] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm">{lang === 'uz' ? 'Asl va sifatli nashrlar' : 'Оригинальные издания'}</h4>
              <p className="text-xs text-[#6D5D4E] mt-1">
                {lang === 'uz'
                  ? 'Barcha kitoblar rasmiy nashriyotlar va ishonchli sotuvchilardan.'
                  : 'Все книги напрямую от официальных издательств и проверенных продавцов.'}
              </p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-[#EDE4D3] flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm">{lang === 'uz' ? 'Xavfsiz Telegram himoya' : 'Надёжная защита через Telegram'}</h4>
              <p className="text-xs text-[#6D5D4E] mt-1">
                {lang === 'uz'
                  ? 'Har bir buyurtma va kirish Telegram-kod orqali himoyalangan.'
                  : 'Каждый вход и заказ защищены подтверждением через Telegram-бот.'}
              </p>
            </div>
          </div>
        </section>

        {settings?.aboutTextUz && (
          <section className="rounded-3xl bg-white border border-[#EDE4D3] p-6 sm:p-8 flex flex-col md:flex-row items-center gap-6">
            <img
              src={mediaUrl(settings.logoUrl, '/ladonis-logo.jpg')}
              alt={settings.siteName}
              className="w-40 h-24 object-cover rounded-2xl border-2 border-[#D4AF37] shadow-md shrink-0"
            />
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                <Sparkles className="w-3.5 h-3.5" /> {t('aboutUs')}
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold">
                {lang === 'uz' ? settings.aboutTitleUz : settings.aboutTitleRu}
              </h2>
              <p className="text-sm text-[#5C4D42] leading-relaxed">
                {lang === 'uz' ? settings.aboutTextUz : settings.aboutTextRu}
              </p>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
