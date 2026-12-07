// A tiny Express-like router so the AI routes keep their familiar
// app.post(path, (req, res) => ...) shape while running in the browser.
export interface MiniRequest {
  body: any;
}

export interface MiniResponse {
  status(code: number): MiniResponse;
  json(data: unknown): MiniResponse;
}

type Handler = (req: MiniRequest, res: MiniResponse) => unknown;

export class MiniApp {
  private routes = new Map<string, Handler>();

  post(path: string, handler: Handler): void {
    this.routes.set(`POST ${path}`, handler);
  }

  get(path: string, handler: Handler): void {
    this.routes.set(`GET ${path}`, handler);
  }

  /** Runs the matching route and returns its status and JSON body, or null if none matches. */
  async handle(method: string, path: string, body: unknown): Promise<{ status: number; data: unknown } | null> {
    const handler = this.routes.get(`${method.toUpperCase()} ${path}`);
    if (!handler) return null;
    let status = 200;
    let data: unknown = null;
    const res: MiniResponse = {
      status(code) {
        status = code;
        return res;
      },
      json(payload) {
        data = payload;
        return res;
      },
    };
    await handler({ body: body ?? {} }, res);
    return { status, data };
  }
}
