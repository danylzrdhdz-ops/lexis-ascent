// The Gemini API key lives only in this browser's storage. It is never part of
// the code or the published site.
const STORAGE_KEY = 'lexis_gemini_key';
export const KEY_REJECTED_EVENT = 'lexis:key-rejected';

export function getGeminiKey(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveGeminiKey(key: string): void {
  localStorage.setItem(STORAGE_KEY, key.trim());
}

export function clearGeminiKey(): void {
  localStorage.removeItem(STORAGE_KEY);
}

/** Makes one tiny request to check that Google accepts the key. */
export async function verifyGeminiKey(key: string): Promise<'ok' | 'invalid' | 'network'> {
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
      headers: { 'x-goog-api-key': key.trim() },
    });
    if (res.ok) return 'ok';
    if (res.status === 400 || res.status === 401 || res.status === 403) return 'invalid';
    return 'network';
  } catch {
    return 'network';
  }
}
