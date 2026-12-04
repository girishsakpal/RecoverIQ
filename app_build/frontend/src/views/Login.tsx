import { useState } from 'react';
import { useStore } from '../store/useStore';

export function Login() {
  const login = useStore((s) => s.login);
  const [u, setU] = useState('manager'), [p, setP] = useState(''), [err, setErr] = useState('');
  const go = async () => { try { await login(u, p); } catch (e) { setErr((e as Error).message); } };
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="card w-full max-w-sm">
        <h1 className="mb-1 text-xl font-bold">RecoverIQ</h1>
        <p className="mut mb-3">One case. One trail. Full visibility.</p>
        <div className="flex flex-col gap-2">
          <input className="inp" value={u} onChange={(e) => setU(e.target.value)} placeholder="username" />
          <input className="inp" type="password" value={p} onChange={(e) => setP(e.target.value)} placeholder="password" onKeyDown={(e) => e.key === 'Enter' && go()} />
          <button className="btn" onClick={go}>Log in</button>
          {err && <div className="text-sm text-red-400">{err}</div>}
          <p className="mut">Demo (synthetic data): manager, exec, agent1, agent2.</p>
        </div>
      </div>
    </div>
  );
}
