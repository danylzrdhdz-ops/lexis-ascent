// Answers the app's fetch("/api/...") calls right here in the browser,
// so the site can be hosted as static files (GitHub Pages) with no server.
import { app } from './routes';
import { KEY_REJECTED_EVENT } from './geminiKey';

function apiPath(input: RequestInfo | URL): string | null {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(raw, window.location.href);
  if (url.origin !== window.location.origin) return null;
  // Works whether the site is served at "/" or under a sub-path like "/lexis-ascent/".
  const idx = url.pathname.indexOf('/api/');
  return idx === -1 ? null : url.pathname.slice(idx);
}

export function installBrowserApi(): void {
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const path = apiPath(input);
    if (!path) return originalFetch(input, init);

    const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
    let body: unknown = undefined;
    const rawBody = init?.body ?? (input instanceof Request ? await input.text() : undefined);
    if (typeof rawBody === 'string' && rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        body = undefined;
      }
    }

    const result = await app.handle(method, path, body);
    if (!result) {
      return new Response(JSON.stringify({ error: `Ruta desconocida: ${path}` }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (result.status === 400 && /clave de Gemini/i.test(JSON.stringify(result.data))) {
      window.dispatchEvent(new Event(KEY_REJECTED_EVENT));
    }
    return new Response(JSON.stringify(result.data), {
      status: result.status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
}
