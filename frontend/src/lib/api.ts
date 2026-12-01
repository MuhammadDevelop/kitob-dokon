import axios from 'axios';
import type { Lang } from '../types';

const apiOrigin = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const AUTH_TOKEN_KEY = 'ladonis_auth_token';

export const api = axios.create({
  baseURL: apiOrigin ? `${apiOrigin}/api` : '/api',
  withCredentials: true,
  timeout: 60000,
});

api.interceptors.request.use((cfg) => {
  if (apiOrigin) {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token && !cfg.headers.Authorization) {
      cfg.headers.Authorization = `Bearer ${token}`;
    }
  }
  return cfg;
});

export function setAuthToken(token: string | null): void {
  if (!apiOrigin) return;
  if (token) {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  }
}

export function mediaUrl(url?: string | null, fallback = '/uploads/covers/otkan-kunlar.svg'): string {
  const raw = (url || '').trim() || fallback;
  if (!raw) return '';
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('data:') || raw.startsWith('blob:')) {
    return raw;
  }
  if (raw.startsWith('/uploads/') && apiOrigin) {
    return `${apiOrigin}${raw}`;
  }
  return raw;
}

export function formatSum(amount: number, lang: Lang): string {
  const formatted = Math.round(amount).toLocaleString('ru-RU');
  return `${formatted} ${lang === 'uz' ? "so'm" : 'сум'}`;
}

export function getDiscountPct(price: number, discountPrice: number | null): number {
  if (!discountPrice || discountPrice >= price || price <= 0) return 0;
  return Math.round(((price - discountPrice) / price) * 100);
}

export function formatPhoneDisplay(phone: string): string {
  const d = phone.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('998')) {
    return `+998 (${d.slice(3, 5)}) ${d.slice(5, 8)}-${d.slice(8, 10)}-${d.slice(10, 12)}`;
  }
  return `+${d}`;
}

export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post<{ url: string }>('/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.url;
}
