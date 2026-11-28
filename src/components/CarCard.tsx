import React, { useState } from 'react';
import { CarFront, Heart, MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { getRegionLabel } from '../shared/constants.ts';
import type { CarListing } from '../shared/types.ts';

interface CarCardProps {
  car: CarListing;
  onFavoriteToggle?: (carId: number, nextState: boolean) => void;
}

export const CarCard: React.FC<CarCardProps> = ({ car, onFavoriteToggle }) => {
  const { lang, t, navigate, token, apiFetch, notify } = useApp();
  const [imgError, setImgError] = useState(false);
  const [fav, setFav] = useState(Boolean(car.isFavorite));
  const [busyFav, setBusyFav] = useState(false);

  const mainImage = car.images?.[0] || '';

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!token) {
      notify(lang === 'ru' ? 'Войдите, чтобы сохранять авто' : lang === 'en' ? 'Sign in to save vehicles' : "Saqlash uchun tizimga kiring", 'info');
      navigate('auth', { authMode: 'login' });
      return;
    }
    if (busyFav) return;
    setBusyFav(true);
    try {
      const res = await apiFetch<{ isFavorite: boolean }>(`/api/favorites/${car.id}`, { method: 'POST' });
      setFav(res.isFavorite);
      onFavoriteToggle?.(car.id, res.isFavorite);
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setBusyFav(false);
    }
  };

  return (
    <article
      onClick={() => navigate('car-detail', { carId: car.id })}
      className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5"
    >
      {/* 4:3 Image surface with fallback */}
      <div className="relative aspect-[4/3] bg-[#F5F7FB] overflow-hidden">
        {mainImage && !imgError ? (
          <img
            src={mainImage}
            alt={`${car.brand} ${car.model} ${car.year}`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200/70 text-[#64748B] p-6 text-center">
            <CarFront className="w-10 h-10 mb-2 text-slate-400" />
            <span className="text-sm font-medium text-[#101828]">
              {car.brand} {car.model}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={handleToggleFavorite}
          aria-label={fav ? t('detailFavoriteSaved') : t('detailFavoriteAdd')}
          className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer ${
            fav ? 'bg-[#2563EB] text-white' : 'bg-white/90 text-[#101828] hover:bg-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${fav ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Card Body — Zero-Pill unboxed metadata */}
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#64748B]">
              <span className="font-medium uppercase tracking-wider">{car.brand}</span>
              {car.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#2563EB] font-medium">{t('demoBadge')}</span>
                </>
              )}
            </div>
            <h3 className="mt-1 font-display text-base font-bold text-[#101828] truncate">
              {car.model}
            </h3>
          </div>
          <div className="text-right shrink-0">
            <span className="font-display text-lg font-bold text-[#101828] tabular-nums">
              ${car.priceUsd.toLocaleString('en-US')}
            </span>
          </div>
        </div>

        {/* Clean unboxed metadata separated by · */}
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B] tabular-nums">
          <span>{car.year}</span>
          <span aria-hidden="true">·</span>
          <span>{car.mileageKm.toLocaleString('en-US')} km</span>
          <span aria-hidden="true">·</span>
          <span>{car.fuelType}</span>
          <span aria-hidden="true">·</span>
          <span>{car.transmission}</span>
        </div>

        <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs text-[#64748B]">
          <span className="flex items-center gap-1.5 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            <span className="truncate">{getRegionLabel(car.region, lang)}</span>
          </span>
          <span className="truncate max-w-[140px] text-right">{car.sellerName}</span>
        </div>
      </div>
    </article>
  );
};
