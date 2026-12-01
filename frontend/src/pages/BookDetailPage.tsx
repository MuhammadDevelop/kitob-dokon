import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Star,
  Heart,
  ShoppingBag,
  Zap,
  Store,
  CheckCircle2,
  Trash2,
  ArrowLeft,
  Plus,
  Minus,
} from 'lucide-react';
import { api, formatSum, getDiscountPct } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Navbar } from '../components/Navbar';
import { BookCard } from '../components/BookCard';
import { Footer } from '../components/Footer';
import type { Book, Review } from '../types';

export default function BookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { lang, t, user, setAuthOpen, wishlistIds, toggleWishlist, addToCart, setCartOpen } = useApp();

  const [qty, setQty] = useState(1);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const { data, isLoading } = useQuery<{ book: Book; reviews: Review[]; related: Book[] }>({
    queryKey: ['book', id],
    queryFn: async () => (await api.get(`/books/${id}`)).data,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex-1 max-w-6xl w-full mx-auto px-4 py-10">
          <div className="h-96 rounded-3xl bg-white animate-pulse border border-[#EDE4D3]" />
        </div>
      </div>
    );
  }

  if (!data?.book) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col items-center justify-center py-20 space-y-4">
          <p className="text-lg font-bold">{lang === 'uz' ? 'Kitob topilmadi' : 'Книга не найдена'}</p>
          <Link to="/" className="px-5 py-2.5 rounded-xl bg-[var(--brand-primary)] text-white font-bold text-sm">
            {t('browseBooks')}
          </Link>
        </div>
      </div>
    );
  }

  const { book, reviews, related } = data;
  const title = lang === 'uz' ? book.title_uz : book.title_ru;
  const desc = lang === 'uz' ? book.description_uz : book.description_ru;
  const finalPrice = book.discount_price ?? book.price;
  const discountPct = getDiscountPct(book.price, book.discount_price);
  const isSaved = wishlistIds.has(book.id);

  const handleBuyNow = async () => {
    if (!user) {
      await addToCart(book, qty);
      setAuthOpen(true);
      return;
    }
    navigate(`/checkout?directBookId=${book.id}&qty=${qty}`);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthOpen(true);
      return;
    }
    if (comment.trim().length < 3) return;
    setSubmittingReview(true);
    try {
      await api.post(`/books/${book.id}/reviews`, { rating, comment: comment.trim() });
      setComment('');
      await queryClient.invalidateQueries({ queryKey: ['book', id] });
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (reviewId: number) => {
    await api.delete(`/reviews/${reviewId}`);
    await queryClient.invalidateQueries({ queryKey: ['book', id] });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-6 space-y-10">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6D5D4E] hover:text-[var(--brand-primary)]"
        >
          <ArrowLeft className="w-4 h-4" /> {lang === 'uz' ? 'Orqaga' : 'Назад'}
        </button>

        {/* Main Book Showcase */}
        <section className="bg-white rounded-3xl border border-[#EDE4D3] p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 shadow-sm">
          {/* Cover */}
          <div className="lg:col-span-4 flex justify-center">
            <div className="relative w-full max-w-xs aspect-[3/4] rounded-2xl overflow-hidden border border-[#E5DAC6] shadow-xl bg-[#F7F2E9]">
              <img
                src={book.cover_url || '/uploads/covers/otkan-kunlar.svg'}
                alt={title}
                className="w-full h-full object-cover"
              />
              {discountPct > 0 && (
                <span className="absolute top-3 left-3 px-3 py-1 rounded-xl bg-[var(--brand-primary)] text-[#FBF5B7] font-extrabold text-sm shadow">
                  -{discountPct}%
                </span>
              )}
            </div>
          </div>

          {/* Info & Purchase Box */}
          <div className="lg:col-span-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                {book.category_slug && (
                  <Link
                    to={`/?category=${book.category_slug}`}
                    className="px-3 py-1 rounded-full bg-[#F7F3EB] text-[var(--brand-primary)]"
                  >
                    {lang === 'uz' ? book.category_name_uz : book.category_name_ru}
                  </Link>
                )}
                <span className="flex items-center gap-1 text-[#1E1B18]">
                  <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
                  {book.rating_avg.toFixed(1)} ({reviews.length} {t('reviews').toLowerCase()})
                </span>
                <span className="text-[#7D6C5B]">• {book.sales_count} {lang === 'uz' ? 'ta sotilgan' : 'продано'}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E1B18]">{title}</h1>
              <p className="text-base text-[#5C4D42] font-medium">
                {t('author')}: <span className="font-bold text-[#1E1B18]">{book.author}</span>
              </p>

              {/* Seller Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FDFBF7] border border-[#E5DAC6] text-xs font-semibold">
                <Store className="w-4 h-4 text-[var(--brand-primary)]" />
                <span>{t('seller')}:</span>
                <span className="font-bold text-[#1E1B18]">{book.seller_store_name || book.seller_name}</span>
              </div>
            </div>

            {/* Price & Actions */}
            <div className="p-5 rounded-2xl bg-[#FDFBF7] border border-[#E5DAC6] space-y-4">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-extrabold text-[#1E1B18]">{formatSum(finalPrice, lang)}</span>
                {discountPct > 0 && (
                  <span className="text-base text-[#9A8B7A] line-through">{formatSum(book.price, lang)}</span>
                )}
                <span className="px-2.5 py-1 rounded-lg bg-[#FEF3C7] text-[#92400E] text-xs font-bold">
                  {formatSum(Math.ceil(finalPrice / 12), lang)} / {t('monthlyHint')}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs font-bold">
                {book.stock > 0 ? (
                  <span className="flex items-center gap-1.5 text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    {t('inStock')}: {book.stock} {t('pcs')}
                  </span>
                ) : (
                  <span className="text-red-600">{t('outOfStock')}</span>
                )}
              </div>

              {book.stock > 0 && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <div className="flex items-center gap-1 bg-white border border-[#DFD2BC] rounded-xl p-1">
                    <button
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="w-9 h-9 rounded-lg hover:bg-[#F7F3EB] flex items-center justify-center"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-8 text-center font-bold">{qty}</span>
                    <button
                      onClick={() => setQty((q) => Math.min(book.stock, q + 1))}
                      className="w-9 h-9 rounded-lg hover:bg-[#F7F3EB] flex items-center justify-center"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    onClick={async () => {
                      await addToCart(book, qty);
                      setCartOpen(true);
                    }}
                    className="flex-1 min-w-[160px] h-11 px-5 rounded-xl text-white font-bold text-sm flex items-center justify-center gap-2 shadow hover:opacity-95 transition"
                    style={{ backgroundColor: 'var(--brand-primary)' }}
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {t('addToCart')}
                  </button>

                  <button
                    onClick={() => void handleBuyNow()}
                    className="flex-1 min-w-[160px] h-11 px-5 rounded-xl gold-shimmer text-[#2B0409] font-extrabold text-sm flex items-center justify-center gap-2 shadow hover:opacity-95 transition"
                  >
                    <Zap className="w-4 h-4" />
                    {t('buyNow')}
                  </button>

                  <button
                    onClick={() => void toggleWishlist(book)}
                    className={`h-11 w-11 rounded-xl border flex items-center justify-center transition ${
                      isSaved
                        ? 'bg-[var(--brand-primary)] text-white border-transparent'
                        : 'bg-white border-[#DFD2BC] text-[#5C4D42] hover:border-[var(--brand-primary)]'
                    }`}
                  >
                    <Heart className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} />
                  </button>
                </div>
              )}
            </div>

            {/* Specs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F7F3EB]">
                <div className="text-[#7D6C5B]">{t('publisher')}</div>
                <div className="font-bold mt-0.5 truncate">{book.publisher || '-'}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F3EB]">
                <div className="text-[#7D6C5B]">{t('pages')}</div>
                <div className="font-bold mt-0.5">{book.pages}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F3EB]">
                <div className="text-[#7D6C5B]">{t('year')}</div>
                <div className="font-bold mt-0.5">{book.publish_year}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F3EB]">
                <div className="text-[#7D6C5B]">{t('isbn')}</div>
                <div className="font-bold mt-0.5 truncate">{book.isbn || '-'}</div>
              </div>
            </div>
          </div>
        </section>

        {/* Description & Reviews */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white rounded-3xl border border-[#EDE4D3] p-6 space-y-3 h-fit">
            <h2 className="text-lg font-extrabold">{t('description')}</h2>
            <p className="text-sm text-[#4E4035] leading-relaxed whitespace-pre-line">{desc || '-'}</p>
          </div>

          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#EDE4D3] p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">
                {t('reviews')} ({reviews.length})
              </h2>
              <div className="flex items-center gap-1.5 font-extrabold text-lg">
                <Star className="w-5 h-5 fill-[#F59E0B] text-[#F59E0B]" />
                {book.rating_avg.toFixed(1)}
              </div>
            </div>

            {/* Write review form */}
            <form onSubmit={handleSubmitReview} className="p-4 rounded-2xl bg-[#FDFBF7] border border-[#E5DAC6] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">{t('writeReview')}</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button key={s} type="button" onClick={() => setRating(s)} className="p-0.5">
                      <Star
                        className={`w-5 h-5 ${s <= rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-[#D6C7B2]'}`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  user
                    ? lang === 'uz'
                      ? 'Kitob haqidagi taassurotlaringizni yozing...'
                      : 'Поделитесь впечатлениями о книге...'
                    : t('loginToReview')
                }
                className="w-full p-3 rounded-xl bg-white border border-[#DFD2BC] text-sm focus:outline-none focus:border-[var(--brand-primary)]"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="px-5 py-2.5 rounded-xl text-white text-xs font-bold shadow hover:opacity-95 disabled:opacity-50"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                {user ? t('submitReview') : t('login')}
              </button>
            </form>

            {/* Review List */}
            {reviews.length === 0 ? (
              <p className="text-sm text-[#7D6C5B] py-4 text-center">{t('noReviews')}</p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-4 rounded-2xl border border-[#EDE4D3] space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-[var(--brand-primary)] text-white text-xs font-bold flex items-center justify-center">
                          {rev.user_name.slice(0, 1).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-sm font-bold">{rev.user_name}</div>
                          <div className="flex items-center gap-0.5">
                            {Array.from({ length: rev.rating }).map((_, idx) => (
                              <Star key={idx} className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]" />
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-[#8C7355]">
                          {new Date(rev.created_at).toLocaleDateString()}
                        </span>
                        {(user?.id === rev.user_id || user?.role === 'admin') && (
                          <button
                            onClick={() => void handleDeleteReview(rev.id)}
                            className="p-1 text-[#9A8B7A] hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-[#3A3028] leading-relaxed">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Related */}
        {related.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-extrabold">{t('relatedBooks')}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
              {related.map((b) => (
                <BookCard key={b.id} book={b} />
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
