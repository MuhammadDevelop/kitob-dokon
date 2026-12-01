import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, setAuthToken } from '../lib/api';
import { translations, type TranslationKey } from '../i18n/translations';
import type { Banner, Book, CartItem, Category, Lang, SiteSettings, User } from '../types';

interface SitePayload {
  settings: SiteSettings;
  banners: Banner[];
  categories: Category[];
  botUsername: string;
}

interface AppContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  t: (key: TranslationKey) => string;
  user: User | null;
  setUser: (u: User | null) => void;
  logout: () => Promise<void>;
  siteData: SitePayload | undefined;
  refetchSite: () => void;
  wishlistIds: Set<number>;
  toggleWishlist: (book: Book) => Promise<void>;
  cart: CartItem[];
  cartCount: number;
  cartTotal: number;
  addToCart: (book: Book, qty?: number) => Promise<void>;
  updateCartQty: (bookId: number, qty: number) => Promise<void>;
  removeFromCart: (bookId: number) => Promise<void>;
  clearLocalCart: () => void;
  refreshUserCart: () => Promise<void>;
  authOpen: boolean;
  setAuthOpen: (v: boolean) => void;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const GUEST_CART_KEY = 'ladonis_guest_cart';
const GUEST_WISH_KEY = 'ladonis_guest_wish';
const LANG_KEY = 'ladonis_lang';
const DARK_KEY = 'ladonis_dark';

