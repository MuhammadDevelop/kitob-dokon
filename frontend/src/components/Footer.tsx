import React from 'react';
import { Phone, Mail, MapPin, Clock, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { mediaUrl } from '../lib/api';

export function Footer() {
  const { lang, t, siteData } = useApp();
  const s = siteData?.settings;

  return (
    <footer
      className="mt-16 text-[#F7EFE1]"
      style={{ background: 'linear-gradient(180deg, var(--brand-primary-dark) 0%, #160406 100%)' }}
    >
      <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
        {/* Brand & About */}
        <div className="md:col-span-5 space-y-4">
          <div className="flex items-center gap-3">
            <img
              src={mediaUrl(s?.logoUrl, '/ladonis-logo.jpg')}
              alt={s?.siteName || 'LADONIS'}
              className="w-24 h-12 object-cover rounded-xl border border-[#D4AF37]"
            />
            <div>
              <h3 className="font-display text-xl font-bold tracking-wider text-[#F5E096]">
                {s?.siteName || 'LADONIS'}
              </h3>
              <p className="text-xs text-[#DFCBB2]">{lang === 'uz' ? s?.taglineUz : s?.taglineRu}</p>
            </div>
          </div>
          <p className="text-sm text-[#DFCBB2]/90 leading-relaxed">
            {lang === 'uz' ? s?.aboutTextUz : s?.aboutTextRu}
          </p>
        </div>

        {/* Contacts */}
        <div className="md:col-span-4 space-y-3">
          <h4 className="font-bold text-[#F5E096] uppercase tracking-wider text-xs">{t('contacts')}</h4>
          <ul className="space-y-2.5 text-sm text-[#EDE0CE]">
            <li className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[#D4AF37]" />
              <span>{s?.contactPhone || '+998 71 200 45 45'}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#D4AF37]" />
              <span>{s?.contactEmail || 'info@ladonis.uz'}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
              <span>{lang === 'uz' ? s?.addressUz : s?.addressRu}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-[#D4AF37]" />
              <span>{lang === 'uz' ? s?.workingHoursUz : s?.workingHoursRu}</span>
            </li>
          </ul>
        </div>

        {/* Telegram & Info */}
        <div className="md:col-span-3 space-y-3">
          <h4 className="font-bold text-[#F5E096] uppercase tracking-wider text-xs">Telegram</h4>
          <p className="text-xs text-[#DFCBB2]">
            {lang === 'uz'
              ? 'Telegram botimiz orqali bir soniyada tizimga kiring va buyurtmalarni kuzating.'
              : 'Входите в систему за секунду и отслеживайте заказы через наш Telegram-бот.'}
          </p>
          {s?.telegramUrl && (
            <a
              href={s.telegramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl gold-shimmer text-[#2B0409] font-bold text-sm shadow hover:opacity-95 transition"
            >
              <Send className="w-4 h-4" />
              @{siteData?.botUsername || 'ladonis_bot'}
            </a>
          )}
        </div>
      </div>

      <div className="border-t border-white/10 py-4 px-4 text-center text-xs text-[#C7B49B]">
        © {new Date().getFullYear()} {s?.siteName || 'LADONIS'}. {t('rightsReserved')}.
      </div>
    </footer>
  );
}
