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
      <nav className="card sticky top-0 z-[1100] flex flex-wrap items-center gap-2 sm:gap-3">
        <b>RecoverIQ</b>
        <button className="btn ghost" onClick={() => setTab('home')}>{mgr ? 'Dashboard' : 'Worklist'}</button>
        {mgr && <><button className="btn ghost" onClick={() => setTab('audit')}>Audit</button><button className="btn ghost" onClick={() => setTab('sentiment')}>Sentiment</button></>}
        {(!online || queue > 0) && <span className="rounded px-2 py-0.5 text-xs font-semibold" style={{ background: '#5b4a12', color: '#ffd666' }}>{online ? 'Online' : 'Offline'} · {queue} queued</span>}
        <span className="mut ml-auto">{user.username} ({user.role})</span>
        <button className="btn ghost" onClick={toggleTheme} aria-label="theme">{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button>
        <button className="btn ghost" onClick={logout} aria-label="logout"><LogOut size={16} /></button>
      </nav>
      {flash && <div className="card" style={{ background: '#5b4a12' }}>{flash}</div>}
      {selected ? <CaseDetail id={selected} /> : tab === 'audit' ? <AuditPanel /> : tab === 'sentiment' ? <SentimentPanel /> : mgr ? <Dashboard /> : <Worklist />}
    </div>
  );
}
