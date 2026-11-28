import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bookmark, Edit3, Heart, LogOut, MessageSquare, Plus, Trash2, Upload, User as UserIcon } from 'lucide-react';
import { CarCard } from '../components/CarCard.tsx';
import { useApp } from '../context/AppContext.tsx';
import { UZ_REGIONS } from '../shared/constants.ts';
import type { CarListing, SavedSearch } from '../shared/types.ts';

export const ProfilePage: React.FC = () => {
  const { lang, t, user, token, setSession, logout, apiFetch, navigate, notify } = useApp();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<'listings' | 'favorites' | 'searches' | 'settings'>('listings');
  const [myCars, setMyCars] = useState<CarListing[]>([]);
  const [favorites, setFavorites] = useState<CarListing[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [region, setRegion] = useState(user?.region || 'toshkent_sh');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadProfileData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [carsRes, favRes, searchRes] = await Promise.all([
        apiFetch<{ cars: CarListing[] }>('/api/cars/my'),
        apiFetch<{ cars: CarListing[] }>('/api/favorites'),
        apiFetch<{ searches: SavedSearch[] }>('/api/saved-searches'),
      ]);
      setMyCars(carsRes.cars || []);
      setFavorites(favRes.cars || []);
      setSavedSearches(searchRes.searches || []);
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, notify, token]);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone);
      setRegion(user.region);
      setAvatarUrl(user.avatarUrl);
      loadProfileData();
    }
  }, [loadProfileData, user]);

  if (!user || !token) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#101828]">{t('profileTitle')}</h1>
          <button
            type="button"
            onClick={() => navigate('auth', { authMode: 'login' })}
            className="px-6 py-3 rounded-xl bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
          >
            {t('navLogin')}
          </button>
        </div>
      </div>
    );
  }

  const totalViews = myCars.reduce((acc, c) => acc + (c.viewsCount || 0), 0);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const form = new FormData();
      form.append('image', file);
      const res = await apiFetch<{ url: string }>('/api/upload', { method: 'POST', body: form });
      setAvatarUrl(res.url);
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ user: typeof user }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, phone, region, avatarUrl }),
      });
      setSession(res.user, token);
      notify("Profil ma'lumotlari saqlandi", 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDeleteListing = async (carId: number) => {
    try {
      await apiFetch(`/api/cars/${carId}`, { method: 'DELETE' });
      setMyCars((prev) => prev.filter((c) => c.id !== carId));
      notify("E'lon o'chirildi", 'success');
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteSavedSearch = async (id: number) => {
    try {
      await apiFetch(`/api/saved-searches/${id}`, { method: 'DELETE' });
      setSavedSearches((prev) => prev.filter((s) => s.id !== id));
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Top User Summary + Seller Analytics */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-[#F5F7FB] border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
            {avatarUrl ? (
              <img src={avatarUrl} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              <UserIcon className="w-7 h-7 text-[#64748B]" />
            )}
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#101828]">{user.name}</h1>
            <p className="text-sm text-[#64748B]">
              {user.email} · {user.phone || '—'}
            </p>
          </div>
        </div>

        {/* Seller Analytics KPI Strip */}
        <div className="grid grid-cols-3 gap-6 sm:gap-10 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100">
          <div>
            <div className="text-xs text-[#64748B]">{t('profileMyListings')}</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#101828] tabular-nums">{myCars.length}</div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">{t('detailViews')}</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#2563EB] tabular-nums">{totalViews}</div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">{t('profileFavorites')}</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#101828] tabular-nums">{favorites.length}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate('chat')}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#101828] hover:bg-[#F5F7FB] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-[#2563EB]" />
            <span>{t('navChat')}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('sell')}
            className="px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('navSell')}</span>
          </button>
          <button
            type="button"
            onClick={logout}
            className="px-3.5 py-2.5 rounded-xl border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('navLogout')}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-xl border border-slate-200/80 w-fit">
        {(
          [
            ['listings', t('profileMyListings')],
            ['favorites', t('profileFavorites')],
            ['searches', t('profileSavedSearches')],
            ['settings', t('profileInfo')],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              tab === key ? 'bg-[#101828] text-white' : 'text-[#64748B] hover:text-[#101828]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="h-48 bg-white rounded-2xl border border-slate-200 animate-pulse" />
      ) : tab === 'listings' ? (
        myCars.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-4">
            <p className="text-sm text-[#64748B]">Sizda hali e’lonlar yo‘q.</p>
            <button
              type="button"
              onClick={() => navigate('sell')}
              className="px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
            >
              {t('navSell')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {myCars.map((car) => (
              <div key={car.id} className="space-y-2">
                <CarCard car={car} />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('sell', { editCarId: car.id })}
                    className="flex-1 py-2 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#101828] hover:bg-[#F5F7FB] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Tahrirlash</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteListing(car.id)}
                    className="py-2 px-3 rounded-xl bg-white border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('adminDelete')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === 'favorites' ? (
        favorites.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-4">
            <Heart className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm text-[#64748B]">Sevimli avtomobillar ro‘yxati bo‘sh.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {favorites.map((car) => (
              <CarCard
                key={car.id}
                car={car}
                onFavoriteToggle={(id, next) => {
                  if (!next) setFavorites((prev) => prev.filter((item) => item.id !== id));
                }}
              />
            ))}
          </div>
        )
      ) : tab === 'searches' ? (
        savedSearches.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-3">
            <Bookmark className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm text-[#64748B]">Saqlangan qidiruvlar yo‘q.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {savedSearches.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 flex items-center justify-between gap-4"
              >
                <button
                  type="button"
                  onClick={() => navigate('marketplace', { filters: item.filters })}
                  className="text-left flex-1 min-w-0 cursor-pointer"
                >
                  <div className="font-display font-bold text-sm text-[#101828] truncate hover:text-[#2563EB]">
                    {item.label}
                  </div>
                  <div className="text-xs text-[#64748B] mt-0.5">{item.createdAt}</div>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSavedSearch(item.id)}
                  className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )
      ) : (
        <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200/90 p-6 max-w-xl space-y-4">
          <div className="flex items-center gap-4">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#101828] hover:bg-[#F5F7FB] inline-flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#2563EB]" />
              <span>Profil rasmini yuklash</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#64748B] mb-1.5">Ism</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#64748B] mb-1.5">Telefon</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#64748B] mb-1.5">{t('filterRegion')}</label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
            >
              {UZ_REGIONS.map((reg) => (
                <option key={reg.id} value={reg.id}>{reg[lang]}</option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="px-6 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
          >
            {savingProfile ? '...' : t('profileSave')}
          </button>
        </form>
      )}
    </div>
  );
};
