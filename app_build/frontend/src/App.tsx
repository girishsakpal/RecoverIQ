import { useEffect } from 'react';
import { LogOut, Moon, Sun } from 'lucide-react';
import { createWsClient } from './api/ws';
import { useStore } from './store/useStore';
import { Login } from './views/Login';
import { Worklist } from './views/Worklist';
import { Dashboard } from './views/Dashboard';
import { CaseDetail } from './views/CaseDetail';
import { PayView } from './views/PayView';
import { AuditPanel } from './panels/AuditPanel';
import { SentimentPanel } from './panels/SentimentPanel';

export default function App() {
  const { user, selected, tab, theme, flash, online, queue, boot, sync, logout, setTab, toggleTheme, pushEvent, setWs, setOnline } = useStore();
  const isPay = location.pathname.startsWith('/pay/');
  useEffect(() => { if (!isPay) void boot(); }, [boot, isPay]);
  useEffect(() => (user && online ? createWsClient(pushEvent, setWs) : undefined), [user, online, pushEvent, setWs]);
  useEffect(() => {
    if (!user) return;
    const up = () => { setOnline(true); void sync(); }, down = () => setOnline(false);
    window.addEventListener('online', up); window.addEventListener('offline', down); void sync();
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, [user, sync, setOnline]);
  if (isPay) return <PayView />;
  if (!user) return <Login />;
  const mgr = user.role !== 'agent';
  return (
    <div className="min-h-screen w-full px-3 py-3 sm:px-5 lg:px-8">
      <nav aria-label="Main navigation" className="card sticky top-0 z-[1100] flex flex-wrap items-center gap-2 sm:gap-3">
        <span className="text-base font-bold tracking-tight">RecoverIQ</span>
        <button type="button" className="btn ghost" aria-current={tab === 'home' && !selected ? 'page' : undefined} onClick={() => setTab('home')}>
          {mgr ? 'Dashboard' : 'Worklist'}
        </button>
        {mgr && (
          <>
            <button type="button" className="btn ghost" aria-current={tab === 'audit' && !selected ? 'page' : undefined} onClick={() => setTab('audit')}>Audit</button>
            <button type="button" className="btn ghost" aria-current={tab === 'sentiment' && !selected ? 'page' : undefined} onClick={() => setTab('sentiment')}>Sentiment</button>
          </>
        )}
        {(!online || queue > 0) && (
          <span role="status" className="badge-warn rounded px-2 py-0.5 text-xs font-semibold num">
            {online ? `Online · ${queue} queued` : `Offline · ${queue} changes queued`}
          </span>
        )}
        <span className="mut ml-auto">{user.username} ({user.role})</span>
        <button type="button" className="btn ghost" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
          {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
        </button>
        <button type="button" className="btn ghost" onClick={logout} aria-label="Log out">
          <LogOut size={16} aria-hidden="true" />
        </button>
      </nav>
      {flash && (
        <div role="status" aria-live="polite" className="banner-warn mb-3">
          {flash}
        </div>
      )}
      <main>
        {selected ? <CaseDetail id={selected} /> : tab === 'audit' ? <AuditPanel /> : tab === 'sentiment' ? <SentimentPanel /> : mgr ? <Dashboard /> : <Worklist />}
      </main>
    </div>
  );
}
