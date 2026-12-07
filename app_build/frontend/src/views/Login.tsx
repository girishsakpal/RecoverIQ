import { useState, type FormEvent } from 'react';
import { useStore } from '../store/useStore';

export function Login() {
  const login = useStore((s) => s.login);
  const [u, setU] = useState('manager');
  const [p, setP] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (!u.trim() || !p) { setErr('Enter both username and password.'); return; }
    setErr('');
    setBusy(true);
    try { await login(u.trim(), p); }
    catch (ex) { setErr((ex as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <main className="grid min-h-screen place-items-center p-4">
      <form className="card w-full max-w-sm" onSubmit={go} noValidate>
        <h1 className="mb-1 text-xl font-bold">RecoverIQ</h1>
        <p className="mut mb-4">One case. One trail. Full visibility.</p>
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor="login-user" className="lbl">Username</label>
            <input id="login-user" className="inp w-full" autoComplete="username" value={u} onChange={(e) => setU(e.target.value)} />
          </div>
          <div>
            <label htmlFor="login-pass" className="lbl">Password</label>
            <input id="login-pass" className="inp w-full" type="password" autoComplete="current-password" value={p} onChange={(e) => setP(e.target.value)} />
          </div>
          <button type="submit" className="btn w-full" disabled={busy}>
            {busy ? 'Signing in…' : 'Log in'}
          </button>
          {err && <div role="alert" aria-live="polite" className="banner-err">{err}</div>}
          <p className="mut">Demo accounts (synthetic data): manager, exec, agent1, agent2.</p>
        </div>
      </form>
    </main>
  );
}
