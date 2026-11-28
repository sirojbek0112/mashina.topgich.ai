/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Navbar } from './components/Navbar.tsx';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { AiSearchPage } from './pages/AiSearchPage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { CarDetailPage } from './pages/CarDetailPage.tsx';
import { ChatPage } from './pages/ChatPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { MarketplacePage } from './pages/MarketplacePage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { SellCarPage } from './pages/SellCarPage.tsx';

const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`rounded-xl px-4 py-3 text-sm font-medium shadow-lg border flex items-center justify-between gap-3 ${
            toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : toast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-white border-slate-200 text-[#101828]'
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="opacity-60 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

const Footer: React.FC = () => {
  const { t, navigate } = useApp();
  return (
    <footer className="bg-white border-t border-slate-200/80 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="font-display text-lg font-extrabold text-[#101828]">{t('brand')}</div>
          <p className="text-xs text-[#64748B]">{t('footerCopy')}</p>
        </div>

        <nav className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#64748B]">
          <button type="button" onClick={() => navigate('home')} className="hover:text-[#101828] cursor-pointer">
            {t('navHome')}
          </button>
          <button type="button" onClick={() => navigate('marketplace')} className="hover:text-[#101828] cursor-pointer">
            {t('navCars')}
          </button>
          <button type="button" onClick={() => navigate('ai-search')} className="hover:text-[#101828] cursor-pointer">
            {t('navAiSearch')}
          </button>
          <button type="button" onClick={() => navigate('sell')} className="hover:text-[#101828] cursor-pointer">
            {t('navSell')}
          </button>
          <button type="button" onClick={() => navigate('about')} className="hover:text-[#101828] cursor-pointer">
            {t('navAbout')}
          </button>
          <button type="button" onClick={() => navigate('admin')} className="hover:text-[#101828] cursor-pointer">
            {t('navAdmin')}
          </button>
        </nav>
      </div>
    </footer>
  );
};

const AppShell: React.FC = () => {
  const { route } = useApp();
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setBooting(false), 260);
    return () => clearTimeout(timer);
  }, []);

  if (booting) {
    return (
      <div className="min-h-screen bg-[#FFFFFF] flex flex-col items-center justify-center gap-4">
        <div className="font-display text-2xl font-extrabold tracking-tight text-[#101828]">
          APPLO AI
        </div>
        <div className="w-36 h-1 bg-[#F5F7FB] rounded-full overflow-hidden">
          <div className="h-full w-1/2 bg-[#2563EB] rounded-full animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FB] text-[#101828]">
      <Navbar />
      <main className="flex-1">
        {route === 'home' && <HomePage />}
        {route === 'marketplace' && <MarketplacePage />}
        {route === 'ai-search' && <AiSearchPage />}
        {route === 'sell' && <SellCarPage />}
        {route === 'car-detail' && <CarDetailPage />}
        {route === 'profile' && <ProfilePage />}
        {route === 'chat' && <ChatPage />}
        {route === 'about' && <AboutPage />}
        {route === 'admin' && <AdminPage />}
        {route === 'auth' && <AuthPage />}
      </main>
      <Footer />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
