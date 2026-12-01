import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { api, formatSum } from '../lib/api';
import { useApp } from '../context/AppContext';
import { getStatusLabel } from '../i18n/translations';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import type { Order } from '../types';

const STATUS_BADGES: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-blue-100 text-blue-800',
  shipped: 'bg-indigo-100 text-indigo-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-red-100 text-red-700',
};

export default function OrdersPage() {
  const { user, setAuthOpen, lang, t } = useApp();

  const { data, isLoading } = useQuery<{ orders: Order[] }>({
    queryKey: ['my-orders'],
    queryFn: async () => (await api.get('/orders/my')).data,
    enabled: Boolean(user),
  });

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-4 py-6 space-y-6">
        <h1 className="text-2xl font-extrabold flex items-center gap-2.5">
          <Package className="w-6 h-6 text-[var(--brand-primary)]" />
          {t('orders')}
        </h1>

        {!user ? (
          <div className="bg-white rounded-3xl border border-[#EDE4D3] p-10 text-center space-y-4">
            <p className="font-bold">{lang === 'uz' ? 'Buyurtmalarni ko‘rish uchun kiring' : 'Войдите, чтобы увидеть заказы'}</p>
            <button
              onClick={() => setAuthOpen(true)}
              className="px-6 py-2.5 rounded-xl text-white font-bold text-sm"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {t('login')}
            </button>
          </div>
        ) : isLoading ? (
          <div className="h-48 bg-white rounded-3xl border border-[#EDE4D3] animate-pulse" />
        ) : (data?.orders?.length || 0) === 0 ? (
          <div className="bg-white rounded-3xl border border-[#EDE4D3] p-12 text-center space-y-4">
            <Package className="w-12 h-12 mx-auto text-[#C7B49B]" />
            <p className="font-bold">{lang === 'uz' ? 'Hali buyurtmalar yo‘q' : 'Заказов пока нет'}</p>
            <Link
              to="/"
              className="inline-block px-5 py-2.5 rounded-xl text-white font-bold text-sm"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {t('browseBooks')}
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {data!.orders.map((order) => (
              <div key={order.id} className="bg-white rounded-2xl border border-[#EDE4D3] p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2EADE] pb-3">
                  <div>
                    <div className="font-mono font-extrabold text-sm text-[var(--brand-primary)]">
                      {order.order_number}
                    </div>
                    <div className="text-xs text-[#7D6C5B]">{new Date(order.created_at).toLocaleString()}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${STATUS_BADGES[order.status] || ''}`}>
                      {getStatusLabel(order.status, lang)}
                    </span>
                    <span className="font-extrabold text-base">{formatSum(order.total_amount, lang)}</span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 text-sm">
                      <img
                        src={item.cover_snapshot || '/uploads/covers/otkan-kunlar.svg'}
                        alt={item.title_snapshot}
                        className="w-11 h-14 object-cover rounded-lg border border-[#E5DAC6]"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-bold truncate">{item.title_snapshot}</div>
                        <div className="text-xs text-[#7D6C5B]">
                          {item.seller_store_name || t('seller')} • {item.quantity} × {formatSum(item.price_snapshot, lang)}
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${STATUS_BADGES[item.item_status] || ''}`}>
                        {getStatusLabel(item.item_status, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
