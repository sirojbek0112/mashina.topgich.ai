import React, { useEffect, useState } from 'react';
import { ArrowLeft, CarFront, Eye, Heart, MapPin, MessageSquare, Phone, User as UserIcon } from 'lucide-react';
import { CarCard } from '../components/CarCard.tsx';
import { PriceComparisonChart } from '../components/PriceComparisonChart.tsx';
import { useApp } from '../context/AppContext.tsx';
import { getRegionLabel } from '../shared/constants.ts';
import type { CarListing, PriceComparisonStats } from '../shared/types.ts';

export const CarDetailPage: React.FC = () => {
  const { lang, t, selectedCarId, navigate, apiFetch, token, user, notify } = useApp();
  const [car, setCar] = useState<CarListing | null>(null);
  const [priceComparison, setPriceComparison] = useState<PriceComparisonStats | null>(null);
  const [similarCars, setSimilarCars] = useState<CarListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [showPhone, setShowPhone] = useState(false);

  useEffect(() => {
    if (!selectedCarId) return;
    setLoading(true);
    setActiveImageIdx(0);
    setShowPhone(false);
    apiFetch<{ car: CarListing; priceComparison: PriceComparisonStats; similarCars: CarListing[] }>(
      `/api/cars/${selectedCarId}`
    )
      .then((data) => {
        setCar(data.car);
        setPriceComparison(data.priceComparison);
        setSimilarCars(data.similarCars || []);
      })
      .catch((err) => notify(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [apiFetch, notify, selectedCarId]);

  const handleToggleFavorite = async () => {
    if (!car) return;
    if (!token) {
      notify(lang === 'ru' ? 'Войдите, чтобы сохранить авто' : lang === 'en' ? 'Sign in to save vehicles' : 'Saqlash uchun tizimga kiring', 'info');
      navigate('auth', { authMode: 'login' });
      return;
    }
    try {
      const res = await apiFetch<{ isFavorite: boolean }>(`/api/favorites/${car.id}`, { method: 'POST' });
      setCar((prev) => (prev ? { ...prev, isFavorite: res.isFavorite } : null));
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleStartChat = async () => {
    if (!car) return;
    if (!token) {
      notify(lang === 'ru' ? 'Войдите, чтобы написать продавцу' : lang === 'en' ? 'Sign in to message the seller' : 'Sotuvchiga yozish uchun tizimga kiring', 'info');
      navigate('auth', { authMode: 'login' });
      return;
    }
    if (user && user.id === car.sellerId) {
      notify(lang === 'ru' ? 'Это ваше объявление' : lang === 'en' ? 'This is your own listing' : "Bu sizning o'z e'loningiz", 'info');
      return;
    }
    try {
      const data = await apiFetch<{ conversationId: number }>('/api/chat/conversations', {
        method: 'POST',
        body: JSON.stringify({ carId: car.id, sellerId: car.sellerId }),
      });
      navigate('chat', { conversationId: data.conversationId });
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6 animate-pulse">
        <div className="h-6 w-36 bg-slate-200 rounded" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 aspect-[4/3] bg-slate-200 rounded-2xl" />
          <div className="lg:col-span-5 h-96 bg-white rounded-2xl border border-slate-200" />
        </div>
      </div>
    );
  }

  if (!car) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h2 className="font-display text-2xl font-bold text-[#101828]">
          {lang === 'ru' ? 'Объявление не найдено' : lang === 'en' ? 'Listing not found' : "E'lon topilmadi"}
        </h2>
        <button
          type="button"
          onClick={() => navigate('marketplace')}
          className="mt-6 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
        >
          {t('navCars')}
        </button>
      </div>
    );
  }

  const images = car.images && car.images.length > 0 ? car.images : [];
  const activeImage = images[activeImageIdx] || '';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 space-y-10">
      <button
        type="button"
        onClick={() => navigate('marketplace')}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#64748B] hover:text-[#101828] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t('navCars')}</span>
      </button>

      {/* Main Split: Gallery Left + Contiguous Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Photo Gallery */}
        <div className="lg:col-span-7 space-y-3">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-white border border-slate-200/90 flex items-center justify-center">
            {activeImage ? (
              <img
                src={activeImage}
                alt={`${car.brand} ${car.model}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center text-[#64748B]">
                <CarFront className="w-12 h-12 mx-auto mb-2 text-slate-300" />
                <span>{car.brand} {car.model}</span>
              </div>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-24 aspect-[4/3] rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                    activeImageIdx === idx ? 'border-[#2563EB]' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Description */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6">
            <h2 className="font-display text-lg font-bold text-[#101828] mb-3">
              {lang === 'ru' ? 'Описание' : lang === 'en' ? 'Description' : 'Tavsif'}
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
              {car.description || `${car.year} ${car.brand} ${car.model}`}
            </p>
          </div>
        </div>

        {/* Right: Sticky Purchase & Technical Summary Module */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 space-y-6">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                <span className="uppercase tracking-wider font-semibold">{car.brand}</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Eye className="w-3.5 h-3.5" />
                  {car.viewsCount} {t('detailViews')}
                </span>
              </div>

              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#101828]">
                {car.model} · {car.year}
              </h1>

              <div className="mt-3 flex items-baseline justify-between gap-3">
                <span className="font-display text-3xl font-extrabold text-[#2563EB] tabular-nums">
                  ${car.priceUsd.toLocaleString('en-US')}
                </span>
                {car.isDemo && (
                  <span className="text-xs font-medium text-[#2563EB]">{t('demoBadge')}</span>
                )}
              </div>

              <div className="mt-2 flex items-center gap-1.5 text-sm text-[#64748B]">
                <MapPin className="w-4 h-4 text-[#2563EB]" />
                <span>{getRegionLabel(car.region, lang)}</span>
              </div>
            </div>

            {/* Technical Specs Grid */}
            <div className="pt-5 border-t border-slate-100">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-3">
                {t('detailSpecs')}
              </h2>
              <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-sm">
                <div>
                  <dt className="text-xs text-[#64748B]">{t('aiYear')}</dt>
                  <dd className="font-semibold text-[#101828] tabular-nums">{car.year}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">{t('filterMileageMax').replace('Max ', '')}</dt>
                  <dd className="font-semibold text-[#101828] tabular-nums">{car.mileageKm.toLocaleString('en-US')} km</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">{t('filterBody')}</dt>
                  <dd className="font-semibold text-[#101828]">{car.bodyType}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">{t('filterFuel')}</dt>
                  <dd className="font-semibold text-[#101828]">{car.fuelType}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">{t('filterTrans')}</dt>
                  <dd className="font-semibold text-[#101828]">{car.transmission}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">{t('aiColor')}</dt>
                  <dd className="font-semibold text-[#101828]">{car.color}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Engine</dt>
                  <dd className="font-semibold text-[#101828]">{car.engine}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#64748B]">Power</dt>
                  <dd className="font-semibold text-[#101828] tabular-nums">{car.horsepower} hp</dd>
                </div>
              </dl>
            </div>

            {/* Seller & Actions */}
            <div className="pt-5 border-t border-slate-100 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#F5F7FB] border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                  {car.sellerAvatarUrl ? (
                    <img src={car.sellerAvatarUrl} alt={car.sellerName} className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon className="w-5 h-5 text-[#64748B]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-[#64748B]">{t('detailSeller')}</div>
                  <div className="font-display font-bold text-sm text-[#101828] truncate">{car.sellerName}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {showPhone ? (
                  <a
                    href={`tel:${car.sellerPhone.replace(/\s+/g, '')}`}
                    className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 text-white text-sm font-semibold tabular-nums"
                  >
                    <Phone className="w-4 h-4" />
                    <span>{car.sellerPhone || '+998 90 123 45 67'}</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowPhone(true)}
                    className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#101828] hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Phone className="w-4 h-4" />
                    <span>{t('detailCall')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleStartChat}
                  className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>{t('detailChat')}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleToggleFavorite}
                className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                  car.isFavorite
                    ? 'border-[#2563EB] bg-[#2563EB]/5 text-[#2563EB]'
                    : 'border-slate-200 text-[#101828] hover:bg-[#F5F7FB]'
                }`}
              >
                <Heart className={`w-4 h-4 ${car.isFavorite ? 'fill-current' : ''}`} />
                <span>{car.isFavorite ? t('detailFavoriteSaved') : t('detailFavoriteAdd')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Price Comparison Module */}
      {priceComparison && (
        <PriceComparisonChart stats={priceComparison} currentPriceUsd={car.priceUsd} />
      )}

      {/* Similar Cars */}
      {similarCars.length > 0 && (
        <section className="space-y-6">
          <h2 className="font-display text-2xl font-bold text-[#101828]">{t('detailSimilar')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {similarCars.map((item) => (
              <CarCard key={item.id} car={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
