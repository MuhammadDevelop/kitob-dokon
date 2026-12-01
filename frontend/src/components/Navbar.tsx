import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Heart,
  ShoppingBag,
  Search,
  User as UserIcon,
  ShieldCheck,
  Store,
  Package,
  Menu,
  X,
  Phone,
  Sun,
  Moon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { mediaUrl } from '../lib/api';

export function Navbar({ searchQuery, onSearch }: { searchQuery?: string; onSearch?: (q: string) => void }) {
  const { lang, setLang, darkMode, toggleDarkMode, t, user, siteData, wishlistIds, cartCount, setAuthOpen, setCartOpen } =
    useApp();
  const [localQ, setLocalQ] = useState(searchQuery || '');
  const [mobileMenu, setMobileMenu] = useState(false);
  const navigate = useNavigate();

  const settings = siteData?.settings;
  const siteName = settings?.siteName || 'LADONIS';
  const logoUrl = mediaUrl(settings?.logoUrl, '/ladonis-logo.jpg');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearch) {
      onSearch(localQ);
    } else {
      navigate(`/?q=${encodeURIComponent(localQ.trim())}`);
    }
  };

  return (
    <header className="sticky top-0 z-40 shadow-sm">
      {/* Dynamic Announcement Bar */}
      {settings?.announcementActive && (
        <div
          className="text-[11px] sm:text-sm font-medium py-1.5 px-2 sm:px-4 text-center text-[#FBF5B7] leading-snug"
          style={{ background: 'linear-gradient(90deg, var(--brand-primary-dark), var(--brand-primary), var(--brand-primary-dark))' }}
        >
          {lang === 'uz' ? settings.announcementUz : settings.announcementRu}
        </div>
      )}

      {/* Top Utility Strip */}
      <div className="bg-[#F6F0E6] border-b border-[#E7DCC8] text-xs text-[#5C4D42] hidden md:block">
        <div className="max-w-7xl mx-auto px-4 h-8 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 font-medium">
              <Phone className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
              {settings?.contactPhone || '+998 71 200 45 45'}
            </span>
            <span className="opacity-60">|</span>
            <span className="truncate max-w-md">{lang === 'uz' ? settings?.addressUz : settings?.addressRu}</span>
          </div>
          <div className="flex items-center gap-3">
            {user?.role === 'seller' && (
              <Link to="/seller" className="font-semibold text-[var(--brand-primary)] hover:underline flex items-center gap-1">
                <Store className="w-3.5 h-3.5" /> {t('sellerPanel')}
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link to="/admin" className="font-bold text-[var(--brand-primary)] hover:underline flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> {t('adminPanel')}
              </Link>
            )}

            {/* Dark/Light Toggle */}
            <button
              onClick={toggleDarkMode}
              title={darkMode ? 'Light mode' : 'Dark mode'}
              className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#DFD2BC] text-[11px] font-bold hover:border-[var(--brand-primary)] transition"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-500" /> : <Moon className="w-3.5 h-3.5 text-[var(--brand-primary)]" />}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>

            {/* Language Switcher */}
            <div className="flex items-center bg-white rounded-full p-0.5 border border-[#DFD2BC]">
              <button
                onClick={() => setLang('uz')}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition ${
                  lang === 'uz' ? 'bg-[var(--brand-primary)] text-white' : 'text-[#5C4D42]'
                }`}
              >
                O'Z
              </button>
              <button
                onClick={() => setLang('ru')}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition ${
                  lang === 'ru' ? 'bg-[var(--brand-primary)] text-white' : 'text-[#5C4D42]'
                }`}
              >
                РУ
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Header (optimized down to 320px iPhone 4) */}
      <div className="bg-white/95 backdrop-blur-md border-b border-[#EDE4D3]">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-4 py-2 sm:py-2.5 space-y-2 sm:space-y-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            {/* Logo Badge */}
            <Link to="/" className="flex items-center gap-2 shrink-0 group min-w-0">
              <div
                className="relative w-18 sm:w-28 h-9 sm:h-12 rounded-xl overflow-hidden border-2 border-[#D4AF37] shadow-sm group-hover:shadow-md transition shrink-0"
                style={{ backgroundColor: 'var(--brand-primary-dark)' }}
              >
                <img
                  src={logoUrl}
                  alt={siteName}
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
              </div>
              <div className="hidden xl:flex flex-col leading-tight">
                <span className="font-display font-bold text-lg tracking-wider text-[var(--brand-primary)]">{siteName}</span>
                <span className="text-[10px] uppercase tracking-widest text-[#8C7355] font-semibold">
                  {lang === 'uz' ? "Kitob Do'koni" : 'Книжный Дом'}
                </span>
              </div>
            </Link>

            {/* Desktop Search Bar */}
            <form onSubmit={handleSearchSubmit} className="hidden sm:flex flex-1 items-center min-w-0">
              <div className="relative w-full flex items-center">
                <input
                  type="text"
                  value={localQ}
                  onChange={(e) => {
                    setLocalQ(e.target.value);
                    if (onSearch) onSearch(e.target.value);
                  }}
                  placeholder={t('searchPlaceholder')}
                  className="w-full h-10 sm:h-11 pl-4 pr-12 rounded-xl bg-[#F7F3EB] border border-[#E5DAC6] focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none text-sm transition"
                />
                <button
                  type="submit"
                  aria-label="Search"
                  className="absolute right-1.5 h-8 px-3 rounded-lg text-white flex items-center justify-center transition hover:opacity-95"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>
            </form>

            {/* Desktop Action Buttons */}
            <div className="hidden md:flex items-center gap-1.5 shrink-0">
              {user ? (
                <>
                  <Link
                    to="/orders"
                    className="flex flex-col items-center px-2.5 py-1.5 rounded-xl hover:bg-[#F7F3EB] text-[#3A3028] transition"
                  >
                    <Package className="w-5 h-5" />
                    <span className="text-[11px] font-medium mt-0.5">{t('orders')}</span>
                  </Link>
                  <Link
                    to="/profile"
                    className="flex flex-col items-center px-2.5 py-1.5 rounded-xl hover:bg-[#F7F3EB] text-[#3A3028] transition max-w-[100px]"
                  >
                    <UserIcon className="w-5 h-5 text-[var(--brand-primary)]" />
                    <span className="text-[11px] font-semibold mt-0.5 truncate w-full text-center">{user.name}</span>
                  </Link>
                </>
              ) : (
                <button
                  onClick={() => setAuthOpen(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm text-[#1E1B18] bg-[#F7F3EB] hover:bg-[#EFE6D5] border border-[#E4D6BE] transition"
                >
                  <UserIcon className="w-4 h-4 text-[var(--brand-primary)]" />
                  {t('login')}
                </button>
              )}

              <Link
                to="/wishlist"
                className="relative flex flex-col items-center px-2.5 py-1.5 rounded-xl hover:bg-[#F7F3EB] text-[#3A3028] transition"
              >
                <Heart className="w-5 h-5" />
                <span className="text-[11px] font-medium mt-0.5">{t('wishlist')}</span>
                {wishlistIds.size > 0 && (
                  <span className="absolute top-0.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--brand-primary)] text-white text-[10px] font-bold flex items-center justify-center">
                    {wishlistIds.size}
                  </span>
                )}
              </Link>

              <button
                onClick={() => setCartOpen(true)}
                className="relative flex flex-col items-center px-3 py-1.5 rounded-xl hover:bg-[#F7F3EB] text-[#3A3028] transition"
              >
                <ShoppingBag className="w-5 h-5 text-[var(--brand-primary)]" />
                <span className="text-[11px] font-medium mt-0.5">{t('cart')}</span>
                {cartCount > 0 && (
                  <span className="absolute top-0.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#2B0409] text-[10px] font-extrabold flex items-center justify-center shadow">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>

            {/* Mobile Actions (compact enough for 320px iPhone 4) */}
            <div className="flex md:hidden items-center gap-1.5 shrink-0">
              <button
                onClick={toggleDarkMode}
                aria-label="Toggle theme"
                className="p-2 rounded-xl bg-[#F7F3EB] text-[#3A3028]"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[var(--brand-primary)]" />}
              </button>
              <button
                onClick={() => setCartOpen(true)}
                className="relative p-2 rounded-xl bg-[#F7F3EB] text-[var(--brand-primary)]"
                aria-label="Cart"
              >
                <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#D4AF37] text-[#2B0409] text-[10px] font-bold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setMobileMenu(!mobileMenu)}
                className="p-2 rounded-xl bg-[#F7F3EB] text-[#3A3028]"
                aria-label="Menu"
              >
                {mobileMenu ? <X className="w-4 h-4 sm:w-5 sm:h-5" /> : <Menu className="w-4 h-4 sm:w-5 sm:h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile Search Row (<640px, prevents cramping on 320px screens) */}
          <form onSubmit={handleSearchSubmit} className="sm:hidden flex items-center">
            <div className="relative w-full flex items-center">
              <input
                type="text"
                value={localQ}
                onChange={(e) => {
                  setLocalQ(e.target.value);
                  if (onSearch) onSearch(e.target.value);
                }}
                placeholder={t('searchPlaceholder')}
                className="w-full h-9 pl-3 pr-10 rounded-xl bg-[#F7F3EB] border border-[#E5DAC6] focus:border-[var(--brand-primary)] focus:outline-none text-xs"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-1 h-7 px-2.5 rounded-lg text-white flex items-center justify-center"
                style={{ backgroundColor: 'var(--brand-primary)' }}
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>

        {/* Mobile Drawer */}
        {mobileMenu && (
          <div className="md:hidden border-t border-[#EDE4D3] bg-white px-3 py-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#7D6C5B]">Til / Язык:</span>
              <div className="flex items-center gap-1 bg-[#F7F3EB] rounded-full p-0.5">
                <button
                  onClick={() => setLang('uz')}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold ${lang === 'uz' ? 'bg-[var(--brand-primary)] text-white' : ''}`}
                >
                  O'Z
                </button>
                <button
                  onClick={() => setLang('ru')}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold ${lang === 'ru' ? 'bg-[var(--brand-primary)] text-white' : ''}`}
                >
                  РУ
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Link
                to="/wishlist"
                onClick={() => setMobileMenu(false)}
                className="flex items-center gap-1.5 p-2 rounded-xl bg-[#F7F3EB] text-xs font-medium"
              >
                <Heart className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
                <span className="truncate">{t('wishlist')} ({wishlistIds.size})</span>
              </Link>
              {user ? (
                <Link
                  to="/orders"
                  onClick={() => setMobileMenu(false)}
                  className="flex items-center gap-1.5 p-2 rounded-xl bg-[#F7F3EB] text-xs font-medium"
                >
                  <Package className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
                  <span className="truncate">{t('orders')}</span>
                </Link>
              ) : (
                <button
                  onClick={() => {
                    setMobileMenu(false);
                    setAuthOpen(true);
                  }}
                  className="flex items-center gap-1.5 p-2 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-semibold"
                >
                  <UserIcon className="w-4 h-4 shrink-0" /> {t('login')}
                </button>
              )}
              {user && (
                <Link
                  to="/profile"
                  onClick={() => setMobileMenu(false)}
                  className="flex items-center gap-1.5 p-2 rounded-xl bg-[#F7F3EB] text-xs font-medium"
                >
                  <UserIcon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{user.name}</span>
                </Link>
              )}
              {user?.role === 'admin' && (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenu(false)}
                  className="col-span-2 flex items-center justify-center gap-2 p-2.5 rounded-xl bg-[#2B0409] text-[#F5E096] text-xs font-bold"
                >
                  <ShieldCheck className="w-4 h-4" /> {t('adminPanel')}
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
