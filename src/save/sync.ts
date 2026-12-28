import { asConflict, CloudApi, CloudError, REMOTE_API } from "./cloud.ts";
import type { CloudDoc, LinkCode } from "./protocol.ts";
import { SAVE_VERSION } from "./save.ts";

/**
 * Keeps the online save in step with this device.
 *
 * A city evolves by itself, and in exactly the same way everywhere: only the player's commands are worth sending. Two
 * devices left open on the same city therefore never disagree; a conflict needs commands given on both, unsent.
 */

export const CLOUD_KEY = "cyclades.cloud";

/** What this device knows about its online save. Shared by the tabs of the browser, so always read from the store. */
export interface Creds {
  id: string;
  token: string;
  /** Last revision this device wrote or read. */
  rev: number;
  /** Time of the last command given here. */
  editedAt: number;
  /** `savedAt` of the document the server holds at `rev`. */
  syncedAt: number;
  /** `savedAt` of the last documents sent: recognises our own writes when the answer was lost. */
  sent: number[];
  recovery?: string;
}

export type CloudStatus = "none" | "idle" | "syncing" | "offline" | "conflict" | "outdated";

export interface CloudView {
  status: CloudStatus;
  recovery?: string;
  link?: LinkCode;
  /** The other version, when both changed. */
  conflict?: { rev: number; doc: CloudDoc };
}

export interface SyncHooks {
  now: () => number;
  /** The running game. */
  current: () => { v: number; state: object };
  /** Replaces the running game with a save received from the server. False when it cannot be read. */
  adopt: (doc: CloudDoc) => boolean;
  changed: () => void;
}

/** Commands come in bursts (a slider): one write for each burst. */
export const PUSH_DELAY = 2500;
const CREATE_GAP = 60_000;
const SENT_KEPT = 6;

export type SyncAction = "none" | "push" | "pull" | "conflict";

const dirty = (c: Creds): boolean => c.editedAt > c.syncedAt;

/** What to do once the server's version is known; `own` when it is a write of this device whose answer was lost. */
export function decide(c: Creds, remote: { rev: number; savedAt: number }): { action: SyncAction; own: boolean } {
  const own = remote.rev > c.rev && c.sent.includes(remote.savedAt);
  if (own) return { action: c.editedAt > remote.savedAt ? "push" : "none", own };
  if (remote.rev === c.rev) return { action: dirty(c) ? "push" : "none", own };
  // The server went back to a backup: send again what it lost.
  if (remote.rev < c.rev) return { action: "push", own };
  return { action: dirty(c) ? "conflict" : "pull", own };
}

export class CloudSync {
  view: CloudView = { status: "none" };
  private readonly store: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  private readonly hooks: SyncHooks;
  private readonly bases: string[];
  private readonly headers: (() => Record<string, string>) | undefined;
  private api: CloudApi | null = null;
  private busy = false;
  private again = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lastCreate = -Infinity;
  /** A command was given without an online save yet. */
  private wanted = false;
  /** Changes when the device leaves its save: answers to older requests are dropped. */
  private era = 0;
  /** The local save was lost or unreadable: the online one replaces it, whatever the revisions say. */
  private lost: boolean;

  constructor(
    store: Pick<Storage, "getItem" | "setItem" | "removeItem">,
    hooks: SyncHooks,
    opts: { bases?: string[]; lost?: boolean; headers?: () => Record<string, string> } = {},
  ) {
    this.store = store;
    this.hooks = hooks;
    this.headers = opts.headers;
    this.bases = opts.bases ?? ["/api", REMOTE_API];
    const c = this.creds;
    // Without an online city, an empty browser is simply a new player.
    this.lost = c !== null && (opts.lost ?? false);
    if (c) this.view = { status: "idle", recovery: c.recovery };
  }

  get creds(): Creds | null {
    try {
      const c = JSON.parse(this.store.getItem(CLOUD_KEY) ?? "null") as Creds | null;
      return c && typeof c.token === "string" && Number.isInteger(c.rev) && Array.isArray(c.sent) ? c : null;
    } catch {
      return null;
    }
  }

