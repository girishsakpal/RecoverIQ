import { create } from 'zustand';
import { api, setToken, hasToken, type Case, type LiveEvent, type User } from '../api/client';
import type { WsStatus } from '../api/ws';
import { cacheCases, cachedCases, cacheUser, cachedUser, flush, queued } from './offline';

export type Tab = 'home' | 'audit' | 'sentiment';

interface State {
  user: User | null; cases: Case[]; selected: number | null; tab: Tab; theme: 'dark' | 'light';
  events: LiveEvent[]; wsStatus: WsStatus; flash: string; tick: number; online: boolean; queue: number;
  boot: () => Promise<void>; login: (u: string, p: string) => Promise<void>; logout: () => void;
  load: () => Promise<void>; sync: () => Promise<void>; select: (id: number | null) => void; setTab: (t: Tab) => void;
  toggleTheme: () => void; pushEvent: (e: LiveEvent) => void; setWs: (s: WsStatus) => void; say: (m: string) => void;
  setOnline: (o: boolean) => void;
}

const readTheme = (): 'dark' | 'light' => {
  try { return localStorage.getItem('riq_theme') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; }
};
const initialTheme = readTheme();
document.documentElement.classList.toggle('light', initialTheme === 'light');

export const useStore = create<State>((set, get) => ({
  user: null, cases: [], selected: null, tab: 'home', theme: initialTheme, events: [], wsStatus: 'closed', flash: '', tick: 0,
  online: navigator.onLine, queue: queued(),
  boot: async () => {
    if (!hasToken()) return;
    try { const u = await api.me(); cacheUser(u); set({ user: u }); await get().load(); }
    catch (e) {
      if (e instanceof TypeError && cachedUser()) { set({ user: cachedUser(), cases: cachedCases(), online: false }); return; } // offline start
      setToken('');
    }
  },
  login: async (u, p) => {
    const r = await api.login(u, p); setToken(r.token); cacheUser(r.user); set({ user: r.user }); await get().load();
  },
  logout: () => { setToken(''); cacheUser(null); set({ user: null, cases: [], selected: null, tab: 'home' }); },
  load: async () => {
    try { const c = await api.cases(); cacheCases(c); set({ cases: c, tick: get().tick + 1, online: true }); }
    catch (e) { if (e instanceof TypeError) set({ cases: cachedCases(), online: false }); else throw e; }
  },
  sync: async () => {
    if (!navigator.onLine || !queued()) { set({ queue: queued() }); return; }
    const r = await flush(); set({ queue: queued() });
    if (r.sent || r.dropped) {
      const reason = r.errors.length ? `: ${r.errors[0]}` : '';
      get().say(`Synced ${r.sent} offline update(s)${r.dropped ? `, ${r.dropped} rejected${reason}` : ''}`);
    }
    await get().load().catch(() => undefined);
  },
  select: (id) => set({ selected: id }),
  setTab: (tab) => set({ tab, selected: null }),
  toggleTheme: () => {
    const t = get().theme === 'dark' ? 'light' : 'dark';
    document.documentElement.classList.toggle('light', t === 'light');
    try { localStorage.setItem('riq_theme', t); } catch { /* storage disabled */ }
    set({ theme: t });
  },
  pushEvent: (e) => { set({ events: [e, ...get().events].slice(0, 30) }); void get().load().catch(() => undefined); },
  setWs: (wsStatus) => set({ wsStatus }),
  setOnline: (online) => set({ online }),
  say: (flash) => { set({ flash }); setTimeout(() => { if (get().flash === flash) set({ flash: '' }); }, 4000); },
}));
