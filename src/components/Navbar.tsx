import React, { useState } from 'react';
import { Menu, MessageSquare, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { useApp, type AppRoute } from '../context/AppContext.tsx';
import type { Language } from '../shared/types.ts';

export const Navbar: React.FC = () => {
  const { lang, setLang, t, route, navigate, user, unreadChatCount, logout } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ key: AppRoute; label: string }> = [
    { key: 'home', label: t('navHome') },
    { key: 'marketplace', label: t('navCars') },
    { key: 'ai-search', label: t('navAiSearch') },
    { key: 'sell', label: t('navSell') },
    { key: 'about', label: t('navAbout') },
  ];

  const handleNav = (r: AppRoute) => {
    navigate(r);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/85 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-element wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#101828] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-md px-1"
        >
          {t('brand')}
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#64748B]">
          {navItems.map((item) => {
            const active = route === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded ${
                  active ? 'text-[#101828] font-semibold' : 'hover:text-[#101828]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-[#2563EB] rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language + Primary Account/Auth action */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <div className="flex items-center bg-[#F5F7FB] border border-slate-200/80 rounded-lg p-0.5 text-xs font-medium">
            {(['uz', 'ru', 'en'] as Language[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`px-2 py-1 rounded-md uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  lang === code ? 'bg-white text-[#101828] shadow-xs font-semibold' : 'text-[#64748B] hover:text-[#101828]'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          {user ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleNav('chat')}
                aria-label={t('navChat')}
                className={`relative p-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  route === 'chat'
                    ? 'border-[#2563EB] bg-[#2563EB]/5 text-[#2563EB]'
                    : 'border-slate-200 text-[#64748B] hover:text-[#101828] hover:bg-[#F5F7FB]'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#2563EB] text-white text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                    {unreadChatCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleNav('admin')}
                aria-label={user.role === 'super_admin' ? t('superAdminRoleBadge') : t('navAdmin')}
                className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  route === 'admin'
                    ? 'border-[#2563EB] bg-[#2563EB]/5 text-[#2563EB]'
                    : 'border-slate-200 text-[#64748B] hover:text-[#101828] hover:bg-[#F5F7FB]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{user.role === 'super_admin' ? t('superAdminRoleBadge') : t('navAdmin')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleNav('profile')}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#101828] text-white hover:bg-[#1E293B] transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span className="max-w-[110px] truncate">{user.name}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('auth', { authMode: 'login' })}
                className="px-3 py-2 text-xs font-semibold text-[#101828] hover:text-[#2563EB] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t('navLogin')}
              </button>
              <button
                type="button"
                onClick={() => navigate('auth', { authMode: 'register' })}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-blue-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
              >
                {t('navRegister')}
              </button>
            </div>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="flex lg:hidden items-center gap-2">
          <button
            type="button"
            onClick={() => setLang(lang === 'uz' ? 'ru' : lang === 'ru' ? 'en' : 'uz')}
            className="px-2.5 py-1.5 rounded-lg bg-[#F5F7FB] border border-slate-200 text-xs font-semibold uppercase text-[#101828]"
          >
            {lang}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Menu"
            className="p-2 rounded-lg border border-slate-200 text-[#101828] hover:bg-[#F5F7FB]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleNav(item.key)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                route === item.key ? 'bg-[#2563EB]/10 text-[#2563EB] font-semibold' : 'text-[#101828] hover:bg-[#F5F7FB]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('profile')}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-[#101828] text-white text-sm font-semibold"
                >
                  {t('navProfile')}
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('chat')}
                  className="py-2.5 px-3 rounded-lg border border-slate-200 text-sm font-medium text-[#101828]"
                >
                  {t('navChat')} {unreadChatCount > 0 ? `(${unreadChatCount})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className="py-2.5 px-3 rounded-lg border border-slate-200 text-sm font-medium text-[#101828]"
                >
                  {t('navAdmin')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="py-2.5 px-3 rounded-lg border border-red-200 text-sm font-medium text-red-600"
                >
                  {t('navLogout')}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    navigate('auth', { authMode: 'login' });
                    setMobileOpen(false);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-lg border border-slate-200 text-sm font-semibold text-[#101828]"
                >
                  {t('navLogin')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigate('auth', { authMode: 'register' });
                    setMobileOpen(false);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
                >
                  {t('navRegister')}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
