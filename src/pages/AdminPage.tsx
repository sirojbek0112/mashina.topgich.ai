import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Database,
  History,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { getRegionLabel } from '../shared/constants.ts';
import type { AdminStats, AuditLogEntry, CarListing, PlatformSettings, User, UserRole } from '../shared/types.ts';

interface AdminOverviewResponse {
  stats: AdminStats;
  users: Array<User & { listingsCount: number }>;
  listings: CarListing[];
  aiScans: Array<{
    id: number;
    user_name: string | null;
    brand: string;
    model: string;
    estimated_year: number;
    body_type: string;
    confidence: number;
    mode: string;
    created_at: string;
  }>;
  settings: PlatformSettings;
  auditLogs: AuditLogEntry[];
}

export const AdminPage: React.FC = () => {
  const { lang, t, user, token, setSession, apiFetch, navigate, notify } = useApp();

  const [bootstrap, setBootstrap] = useState<{
    superAdminClaimed: boolean;
    adminClaimed: boolean;
    hasEnvPasscode: boolean;
  } | null>(null);
  const [claimName, setClaimName] = useState(user?.name || 'Super Admin');
  const [claimEmail, setClaimEmail] = useState(user?.email || '');
  const [claimPassword, setClaimPassword] = useState('');
  const [passcode, setPasscode] = useState('');

  const [tab, setTab] = useState<'listings' | 'users' | 'ai' | 'settings' | 'audit'>('listings');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const isSuperAdmin = user?.role === 'super_admin';
  const isAdminOrSuper = user?.role === 'admin' || user?.role === 'super_admin';

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/bootstrap-status');
      const data = await res.json();
      setBootstrap(data);
    } catch {
      setBootstrap({ superAdminClaimed: false, adminClaimed: false, hasEnvPasscode: false });
    }
  }, []);

  const loadOverview = useCallback(async () => {
    if (!token || !isAdminOrSuper) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<AdminOverviewResponse>('/api/admin/overview');
      setOverview(data);
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, isAdminOrSuper, notify, token]);

  useEffect(() => {
    loadBootstrap();
    loadOverview();
  }, [loadBootstrap, loadOverview]);

  const handleClaimSuperAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ user: User; token: string }>('/api/admin/claim', {
        method: 'POST',
        body: JSON.stringify({
          name: claimName,
          email: claimEmail,
          password: claimPassword,
          passcode,
        }),
      });
      setSession(res.user, res.token);
      notify('Super Admin hisobi faollashtirildi', 'success');
      loadBootstrap();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleStatusChange = async (carId: number, status: 'approved' | 'flagged') => {
    try {
      await apiFetch(`/api/admin/cars/${carId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      loadOverview();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteCar = async (carId: number) => {
    try {
      await apiFetch(`/api/cars/${carId}`, { method: 'DELETE' });
      loadOverview();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleChangeUserRole = async (targetUser: User, nextRole: UserRole) => {
    try {
      await apiFetch(`/api/admin/users/${targetUser.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      notify(`${targetUser.name} roli "${nextRole}" ga o'zgartirildi`, 'success');
      loadOverview();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleToggleSuspend = async (targetUser: User) => {
    try {
      await apiFetch(`/api/admin/users/${targetUser.id}/suspend`, {
        method: 'PATCH',
        body: JSON.stringify({ isSuspended: !targetUser.isSuspended }),
      });
      notify(
        !targetUser.isSuspended ? `${targetUser.name} bloklandi` : `${targetUser.name} blokdan chiqarildi`,
        'success'
      );
      loadOverview();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteUser = async (targetUser: User) => {
    try {
      await apiFetch(`/api/admin/users/${targetUser.id}`, { method: 'DELETE' });
      notify(`${targetUser.name} hisobi o'chirildi`, 'success');
      loadOverview();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleUpdateSetting = async (patch: Partial<PlatformSettings>) => {
    try {
      const res = await apiFetch<{ settings: PlatformSettings }>('/api/super-admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setOverview((prev) => (prev ? { ...prev, settings: res.settings } : prev));
      notify('Platforma sozlamalari yangilandi', 'success');
      loadOverview();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleApproveAllPending = async () => {
    try {
      const res = await apiFetch<{ approvedCount: number }>('/api/super-admin/approve-all-pending', {
        method: 'POST',
      });
      notify(`${res.approvedCount} ta e'lon tasdiqlandi`, 'success');
      loadOverview();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDemoReset = async () => {
    try {
      await apiFetch('/api/super-admin/demo-reset', { method: 'POST' });
      notify('Demo katalog qayta tiklandi', 'success');
      loadOverview();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleDemoClear = async () => {
    try {
      await apiFetch('/api/super-admin/demo-clear', { method: 'DELETE' });
      notify("Demo e'lonlar o'chirildi", 'success');
      loadOverview();
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  // Show claim / auth gate if user is not admin or super_admin
  if (!user || !isAdminOrSuper) {
    const canClaim = bootstrap && (!bootstrap.superAdminClaimed || bootstrap.hasEnvPasscode);
    return (
      <div className="max-w-lg mx-auto px-4 py-14">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 space-y-5">
          <div className="w-11 h-11 rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#101828]">
              {canClaim ? t('adminClaimTitle') : t('adminTitle')}
            </h1>
            <p className="text-sm text-[#64748B] mt-1">
              {canClaim
                ? t('adminClaimDesc')
                : 'Administrator yoki Super Admin hisobi bilan tizimga kiring.'}
            </p>
          </div>

          {canClaim ? (
            <form onSubmit={handleClaimSuperAdmin} className="space-y-4">
              {bootstrap?.hasEnvPasscode && (
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Admin Passcode</label>
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

              {(!bootstrap?.hasEnvPasscode || !user) && (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[#64748B] mb-1">Ism</label>
                    <input
                      type="text"
                      required
                      value={claimName}
                      onChange={(e) => setClaimName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748B] mb-1">Email</label>
                    <input
                      type="email"
                      required
                      value={claimEmail}
                      onChange={(e) => setClaimEmail(e.target.value)}
                      placeholder="superadmin@applo.uz"
                      className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#64748B] mb-1">Parol (min 6 belgi)</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={claimPassword}
                      onChange={(e) => setClaimPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
              >
                {t('adminClaimTitle')}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => navigate('auth', { authMode: 'login' })}
              className="w-full py-3 rounded-xl bg-[#101828] text-white text-sm font-semibold cursor-pointer"
            >
              {t('navLogin')}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            {isSuperAdmin ? t('superAdminRoleBadge') : t('adminRoleBadge')} · {user.email}
          </div>
          <h1 className="font-display text-3xl font-extrabold text-[#101828] mt-1">
            {isSuperAdmin ? t('superAdminTitle') : t('adminTitle')}
          </h1>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200/80">
          {(
            [
              ['listings', t('adminListings')],
              ['users', t('adminUsers')],
              ['ai', t('adminAiStats')],
              ...(isSuperAdmin
                ? [
                    ['settings', t('superAdminSettings')] as const,
                    ['audit', t('superAdminAudit')] as const,
                  ]
                : []),
            ] as Array<[typeof tab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                tab === key ? 'bg-[#101828] text-white' : 'text-[#64748B] hover:text-[#101828]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Metrics Row */}
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5">
            <div className="text-xs text-[#64748B]">{t('adminUsers')}</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#101828] tabular-nums">
              {overview.stats.totalUsers}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5">
            <div className="text-xs text-[#64748B]">E‘lonlar (Haqiqiy / Demo)</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#101828] tabular-nums">
              {overview.stats.realListings} / {overview.stats.demoListings}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5">
            <div className="text-xs text-[#64748B]">Kutilayotgan / Shubhali</div>
            <div className="mt-1 font-display text-2xl font-bold text-amber-600 tabular-nums">
              {overview.stats.pendingListings + overview.stats.flaggedListings}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5">
            <div className="text-xs text-[#64748B]">AI qidiruvlar (Live / Demo)</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#2563EB] tabular-nums">
              {overview.stats.liveAiScans} / {overview.stats.demoAiScans}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5">
            <div className="text-xs text-[#64748B]">{t('navChat')}</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#101828] tabular-nums">
              {overview.stats.totalConversations}
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="h-64 bg-white rounded-2xl border border-slate-200 animate-pulse" />
      ) : overview && tab === 'listings' ? (
        <div className="space-y-4">
          {isSuperAdmin && overview.stats.pendingListings > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleApproveAllPending}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                Barcha kutilayotgan e‘lonlarni tasdiqlash ({overview.stats.pendingListings})
              </button>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F5F7FB] text-xs text-[#64748B]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Avtomobil</th>
                  <th className="px-4 py-3 font-semibold">Sotuvchi</th>
                  <th className="px-4 py-3 font-semibold text-right">Narx</th>
                  <th className="px-4 py-3 font-semibold">Holat</th>
                  <th className="px-4 py-3 font-semibold text-right">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.listings.map((car) => (
                  <tr key={car.id} className="hover:bg-[#F5F7FB]/60">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => navigate('car-detail', { carId: car.id })}
                        className="font-semibold text-[#101828] hover:text-[#2563EB] text-left cursor-pointer"
                      >
                        {car.brand} {car.model} ({car.year})
                      </button>
                      <div className="text-xs text-[#64748B]">
                        {getRegionLabel(car.region, lang)} · {car.isDemo ? 'Demo' : 'Haqiqiy'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{car.sellerName}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      ${car.priceUsd.toLocaleString('en-US')}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {car.status === 'approved' && <span className="text-emerald-600">Tasdiqlangan</span>}
                      {car.status === 'pending' && <span className="text-amber-600">Kutilmoqda</span>}
                      {car.status === 'flagged' && <span className="text-red-600">Shubhali</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStatusChange(car.id, 'approved')}
                          title={t('adminApprove')}
                          className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(car.id, 'flagged')}
                          title={t('adminFlag')}
                          className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 cursor-pointer"
                        >
                          <AlertTriangle className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCar(car.id)}
                          title={t('adminDelete')}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : overview && tab === 'users' ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-[#F5F7FB] text-xs text-[#64748B]">
              <tr>
                <th className="px-4 py-3 font-semibold">Foydalanuvchi</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Hudud</th>
                <th className="px-4 py-3 font-semibold">Holat</th>
                <th className="px-4 py-3 font-semibold text-right">E‘lonlar</th>
                <th className="px-4 py-3 font-semibold text-right">Rol</th>
                {isSuperAdmin && <th className="px-4 py-3 font-semibold text-right">Boshqaruv</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {overview.users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold text-[#101828]">{u.name}</td>
                  <td className="px-4 py-3 text-xs text-[#64748B]">{u.email}</td>
                  <td className="px-4 py-3 text-xs text-[#64748B]">{getRegionLabel(u.region, lang)}</td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    {u.isSuspended ? (
                      <span className="text-red-600">{t('suspendedLabel')}</span>
                    ) : (
                      <span className="text-emerald-600">{t('activeLabel')}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{u.listingsCount}</td>
                  <td className="px-4 py-3 text-right">
                    {isSuperAdmin ? (
                      <select
                        value={u.role}
                        onChange={(e) => handleChangeUserRole(u, e.target.value as UserRole)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-[#F5F7FB] text-xs font-semibold text-[#101828]"
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                        <option value="super_admin">super_admin</option>
                      </select>
                    ) : (
                      <span className="text-xs font-semibold text-[#64748B]">{u.role}</span>
                    )}
                  </td>
                  {isSuperAdmin && (
                    <td className="px-4 py-3 text-right">
                      {u.role !== 'super_admin' && u.id !== user.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleSuspend(u)}
                            title={u.isSuspended ? t('unsuspendUser') : t('suspendUser')}
                            className={`p-1.5 rounded-lg cursor-pointer ${
                              u.isSuspended
                                ? 'text-emerald-600 hover:bg-emerald-50'
                                : 'text-amber-600 hover:bg-amber-50'
                            }`}
                          >
                            {u.isSuspended ? <UserCheck className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u)}
                            title={t('adminDelete')}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-[#64748B]">—</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : overview && tab === 'ai' ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-[#F5F7FB] text-xs text-[#64748B]">
              <tr>
                <th className="px-4 py-3 font-semibold">Aniqlangan avtomobil</th>
                <th className="px-4 py-3 font-semibold">Foydalanuvchi</th>
                <th className="px-4 py-3 font-semibold">Rejim</th>
                <th className="px-4 py-3 font-semibold text-right">Ishonchlilik</th>
                <th className="px-4 py-3 font-semibold text-right">Vaqt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {overview.aiScans.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-[#64748B]">
                    Hozircha AI qidiruvlar qayd etilmagan.
                  </td>
                </tr>
              ) : (
                overview.aiScans.map((scan) => (
                  <tr key={scan.id}>
                    <td className="px-4 py-3 font-semibold text-[#101828]">
                      {scan.brand} {scan.model} ({scan.estimated_year}) · {scan.body_type}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{scan.user_name || 'Mehmon'}</td>
                    <td className="px-4 py-3 text-xs font-medium">
                      {scan.mode === 'live_ai' ? 'Live Gemini AI' : 'Demo'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{scan.confidence}%</td>
                    <td className="px-4 py-3 text-right text-xs text-[#64748B] tabular-nums">
                      {scan.created_at}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : overview && tab === 'settings' && isSuperAdmin ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <Settings className="w-5 h-5 text-[#2563EB]" />
              <h2 className="font-display text-lg font-bold text-[#101828]">{t('superAdminSettings')}</h2>
            </div>

            <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
              <div>
                <div className="text-sm font-semibold text-[#101828]">Yangi e‘lonlarni majburiy tekshiruvdan o‘tkazish</div>
                <div className="text-xs text-[#64748B]">Yoqilganda yangi e‘lonlar admin tasdiqlamaguncha kutilmoqda holatida turadi.</div>
              </div>
              <input
                type="checkbox"
                checked={overview.settings.requireListingApproval}
                onChange={(e) => handleUpdateSetting({ requireListingApproval: e.target.checked })}
                className="w-5 h-5 accent-[#2563EB]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 py-2 border-t border-slate-100 cursor-pointer">
              <div>
                <div className="text-sm font-semibold text-[#101828]">Yangi foydalanuvchilar ro‘yxatdan o‘tishi</div>
                <div className="text-xs text-[#64748B]">O‘chirilsa yangi akkaunt ochish vaqtincha yopiladi.</div>
              </div>
              <input
                type="checkbox"
                checked={overview.settings.allowNewRegistrations}
                onChange={(e) => handleUpdateSetting({ allowNewRegistrations: e.target.checked })}
                className="w-5 h-5 accent-[#2563EB]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 py-2 border-t border-slate-100 cursor-pointer">
              <div>
                <div className="text-sm font-semibold text-[#101828]">Live AI Vision xizmatini yoqish</div>
                <div className="text-xs text-[#64748B]">O‘chirilsa barcha AI skaner so‘rovlari xavfsiz Demo rejimga o‘tadi.</div>
              </div>
              <input
                type="checkbox"
                checked={overview.settings.aiEnabled}
                onChange={(e) => handleUpdateSetting({ aiEnabled: e.target.checked })}
                className="w-5 h-5 accent-[#2563EB]"
              />
            </label>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 space-y-5">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <Database className="w-5 h-5 text-[#2563EB]" />
              <h2 className="font-display text-lg font-bold text-[#101828]">Demo katalog boshqaruvi</h2>
            </div>

            <p className="text-sm text-[#64748B] leading-relaxed">
              Platformadagi demo e‘lonlarni asl holatiga qaytarishingiz yoki ishlab chiqarish muhiti uchun tozalashingiz mumkin. Haqiqiy foydalanuvchi e‘lonlariga ta‘sir qilmaydi.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleDemoReset}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#101828] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Demo katalogni tiklash</span>
              </button>
              <button
                type="button"
                onClick={handleDemoClear}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Demo e‘lonlarni o‘chirish</span>
              </button>
            </div>
          </div>
        </div>
      ) : overview && tab === 'audit' && isSuperAdmin ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 overflow-x-auto">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <History className="w-4 h-4 text-[#2563EB]" />
            <h2 className="font-display text-sm font-bold text-[#101828]">{t('superAdminAudit')}</h2>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-[#F5F7FB] text-xs text-[#64748B]">
              <tr>
                <th className="px-4 py-3 font-semibold">Ijrochi</th>
                <th className="px-4 py-3 font-semibold">Amal</th>
                <th className="px-4 py-3 font-semibold">Obyekt</th>
                <th className="px-4 py-3 font-semibold">Tafsilot</th>
                <th className="px-4 py-3 font-semibold text-right">Vaqt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {overview.auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-[#64748B]">
                    Audit jurnali bo‘sh.
                  </td>
                </tr>
              ) : (
                overview.auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 font-semibold text-[#101828]">{log.actorName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[#2563EB]">{log.action}</td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">
                      {log.targetType} #{log.targetId}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{log.details}</td>
                    <td className="px-4 py-3 text-right text-xs text-[#64748B] tabular-nums">{log.createdAt}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
};
