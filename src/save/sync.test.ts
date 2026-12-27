import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { createApp } from "../../server/app.ts";
import { SaveStore } from "../../server/store.ts";
import type { CloudDoc } from "./protocol.ts";
import { SAVE_VERSION } from "./save.ts";
import { CLOUD_KEY, CloudSync, decide, type Creds } from "./sync.ts";

const creds = (c: Partial<Creds> = {}): Creds => ({
  id: "s",
  token: "t",
  rev: 3,
  editedAt: 10,
  syncedAt: 10,
  sent: [],
  ...c,
});

describe("la décision face au serveur", () => {
  it("n’envoie que des ordres en attente", () => {
    expect(decide(creds(), { rev: 3, savedAt: 10 }).action).toBe("none");
    expect(decide(creds({ editedAt: 20 }), { rev: 3, savedAt: 10 }).action).toBe("push");
  });
  it("prend la version d’un autre appareil, sauf si celui-ci a aussi joué", () => {
    expect(decide(creds(), { rev: 5, savedAt: 50 }).action).toBe("pull");
    expect(decide(creds({ editedAt: 20 }), { rev: 5, savedAt: 50 }).action).toBe("conflict");
  });
  it("reconnaît son propre envoi dont la réponse s’est perdue", () => {
    const c = creds({ editedAt: 20, sent: [25] });
    expect(decide(c, { rev: 4, savedAt: 25 })).toEqual({ action: "none", own: true });
    expect(decide({ ...c, editedAt: 30 }, { rev: 4, savedAt: 25 })).toEqual({ action: "push", own: true });
  });
  it("renvoie ce que le serveur a perdu", () => {
    expect(decide(creds(), { rev: 2, savedAt: 5 }).action).toBe("push");
  });
});

describe("la synchronisation, avec le vrai serveur", () => {
  let store: SaveStore;
  let server: Server;
  let api: string;
  let clock = 1_000_000;

  beforeEach(async () => {
    store = new SaveStore(":memory:");
    server = createServer(createApp({ store }));
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    api = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  });
  afterEach(async () => {
    await new Promise((r) => server.close(r));
    store.close();
  });

  /** A device whose game is a single number. */
  function device(memory = new Map<string, string>(), opts: { lost?: boolean; bases?: string[] } = {}) {
    const d = {
      memory,
      game: 0,
      sync: null as unknown as CloudSync,
      play(value: number) {
        clock += 1000;
        d.game = value;
        d.sync.edited();
        return d.sync.push();
      },
    };
    d.sync = new CloudSync(
      {
        getItem: (k) => memory.get(k) ?? null,
        setItem: (k, v) => void memory.set(k, v),
        removeItem: (k) => void memory.delete(k),
      },
      {
        now: () => clock,
        current: () => ({ v: SAVE_VERSION, state: { value: d.game } }),
        adopt: (doc: CloudDoc) => {
          d.game = (doc.state as { value: number }).value;
          return true;
        },
        changed: () => undefined,
      },
      { bases: [api], ...opts },
    );
    return d;
  }
  const remote = (d: { sync: CloudSync }) => (store.get(d.sync.creds!.id)!.doc.state as { value: number }).value;

  /** Two devices on the same city. */
  async function pair() {
    const a = device();
    await a.play(1);
    await a.sync.link();
    const b = device();
    expect(await b.sync.claim(a.sync.view.link!.code)).toBeNull();
    return { a, b };
  }

  it("ne crée la sauvegarde qu’au premier ordre", async () => {
    const d = device();
    await d.sync.check();
    expect(d.sync.creds).toBeNull();
    await d.play(1);
    expect(remote(d)).toBe(1);
    expect(d.sync.view.recovery).toHaveLength(16);
  });

  it("envoie tous les ordres d’un navigateur neuf, et rien de plus", async () => {
    const d = device(new Map(), { lost: true });
    await d.play(1);
    await d.sync.push();
    expect(store.get(d.sync.creds!.id)!.rev).toBe(1);
    const first = d.play(2);
    d.game = 3;
    d.sync.edited();
    await first;
    await d.sync.push();
    expect(remote(d)).toBe(3);
  });

  it("passe d’un appareil à l’autre dans les deux sens, sans conflit", async () => {
    const { a, b } = await pair();
    expect(b.game).toBe(1);
    await b.play(2);
    await a.sync.check();
    expect(a.game).toBe(2);
    await a.play(3);
    await b.sync.check();
    expect(b.game).toBe(3);
    expect([a.sync.view.status, b.sync.view.status]).toEqual(["idle", "idle"]);
  });

  it("fait choisir le joueur quand les deux ont joué, et garde son choix", async () => {
    for (const keep of ["local", "remote"] as const) {
      const { a, b } = await pair();
      await b.play(2);
      await a.play(9);
      expect(a.sync.view.status).toBe("conflict");
      expect(remote(a)).toBe(2);
      await a.sync.choose(keep);
      expect(a.sync.view).toMatchObject({ status: "idle", conflict: undefined });
      expect([a.game, remote(a)]).toEqual(keep === "local" ? [9, 9] : [2, 2]);
    }
  });

  it("rend la cité au navigateur qui a perdu sa partie", async () => {
    const a = device();
    await a.play(7);
    const again = device(a.memory, { lost: true });
    await again.sync.check();
    expect(again.game).toBe(7);
    const elsewhere = device();
    expect(await elsewhere.sync.claim(a.sync.view.recovery!)).toBeNull();
    expect(elsewhere.game).toBe(7);
    expect(await elsewhere.sync.claim("0000-0000")).toBe("Code inconnu ou expiré.");
  });

  it("garde les ordres donnés hors ligne et les envoie au retour", async () => {
    const a = device();
    await a.play(1);
    const offline = device(a.memory, { bases: ["http://127.0.0.1:9/api"] });
    await offline.play(5);
    expect(offline.sync.view.status).toBe("offline");
    const back = device(a.memory);
    back.game = 5;
    await back.sync.check();
    expect(remote(back)).toBe(5);
  });

  it("n’écrase jamais une cité enregistrée par un jeu plus récent", async () => {
    const { a, b } = await pair();
    const c = b.sync.creds!;
    store.put(c.id, { v: SAVE_VERSION + 1, savedAt: clock + 5, state: { value: 99 } }, c.rev, clock);
    await a.play(4);
    expect(a.sync.view.status).toBe("outdated");
    expect(remote(a)).toBe(99);
  });

  it("une nouvelle partie quitte la cité en ligne sans l’effacer", async () => {
    const a = device();
    await a.play(1);
    const { recovery } = a.sync.view;
    a.sync.forget();
    expect(a.memory.has(CLOUD_KEY)).toBe(false);
    await a.play(50);
    const b = device();
    await b.sync.claim(recovery!);
    expect(b.game).toBe(1);
  });
});
