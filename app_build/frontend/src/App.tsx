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
  const { user, selected, tab, theme, flash, boot, logout, setTab, toggleTheme, pushEvent, setWs } = useStore();
  const isPay = location.pathname.startsWith('/pay/');
  useEffect(() => { if (!isPay) void boot(); }, [boot, isPay]);
  useEffect(() => (user ? createWsClient(pushEvent, setWs) : undefined), [user, pushEvent, setWs]);
  if (isPay) return <PayView />;
  if (!user) return <Login />;
  const mgr = user.role !== 'agent';
  return (
    <div className="mx-auto max-w-5xl p-3">
      <nav className="card flex flex-wrap items-center gap-3">
        <b>RecoverIQ</b>
        <button className="btn ghost" onClick={() => setTab('home')}>{mgr ? 'Dashboard' : 'Worklist'}</button>
        {mgr && <><button className="btn ghost" onClick={() => setTab('audit')}>Audit</button><button className="btn ghost" onClick={() => setTab('sentiment')}>Sentiment</button></>}
        <span className="mut ml-auto">{user.username} ({user.role})</span>
        <button className="btn ghost" onClick={toggleTheme} aria-label="theme">{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button>
        <button className="btn ghost" onClick={logout} aria-label="logout"><LogOut size={16} /></button>
      </nav>
      {flash && <div className="card" style={{ background: '#5b4a12' }}>{flash}</div>}
      {selected ? <CaseDetail id={selected} /> : tab === 'audit' ? <AuditPanel /> : tab === 'sentiment' ? <SentimentPanel /> : mgr ? <Dashboard /> : <Worklist />}
    </div>
  );
}
