import React, { useEffect, useState } from 'react';
import { Lock, Loader2 } from 'lucide-react';
import { LOCKED_EVENT, checkAccess, clearPassword, storePassword } from '../lib/appPassword';

type GateState = 'checking' | 'locked' | 'open';

export const PasswordGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<GateState>('checking');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // If the server can't be reached, open the app anyway: its own screens show the error.
    checkAccess().then((r) => setState(r === 'locked' ? 'locked' : 'open'));
    const onLocked = () => {
      clearPassword();
      setError('Tu sesión expiró o la contraseña cambió. Vuelve a escribirla.');
      setState('locked');
    };
    window.addEventListener(LOCKED_EVENT, onLocked);
    return () => window.removeEventListener(LOCKED_EVENT, onLocked);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setSubmitting(true);
    setError(null);
    storePassword(password);
    const r = await checkAccess();
    setSubmitting(false);
    if (r === 'ok') {
      setState('open');
      setPassword('');
    } else {
      clearPassword();
      setError(r === 'locked' ? 'Contraseña incorrecta.' : 'No se pudo conectar con el servidor. Intenta de nuevo.');
    }
  };

  if (state === 'open') return <>{children}</>;

  if (state === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" aria-label="Cargando" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-700 to-indigo-500 px-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-8">
        <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center">
          <Lock className="w-6 h-6 text-indigo-700" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold text-slate-900">Acceso privado</h1>
        <p className="mt-1 text-sm text-slate-600">Escribe tu contraseña para entrar a tu escuela de inglés.</p>
        <input
          type="password"
          autoFocus
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Contraseña"
          className="mt-5 w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
        <button
          type="submit"
          disabled={submitting || !password}
          className="mt-4 w-full py-3 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />} Entrar
        </button>
      </form>
    </div>
  );
};
