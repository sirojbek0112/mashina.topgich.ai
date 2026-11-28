import React, { useCallback, useEffect, useState } from 'react';
import { Bookmark, ListFilter, Map as MapIcon, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { CarCard } from '../components/CarCard.tsx';
import { UzbekistanMap } from '../components/UzbekistanMap.tsx';
import { useApp } from '../context/AppContext.tsx';
import { BODY_TYPES, CAR_BRANDS, FUEL_TYPES, TRANSMISSIONS, UZ_REGIONS } from '../shared/constants.ts';
import type { CarFilters, CarListing } from '../shared/types.ts';

export const MarketplacePage: React.FC = () => {
  const { lang, t, marketplaceFilters, setMarketplaceFilters, token, apiFetch, navigate, notify } = useApp();
  const [cars, setCars] = useState<CarListing[]>([]);
  const [regionCounts, setRegionCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [showMap, setShowMap] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const loadCars = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      const f = marketplaceFilters;
      if (f.q) params.set('q', f.q);
      if (f.brand) params.set('brand', f.brand);
      if (f.model) params.set('model', f.model);
      if (f.minPrice !== undefined && !Number.isNaN(f.minPrice)) params.set('minPrice', String(f.minPrice));
      if (f.maxPrice !== undefined && !Number.isNaN(f.maxPrice)) params.set('maxPrice', String(f.maxPrice));
      if (f.minYear !== undefined && !Number.isNaN(f.minYear)) params.set('minYear', String(f.minYear));
      if (f.maxYear !== undefined && !Number.isNaN(f.maxYear)) params.set('maxYear', String(f.maxYear));
      if (f.maxMileage !== undefined && !Number.isNaN(f.maxMileage)) params.set('maxMileage', String(f.maxMileage));
      if (f.bodyType) params.set('bodyType', f.bodyType);
      if (f.fuelType) params.set('fuelType', f.fuelType);
      if (f.transmission) params.set('transmission', f.transmission);
      if (f.region) params.set('region', f.region);
      if (f.sort) params.set('sort', f.sort);
      if (f.includeDemo === false) params.set('includeDemo', 'false');

      const data = await apiFetch<{ cars: CarListing[] }>(`/api/cars?${params.toString()}`);
      setCars(data.cars || []);
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, marketplaceFilters, notify]);

  useEffect(() => {
    loadCars();
  }, [loadCars]);

  useEffect(() => {
    fetch('/api/cars/region-counts')
      .then((r) => r.json())
      .then((d) => setRegionCounts(d.counts || {}))
      .catch(() => {});
  }, []);

  const updateFilter = <K extends keyof CarFilters>(key: K, val: CarFilters[K]) => {
    setMarketplaceFilters((prev) => ({
      ...prev,
      [key]: val === '' ? undefined : val,
      ...(key === 'brand' ? { model: undefined } : {}),
    }));
  };

  const resetFilters = () => {
    setMarketplaceFilters({ sort: 'newest', includeDemo: true });
  };

  const handleSaveSearch = async () => {
    if (!token) {
      notify(lang === 'ru' ? 'Войдите, чтобы сохранить поиск' : lang === 'en' ? 'Sign in to save searches' : "Qidiruvni saqlash uchun kiring", 'info');
      navigate('auth', { authMode: 'login' });
      return;
    }
    const parts = [
      marketplaceFilters.brand,
      marketplaceFilters.model,
      marketplaceFilters.region,
      marketplaceFilters.q,
    ].filter(Boolean);
    const label = parts.length > 0 ? parts.join(' · ') : t('mktTitle');

    try {
      await apiFetch('/api/saved-searches', {
        method: 'POST',
        body: JSON.stringify({ label, filters: marketplaceFilters }),
      });
      notify(lang === 'ru' ? 'Поиск сохранен' : lang === 'en' ? 'Search saved to profile' : 'Qidiruv kabinetingizga saqlandi', 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const availableModels = marketplaceFilters.brand ? CAR_BRANDS[marketplaceFilters.brand] || [] : [];

  const FilterPanel = (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <span className="font-display text-sm font-bold text-[#101828] flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#2563EB]" />
          {t('mktFilters')}
        </span>
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-medium text-[#64748B] hover:text-[#2563EB] inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t('mktResetFilters')}
        </button>
      </div>

      {/* Brand */}
      <div>
        <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterBrand')}</label>
        <select
          value={marketplaceFilters.brand || ''}
          onChange={(e) => updateFilter('brand', e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2 text-sm text-[#101828]"
        >
          <option value="">{t('allOption')}</option>
          {Object.keys(CAR_BRANDS).map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      {/* Model */}
      <div>
        <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterModel')}</label>
        {availableModels.length > 0 ? (
          <select
            value={marketplaceFilters.model || ''}
            onChange={(e) => updateFilter('model', e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2 text-sm text-[#101828]"
          >
            <option value="">{t('allOption')}</option>
            {availableModels.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            value={marketplaceFilters.model || ''}
            onChange={(e) => updateFilter('model', e.target.value)}
            placeholder={t('filterModel')}
            className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2 text-sm text-[#101828]"
          />
        )}
      </div>

      {/* Price Range */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterPriceMin')}</label>
          <input
            type="number"
            min={0}
            value={marketplaceFilters.minPrice ?? ''}
            onChange={(e) => updateFilter('minPrice', e.target.value ? Number(e.target.value) : undefined)}
            placeholder="10000"
            className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2 text-sm text-[#101828] tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterPriceMax')}</label>
          <input
            type="number"
            min={0}
            value={marketplaceFilters.maxPrice ?? ''}
            onChange={(e) => updateFilter('maxPrice', e.target.value ? Number(e.target.value) : undefined)}
            placeholder="150000"
            className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2 text-sm text-[#101828] tabular-nums"
          />
        </div>
      </div>

      {/* Year Range */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterYearMin')}</label>
          <input
            type="number"
            min={1990}
            max={2026}
            value={marketplaceFilters.minYear ?? ''}
            onChange={(e) => updateFilter('minYear', e.target.value ? Number(e.target.value) : undefined)}
            placeholder="2018"
            className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2 text-sm text-[#101828] tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterYearMax')}</label>
          <input
            type="number"
            min={1990}
            max={2026}
            value={marketplaceFilters.maxYear ?? ''}
            onChange={(e) => updateFilter('maxYear', e.target.value ? Number(e.target.value) : undefined)}
            placeholder="2026"
            className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2 text-sm text-[#101828] tabular-nums"
          />
        </div>
      </div>

      {/* Max Mileage */}
      <div>
        <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterMileageMax')}</label>
        <input
          type="number"
          min={0}
          step={5000}
          value={marketplaceFilters.maxMileage ?? ''}
          onChange={(e) => updateFilter('maxMileage', e.target.value ? Number(e.target.value) : undefined)}
          placeholder="100000"
          className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2 text-sm text-[#101828] tabular-nums"
        />
      </div>

      {/* Body Type */}
      <div>
        <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterBody')}</label>
        <select
          value={marketplaceFilters.bodyType || ''}
          onChange={(e) => updateFilter('bodyType', e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2 text-sm text-[#101828]"
        >
          <option value="">{t('allOption')}</option>
          {BODY_TYPES.map((bt) => (
            <option key={bt} value={bt}>
              {bt}
            </option>
          ))}
        </select>
      </div>

      {/* Fuel Type */}
      <div>
        <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterFuel')}</label>
        <select
          value={marketplaceFilters.fuelType || ''}
          onChange={(e) => updateFilter('fuelType', e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2 text-sm text-[#101828]"
        >
          <option value="">{t('allOption')}</option>
          {FUEL_TYPES.map((ft) => (
            <option key={ft} value={ft}>
              {ft}
            </option>
          ))}
        </select>
      </div>

      {/* Transmission */}
      <div>
        <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterTrans')}</label>
        <select
          value={marketplaceFilters.transmission || ''}
          onChange={(e) => updateFilter('transmission', e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2 text-sm text-[#101828]"
        >
          <option value="">{t('allOption')}</option>
          {TRANSMISSIONS.map((tr) => (
            <option key={tr} value={tr}>
              {tr}
            </option>
          ))}
        </select>
      </div>

      {/* Region */}
      <div>
        <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterRegion')}</label>
        <select
          value={marketplaceFilters.region || ''}
          onChange={(e) => updateFilter('region', e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3 py-2 text-sm text-[#101828]"
        >
          <option value="">{t('allOption')}</option>
          {UZ_REGIONS.map((reg) => (
            <option key={reg.id} value={reg.id}>
              {reg[lang]}
            </option>
          ))}
        </select>
      </div>

      {/* Demo Data Separation Toggle */}
      <label className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-[#64748B] cursor-pointer">
        <span>{t('demoBadge')}</span>
        <input
          type="checkbox"
          checked={marketplaceFilters.includeDemo !== false}
          onChange={(e) => updateFilter('includeDemo', e.target.checked)}
          className="w-4 h-4 accent-[#2563EB]"
        />
      </label>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#101828] tracking-tight">
            {t('mktTitle')}
          </h1>
          <p className="text-sm text-[#64748B] mt-1 tabular-nums">
            {cars.length} {t('mktFoundCount')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={marketplaceFilters.q || ''}
              onChange={(e) => updateFilter('q', e.target.value)}
              placeholder={t('mktSearchPlaceholder')}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#101828] focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          {/* Sort */}
          <select
            value={marketplaceFilters.sort || 'newest'}
            onChange={(e) => updateFilter('sort', e.target.value as any)}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#101828]"
          >
            <option value="newest">{t('mktSortNewest')}</option>
            <option value="price_asc">{t('mktSortPriceAsc')}</option>
            <option value="price_desc">{t('mktSortPriceDesc')}</option>
            <option value="mileage_asc">{t('mktSortMileage')}</option>
          </select>

          {/* Map View Toggle */}
          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            className={`px-3.5 py-2.5 rounded-xl border text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
              showMap
                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                : 'bg-white text-[#101828] border-slate-200 hover:bg-[#F5F7FB]'
            }`}
          >
            <MapIcon className="w-4 h-4" />
            <span className="hidden sm:inline">{showMap ? t('mktListToggle') : t('mktMapToggle')}</span>
          </button>

          {/* Save Search */}
          <button
            type="button"
            onClick={handleSaveSearch}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-medium text-[#101828] hover:bg-[#F5F7FB] inline-flex items-center gap-2 cursor-pointer"
          >
            <Bookmark className="w-4 h-4 text-[#2563EB]" />
            <span className="hidden sm:inline">{t('mktSaveSearch')}</span>
          </button>

          {/* Mobile Filters Button */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden px-3.5 py-2.5 rounded-xl bg-[#101828] text-white text-sm font-medium inline-flex items-center gap-2"
          >
            <ListFilter className="w-4 h-4" />
            <span>{t('mktFilters')}</span>
          </button>
        </div>
      </div>

      {/* Regional Interactive Map */}
      {showMap && (
        <UzbekistanMap
          regionCounts={regionCounts}
          selectedRegion={marketplaceFilters.region}
          onSelectRegion={(regId) => updateFilter('region', regId)}
        />
      )}

      {/* Main Content Layout: Filters Left + Listings Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-20">{FilterPanel}</aside>

        {/* Mobile Collapsible Filters */}
        {mobileFiltersOpen && <div className="lg:hidden">{FilterPanel}</div>}

        {/* Grid */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden animate-pulse">
                  <div className="aspect-[4/3] bg-slate-200/70" />
                  <div className="p-5 space-y-3">
                    <div className="h-4 w-24 bg-slate-200 rounded" />
                    <div className="h-5 w-40 bg-slate-200 rounded" />
                    <div className="h-3.5 w-full bg-slate-100 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : cars.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-12 text-center">
              <h2 className="font-display text-xl font-bold text-[#101828]">{t('mktEmptyTitle')}</h2>
              <p className="mt-2 text-sm text-[#64748B]">{t('mktEmptyDesc')}</p>
              <div className="mt-6 flex justify-center gap-3">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-[#101828] cursor-pointer"
                >
                  {t('mktResetFilters')}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('ai-search')}
                  className="px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
                >
                  {t('heroCtaAi')}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {cars.map((car) => (
                <CarCard key={car.id} car={car} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
