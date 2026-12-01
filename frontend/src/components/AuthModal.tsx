import React, { useEffect, useState, useCallback } from 'react';
import { X, Send, CheckCircle2, KeyRound, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, mediaUrl, setAuthToken } from '../lib/api';

export function AuthModal() {
  const { authOpen, setAuthOpen, t, lang, setUser, siteData } = useApp();
  const [sessionToken, setSessionToken] = useState('');
  const [deepLink, setDeepLink] = useState('');
  const [botUsername, setBotUsername] = useState(siteData?.botUsername || 'ladonis_bot');
  const [telegramLinked, setTelegramLinked] = useState(false);
  const [linkedPhone, setLinkedPhone] = useState('');
  const [isExistingUser, setIsExistingUser] = useState(true);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [starting, setStarting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');

  const startNewSession = useCallback(async () => {
    setError('');
    setTelegramLinked(false);
    setLinkedPhone('');
    setCode('');
    setStarting(true);
    try {
      const { data } = await api.post('/auth/start-session');
      setSessionToken(data.sessionToken);
      setDeepLink(data.deepLink);
      if (data.botUsername) setBotUsername(data.botUsername);
    } catch {
      setError(lang === 'uz' ? 'Server bilan aloqa xatosi' : 'Ошибка соединения с сервером');
    } finally {
      setStarting(false);
    }
  }, [lang]);

  useEffect(() => {
    if (authOpen) {
      void startNewSession();
    }
  }, [authOpen, startNewSession]);

  // Poll Telegram session until user shares their phone number in the bot
  useEffect(() => {
    if (!authOpen || !sessionToken || telegramLinked) return;
    const interval = setInterval(async () => {
      try {
        const { data } = await api.get(`/auth/link-status/${sessionToken}`);
        if (data.status === 'linked') {
          setTelegramLinked(true);
          setLinkedPhone(data.phone || '');
          setIsExistingUser(Boolean(data.isExistingUser));
        } else if (data.status === 'expired') {
          void startNewSession();
        }
      } catch {
        // ignore transient poll errors
      }
    }, 1500);
    return () => clearInterval(interval);
  }, [authOpen, sessionToken, telegramLinked, startNewSession]);

  if (!authOpen) return null;

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setVerifying(true);
    try {
      const payload: Record<string, string> = {
        sessionToken,
        code: code.trim(),
      };
      if (!isExistingUser && name.trim().length >= 2) {
        payload.name = name.trim();
      }
      const { data } = await api.post('/auth/verify-otp', payload);
      if (data.token) setAuthToken(data.token);
      setUser(data.user);
      setAuthOpen(false);
      setCode('');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setError(msg || (lang === 'uz' ? "Kod noto'g'ri" : 'Неверный код'));
    } finally {
      setVerifying(false);
    }
  };

  const settings = siteData?.settings;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl border border-[#E5D8C3] overflow-hidden">
        {/* Luxury Crimson Header */}
        <div
          className="px-6 py-5 text-white relative"
          style={{ background: 'linear-gradient(135deg, var(--brand-primary-dark), var(--brand-primary))' }}
        >
          <button
            onClick={() => setAuthOpen(false)}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/15 hover:bg-white/25 transition"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-3">
            <img
              src={mediaUrl(settings?.logoUrl, '/ladonis-logo.jpg')}
              alt="Logo"
              className="w-16 h-10 object-cover rounded-lg border border-[#D4AF37]"
            />
            <div>
              <h2 className="text-lg font-bold leading-snug">{t('authTitle')}</h2>
              <p className="text-xs text-[#F5E096]/90">@{botUsername}</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
              {error}
            </div>
          )}

          {/* Step 1: Open Telegram Bot */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#6D5D4E]">
              <span>
                {lang === 'uz' ? '1-qadam: Telegram botga kiring' : 'Шаг 1: Перейдите в Telegram-бот'}
              </span>
              <button
                type="button"
                onClick={() => void startNewSession()}
                className="inline-flex items-center gap-1 text-[var(--brand-primary)] hover:underline"
              >
                <RefreshCw className="w-3 h-3" /> {lang === 'uz' ? 'Yangilash' : 'Обновить'}
              </button>
            </div>

            <p className="text-xs text-[#5C4D42] leading-relaxed">
              {lang === 'uz'
                ? 'Saytda raqam yozish shart emas. Pastdagi tugmani bosib Telegram botga kiring, telefon raqamingizni yuboring — kod darhol Telegramingizga keladi!'
                : 'Вводить номер на сайте не нужно. Нажмите кнопку ниже, отправьте свой номер в Telegram-боте — код сразу придёт в Telegram!'}
            </p>

            <a
              href={deepLink || `https://t.me/${botUsername}`}
              target="_blank"
              rel="noreferrer"
              className={`w-full py-3.5 px-4 rounded-xl bg-[#0088cc] hover:bg-[#0077b5] text-white font-bold flex items-center justify-center gap-2 shadow-md transition ${
                starting ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              <Send className="w-4 h-4" />
              {t('openTelegramBot')} (@{botUsername})
            </a>

            {telegramLinked ? (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'uz'
                    ? `Raqam (+${linkedPhone}) tasdiqlandi! Telegramdagi 6 xonali kodni kiriting.`
                    : `Номер (+${linkedPhone}) подтверждён! Введите 6-значный код из Telegram.`}
                </span>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 text-xs text-[#7D6C5B] bg-[#F7F3EB] py-2.5 px-3 rounded-xl">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--brand-primary)]" />
                <span>{t('waitingTelegram')}</span>
              </div>
            )}
          </div>

          {/* Step 2: Enter 6-digit code */}
          <form onSubmit={handleVerifyOtp} className="space-y-4 pt-3 border-t border-[#EDE4D3]">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#6D5D4E] mb-1.5">
                {lang === 'uz' ? '2-qadam: Telegramdan kelgan kod' : 'Шаг 2: Код из Telegram'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#8C7355] absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="• • • • • •"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#DFD2BC] bg-[#FDFBF7] focus:bg-white focus:border-[var(--brand-primary)] focus:outline-none text-xl font-bold tracking-[0.4em] text-center"
                />
              </div>
            </div>

            {telegramLinked && !isExistingUser && (
              <div>
                <label className="block text-xs font-bold text-[#6D5D4E] mb-1">
                  {t('yourName')} ({lang === 'uz' ? 'ixtiyoriy' : 'необязательно'})
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={lang === 'uz' ? 'Masalan: Sardorbek' : 'Например: Сардор'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD2BC] text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={verifying || code.length !== 6 || !telegramLinked}
              className="w-full py-3 rounded-xl font-bold text-white flex items-center justify-center gap-2 shadow-md hover:opacity-95 disabled:opacity-45 transition"
              style={{ backgroundColor: 'var(--brand-primary)' }}
            >
              {verifying && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('verifyAndEnter')}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#8C7355]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              <span>
                {lang === 'uz'
                  ? 'Telegram kontaktingiz orqali himoyalangan kirish'
                  : 'Защищённый вход через контакт Telegram'}
              </span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
