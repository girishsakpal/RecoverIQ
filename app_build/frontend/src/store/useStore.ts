import { create } from 'zustand';
import { api, setToken, hasToken, type Case, type LiveEvent, type User } from '../api/client';
import type { WsStatus } from '../api/ws';

export type Tab = 'home' | 'audit' | 'sentiment';

interface State {
  user: User | null; cases: Case[]; selected: number | null; tab: Tab; theme: 'dark' | 'light';
  events: LiveEvent[]; wsStatus: WsStatus; flash: string; tick: number;
  boot: () => Promise<void>; login: (u: string, p: string) => Promise<void>; logout: () => void;
  load: () => Promise<void>; select: (id: number | null) => void; setTab: (t: Tab) => void;
  toggleTheme: () => void; pushEvent: (e: LiveEvent) => void; setWs: (s: WsStatus) => void; say: (m: string) => void;
}

export const useStore = create<State>((set, get) => ({
  user: null, cases: [], selected: null, tab: 'home', theme: 'dark', events: [], wsStatus: 'closed', flash: '', tick: 0,
  boot: async () => {
    if (!hasToken()) return;
    try { set({ user: await api.me() }); await get().load(); } catch { setToken(''); }
  },
  login: async (u, p) => {
    const r = await api.login(u, p); setToken(r.token); set({ user: r.user }); await get().load();
  },
  logout: () => { setToken(''); set({ user: null, cases: [], selected: null, tab: 'home' }); },
  load: async () => { set({ cases: await api.cases(), tick: get().tick + 1 }); },
  select: (id) => set({ selected: id }),
  setTab: (tab) => set({ tab, selected: null }),
  toggleTheme: () => {
    const t = get().theme === 'dark' ? 'light' : 'dark';
    document.documentElement.className = t; set({ theme: t });
  },
  pushEvent: (e) => { set({ events: [e, ...get().events].slice(0, 30) }); void get().load().catch(() => undefined); },
  setWs: (wsStatus) => set({ wsStatus }),
  say: (flash) => { set({ flash }); setTimeout(() => { if (get().flash === flash) set({ flash: '' }); }, 4000); },
}));
