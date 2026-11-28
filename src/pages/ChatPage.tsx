import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CarFront,
  MessageSquare,
  Search,
  Send,
  Share2,
  Star,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { getRegionLabel } from '../shared/constants.ts';
import type { CarListing, ChatMessage, ChatPerson, Conversation } from '../shared/types.ts';

type SidebarTab = 'chats' | 'people' | 'favorites';

export const ChatPage: React.FC = () => {
  const { lang, t, user, token, activeConversationId, apiFetch, navigate, refreshUnreadCount, notify } = useApp();

  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('people');
  const [tabInitialized, setTabInitialized] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [people, setPeople] = useState<ChatPerson[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(activeConversationId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [sending, setSending] = useState(false);

  const [sharePickerOpen, setSharePickerOpen] = useState(false);
  const [allCars, setAllCars] = useState<CarListing[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);
  const selectedIdRef = useRef<number | null>(selectedId);
  selectedIdRef.current = selectedId;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadConversations = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ conversations: Conversation[] }>('/api/chat/conversations');
      const list = data.conversations || [];
      setConversations(list);
      if (!selectedIdRef.current && list.length > 0) {
        setSelectedId(list[0].id);
      }
      setTabInitialized((prev) => {
        if (!prev) {
          setSidebarTab(list.length > 0 || activeConversationId ? 'chats' : 'people');
        }
        return true;
      });
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setLoadingConvs(false);
    }
  }, [activeConversationId, apiFetch, notify, token]);

  const loadPeople = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ users: ChatPerson[] }>('/api/chat/users');
      setPeople(data.users || []);
    } catch {
      // ignore transient error
    }
  }, [apiFetch, token]);

  const loadMessages = useCallback(async () => {
    if (!token || !selectedId) return;
    try {
      const data = await apiFetch<{ messages: ChatMessage[] }>(`/api/chat/conversations/${selectedId}/messages`);
      setMessages(data.messages || []);
      refreshUnreadCount();
    } catch {
      // ignore polling error
    }
  }, [apiFetch, refreshUnreadCount, selectedId, token]);

  useEffect(() => {
    loadConversations();
    loadPeople();
  }, [loadConversations, loadPeople]);

  useEffect(() => {
    if (activeConversationId) {
      setSelectedId(activeConversationId);
      setSidebarTab('chats');
    }
  }, [activeConversationId]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, selectedId]);

  // Real-time SSE stream for instant messages and live new-user directory updates
  useEffect(() => {
    if (!token) return;
    const abort = new AbortController();

    const connectStream = async () => {
      try {
        const res = await fetch('/api/chat/stream', {
          headers: { Authorization: `Bearer ${token}` },
          signal: abort.signal,
        });
        if (!res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';

          for (const frame of frames) {
            if (frame.includes('event: directory_updated')) {
              loadPeople();
              loadConversations();
              continue;
            }
            if (!frame.includes('event: message')) continue;
            const dataLine = frame.split('\n').find((l) => l.startsWith('data: '));
            if (!dataLine) continue;
            try {
              const payload = JSON.parse(dataLine.slice(6)) as {
                conversationId: number;
                message: ChatMessage;
              };
              if (payload.conversationId === selectedIdRef.current) {
                setMessages((prev) =>
                  prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message]
                );
              }
              loadConversations();
              refreshUnreadCount();
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
      } catch {
        // stream closed or aborted
      }
    };

    connectStream();
    const fallbackTimer = setInterval(() => {
      loadPeople();
      loadConversations();
      if (selectedIdRef.current) loadMessages();
    }, 6000);

    return () => {
      abort.abort();
      clearInterval(fallbackTimer);
    };
  }, [loadConversations, loadMessages, loadPeople, refreshUnreadCount, token]);

  if (!token || !user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-8 space-y-4">
          <MessageSquare className="w-10 h-10 text-[#2563EB] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#101828]">{t('chatTitle')}</h1>
          <p className="text-sm text-[#64748B]">
            {lang === 'ru'
              ? 'Войдите или зарегистрируйтесь, чтобы находить реальных людей на платформе и переписываться в реальном времени.'
              : lang === 'en'
                ? 'Sign in or register to find real people on the platform and chat in real time.'
                : "Saytdagi haqiqiy odamlarni topish va real vaqt rejimida yozishish uchun tizimga kiring yoki ro‘yxatdan o‘ting."}
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('auth', { authMode: 'login' })}
              className="px-6 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold cursor-pointer"
            >
              {t('navLogin')}
            </button>
            <button
              type="button"
              onClick={() => navigate('auth', { authMode: 'register' })}
              className="px-6 py-2.5 rounded-xl border border-slate-200 text-[#101828] text-sm font-semibold cursor-pointer"
            >
              {t('navRegister')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleStartDirectChat = async (personId: number) => {
    try {
      const data = await apiFetch<{ conversationId: number }>('/api/chat/conversations', {
        method: 'POST',
        body: JSON.stringify({ sellerId: personId }),
      });
      await loadConversations();
      setSelectedId(data.conversationId);
      setSidebarTab('chats');
      setTimeout(() => composerInputRef.current?.focus(), 60);
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleToggleFavoritePerson = async (contactId: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res = await apiFetch<{ isFavorite: boolean }>(`/api/chat/favorites/${contactId}`, {
        method: 'POST',
      });
      setPeople((prev) =>
        prev.map((p) => (p.id === contactId ? { ...p, isFavorite: res.isFavorite } : p))
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.otherUser.id === contactId
            ? { ...c, otherUser: { ...c.otherUser, isFavorite: res.isFavorite } }
            : c
        )
      );
    } catch (err: any) {
      notify(err.message, 'error');
    }
  };

  const handleSend = async (e?: React.FormEvent, sharedCarId?: number) => {
    if (e) e.preventDefault();
    if (!selectedId || sending) return;
    if (!draft.trim() && !sharedCarId) return;

    setSending(true);
    try {
      const res = await apiFetch<{ message: ChatMessage }>(`/api/chat/conversations/${selectedId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: draft.trim(), sharedCarId }),
      });
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setDraft('');
      setSharePickerOpen(false);
      loadConversations();
    } catch (err: any) {
      notify(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const openSharePicker = async () => {
    setSharePickerOpen(true);
    if (allCars.length === 0) {
      try {
        const res = await apiFetch<{ cars: CarListing[] }>('/api/cars?includeDemo=false');
        if (res.cars.length > 0) {
          setAllCars(res.cars.slice(0, 12));
        } else {
          const allRes = await apiFetch<{ cars: CarListing[] }>('/api/cars');
          setAllCars(allRes.cars.slice(0, 12));
        }
      } catch {
        // ignore
      }
    }
  };

  const activeConv = conversations.find((c) => c.id === selectedId);
  const qLower = searchQuery.trim().toLowerCase();

  const favoritePeople = people.filter((p) => p.isFavorite);

  const filteredConversations = conversations.filter((c) => {
    if (!qLower) return true;
    return (
      c.otherUser.name.toLowerCase().includes(qLower) ||
      (c.otherUser.phone || '').toLowerCase().includes(qLower) ||
      getRegionLabel(c.otherUser.region, lang).toLowerCase().includes(qLower) ||
      (c.carTitle || '').toLowerCase().includes(qLower) ||
      (c.lastMessage || '').toLowerCase().includes(qLower)
    );
  });

  const filteredPeople = people.filter((p) => {
    if (sidebarTab === 'favorites' && !p.isFavorite) return false;
    if (!qLower) return true;
    return (
      p.name.toLowerCase().includes(qLower) ||
      p.email.toLowerCase().includes(qLower) ||
      p.phone.toLowerCase().includes(qLower) ||
      getRegionLabel(p.region, lang).toLowerCase().includes(qLower)
    );
  });

  const labelChats = lang === 'ru' ? 'Диалоги' : lang === 'en' ? 'Chats' : 'Suhbatlar';
  const labelPeople = lang === 'ru' ? 'Люди' : lang === 'en' ? 'People' : 'Odamlar';
  const labelFavorites = lang === 'ru' ? 'Избранные' : lang === 'en' ? 'Favorites' : 'Sevimlilar';
  const labelWrite = lang === 'ru' ? 'Написать' : lang === 'en' ? 'Message' : 'Yozish';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#101828]">{t('chatTitle')}</h1>
          <p className="text-xs text-[#64748B] mt-1">
            {lang === 'ru'
              ? `Вы вошли как ${user.name} — другие пользователи могут найти вас по имени или email`
              : lang === 'en'
                ? `Signed in as ${user.name} — other users can find you by name or email`
                : `Sizning profilingiz: ${user.name} — boshqa foydalanuvchilar sizni ism yoki email orqali topa oladi`}
          </p>
        </div>
        <div className="text-xs font-medium text-[#64748B]">
          {people.length}{' '}
          {lang === 'ru'
            ? 'зарегистрированных пользователей'
            : lang === 'en'
              ? 'registered users'
              : "ta ro‘yxatdan o‘tgan odam"}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[600px]">
        {/* Left: Chats / People / Favorites Sidebar */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200/80 flex flex-col max-h-[600px]">
          <div className="p-3 border-b border-slate-100 space-y-2.5">
            {/* 3-tab Switch: Chats / People / Favorites */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F5F7FB] rounded-xl border border-slate-200/70">
              <button
                type="button"
                onClick={() => setSidebarTab('chats')}
                className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  sidebarTab === 'chats' ? 'bg-white text-[#101828] shadow-xs' : 'text-[#64748B] hover:text-[#101828]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{labelChats} ({conversations.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('people')}
                className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  sidebarTab === 'people' ? 'bg-white text-[#101828] shadow-xs' : 'text-[#64748B] hover:text-[#101828]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{labelPeople} ({people.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('favorites')}
                className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  sidebarTab === 'favorites' ? 'bg-white text-[#101828] shadow-xs' : 'text-[#64748B] hover:text-[#101828]'
                }`}
              >
                <Star className={`w-3.5 h-3.5 shrink-0 ${favoritePeople.length > 0 ? 'text-amber-500 fill-amber-400' : ''}`} />
                <span className="truncate">{labelFavorites} ({favoritePeople.length})</span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'ru'
                    ? 'Поиск человека по имени, email или телефону...'
                    : lang === 'en'
                      ? 'Search person by name, email, or phone...'
                      : 'Ism, email, telefon yoki hudud bo‘yicha qidirish...'
                }
                className="w-full pl-8 pr-8 py-2 rounded-lg bg-[#F5F7FB] border border-slate-200/80 text-xs text-[#101828] focus:outline-none focus:border-[#2563EB]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#101828] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Favorites Strip (always 1-tap without searching) */}
            {favoritePeople.length > 0 && (
              <div className="pt-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] mb-1.5 px-0.5">
                  {lang === 'ru'
                    ? 'Быстрый доступ (избранные)'
                    : lang === 'en'
                      ? 'Quick Favorites'
                      : 'Tezkor sevimli odamlar'}
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {favoritePeople.map((fav) => (
                    <button
                      key={`quick-fav-${fav.id}`}
                      type="button"
                      onClick={() => handleStartDirectChat(fav.id)}
                      title={fav.name}
                      className="shrink-0 flex flex-col items-center gap-1 w-14 group cursor-pointer"
                    >
                      <div className="relative w-10 h-10 rounded-full bg-[#F5F7FB] border border-amber-300 overflow-hidden flex items-center justify-center group-hover:border-[#2563EB] transition-colors">
                        {fav.avatarUrl ? (
                          <img src={fav.avatarUrl} alt={fav.name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold text-[#101828]">
                            {fav.name.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-[#101828] group-hover:text-[#2563EB] truncate w-full text-center">
                        {fav.name.split(' ')[0]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {sidebarTab === 'chats' ? (
              loadingConvs && !tabInitialized ? (
                <div className="p-6 space-y-3 animate-pulse">
                  <div className="h-14 bg-slate-100 rounded-xl" />
                  <div className="h-14 bg-slate-100 rounded-xl" />
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#64748B] space-y-3">
                  <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
                  <p>
                    {qLower
                      ? lang === 'ru'
                        ? 'Совпадений в диалогах не найдено'
                        : lang === 'en'
                          ? 'No matching conversations'
                          : 'Qidiruv bo‘yicha suhbat topilmadi'
                      : lang === 'ru'
                        ? 'Пока нет активных диалогов. Выберите человека во вкладке «Люди»!'
                        : lang === 'en'
                          ? 'No chats yet. Pick a person in People to start talking!'
                          : 'Hozircha suhbatlar yo‘q. «Odamlar» bo‘limidan istalgan kishini tanlab yozing!'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSidebarTab('people')}
                    className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold cursor-pointer"
                  >
                    {lang === 'ru' ? 'Показать всех людей' : lang === 'en' ? 'Browse All People' : 'Barcha odamlarni ko‘rish'}
                  </button>
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const active = conv.id === selectedId;
                  return (
                    <div
                      key={conv.id}
                      onClick={() => setSelectedId(conv.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedId(conv.id);
                      }}
                      className={`w-full text-left p-4 flex items-start gap-3 transition-colors cursor-pointer ${
                        active ? 'bg-[#2563EB]/5' : 'hover:bg-[#F5F7FB]'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-xl bg-[#F5F7FB] overflow-hidden border border-slate-200 shrink-0 flex items-center justify-center">
                        {conv.carImage ? (
                          <img src={conv.carImage} alt="" className="w-full h-full object-cover" />
                        ) : conv.otherUser.avatarUrl ? (
                          <img src={conv.otherUser.avatarUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="font-display font-bold text-sm text-[#2563EB]">
                            {conv.otherUser.name.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-sm text-[#101828] truncate">
                            {conv.otherUser.name}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => handleToggleFavoritePerson(conv.otherUser.id, e)}
                              title={lang === 'ru' ? 'В избранное' : lang === 'en' ? 'Favorite' : 'Sevimlilarga qo‘shish'}
                              className="p-1 rounded-md hover:bg-slate-200/70 text-[#64748B] cursor-pointer"
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  conv.otherUser.isFavorite ? 'text-amber-500 fill-amber-400' : 'text-slate-300'
                                }`}
                              />
                            </button>
                            {conv.unreadCount > 0 && (
                              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#2563EB] text-white text-[11px] font-mono font-semibold flex items-center justify-center tabular-nums">
                                {conv.unreadCount}
                              </span>
                            )}
                          </div>
                        </div>
                        {conv.carTitle && (
                          <div className="text-xs font-medium text-[#2563EB] truncate">{conv.carTitle}</div>
                        )}
                        <div className="text-xs text-[#64748B] truncate mt-0.5">
                          {conv.lastMessage || getRegionLabel(conv.otherUser.region, lang)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )
            ) : filteredPeople.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#64748B] space-y-2">
                <Users className="w-8 h-8 text-slate-300 mx-auto" />
                <p>
                  {sidebarTab === 'favorites'
                    ? lang === 'ru'
                      ? 'Список избранных пуст. Нажмите звёздочку рядом с нужным человеком.'
                      : lang === 'en'
                        ? 'No favorites yet. Click the star next to anyone to pin them here.'
                        : 'Sevimlilar ro‘yxati bo‘sh. Tez topish uchun kerakli odam yonidagi yulduzchani bosing.'
                    : qLower
                      ? lang === 'ru'
                        ? 'По вашему запросу человек не найден'
                        : lang === 'en'
                          ? 'No matching people found'
                          : 'Qidiruv bo‘yicha odam topilmadi'
                      : lang === 'ru'
                        ? 'Пока нет других зарегистрированных пользователей. Когда кто-то зарегистрируется, он сразу появится здесь!'
                        : lang === 'en'
                          ? 'No other registered users yet. Anyone who signs up appears here automatically!'
                          : "Hozircha boshqa ro‘yxatdan o‘tgan foydalanuvchilar yo‘q. Kimdir ro‘yxatdan o‘tishi bilan shu yerda darhol ko‘rinadi!"}
                </p>
              </div>
            ) : (
              filteredPeople.map((person) => (
                <div
                  key={person.id}
                  onClick={() => handleStartDirectChat(person.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handleStartDirectChat(person.id);
                  }}
                  className="p-4 flex items-center justify-between gap-2.5 hover:bg-[#F5F7FB] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#F5F7FB] border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                      {person.avatarUrl ? (
                        <img src={person.avatarUrl} alt={person.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="font-display font-bold text-sm text-[#2563EB]">
                          {person.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-[#101828] truncate">{person.name}</div>
                      <div className="text-xs text-[#64748B] truncate">
                        {getRegionLabel(person.region, lang)}
                        {person.phone ? ` · ${person.phone}` : ''}
                      </div>
                      <div className="text-[11px] text-[#64748B]/80 truncate">
                        {person.email}
                        {person.listingsCount > 0 ? ` · ${person.listingsCount} e'lon` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => handleToggleFavoritePerson(person.id, e)}
                      title={
                        person.isFavorite
                          ? lang === 'ru'
                            ? 'Убрать из избранного'
                            : lang === 'en'
                              ? 'Remove favorite'
                              : 'Sevimlilardan olish'
                          : lang === 'ru'
                            ? 'Добавить в избранное'
                            : lang === 'en'
                              ? 'Add to favorites'
                              : 'Sevimlilarga qo‘shish'
                      }
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-white cursor-pointer"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          person.isFavorite ? 'text-amber-500 fill-amber-400' : 'text-slate-300 hover:text-amber-400'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartDirectChat(person.id);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      {labelWrite}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Right: Active Thread */}
        <div className="lg:col-span-8 flex flex-col h-[600px]">
          {activeConv ? (
            <>
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#F5F7FB] border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                    {activeConv.otherUser.avatarUrl ? (
                      <img src={activeConv.otherUser.avatarUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <UserIcon className="w-5 h-5 text-[#64748B]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-base text-[#101828] truncate">
                      {activeConv.otherUser.name}
                    </div>
                    <div className="text-xs text-[#64748B] truncate">
                      {getRegionLabel(activeConv.otherUser.region, lang)}
                      {activeConv.otherUser.phone ? ` · ${activeConv.otherUser.phone}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleFavoritePerson(activeConv.otherUser.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      activeConv.otherUser.isFavorite
                        ? 'border-amber-300 bg-amber-50 text-amber-700'
                        : 'border-slate-200 bg-white text-[#64748B] hover:text-[#101828]'
                    }`}
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        activeConv.otherUser.isFavorite ? 'text-amber-500 fill-amber-400' : ''
                      }`}
                    />
                    <span className="hidden sm:inline">
                      {activeConv.otherUser.isFavorite
                        ? lang === 'ru'
                          ? 'В избранном'
                          : lang === 'en'
                            ? 'Favorited'
                            : 'Sevimlida'
                        : lang === 'ru'
                          ? 'В избранное'
                          : lang === 'en'
                            ? 'Favorite'
                            : 'Sevimli'}
                    </span>
                  </button>
                  {activeConv.carId && (
                    <button
                      type="button"
                      onClick={() => navigate('car-detail', { carId: activeConv.carId! })}
                      className="px-3 py-1.5 rounded-lg bg-[#F5F7FB] border border-slate-200 text-xs font-semibold text-[#101828] hover:text-[#2563EB] cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <CarFront className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span className="hidden sm:inline">{activeConv.carTitle}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#F5F7FB]/50">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-sm text-[#64748B] space-y-1.5">
                    <MessageSquare className="w-8 h-8 text-slate-300" />
                    <p>
                      {lang === 'ru'
                        ? `Напишите первое сообщение пользователю ${activeConv.otherUser.name}`
                        : lang === 'en'
                          ? `Send your first message to ${activeConv.otherUser.name}`
                          : `${activeConv.otherUser.name} bilan yozishmani boshlang`}
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const mine = msg.senderId === user.id;
                    return (
                      <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[80%] sm:max-w-[68%] rounded-2xl px-4 py-3 text-sm ${
                            mine
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-white border border-slate-200/90 text-[#101828]'
                          }`}
                        >
                          {!mine && (
                            <div className="text-[11px] font-semibold text-[#2563EB] mb-0.5">{msg.senderName}</div>
                          )}
                          {msg.content && <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>}

                          {msg.sharedCar && (
                            <button
                              type="button"
                              onClick={() => navigate('car-detail', { carId: msg.sharedCar!.id })}
                              className={`mt-2 w-full text-left rounded-xl overflow-hidden border flex items-center gap-3 p-2 cursor-pointer ${
                                mine ? 'bg-white/15 border-white/25 text-white' : 'bg-[#F5F7FB] border-slate-200 text-[#101828]'
                              }`}
                            >
                              <img
                                src={msg.sharedCar.image}
                                alt={msg.sharedCar.model}
                                className="w-16 h-12 rounded-lg object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-display font-bold text-xs truncate">
                                  {msg.sharedCar.brand} {msg.sharedCar.model} · {msg.sharedCar.year}
                                </div>
                                <div className="text-xs font-mono tabular-nums opacity-90">
                                  ${msg.sharedCar.priceUsd.toLocaleString('en-US')}
                                </div>
                              </div>
                            </button>
                          )}
                        </div>
                        <span className="text-[11px] text-[#64748B] mt-1 px-1">{msg.createdAt}</span>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Share Car Picker Drawer */}
              {sharePickerOpen && (
                <div className="border-t border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-[#101828]">{t('chatShareCar')}</span>
                    <button type="button" onClick={() => setSharePickerOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {allCars.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSend(undefined, c.id)}
                        className="shrink-0 w-44 p-2 rounded-xl border border-slate-200 hover:border-[#2563EB] text-left bg-[#F5F7FB] cursor-pointer"
                      >
                        <div className="font-display text-xs font-bold text-[#101828] truncate">
                          {c.brand} {c.model}
                        </div>
                        <div className="text-[11px] font-mono text-[#2563EB] tabular-nums">
                          ${c.priceUsd.toLocaleString('en-US')}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Composer */}
              <form onSubmit={(e) => handleSend(e)} className="p-4 border-t border-slate-200 bg-white flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={openSharePicker}
                  title={t('chatShareCar')}
                  className="p-2.5 rounded-xl border border-slate-200 text-[#64748B] hover:text-[#2563EB] hover:bg-[#F5F7FB] cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <input
                  ref={composerInputRef}
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t('chatPlaceholder')}
                  className="flex-1 rounded-xl border border-slate-200 bg-[#F5F7FB] px-4 py-2.5 text-sm text-[#101828] focus:outline-none focus:border-[#2563EB]"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('chatSend')}</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-sm text-[#64748B] space-y-3">
              <Users className="w-10 h-10 text-slate-300" />
              <p className="max-w-sm">
                {lang === 'ru'
                  ? 'Выберите человека слева в списке «Люди» или «Избранные», чтобы начать живой диалог.'
                  : lang === 'en'
                    ? 'Select anyone from People or Favorites on the left to start a real conversation.'
                    : "Chap tomondagi «Odamlar» yoki «Sevimlilar» ro‘yxatidan suhbatdoshni tanlang va jonli yozishmani boshlang."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
