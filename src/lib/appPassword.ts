// Sends the app password (if any) with every request to our own /api, and
// tells the PasswordGate when the server rejects it.
const STORAGE_KEY = 'lexis_app_password';
export const LOCKED_EVENT = 'lexis:locked';

export function getStoredPassword(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function storePassword(pw: string): void {
  localStorage.setItem(STORAGE_KEY, pw);
}

export function clearPassword(): void {
  localStorage.removeItem(STORAGE_KEY);
}

function isApiRequest(input: RequestInfo | URL): boolean {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(raw, window.location.origin);
  return url.origin === window.location.origin && url.pathname.startsWith('/api/');
}

export function installPasswordFetch(): void {
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    if (!isApiRequest(input)) return originalFetch(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    const pw = getStoredPassword();
    if (pw) headers.set('x-app-password', pw);
    const res = await originalFetch(input, { ...init, headers });
    if (res.status === 401) window.dispatchEvent(new Event(LOCKED_EVENT));
    return res;
  };
}

/** Asks the server whether the stored password (or none) is accepted. */
export async function checkAccess(): Promise<'ok' | 'locked' | 'error'> {
  try {
    const res = await fetch('/api/auth/check');
    if (res.ok) return 'ok';
    if (res.status === 401) return 'locked';
    return 'error';
  } catch {
    return 'error';
  }
}
