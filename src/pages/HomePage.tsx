import React, { useEffect, useState } from 'react';
import { ArrowRight, Camera, ScanLine, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { CarCard } from '../components/CarCard.tsx';
import { useApp } from '../context/AppContext.tsx';
import { GENERATED_CAR_IMAGES } from '../shared/constants.ts';
import type { CarListing } from '../shared/types.ts';

export const HomePage: React.FC = () => {
  const { lang, t, navigate } = useApp();
  const [featuredCars, setFeaturedCars] = useState<CarListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanPreset, setScanPreset] = useState<number>(0);

  const heroSamples = [
    {
      label: 'BYD Han EV',
      year: '2024',
      price: '$38,900',
      body: 'Sedan · Elektr',
      image: GENERATED_CAR_IMAGES.heroElectric,
    },
    {
      label: 'BMW M5 Competition',
      year: '2022',
      price: '$98,500',
      body: 'Sedan · Benzin',
      image: GENERATED_CAR_IMAGES.bmwM5,
    },
    {
      label: 'Porsche Taycan',
      year: '2024',
      price: '$118,000',
      body: 'Sedan · Elektr',
      image: GENERATED_CAR_IMAGES.porscheTaycan,
    },
  ];

  useEffect(() => {
    setLoading(true);
    fetch('/api/cars')
      .then((r) => r.json())
      .then((data) => {
        setFeaturedCars((data.cars || []).slice(0, 6));
      })
      .catch(() => setFeaturedCars([]))
      .finally(() => setLoading(false));
  }, []);

  const currentSample = heroSamples[scanPreset];

  return (
    <div className="bg-[#F5F7FB]">
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Column: Headline & Primary CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col justify-center"
            >
              <p className="text-xs font-semibold uppercase tracking-widest text-[#2563EB] mb-4">
                {lang === 'ru'
                  ? 'Автомобильная платформа нового поколения'
                  : lang === 'en'
                    ? 'Next-generation automotive intelligence'
                    : "Yangi avlod avtomobil platformasi"}
              </p>

              <h1
                className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight text-[#101828] leading-[1.08]"
                style={{ textWrap: 'balance' }}
              >
                {t('heroTitle')}
              </h1>

              <p className="mt-5 text-base sm:text-lg text-[#64748B] leading-relaxed max-w-xl">
                {t('heroSubtitle')}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => navigate('ai-search')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Camera className="w-4 h-4" />
                  <span>{t('heroCtaAi')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('marketplace')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-slate-200 text-[#101828] text-sm font-semibold hover:bg-[#F5F7FB] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Search className="w-4 h-4 text-[#64748B]" />
                  <span>{t('heroCtaCars')}</span>
                </button>
              </div>
            </motion.div>

            {/* Right Column: Interactive AI Scan Visual Showcase */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col"
            >
              <div className="relative flex-1 min-h-[320px] lg:min-h-[420px] rounded-2xl overflow-hidden bg-[#101828] border border-slate-200">
                <img
                  src={currentSample.image}
                  alt={currentSample.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />

                {/* Subtle contrast gradient */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#101828]/85 via-[#101828]/10 to-transparent pointer-events-none" />

                {/* Animated AI Scan Beam */}
                <div className="absolute inset-x-6 top-6 bottom-24 pointer-events-none overflow-hidden rounded-xl border border-white/25">
                  <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-[#2563EB] to-transparent shadow-[0_0_14px_rgba(37,99,235,0.9)] animate-scan-beam" />
                  {/* Corner reticles */}
                  <span className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#2563EB]" />
                  <span className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-[#2563EB]" />
                  <span className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-[#2563EB]" />
                  <span className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#2563EB]" />
                </div>

                {/* Glassmorphism Interactive Readout Bar */}
                <div className="absolute inset-x-4 bottom-4 bg-white/90 backdrop-blur-md rounded-xl border border-white/60 p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
                      <ScanLine className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-display font-bold text-[#101828] truncate">
                        {currentSample.label}
                      </div>
                      <div className="text-xs text-[#64748B] tabular-nums">
                        {currentSample.year} · {currentSample.body} · {currentSample.price}
                      </div>
                    </div>
                  </div>

                  {/* Interactive Preset Switcher */}
                  <div className="flex items-center gap-1 bg-[#F5F7FB] p-1 rounded-lg border border-slate-200/70">
                    {heroSamples.map((s, idx) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => setScanPreset(idx)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          scanPreset === idx
                            ? 'bg-white text-[#101828] shadow-xs font-semibold'
                            : 'text-[#64748B] hover:text-[#101828]'
                        }`}
                      >
                        0{idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* 4-Column Capabilities Strip */}
          <div className="mt-12 pt-10 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { title: t('heroCap1Title'), desc: t('heroCap1Desc') },
              { title: t('heroCap2Title'), desc: t('heroCap2Desc') },
              { title: t('heroCap3Title'), desc: t('heroCap3Desc') },
              { title: t('heroCap4Title'), desc: t('heroCap4Desc') },
            ].map((cap) => (
              <div key={cap.title} className="space-y-1.5">
                <h2 className="font-display text-sm font-bold text-[#101828]">{cap.title}</h2>
                <p className="text-sm text-[#64748B] leading-relaxed">{cap.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Vehicles Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#101828] tracking-tight">
              {t('featuredTitle')}
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-[#64748B]">{t('featuredSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('marketplace')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#2563EB] hover:text-blue-700 cursor-pointer whitespace-nowrap"
          >
            <span>{t('viewAllCars')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-200/70" />
                <div className="p-5 space-y-3">
                  <div className="h-4 w-24 bg-slate-200 rounded" />
                  <div className="h-5 w-44 bg-slate-200 rounded" />
                  <div className="h-3.5 w-full bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredCars.map((car) => (
              <CarCard key={car.id} car={car} />
            ))}
          </div>
        )}
      </section>

      {/* Conversion Banner: Sell Your Car */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="bg-[#101828] rounded-3xl p-8 sm:p-12 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight" style={{ textWrap: 'balance' }}>
              {lang === 'ru'
                ? 'Продаете автомобиль? ИИ автоматически заполнит характеристики по фото.'
                : lang === 'en'
                  ? 'Selling your vehicle? AI auto-fills specifications from your photos.'
                  : "Avtomobilingizni sotyapsizmi? AI suratdan ma'lumotlarni avtomatik to'ldiradi."}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              {lang === 'ru'
                ? 'Укажите рыночную цену с помощью AI-оценки и получайте сообщения напрямую от покупателей со всего Узбекистана.'
                : lang === 'en'
                  ? 'Get instant AI market valuation and receive direct inquiries from verified buyers across 14 regions.'
                  : "AI bozor bahosi bilan eng maqbul narxni belgilang va O'zbekistonning 14 hududidan xaridorlar bilan bog'laning."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('sell')}
              className="px-6 py-3.5 rounded-xl bg-[#2563EB] hover:bg-blue-600 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {t('navSell')}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