  private write(patch: Partial<Creds>): void {
    const c = this.creds;
    if (!c) return;
    try {
      this.store.setItem(CLOUD_KEY, JSON.stringify({ ...c, ...patch }));
    } catch {
      // Full disk: the next write compares revisions again.
    }
  }

  private show(patch: Partial<CloudView>): void {
    this.view = { ...this.view, recovery: this.creds?.recovery, ...patch };
    this.hooks.changed();
  }

  /**
   * The page's own server when it has the API, the production one otherwise. A base that does not answer at all stops
   * the search: better to retry later than to write to another server.
   */
  private async resolve(): Promise<CloudApi | null> {
    for (const base of this.bases) {
      if (this.api) break;
      const api = new CloudApi(base, this.headers);
      const answer = await api.probe();
      if (answer === "api") this.api = api;
      if (answer === "down") break;
    }
    return this.api;
  }

  /** One request at a time. `job` receives the API; `offline` is shown when there is none. */
  private async run(job: (api: CloudApi, stale: () => boolean) => Promise<void>): Promise<void> {
    if (this.busy) {
      this.again = true;
      return;
    }
    this.busy = true;
    const era = this.era;
    const stale = (): boolean => era !== this.era;
    try {
      const api = await this.resolve();
      if (stale()) return;
      if (api) await job(api, stale);
      else this.show({ status: "offline" });
    } catch (e) {
      if (stale()) return;
      if (e instanceof CloudError && e.status === 401) {
        // The server no longer knows this device: a new online save starts at the next command.
        this.store.removeItem(CLOUD_KEY);
        this.wanted = true;
        this.show({ status: "none" });
      } else this.show({ status: "offline" });
    } finally {
      this.busy = false;
      if (this.again) {
        this.again = false;
        this.plan();
      }
    }
  }

  private doc(): CloudDoc {
    return { ...this.hooks.current(), savedAt: Math.max(this.hooks.now(), this.creds?.editedAt ?? 0) };
  }

  /** The player gave a command. */
  edited(): void {
    const c = this.creds;
    if (!c) this.wanted = true;
    // Always later than what was sent, even if the clock went back.
    else this.write({ editedAt: Math.max(this.hooks.now(), c.syncedAt + 1, ...c.sent.map((t) => t + 1)) });
    this.plan();
  }

  private plan(): void {
    this.timer ??= setTimeout(() => void this.push(), PUSH_DELAY);
  }

  /** Sends what is waiting, now: also called when the page is hidden or closed. */
  async push(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const c = this.creds;
    if (!c) return this.create();
    if (!dirty(c) || this.lost || this.view.status === "conflict" || this.view.status === "outdated") return;
    await this.run((api, stale) => this.send(api, stale));
  }

  private async send(api: CloudApi, stale: () => boolean): Promise<void> {
    const c = this.creds;
    if (!c) return;
    const doc = this.doc();
    this.write({ sent: [...c.sent, doc.savedAt].slice(-SENT_KEPT) });
    this.show({ status: "syncing" });
    try {
      const { rev } = await api.put(c.token, doc, c.rev);
      if (stale()) return;
      this.write({ rev, syncedAt: doc.savedAt });
      this.show({ status: "idle" });
    } catch (e) {
      const conflict = asConflict(e);
      if (!conflict) throw e;
      if (!stale()) await this.settle(conflict, api, stale);
    }
  }

  /** Compares with the server: at launch, when the player comes back to the page, and from time to time. */
  async check(): Promise<void> {
    if (!this.creds) return this.wanted ? this.create() : undefined;
    if (this.busy || this.view.status === "conflict" || this.view.status === "outdated") return;
    await this.run(async (api, stale) => {
      const c = this.creds;
      if (!c) return;
      const remote = await api.get(c.token);
      if (!stale()) await this.settle(remote, api, stale);
    });
  }

