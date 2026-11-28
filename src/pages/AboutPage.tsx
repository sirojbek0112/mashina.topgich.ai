import React from 'react';
import { Camera, MapPin, ShieldCheck, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { GENERATED_CAR_IMAGES } from '../shared/constants.ts';

export const AboutPage: React.FC = () => {
  const { lang, t, navigate } = useApp();

  const pillars = [
    {
      icon: Camera,
      title: lang === 'ru' ? 'Визуальный поиск по фото' : lang === 'en' ? 'Single-Photo Visual Search' : 'Bir suratda aniqlash',
      desc:
        lang === 'ru'
          ? 'Сфотографируйте понравившийся автомобиль на улице — платформа определит марку, модель, поколение и подберет актуальные предложения.'
          : lang === 'en'
            ? 'Snap any vehicle you spot on the street — APPLO AI identifies make, model, and generation and surfaces active market offers.'
            : "Ko'chada yoqtirgan avtomobilingizni suratga oling — platforma marka, model va yilini aniqlab mos e'lonlarni ko'rsatadi.",
    },
    {
      icon: TrendingUp,
      title: lang === 'ru' ? 'Прозрачное сравнение цен' : lang === 'en' ? 'Transparent Market Valuation' : 'Shaffof narx solishtiruvi',
      desc:
        lang === 'ru'
          ? 'Видите минимальную, среднюю и максимальную стоимость аналогичных моделей до переговоров с продавцом.'
          : lang === 'en'
            ? 'Inspect lowest, market average, and highest comparable prices before negotiating with any seller.'
            : "Sotuvchi bilan bog'lanishdan oldin bozordagi eng arzon, o'rtacha va eng yuqori narxlarni ko'ring.",
    },
    {
      icon: MapPin,
      title: lang === 'ru' ? 'Все 14 регионов Узбекистана' : lang === 'en' ? 'All 14 Regions Covered' : "14 ta hudud bo'ylab qidiruv",
      desc:
        lang === 'ru'
          ? 'Интерактивная региональная карта помогает быстро находить автомобили в Ташкенте, Самарканде, Бухаре, Ферганской долине и других областях.'
          : lang === 'en'
            ? 'Interactive regional mapping connects buyers and sellers across Tashkent, Samarkand, Bukhara, Fergana Valley, and every province.'
            : "Interaktiv xarita orqali Toshkent, Samarqand, Buxoro, Vodiy va boshqa viloyatlardagi takliflarni bir zumda toping.",
    },
    {
      icon: ShieldCheck,
      title: lang === 'ru' ? 'Модерация и прямой чат' : lang === 'en' ? 'Moderated Trust & Direct Chat' : 'Tekshirilgan e’lonlar va ichki chat',
      desc:
        lang === 'ru'
          ? 'Встроенный чат позволяет обсуждать детали и обмениваться карточками автомобилей внутри безопасного контура.'
          : lang === 'en'
            ? 'Built-in messaging lets buyers and sellers negotiate directly and share vehicle cards safely.'
            : "Ichki chat orqali xaridor va sotuvchi bevosita muloqot qiladi hamda avtomobil e'lonlarini ulashadi.",
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#101828] tracking-tight" style={{ textWrap: 'balance' }}>
            {t('aboutTitle')}
          </h1>
          <p className="text-base sm:text-lg text-[#64748B] leading-relaxed">{t('aboutSubtitle')}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('ai-search')}
              className="px-6 py-3 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
            >
              {t('heroCtaAi')}
            </button>
            <button
              type="button"
              onClick={() => navigate('marketplace')}
              className="px-6 py-3 rounded-xl bg-white border border-slate-200 text-[#101828] text-sm font-semibold hover:bg-[#F5F7FB] cursor-pointer"
            >
              {t('heroCtaCars')}
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 aspect-[16/10] rounded-2xl overflow-hidden border border-slate-200">
          <img
            src={GENERATED_CAR_IMAGES.porscheTaycan}
            alt="APPLO AI Showroom"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {pillars.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="bg-white rounded-2xl border border-slate-200/90 p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#101828]">{item.title}</h2>
              <p className="text-sm text-[#64748B] leading-relaxed">{item.desc}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
