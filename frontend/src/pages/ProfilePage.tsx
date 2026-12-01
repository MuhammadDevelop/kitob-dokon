import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Store, ShieldCheck, LogOut, CheckCircle2 } from 'lucide-react';
import { api, formatPhoneDisplay } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';

export default function ProfilePage() {
  const { user, setUser, logout, lang, t, setAuthOpen } = useApp();
  const [name, setName] = useState(user?.name || '');
  const [storeName, setStoreName] = useState(user?.store_name || '');
  const [savedMsg, setSavedMsg] = useState(false);

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1 flex flex-col items-center justify-center py-20 space-y-4">
          <p className="font-bold">{lang === 'uz' ? 'Tizimga kiring' : 'Войдите в аккаунт'}</p>
          <button
            onClick={() => setAuthOpen(true)}
            className="px-6 py-2.5 rounded-xl text-white font-bold text-sm"
            style={{ backgroundColor: 'var(--brand-primary)' }}
          >
            {t('login')}
          </button>
        </main>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data } = await api.patch('/auth/profile', {
      name: name.trim() || user.name,
      storeName: storeName.trim() || null,
    });
    setUser(data.user);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 3000);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-3xl w-full mx-auto px-3 sm:px-4 py-8 space-y-6">
        <div className="bg-white rounded-3xl border border-[#EDE4D3] p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDE4D3] pb-5">
            <div className="flex items-center gap-4">
              <div
                className="w-14 h-14 rounded-2xl text-white flex items-center justify-center text-xl font-extrabold"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                {user.name.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <h1 className="text-xl font-extrabold">{user.name}</h1>
                <p className="text-sm text-[#6D5D4E]">{formatPhoneDisplay(user.phone)}</p>
                <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-[#F7F3EB] text-[var(--brand-primary)] text-xs font-bold uppercase">
                  {user.role === 'admin' ? 'Sotuvchi / Admin' : user.role}
                </span>
              </div>
            </div>

            <button
              onClick={() => void logout()}
              className="px-4 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" /> {t('logout')}
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#6D5D4E] mb-1">{t('yourName')}</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#DFD2BC] text-sm focus:outline-none focus:border-[var(--brand-primary)]"
              />
            </div>
            {(user.role === 'seller' || user.role === 'admin') && (
              <div>
                <label className="block text-xs font-bold text-[#6D5D4E] mb-1">{t('storeName')}</label>
                <input
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DFD2BC] text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                />
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl text-white font-bold text-sm"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                {t('save')}
              </button>
              {savedMsg && (
                <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> {lang === 'uz' ? 'Saqlandi!' : 'Сохранено!'}
                </span>
              )}
            </div>
          </form>

          <div className="flex flex-wrap gap-3 pt-2">
            {(user.role === 'seller' || user.role === 'admin') && (
              <Link
                to="/seller"
                className="px-5 py-2.5 rounded-xl bg-[#F7F3EB] border border-[#DFD2BC] font-bold text-sm flex items-center gap-2 hover:border-[var(--brand-primary)]"
              >
                <Store className="w-4 h-4 text-[var(--brand-primary)]" /> {t('sellerPanel')}
              </Link>
            )}
            {user.role === 'admin' && (
              <Link
                to="/admin"
                className="px-5 py-2.5 rounded-xl bg-[#2B0409] text-[#F5E096] font-bold text-sm flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" /> {t('adminPanel')}
              </Link>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
