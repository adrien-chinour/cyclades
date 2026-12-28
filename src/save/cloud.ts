import type { Claimed, CloudDoc, Conflict, CreatedSave, LinkCode, PutResult, RemoteSave } from "./protocol.ts";

/** Production API, used by builds served elsewhere (dev server, local network). */
export const REMOTE_API: string = import.meta.env.VITE_CYCLADES_API ?? "https://cyclades.chinour.fr/api";

/** Codes are shown in groups of four. */
export const formatCode = (c: string): string => c.replace(/(.{4})(?=.)/g, "$1-");

export class CloudError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, body: unknown) {
    super(`cloud ${status}`);
    this.status = status;
    this.body = body;
  }
}

/** Thin client of the save API. `status` 0 means the server could not be reached. */
export class CloudApi {
  private readonly base: string;

  private readonly headers: () => Record<string, string>;

  /** `headers`: added to the calls to our own server, never to another host's. */
  constructor(base: string, headers: () => Record<string, string> = () => ({})) {
    this.base = base;
    this.headers = base.startsWith("/") ? headers : () => ({});
  }

  private async call<T>(method: string, path: string, body?: unknown, token?: string): Promise<T> {
    let res: Response;
    let text: string;
    try {
      const json = body === undefined ? undefined : JSON.stringify(body);
      res = await fetch(this.base + path, {
        method,
        // Lets a write end after the page is closed.
        keepalive: method === "PUT",
        headers: {
          ...(json ? { "Content-Type": "application/json" } : {}),
          ...this.headers(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: json,
        signal: AbortSignal.timeout(15_000),
      });
      text = await res.text();
    } catch {
      throw new CloudError(0, null);
    }
    let data: unknown = null;
    try {
      data = JSON.parse(text);
    } catch {
      // Not the API: a page server that answers HTML, or a proxy error page.
    }
    if (!res.ok) throw new CloudError(res.status, data);
    if (data === null) throw new CloudError(-1, null);
    return data as T;
  }

  /** "api" when the base answers as the save API, "other" when something else answers, "down" when nothing does. */
  probe = async (): Promise<"api" | "other" | "down"> => {
    try {
      return (await this.call<{ ok?: boolean }>("GET", "/health")).ok === true ? "api" : "other";
    } catch (e) {
      // A gateway error is our own server restarting, not another server.
      return e instanceof CloudError && e.status !== 0 && e.status < 500 ? "other" : "down";
    }
  };
  create = (doc: CloudDoc) => this.call<CreatedSave>("POST", "/saves", { doc });
  get = (token: string) => this.call<RemoteSave>("GET", "/saves/me", undefined, token);
  put = (token: string, doc: CloudDoc, baseRev: number) =>
    this.call<PutResult>("PUT", "/saves/me", { doc, baseRev }, token);
  link = (token: string) => this.call<LinkCode>("POST", "/saves/me/link", {}, token);
  claim = (code: string) => this.call<Claimed>("POST", "/claim", { code });
}

/** The 409 answer of a write based on an outdated revision. */
export const asConflict = (e: unknown): Conflict | null =>
  e instanceof CloudError && e.status === 409 ? (e.body as Conflict) : null;
