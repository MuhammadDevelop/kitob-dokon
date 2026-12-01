import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Pencil,
  Trash2,
  BookOpen,
  Package,
  DollarSign,
  Boxes,
  Upload,
  X,
  Store,
  Palette,
} from 'lucide-react';
import { api, formatSum, uploadImage } from '../lib/api';
import { useApp } from '../context/AppContext';
import { getStatusLabel } from '../i18n/translations';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import type { Book, OrderStatus } from '../types';

interface SellerOrderItem {
  id: number;
  order_id: number;
  order_number: string;
  title_snapshot: string;
  cover_snapshot: string;
  price_snapshot: number;
  quantity: number;
  item_status: OrderStatus;
  recipient_name: string;
  contact_phone: string;
  delivery_type: string;
  delivery_address: string;
  created_at: string;
}

const EMPTY_FORM = {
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
  isbn: '',
  pages: 256,
  bookLanguage: 'uz' as 'uz' | 'ru' | 'en',
  publishYear: 2025,
  publisher: 'Ladonis Nashriyoti',
  isActive: true,
};

export default function SellerDashboard() {
  const { user, lang, t, siteData, setAuthOpen } = useApp();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'books' | 'orders'>('books');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const isSeller = user && (user.role === 'seller' || user.role === 'admin');

  const { data: stats } = useQuery({
    queryKey: ['seller-stats'],
    queryFn: async () => (await api.get('/seller/stats')).data,
    enabled: Boolean(isSeller),
  });

  const { data: booksData } = useQuery<{ items: Book[] }>({
    queryKey: ['seller-books'],
    queryFn: async () => (await api.get('/seller/books')).data,
    enabled: Boolean(isSeller),
  });

  const { data: ordersData } = useQuery<{ items: SellerOrderItem[] }>({
    queryKey: ['seller-orders'],
    queryFn: async () => (await api.get('/seller/orders')).data,
    enabled: Boolean(isSeller),
  });

  if (!isSeller) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1 flex flex-col items-center justify-center py-20 px-4 text-center space-y-4">
          <Store className="w-12 h-12 text-[var(--brand-primary)]" />
          <h1 className="text-xl font-extrabold">
            {lang === 'uz' ? "Sotuvchi kabineti uchun ruxsat kerak" : 'Требуется доступ продавца'}
          </h1>
          <p className="text-sm text-[#6D5D4E] max-w-md">
            {lang === 'uz'
              ? 'Tizimga sotuvchi sifatida kiring yoki profilingizdan Sotuvchi maqomini yoqing.'
              : 'Войдите как продавец или включите статус продавца в своём профиле.'}
          </p>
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

  const openCreate = () => {
    setSaveError('');
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      categoryId: siteData?.categories?.[0]?.id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (b: Book) => {
    setSaveError('');
    setEditingId(b.id);
    setForm({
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
      isbn: b.isbn,
      pages: b.pages,
      bookLanguage: b.book_language,
      publishYear: b.publish_year,
      publisher: b.publisher,
      isActive: b.is_active === 1,
    });
    setModalOpen(true);
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setForm((f) => ({ ...f, coverUrl: url }));
    } finally {
      setUploading(false);
    }
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    setSaving(true);
    try {
      const payload = {
        categoryId: form.categoryId ? Number(form.categoryId) : null,
        titleUz: form.titleUz,
        titleRu: form.titleRu || form.titleUz,
        author: form.author,
        descriptionUz: form.descriptionUz,
        descriptionRu: form.descriptionRu || form.descriptionUz,
        price: Number(form.price),
        discountPrice: form.discountPrice ? Number(form.discountPrice) : null,
        stock: Number(form.stock),
        coverUrl: form.coverUrl,
        isbn: form.isbn,
        pages: Number(form.pages) || 240,
        bookLanguage: form.bookLanguage,
        publishYear: Number(form.publishYear) || 2025,
        publisher: form.publisher,
        isActive: form.isActive,
      };
      if (editingId) {
        await api.put(`/seller/books/${editingId}`, payload);
      } else {
        await api.post('/seller/books', payload);
      }
      setModalOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['seller-books'] });
      await queryClient.invalidateQueries({ queryKey: ['seller-stats'] });
      await queryClient.invalidateQueries({ queryKey: ['books'] });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setSaveError(msg || (lang === 'uz' ? "Saqlashda xatolik yuz berdi" : 'Ошибка при сохранении'));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBook = async (id: number) => {
    if (!confirm(lang === 'uz' ? "Kitobni o'chirasizmi?" : 'Удалить книгу?')) return;
    await api.delete(`/seller/books/${id}`);
    await queryClient.invalidateQueries({ queryKey: ['seller-books'] });
    await queryClient.invalidateQueries({ queryKey: ['seller-stats'] });
    await queryClient.invalidateQueries({ queryKey: ['books'] });
  };

  const handleOrderStatus = async (itemId: number, status: OrderStatus) => {
    await api.patch(`/seller/order-items/${itemId}`, { status });
    await queryClient.invalidateQueries({ queryKey: ['seller-orders'] });
    await queryClient.invalidateQueries({ queryKey: ['seller-stats'] });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold">{t('sellerPanel')}</h1>
            <p className="text-sm text-[#6D5D4E]">{user.store_name || user.name}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {user.role === 'admin' && (
              <Link
                to="/admin"
                className="px-4 py-2.5 rounded-xl bg-[#2B0409] text-[#F5E096] font-bold text-sm flex items-center gap-2 shadow"
              >
                <Palette className="w-4 h-4" />
                {lang === 'uz' ? 'Logo, Banner va Sayt dizayni' : 'Лого, Баннеры и Дизайн'}
              </Link>
            )}
            <button
              onClick={openCreate}
              className="px-5 py-2.5 rounded-xl text-white font-bold text-sm flex items-center gap-2 shadow"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              <Plus className="w-4 h-4" /> {t('addBook')}
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {[
            { icon: BookOpen, label: lang === 'uz' ? 'Kitoblarim' : 'Мои книги', value: stats?.total_books ?? 0 },
            { icon: Boxes, label: lang === 'uz' ? 'Omborda' : 'На складе', value: stats?.total_stock ?? 0 },
            { icon: Package, label: lang === 'uz' ? 'Buyurtmalar' : 'Заказы', value: stats?.total_orders ?? 0 },
            {
              icon: DollarSign,
              label: lang === 'uz' ? 'Daromad' : 'Выручка',
              value: formatSum(stats?.total_revenue ?? 0, lang),
            },
          ].map((st, idx) => {
            const Icon = st.icon;
            return (
              <div key={idx} className="bg-white rounded-2xl border border-[#EDE4D3] p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FDF4F4] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-[#7D6C5B]">{st.label}</div>
                  <div className="font-extrabold text-base truncate">{st.value}</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-[#E5DAC6]">
          <button
            onClick={() => setTab('books')}
            className={`px-4 py-2.5 text-sm font-bold border-b-2 transition ${
              tab === 'books' ? 'border-[var(--brand-primary)] text-[var(--brand-primary)]' : 'border-transparent text-[#6D5D4E]'
            }`}
          >
            {lang === 'uz' ? 'Kitoblar (CRUD)' : 'Книги (CRUD)'} ({booksData?.items?.length || 0})
          </button>
          <button
            onClick={() => setTab('orders')}
            className={`px-4 py-2.5 text-sm font-bold border-b-2 transition ${
              tab === 'orders' ? 'border-[var(--brand-primary)] text-[var(--brand-primary)]' : 'border-transparent text-[#6D5D4E]'
            }`}
          >
            {t('orders')} ({ordersData?.items?.length || 0})
          </button>
        </div>

        {tab === 'books' ? (
          <div className="bg-white rounded-2xl border border-[#EDE4D3] overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF6EE] text-xs uppercase text-[#6D5D4E]">
                <tr>
                  <th className="p-3.5">{lang === 'uz' ? 'Kitob' : 'Книга'}</th>
                  <th className="p-3.5">{lang === 'uz' ? 'Narx' : 'Цена'}</th>
                  <th className="p-3.5">{lang === 'uz' ? 'Qoldiq' : 'Остаток'}</th>
                  <th className="p-3.5">{lang === 'uz' ? 'Sotildi' : 'Продано'}</th>
                  <th className="p-3.5 text-right">{lang === 'uz' ? 'Amallar' : 'Действия'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EADE]">
                {(booksData?.items || []).map((b) => (
                  <tr key={b.id} className="hover:bg-[#FDFBF7]">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={b.cover_url || '/uploads/covers/otkan-kunlar.svg'}
                          alt=""
                          className="w-10 h-14 object-cover rounded-lg border border-[#E5DAC6]"
                        />
                        <div>
                          <div className="font-bold">{lang === 'uz' ? b.title_uz : b.title_ru}</div>
                          <div className="text-xs text-[#7D6C5B]">{b.author}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 font-bold">
                      {formatSum(b.discount_price ?? b.price, lang)}
                      {b.discount_price && (
                        <div className="text-[11px] text-[#9A8B7A] line-through font-normal">{formatSum(b.price, lang)}</div>
                      )}
                    </td>
                    <td className="p-3.5">{b.stock}</td>
                    <td className="p-3.5">{b.sales_count}</td>
                    <td className="p-3.5 text-right space-x-2">
                      <button
                        onClick={() => openEdit(b)}
                        className="p-2 rounded-lg bg-[#F7F3EB] hover:bg-[#EFE6D5] text-[#1E1B18]"
                        title={t('edit')}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => void handleDeleteBook(b.id)}
                        className="p-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600"
                        title={t('delete')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-3">
            {(ordersData?.items || []).map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-[#EDE4D3] p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={item.cover_snapshot || '/uploads/covers/otkan-kunlar.svg'}
                    alt=""
                    className="w-12 h-16 object-cover rounded-lg border border-[#E5DAC6]"
                  />
                  <div>
                    <div className="font-mono text-xs font-bold text-[var(--brand-primary)]">{item.order_number}</div>
                    <div className="font-bold text-sm">{item.title_snapshot}</div>
                    <div className="text-xs text-[#6D5D4E]">
                      {item.quantity} × {formatSum(item.price_snapshot, lang)} • {item.recipient_name} ({item.contact_phone})
                    </div>
                    {item.delivery_address && <div className="text-xs text-[#8C7355]">{item.delivery_address}</div>}
                  </div>
                </div>

                <select
                  value={item.item_status}
                  onChange={(e) => void handleOrderStatus(item.id, e.target.value as OrderStatus)}
                  className="px-3 py-2 rounded-xl border border-[#DFD2BC] bg-[#FDFBF7] text-xs font-bold"
                >
                  {(['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {getStatusLabel(st, lang)}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Book CRUD Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E5DAC6]">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-[#EDE4D3] flex items-center justify-between z-10">
              <h2 className="text-lg font-extrabold">{editingId ? t('edit') : t('addBook')}</h2>
              <button onClick={() => setModalOpen(false)} className="p-1.5 rounded-full hover:bg-[#F7F3EB]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBook} className="p-6 space-y-4">
              {saveError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
                  {saveError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Nomi (O'zbekcha)</label>
                  <input
                    required
                    value={form.titleUz}
                    onChange={(e) => setForm({ ...form, titleUz: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Название (Русский, ixtiyoriy)</label>
                  <input
                    value={form.titleRu}
                    onChange={(e) => setForm({ ...form, titleRu: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">{t('author')}</label>
                  <input
                    required
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">{t('catalog')}</label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm bg-white"
                  >
                    {siteData?.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'uz' ? c.name_uz : c.name_ru}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Narx / Цена (so'm)</label>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Chegirma narx / Скидка (ixtiyoriy)</label>
                  <input
                    type="number"
                    min={0}
                    value={form.discountPrice}
                    onChange={(e) => setForm({ ...form, discountPrice: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Omborda / На складе</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">{t('bookLang')}</label>
                  <select
                    value={form.bookLanguage}
                    onChange={(e) => setForm({ ...form, bookLanguage: e.target.value as 'uz' | 'ru' | 'en' })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm bg-white"
                  >
                    <option value="uz">O'zbekcha</option>
                    <option value="ru">Русский</option>
                    <option value="en">English</option>
                  </select>
                </div>
              </div>

              {/* Cover upload */}
              <div className="flex items-center gap-4 p-3 rounded-2xl bg-[#FDFBF7] border border-[#E5DAC6]">
                {form.coverUrl && (
                  <img src={form.coverUrl} alt="Cover" className="w-14 h-20 object-cover rounded-lg border" />
                )}
                <div className="flex-1 space-y-1.5">
                  <label className="block text-xs font-bold text-[#6D5D4E]">Muqova rasmi / Обложка</label>
                  <div className="flex flex-wrap gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F3EB] border border-[#DFD2BC] text-xs font-bold hover:bg-[#EFE6D5]">
                      <Upload className="w-3.5 h-3.5" />
                      {uploading ? '...' : lang === 'uz' ? 'Rasm yuklash' : 'Загрузить фото'}
                      <input type="file" accept="image/*" className="hidden" onChange={handleUploadCover} />
                    </label>
                    <input
                      type="text"
                      placeholder="yoki URL..."
                      value={form.coverUrl}
                      onChange={(e) => setForm({ ...form, coverUrl: e.target.value })}
                      className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-[#DFD2BC] text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Tavsif (UZ)</label>
                  <textarea
                    rows={3}
                    value={form.descriptionUz}
                    onChange={(e) => setForm({ ...form, descriptionUz: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">Описание (RU)</label>
                  <textarea
                    rows={3}
                    value={form.descriptionRu}
                    onChange={(e) => setForm({ ...form, descriptionRu: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#DFD2BC] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">{t('publisher')}</label>
                  <input
                    value={form.publisher}
                    onChange={(e) => setForm({ ...form, publisher: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DFD2BC] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">{t('pages')}</label>
                  <input
                    type="number"
                    value={form.pages}
                    onChange={(e) => setForm({ ...form, pages: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DFD2BC] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6D5D4E] mb-1">{t('year')}</label>
                  <input
                    type="number"
                    value={form.publishYear}
                    onChange={(e) => setForm({ ...form, publishYear: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#DFD2BC] text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#EDE4D3]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#F7F3EB] text-sm font-bold"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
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
