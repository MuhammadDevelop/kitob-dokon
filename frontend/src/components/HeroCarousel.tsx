import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { mediaUrl } from '../lib/api';
import type { Banner } from '../types';

export function HeroCarousel({ banners }: { banners: Banner[] }) {
  const { lang } = useApp();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % banners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [banners.length]);

  if (!banners || banners.length === 0) return null;
  const active = banners[index % banners.length];
  const title = lang === 'uz' ? active.title_uz : active.title_ru;
  const subtitle = lang === 'uz' ? active.subtitle_uz : active.subtitle_ru;
  const cta = lang === 'uz' ? active.cta_uz : active.cta_ru;
  const badge = lang === 'uz' ? active.badge_uz : active.badge_ru;

  return (
    <section className="relative rounded-3xl overflow-hidden shadow-xl border border-[#D4AF37]/40">
      <div
        className={`relative bg-gradient-to-r ${active.bg_gradient || 'from-[#5B0B14] via-[#8B111E] to-[#3B060D]'} text-white min-h-[190px] sm:min-h-[320px] flex items-center`}
      >
        {/* Subtle Gold Pattern Overlay */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 50%, #FBF5B7 0%, transparent 45%), radial-gradient(circle at 85% 25%, #D4AF37 0%, transparent 35%)',
          }}
        />

        <div className="relative z-10 w-full px-4 sm:px-12 py-6 sm:py-10 grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 items-center">
          <div className="md:col-span-7 space-y-2.5 sm:space-y-4">
            {badge && (
              <span className="inline-block px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full gold-shimmer text-[#2B0409] text-[10px] sm:text-xs font-extrabold tracking-wider uppercase shadow">
                {badge}
              </span>
            )}
            <h1 className="text-xl sm:text-4xl font-extrabold leading-tight tracking-tight text-[#FFFDF7]">
              {title}
            </h1>
            {subtitle && <p className="text-xs sm:text-base text-[#F5E096]/90 max-w-xl leading-relaxed line-clamp-3">{subtitle}</p>}
            <div className="pt-1">
              <Link
                to={active.link_url || '/'}
                className="inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 rounded-xl gold-shimmer text-[#2B0409] font-extrabold text-sm shadow-lg hover:scale-[1.02] transition"
              >
                {cta}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {active.image_url && (
            <div className="hidden md:flex md:col-span-5 justify-end">
              <div className="w-72 h-44 rounded-2xl overflow-hidden border-2 border-[#D4AF37] shadow-2xl bg-[#2B0409]">
                <img src={mediaUrl(active.image_url, '')} alt={title} className="w-full h-full object-cover" />
              </div>
            </div>
          )}
        </div>

        {banners.length > 1 && (
          <>
            <button
              onClick={() => setIndex((i) => (i - 1 + banners.length) % banners.length)}
              aria-label="Prev banner"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center backdrop-blur-sm transition"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={() => setIndex((i) => (i + 1) % banners.length)}
              aria-label="Next banner"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center backdrop-blur-sm transition"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5">
              {banners.map((b, idx) => (
                <button
                  key={b.id}
                  onClick={() => setIndex(idx)}
                  aria-label={`Banner ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === index ? 'w-7 bg-[#F5E096]' : 'w-2 bg-white/40 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
