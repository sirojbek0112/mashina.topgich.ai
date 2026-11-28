import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TRANSLATIONS } from '../i18n/translations.ts';
import type { CarFilters, Language, User } from '../shared/types.ts';

export type AppRoute =
  | 'home'
  | 'marketplace'
  | 'ai-search'
  | 'sell'
  | 'car-detail'
  | 'profile'
  | 'chat'
  | 'about'
  | 'admin'
  | 'auth';

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: string) => string;
  route: AppRoute;
  selectedCarId: number | null;
  editCarId: number | null;
  activeConversationId: number | null;
  authMode: 'login' | 'register';
  navigate: (route: AppRoute, opts?: { carId?: number; editCarId?: number; conversationId?: number; authMode?: 'login' | 'register'; filters?: CarFilters }) => void;
  user: User | null;
  token: string | null;
  setSession: (user: User | null, token: string | null) => void;
  logout: () => Promise<void>;
  apiFetch: <T = any>(url: string, init?: RequestInit) => Promise<T>;
  marketplaceFilters: CarFilters;
  setMarketplaceFilters: React.Dispatch<React.SetStateAction<CarFilters>>;
  aiAvailable: boolean;
  unreadChatCount: number;
  refreshUnreadCount: () => Promise<void>;
  notify: (text: string, type?: 'success' | 'error' | 'info') => void;
  toasts: ToastMessage[];
  dismissToast: (id: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Language>('uz');
  const [route, setRoute] = useState<AppRoute>('home');
  const [selectedCarId, setSelectedCarId] = useState<number | null>(null);
  const [editCarId, setEditCarId] = useState<number | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Auth token kept strictly in React memory (never localStorage/sessionStorage)
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const [marketplaceFilters, setMarketplaceFilters] = useState<CarFilters>({ sort: 'newest', includeDemo: true });
  const [aiAvailable, setAiAvailable] = useState<boolean>(false);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const t = useCallback(
    (key: string) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.uz[key] || key,
    [lang]
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'info') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, type, text }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4000);
    },
    []
  );

  const setSession = useCallback((nextUser: User | null, nextToken: string | null) => {
    setUser(nextUser);
    setToken(nextToken);
    if (!nextUser) {
      setUnreadChatCount(0);
    }
  }, []);

  const apiFetch = useCallback(
    async <T = any>(url: string, init: RequestInit = {}): Promise<T> => {
      const headers = new Headers(init.headers || {});
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (!(init.body instanceof FormData) && !headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [token]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setSession(null, null);
    setRoute('home');
  }, [apiFetch, setSession]);

  const refreshUnreadCount = useCallback(async () => {
    if (!token) {
      setUnreadChatCount(0);
      return;
    }
    try {
      const data = await apiFetch<{ conversations: Array<{ unreadCount: number }> }>('/api/chat/conversations');
      const total = data.conversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
      setUnreadChatCount(total);
    } catch {
      // ignore
    }
  }, [apiFetch, token]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setAiAvailable(Boolean(d.aiAvailable)))
      .catch(() => setAiAvailable(false));
  }, []);

  useEffect(() => {
    refreshUnreadCount();
    if (!token) return;
    const timer = setInterval(refreshUnreadCount, 12000);
    return () => clearInterval(timer);
  }, [refreshUnreadCount, token]);

  const navigate = useCallback(
    (
      nextRoute: AppRoute,
      opts?: {
        carId?: number;
        editCarId?: number;
        conversationId?: number;
        authMode?: 'login' | 'register';
        filters?: CarFilters;
      }
    ) => {
      if (opts?.carId !== undefined) setSelectedCarId(opts.carId);
      if (opts?.editCarId !== undefined) setEditCarId(opts.editCarId);
      else if (nextRoute !== 'sell') setEditCarId(null);
      if (opts?.conversationId !== undefined) setActiveConversationId(opts.conversationId);
      if (opts?.authMode) setAuthMode(opts.authMode);
      if (opts?.filters) setMarketplaceFilters({ sort: 'newest', includeDemo: true, ...opts.filters });
      setRoute(nextRoute);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        t,
        route,
        selectedCarId,
        editCarId,
        activeConversationId,
        authMode,
        navigate,
        user,
        token,
        setSession,
        logout,
        apiFetch,
        marketplaceFilters,
        setMarketplaceFilters,
        aiAvailable,
        unreadChatCount,
        refreshUnreadCount,
        notify,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
