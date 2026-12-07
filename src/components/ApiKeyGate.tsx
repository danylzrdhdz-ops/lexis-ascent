import React, { useEffect, useState } from 'react';
import { ExternalLink, KeyRound, Loader2 } from 'lucide-react';
import { KEY_REJECTED_EVENT, clearGeminiKey, getGeminiKey, saveGeminiKey, verifyGeminiKey } from '../ai/geminiKey';

/** Asks for the Gemini key once; it is stored only in this browser and doubles as the app's lock. */
export const ApiKeyGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hasKey, setHasKey] = useState(() => Boolean(getGeminiKey()));
  const [key, setKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const onRejected = () => {
      clearGeminiKey();
      setError('Google rechazó tu clave de Gemini. Escribe una clave válida.');
      setHasKey(false);
    };
    window.addEventListener(KEY_REJECTED_EVENT, onRejected);
    return () => window.removeEventListener(KEY_REJECTED_EVENT, onRejected);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim()) return;
    setChecking(true);
    setError(null);
    const result = await verifyGeminiKey(key);
    setChecking(false);
    if (result === 'invalid') {
      setError('Esa clave no es válida. Cópiala de nuevo desde Google AI Studio.');
      return;
    }
    if (result === 'network') {
      setError('No se pudo comprobar la clave (¿sin internet?). Intenta de nuevo.');
      return;
    }
    saveGeminiKey(key);
    setKey('');
    setHasKey(true);
  };

  if (hasKey) return <>{children}</>;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-700 to-indigo-500 px-4">
      <form onSubmit={submit} className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8">
        <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center">
          <KeyRound className="w-6 h-6 text-indigo-700" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold text-slate-900">Tu clave de Gemini</h1>
        <p className="mt-1 text-sm text-slate-600">
          La IA de tu escuela usa tu propia clave. Se guarda <strong>solo en este navegador</strong>: no se sube a
          internet ni a GitHub. Solo la pedimos una vez por dispositivo.
        </p>
        <input
          type="password"
          autoFocus
          autoComplete="off"
          spellCheck={false}
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="Pega aquí tu clave"
          className="mt-5 w-full px-4 py-3 rounded-xl border border-slate-300 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
        <button
          type="submit"
          disabled={checking || !key.trim()}
          className="mt-4 w-full py-3 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {checking && <Loader2 className="w-4 h-4 animate-spin" />} Entrar
        </button>
        <a
          href="https://aistudio.google.com/apikey"
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex items-center gap-1 text-sm text-indigo-700 hover:text-indigo-900"
        >
          ¿No tienes clave? Consíguela gratis en Google AI Studio <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </form>
    </div>
  );
};