const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'LADONIS',
  logoUrl: '/ladonis-logo.jpg',
  taglineUz: "Bilim va adabiyotning premium olami",
  taglineRu: 'Премиальный мир знаний и литературы',
  announcementUz: '',
  announcementRu: '',
  announcementActive: false,
  aboutTitleUz: 'LADONIS',
  aboutTitleRu: 'LADONIS',
  aboutTextUz: '',
  aboutTextRu: '',
  contactPhone: '+998 71 200 45 45',
  contactEmail: 'info@ladonis.uz',
  addressUz: 'Toshkent',
  addressRu: 'Ташкент',
  telegramUrl: 'https://t.me/ladonis_bot',
  instagramUrl: '',
  workingHoursUz: '09:00 - 22:00',
  workingHoursRu: '09:00 - 22:00',
  themeAccent: 'crimson-gold',
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem(LANG_KEY) as Lang) || 'uz');
  const [darkMode, setDarkMode] = useState<boolean>(() => localStorage.getItem(DARK_KEY) === '1');
  const [user, setUser] = useState<User | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  const [guestCart, setGuestCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(GUEST_CART_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [guestWishIds, setGuestWishIds] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(GUEST_WISH_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const [serverCart, setServerCart] = useState<CartItem[]>([]);
  const [serverWishIds, setServerWishIds] = useState<number[]>([]);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem(LANG_KEY, l);
  };

  const t = useCallback((key: TranslationKey) => translations[lang][key], [lang]);

  const { data: siteData, refetch: refetchSite } = useQuery<SitePayload>({
    queryKey: ['site'],
    queryFn: async () => (await api.get('/site')).data,
    staleTime: 60_000,
  });

  const settings = siteData?.settings || DEFAULT_SETTINGS;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.themeAccent || 'crimson-gold');
    document.title = `${settings.siteName} — ${lang === 'uz' ? "Kitob Do'koni" : 'Книжный Маркетплейс'}`;
  }, [settings.themeAccent, settings.siteName, lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(DARK_KEY, darkMode ? '1' : '0');
  }, [darkMode]);

  const toggleDarkMode = () => setDarkMode((d) => !d);

  const refreshUserCart = useCallback(async () => {
    if (!user) return;
    try {
      const [cartRes, wishRes] = await Promise.all([api.get('/cart'), api.get('/wishlist')]);
      setServerCart(cartRes.data.items || []);
      setServerWishIds((wishRes.data.items || []).map((b: Book) => b.id));
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    api
      .get('/auth/me')
      .then((res) => {
        if (res.data.user) setUser(res.data.user);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    // Sync guest cart into server cart on login
    const syncAndLoad = async () => {
      if (guestCart.length > 0) {
        try {
          await api.post('/cart/sync', {
            items: guestCart.map((i) => ({ bookId: i.book_id, quantity: i.quantity })),
          });
          setGuestCart([]);
          localStorage.removeItem(GUEST_CART_KEY);
        } catch {
          // ignore
        }
      }
      await refreshUserCart();
    };
    void syncAndLoad();
  }, [user, refreshUserCart]);

  const logout = async () => {
    await api.post('/auth/logout').catch(() => {});
    setAuthToken(null);
    setUser(null);
    setServerCart([]);
    setServerWishIds([]);
    queryClient.invalidateQueries();
  };

  const cart = user ? serverCart : guestCart;
  const wishlistIds = new Set<number>(user ? serverWishIds : guestWishIds);

  const toggleWishlist = async (book: Book) => {
    if (user) {
      const wasSaved = serverWishIds.includes(book.id);
      setServerWishIds((prev) => (wasSaved ? prev.filter((id) => id !== book.id) : [book.id, ...prev]));
      try {
        await api.post(`/wishlist/${book.id}/toggle`);
        queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      } catch {
        setServerWishIds((prev) => (wasSaved ? [book.id, ...prev] : prev.filter((id) => id !== book.id)));
      }
    } else {
      setGuestWishIds((prev) => {
        const next = prev.includes(book.id) ? prev.filter((id) => id !== book.id) : [book.id, ...prev];
        localStorage.setItem(GUEST_WISH_KEY, JSON.stringify(next));
        return next;
      });
    }
  };

  const addToCart = async (book: Book, qty = 1) => {
    if (book.stock <= 0) return;
    if (user) {
      await api.post('/cart', { bookId: book.id, quantity: qty });
      await refreshUserCart();
    } else {
      setGuestCart((prev) => {
        const idx = prev.findIndex((i) => i.book_id === book.id);
        let next: CartItem[];
        if (idx >= 0) {
          next = prev.map((i) =>
            i.book_id === book.id ? { ...i, quantity: Math.min(book.stock, i.quantity + qty) } : i,
          );
        } else {
          next = [
            {
              book_id: book.id,
              quantity: Math.min(book.stock, qty),
              title_uz: book.title_uz,
              title_ru: book.title_ru,
              author: book.author,
              price: book.price,
              discount_price: book.discount_price,
              stock: book.stock,
              cover_url: book.cover_url,
              seller_id: book.seller_id,
              seller_store_name: book.seller_store_name,
            },
            ...prev,
          ];
        }
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next));
        return next;
      });
    }
  };

  const updateCartQty = async (bookId: number, qty: number) => {
    if (user) {
      await api.patch(`/cart/${bookId}`, { quantity: Math.max(0, qty) });
      await refreshUserCart();
    } else {
      setGuestCart((prev) => {
        const next =
          qty <= 0
            ? prev.filter((i) => i.book_id !== bookId)
            : prev.map((i) => (i.book_id === bookId ? { ...i, quantity: Math.min(i.stock, qty) } : i));
        localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next));
        return next;
      });
    }
  };

  const removeFromCart = async (bookId: number) => {
    await updateCartQty(bookId, 0);
  };

  const clearLocalCart = () => {
    setServerCart([]);
    setGuestCart([]);
    localStorage.removeItem(GUEST_CART_KEY);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + (item.discount_price ?? item.price) * item.quantity, 0);

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        darkMode,
        toggleDarkMode,
        t,
        user,
        setUser,
        logout,
        siteData,
        refetchSite: () => void refetchSite(),
        wishlistIds,
        toggleWishlist,
        cart,
        cartCount,
        cartTotal,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearLocalCart,
        refreshUserCart,
        authOpen,
        setAuthOpen,
        cartOpen,
        setCartOpen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
