import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Truck, Store, CreditCard, Banknote, Smartphone, Loader2 } from 'lucide-react';
import { api, formatPhoneDisplay, formatSum } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import type { Book } from '../types';

export default function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const directBookId = searchParams.get('directBookId');
  const directQty = Math.max(1, Number(searchParams.get('qty') || 1));

  const queryClient = useQueryClient();
  const { user, setAuthOpen, cart, lang, t, clearLocalCart, refreshUserCart } = useApp();

  const [deliveryType, setDeliveryType] = useState<'delivery' | 'pickup'>('delivery');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [recipientName, setRecipientName] = useState(user?.name || '');
  const [contactPhone, setContactPhone] = useState(user ? formatPhoneDisplay(user.phone) : '+998');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'online'>('cash');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdOrderNumber, setCreatedOrderNumber] = useState('');

  const { data: directBookData } = useQuery<{ book: Book }>({
    queryKey: ['book', directBookId],
    queryFn: async () => (await api.get(`/books/${directBookId}`)).data,
    enabled: Boolean(directBookId),
  });

  const checkoutItems = directBookId && directBookData?.book
    ? [
        {
          book_id: directBookData.book.id,
          quantity: directQty,
          title_uz: directBookData.book.title_uz,
          title_ru: directBookData.book.title_ru,
          price: directBookData.book.price,
          discount_price: directBookData.book.discount_price,
          cover_url: directBookData.book.cover_url,
        },
      ]
    : cart;

  const totalAmount = checkoutItems.reduce((s, i) => s + (i.discount_price ?? i.price) * i.quantity, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        deliveryType,
        deliveryAddress,
        contactPhone,
        recipientName,
        paymentMethod,
        notes,
      };
      if (directBookId) {
        payload.directItem = { bookId: Number(directBookId), quantity: directQty };
      }
      const { data } = await api.post('/orders', payload);
      setCreatedOrderNumber(data.order.order_number);
      if (!directBookId) {
        clearLocalCart();
        await refreshUserCart();
      }
      await queryClient.invalidateQueries({ queryKey: ['my-orders'] });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg || (lang === 'uz' ? 'Buyurtma berishda xatolik' : 'Ошибка при оформлении заказа'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-4 py-8">
        {createdOrderNumber ? (
          <div className="bg-white rounded-3xl border border-[#EDE4D3] p-8 sm:p-12 text-center space-y-5 shadow-sm">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">{t('orderSuccess')}</h1>
            <p className="text-sm text-[#5C4D42]">
              {t('orderNumber')}:{' '}
              <span className="font-mono font-extrabold text-[var(--brand-primary)] text-base">
                {createdOrderNumber}
              </span>
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/orders"
                className="px-6 py-3 rounded-xl text-white font-bold text-sm"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                {t('orders')}
              </Link>
              <Link
                to="/"
                className="px-6 py-3 rounded-xl bg-[#F7F3EB] text-[#1E1B18] font-bold text-sm border border-[#DFD2BC]"
              >
                {t('browseBooks')}
              </Link>
            </div>
          </div>
        ) : !user ? (
          <div className="bg-white rounded-3xl border border-[#EDE4D3] p-10 text-center space-y-4">
            <h1 className="text-xl font-extrabold">
              {lang === 'uz' ? 'Buyurtma berish uchun tizimga kiring' : 'Войдите для оформления заказа'}
            </h1>
            <button
              onClick={() => setAuthOpen(true)}
              className="px-6 py-3 rounded-xl text-white font-bold text-sm"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {t('login')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-3xl border border-[#EDE4D3] p-6 space-y-5">
              <h1 className="text-xl font-extrabold">{t('checkout')}</h1>
              {error && <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm font-medium">{error}</div>}

              {/* Delivery Type */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase text-[#6D5D4E]">{t('deliveryType')}</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDeliveryType('delivery')}
                    className={`p-3.5 rounded-2xl border text-left flex items-center gap-2.5 text-sm font-bold transition ${
                      deliveryType === 'delivery'
                        ? 'border-[var(--brand-primary)] bg-[#FDF4F4] text-[var(--brand-primary)]'
                        : 'border-[#E5DAC6]'
                    }`}
                  >
                    <Truck className="w-5 h-5 shrink-0" /> {t('deliveryCourier')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryType('pickup')}
                    className={`p-3.5 rounded-2xl border text-left flex items-center gap-2.5 text-sm font-bold transition ${
                      deliveryType === 'pickup'
                        ? 'border-[var(--brand-primary)] bg-[#FDF4F4] text-[var(--brand-primary)]'
                        : 'border-[#E5DAC6]'
                    }`}
                  >
                    <Store className="w-5 h-5 shrink-0" /> {t('deliveryPickup')}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">{t('recipientName')}</label>
                  <input
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD2BC] text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">{t('phone')}</label>
                  <input
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD2BC] text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                  />
                </div>
              </div>

              {deliveryType === 'delivery' && (
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">{t('address')}</label>
                  <input
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder={t('addressPlaceholder')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD2BC] text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                  />
                </div>
              )}

              {/* Payment Method */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase text-[#6D5D4E]">{t('paymentMethod')}</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { key: 'cash', label: t('payCash'), icon: Banknote },
                    { key: 'card', label: t('payCard'), icon: CreditCard },
                    { key: 'online', label: t('payOnline'), icon: Smartphone },
                  ].map((pm) => {
                    const Icon = pm.icon;
                    return (
                      <button
                        key={pm.key}
                        type="button"
                        onClick={() => setPaymentMethod(pm.key as 'cash' | 'card' | 'online')}
                        className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 transition ${
                          paymentMethod === pm.key
                            ? 'border-[var(--brand-primary)] bg-[#FDF4F4] text-[var(--brand-primary)]'
                            : 'border-[#E5DAC6] text-[#4E4035]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" /> {pm.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#6D5D4E] mb-1">{t('notes')}</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD2BC] text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                />
              </div>
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-5 bg-white rounded-3xl border border-[#EDE4D3] p-6 space-y-4 h-fit">
              <h2 className="text-lg font-extrabold">{t('cart')}</h2>
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {checkoutItems.map((item) => (
                  <div key={item.book_id} className="flex items-center gap-3 text-sm">
                    <img
                      src={item.cover_url || '/uploads/covers/otkan-kunlar.svg'}
                      alt=""
                      className="w-12 h-16 object-cover rounded-lg border border-[#E5DAC6]"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold truncate">{lang === 'uz' ? item.title_uz : item.title_ru}</p>
                      <p className="text-xs text-[#7D6C5B]">
                        {item.quantity} × {formatSum(item.discount_price ?? item.price, lang)}
                      </p>
                    </div>
                    <span className="font-extrabold">
                      {formatSum((item.discount_price ?? item.price) * item.quantity, lang)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-[#EDE4D3] pt-4 flex items-center justify-between text-lg font-extrabold">
                <span>{t('total')}:</span>
                <span className="text-[var(--brand-primary)]">{formatSum(totalAmount, lang)}</span>
              </div>

              <button
                type="submit"
                disabled={submitting || checkoutItems.length === 0}
                className="w-full py-3.5 rounded-xl text-white font-bold flex items-center justify-center gap-2 shadow-lg hover:opacity-95 disabled:opacity-50"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {t('placeOrder')}
              </button>
            </div>
          </form>
        )}
      </main>
      <Footer />
    </div>
  );
}
