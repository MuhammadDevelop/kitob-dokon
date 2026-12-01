import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Star, Plus, Minus, Store } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatSum, getDiscountPct } from '../lib/api';
import type { Book } from '../types';

export function BookCard({ book }: { book: Book }) {
  const { lang, t, wishlistIds, toggleWishlist, cart, addToCart, updateCartQty } = useApp();
  const isSaved = wishlistIds.has(book.id);
  const cartItem = cart.find((c) => c.book_id === book.id);
  const finalPrice = book.discount_price ?? book.price;
  const discountPct = getDiscountPct(book.price, book.discount_price);
  const monthlyInstallment = Math.ceil(finalPrice / 12);
  const title = lang === 'uz' ? book.title_uz : book.title_ru;

  return (
    <div className="group bg-white rounded-2xl border border-[#EDE4D3] hover:border-[#D4AF37]/70 hover:shadow-xl transition-all duration-300 flex flex-col overflow-hidden">
      {/* Cover Container */}
      <div className="relative aspect-[3/4] bg-[#F7F2E9] overflow-hidden">
        <Link to={`/book/${book.id}`} className="block w-full h-full">
          <img
            src={book.cover_url || '/uploads/covers/otkan-kunlar.svg'}
            alt={title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        </Link>

        {/* Discount & Featured Badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5">
          {discountPct > 0 && (
            <span className="px-2 py-0.5 rounded-lg bg-[var(--brand-primary)] text-[#FBF5B7] text-[11px] font-extrabold shadow">
              -{discountPct}%
            </span>
          )}
          {book.is_featured === 1 && (
            <span className="px-2 py-0.5 rounded-lg gold-shimmer text-[#2B0409] text-[10px] font-extrabold uppercase tracking-wider shadow">
              TOP
            </span>
          )}
        </div>

        {/* Wishlist Heart */}
        <button
          onClick={() => void toggleWishlist(book)}
          aria-label="Wishlist"
          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center shadow-sm backdrop-blur-sm transition ${
            isSaved
              ? 'bg-[var(--brand-primary)] text-white'
              : 'bg-white/85 text-[#5C4D42] hover:bg-white hover:text-[var(--brand-primary)]'
          }`}
        >
          <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
        </button>

        {book.stock === 0 && (
          <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
            <span className="px-3 py-1 rounded-full bg-white/95 text-[#1E1B18] text-xs font-bold">
              {t('outOfStock')}
            </span>
          </div>
        )}
      </div>

      {/* Info Body */}
      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-1.5 sm:gap-2 min-w-0">
        <div>
          {/* Rating + Seller */}
          <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] text-[#7D6C5B] mb-1">
            <span className="flex items-center gap-0.5 sm:gap-1 font-semibold text-[#1E1B18]">
              <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
              {book.rating_avg ? book.rating_avg.toFixed(1) : '5.0'}
              <span className="text-[#9A8B7A] font-normal">({book.review_count})</span>
            </span>
            {book.seller_store_name && (
              <span className="hidden sm:flex items-center gap-1 truncate max-w-[110px]" title={book.seller_store_name}>
                <Store className="w-3 h-3 shrink-0 text-[var(--brand-primary)]" />
                <span className="truncate">{book.seller_store_name}</span>
              </span>
            )}
          </div>

          {/* Title & Author */}
          <Link to={`/book/${book.id}`} className="block">
            <h3 className="font-bold text-xs sm:text-sm text-[#1E1B18] leading-snug line-clamp-2 group-hover:text-[var(--brand-primary)] transition">
              {title}
            </h3>
          </Link>
          <p className="text-[11px] sm:text-xs text-[#7D6C5B] mt-0.5 truncate">{book.author}</p>
        </div>

        {/* Uzum-style Installment + Price + Add to Cart */}
        <div className="pt-1 space-y-1.5 sm:space-y-2">
          <div className="inline-block px-1.5 sm:px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#92400E] text-[10px] sm:text-[11px] font-bold truncate max-w-full">
            {formatSum(monthlyInstallment, lang)} / {t('monthlyHint')}
          </div>

          <div className="flex items-end justify-between gap-1.5">
            <div className="min-w-0">
              {discountPct > 0 && (
                <div className="text-[10px] sm:text-[11px] text-[#9A8B7A] line-through leading-none truncate">
                  {formatSum(book.price, lang)}
                </div>
              )}
              <div className="text-xs sm:text-base font-extrabold text-[#1E1B18] leading-tight truncate">
                {formatSum(finalPrice, lang)}
              </div>
            </div>

            {book.stock > 0 && (
              cartItem ? (
                <div className="flex items-center gap-0.5 sm:gap-1 bg-[#F7F3EB] border border-[#DFD2BC] rounded-xl p-0.5 shrink-0">
                  <button
                    onClick={() => void updateCartQty(book.id, cartItem.quantity - 1)}
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-white hover:bg-[#EFE6D5] flex items-center justify-center text-[#1E1B18] shadow-xs"
                  >
                    <Minus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <span className="w-5 sm:w-6 text-center text-[11px] sm:text-xs font-bold">{cartItem.quantity}</span>
                  <button
                    onClick={() => void updateCartQty(book.id, cartItem.quantity + 1)}
                    disabled={cartItem.quantity >= book.stock}
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-white hover:bg-[#EFE6D5] disabled:opacity-40 flex items-center justify-center text-[#1E1B18] shadow-xs"
                  >
                    <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => void addToCart(book, 1)}
                  aria-label={t('addToCart')}
                  className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl text-white text-xs font-bold flex items-center gap-1.5 shadow-sm hover:opacity-95 active:scale-95 transition shrink-0"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t('addToCart')}</span>
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