  private async settle(remote: { rev: number; doc: CloudDoc }, api: CloudApi, stale: () => boolean): Promise<void> {
    const c = this.creds;
    if (!c) return;
    const decided = decide(c, { rev: remote.rev, savedAt: remote.doc.savedAt });
    const action = this.lost ? "pull" : decided.action;
    if ((action === "pull" || action === "conflict") && remote.doc.v > SAVE_VERSION)
      return this.show({ status: "outdated" });
    if (action === "conflict") return this.show({ status: "conflict", conflict: remote });
    if (action === "pull") return this.take(remote);
    this.write({ rev: remote.rev, ...(decided.own ? { syncedAt: remote.doc.savedAt } : {}) });
    if (action === "push") return this.send(api, stale);
    this.show({ status: "idle" });
  }

  private take(remote: { rev: number; doc: CloudDoc }): void {
    if (!this.hooks.adopt(remote.doc)) return this.show({ status: "outdated" });
    this.lost = false;
    const { savedAt } = remote.doc;
    this.write({ rev: remote.rev, syncedAt: savedAt, editedAt: savedAt });
    this.show({ status: "idle", conflict: undefined });
  }

  /** First command of a new city: visitors who only look leave nothing on the server. */
  private async create(): Promise<void> {
    if (!this.wanted || this.hooks.now() - this.lastCreate < CREATE_GAP) return;
    this.lastCreate = this.hooks.now();
    await this.run(async (api, stale) => {
      const doc = this.doc();
      // From here on, `wanted` tells whether another command came while waiting for the answer.
      this.wanted = false;
      this.show({ status: "syncing" });
      try {
        const { id, token, rev, recovery } = await api.create(doc);
        if (stale()) return;
        const { savedAt } = doc;
        const editedAt = this.wanted ? savedAt + 1 : savedAt;
        this.wanted = false;
        const creds: Creds = { id, token, rev, recovery, editedAt, syncedAt: savedAt, sent: [] };
        this.store.setItem(CLOUD_KEY, JSON.stringify(creds));
        this.show({ status: "idle" });
        if (dirty(creds)) this.plan();
      } catch (e) {
        if (!stale()) this.wanted = true;
        throw e;
      }
    });
  }

  /** The player chose between two versions. */
  async choose(keep: "local" | "remote"): Promise<void> {
    const { conflict } = this.view;
    const c = this.creds;
    if (!conflict || !c) return;
    if (keep === "remote") return this.take(conflict);
    this.write({ rev: conflict.rev, syncedAt: 0, editedAt: Math.max(c.editedAt, this.hooks.now()) });
    this.show({ status: "idle", conflict: undefined });
    await this.push();
  }

  /** Short code for another device, valid ten minutes. */
  async link(): Promise<void> {
    // What the other device receives must be up to date.
    await this.push();
    await this.run(async (api, stale) => {
      const c = this.creds;
      if (!c) return;
      const link = await api.link(c.token);
      if (!stale()) this.show({ link, status: "idle" });
    });
  }

  /** Takes over an online city with one of its codes. Returns what went wrong, or null. */
  async claim(code: string): Promise<string | null> {
    try {
      const api = await this.resolve();
      if (!api) return "Serveur injoignable, réessaie plus tard.";
      const { id, token, rev, doc, recovery } = await api.claim(code);
      if (!this.hooks.adopt(doc)) return "Cette cité vient d’une version plus récente : recharge la page.";
      this.forget();
      const creds: Creds = { id, token, rev, recovery, editedAt: doc.savedAt, syncedAt: doc.savedAt, sent: [] };
      this.store.setItem(CLOUD_KEY, JSON.stringify(creds));
      this.show({ status: "idle" });
      return null;
    } catch (e) {
      const status = e instanceof CloudError ? e.status : 0;
      if (status === 404) return "Code inconnu ou expiré.";
      if (status === 429) return "Trop d’essais, réessaie dans quelques minutes.";
      return "Serveur injoignable, réessaie plus tard.";
    }
  }

  /** New game: this device leaves its online city, still reachable with the recovery code. */
  forget(): void {
    this.era++;
    this.lost = this.wanted = false;
    this.lastCreate = -Infinity;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.store.removeItem(CLOUD_KEY);
    this.show({ status: "none", link: undefined, conflict: undefined });
  }
}
