import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Home, Lock } from 'lucide-react';
import { api } from '../api';

type AuthState = 'loading' | 'in' | 'out';

export default function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>('loading');

  useEffect(() => {
    api.get<{ authenticated: boolean }>('/auth/me')
      .then((r) => setState(r.authenticated ? 'in' : 'out'))
      .catch(() => setState('out'));
  }, []);

  useEffect(() => {
    const onUnauth = () => setState('out');
    window.addEventListener('flos-unauthorized', onUnauth);
    return () => window.removeEventListener('flos-unauthorized', onUnauth);
  }, []);

  if (state === 'loading') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-sage-50 text-gray-400">
        Lädt…
      </div>
    );
  }

  if (state === 'out') return <LoginScreen onSuccess={() => setState('in')} />;

  return <>{children}</>;
}

function LoginScreen({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError('');
    api.post<{ authenticated: boolean }>('/auth/login', { password })
      .then(() => onSuccess())
      .catch(() => setError('Falsches Passwort. Bitte erneut versuchen.'))
      .finally(() => setBusy(false));
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-sage-50 px-4 font-sans">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-sage-600 text-white shadow-sm">
            <Home className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink-900">Family Life OS</h1>
          <p className="mt-1 text-sm text-gray-500">Bitte mit dem Familien-Passwort anmelden.</p>
        </div>

        <form onSubmit={submit} className="rounded-2xl border border-sage-100 bg-white p-5 shadow-sm">
          <label className="mb-1 block text-sm font-medium text-gray-700">Passwort</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="password"
              autoFocus
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-sage-200 bg-white py-2.5 pl-9 pr-3 text-sm min-h-11 focus:outline-none focus:ring-2 focus:ring-sage-500"
              placeholder="••••••••"
            />
          </div>
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={busy || !password}
            className="mt-4 w-full rounded-xl bg-sage-600 py-2.5 text-sm font-medium text-white transition-colors hover:bg-sage-700 disabled:opacity-40 min-h-11"
          >
            {busy ? 'Anmelden…' : 'Anmelden'}
          </button>
        </form>
      </div>
    </div>
  );
}
