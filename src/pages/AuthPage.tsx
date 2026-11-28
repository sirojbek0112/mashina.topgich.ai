import React, { useState } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { UZ_REGIONS } from '../shared/constants.ts';
import type { User } from '../shared/types.ts';

export const AuthPage: React.FC = () => {
  const { lang, t, authMode, setSession, apiFetch, navigate, notify } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>(authMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('+998 ');
  const [region, setRegion] = useState('toshkent_sh');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await apiFetch<{ user: User; token: string }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setSession(res.user, res.token);
        notify('Tizimga muvaffaqiyatli kirdingiz', 'success');
        navigate('profile');
      } else {
        const res = await apiFetch<{ user: User; token: string }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password, phone, region }),
        });
        setSession(res.user, res.token);
        notify("Ro'yxatdan o'tish muvaffaqiyatli yakunlandi", 'success');
        navigate('profile');
      }
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white rounded-2xl border border-slate-200/90 p-7 sm:p-8 space-y-6">
        <div className="flex bg-[#F5F7FB] p-1 rounded-xl border border-slate-200/80">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg('');
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-white text-[#101828] shadow-xs' : 'text-[#64748B]'
            }`}
          >
            {t('navLogin')}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg('');
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-white text-[#101828] shadow-xs' : 'text-[#64748B]'
            }`}
          >
            {t('navRegister')}
          </button>
        </div>

        <h1 className="font-display text-2xl font-extrabold text-[#101828]">
          {mode === 'login' ? t('navLogin') : t('navRegister')}
        </h1>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Ism</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sirojbek Umirzoqov"
                className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#64748B] mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#64748B] mb-1">Parol</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm"
            />
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">Telefon</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F5F7FB] px-3.5 py-2.5 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#64748B] mb-1">{t('filterRegion')}</label>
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
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting ? '...' : mode === 'login' ? t('navLogin') : t('navRegister')}
          </button>
        </form>
      </div>
    </div>
  );
};
