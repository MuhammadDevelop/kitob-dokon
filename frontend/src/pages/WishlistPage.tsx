import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Navbar } from '../components/Navbar';
import { BookCard } from '../components/BookCard';
import { Footer } from '../components/Footer';
import type { Book } from '../types';

export default function WishlistPage() {
  const { user, wishlistIds, t } = useApp();

  const { data: serverWish } = useQuery<{ items: Book[] }>({
    queryKey: ['wishlist'],
    queryFn: async () => (await api.get('/wishlist')).data,
    enabled: Boolean(user),
  });

  const { data: allBooks } = useQuery<{ items: Book[] }>({
    queryKey: ['books-all-for-wish'],
    queryFn: async () => (await api.get('/books', { params: { limit: '48' } })).data,
    enabled: !user && wishlistIds.size > 0,
  });

  const items: Book[] = user
    ? serverWish?.items || []
    : (allBooks?.items || []).filter((b) => wishlistIds.has(b.id));

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-6 space-y-6">
        <h1 className="text-2xl font-extrabold flex items-center gap-2.5">
          <Heart className="w-6 h-6 text-[var(--brand-primary)] fill-current" />
          {t('wishlist')} ({items.length})
        </h1>

        {items.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#EDE4D3] p-12 text-center space-y-4">
            <Heart className="w-12 h-12 mx-auto text-[#C7B49B]" />
            <h2 className="text-lg font-bold">{t('emptyWishlist')}</h2>
            <p className="text-sm text-[#7D6C5B] max-w-md mx-auto">{t('emptyWishlistSub')}</p>
            <Link
              to="/"
              className="inline-block px-6 py-2.5 rounded-xl text-white font-bold text-sm"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {t('browseBooks')}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {items.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
