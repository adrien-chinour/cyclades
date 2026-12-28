import { mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { createVigie } from "@adrien-chinour/vigie/node";
import { createApp } from "./app.ts";
import { SaveStore } from "./store.ts";

const PORT = Number(process.env.PORT ?? 3000);
const DB_PATH = process.env.DB_PATH ?? "data/cyclades.db";
const BACKUP_DIR = process.env.BACKUP_DIR ?? join(dirname(DB_PATH), "backups");
const STATIC_DIR = process.env.STATIC_DIR ?? "dist";
const MAPS_DIR = process.env.MAPS_DIR ?? "dist-maps";
/** Daily copies kept in BACKUP_DIR. */
const KEEP = 14;

mkdirSync(dirname(DB_PATH), { recursive: true });
mkdirSync(BACKUP_DIR, { recursive: true });
const store = new SaveStore(DB_PATH);

/** The release of the built game (vite.config.ts). */
function release(): string {
  try {
    return (JSON.parse(readFileSync(join(STATIC_DIR, "release.json"), "utf8")) as { release: string }).release;
  } catch {
    return "dev";
  }
}
// Without VIGIE_URL and VIGIE_KEY, nothing is sent.
const vigie = createVigie({ release: release(), endpoint: process.env.VIGIE_URL, key: process.env.VIGIE_KEY });
void vigie.sourceMaps(MAPS_DIR).then((n) => n && console.log(`${n} source maps sent to Vigie`));

/** One copy per day (the file name holds the date), the oldest beyond KEEP removed. */
function backup(): void {
  const name = `cyclades-${new Date().toISOString().slice(0, 10)}.db`;
  try {
    const files = readdirSync(BACKUP_DIR).filter((f) => /^cyclades-\d{4}-\d{2}-\d{2}\.db$/.test(f));
    if (!files.includes(name)) {
      store.backup(join(BACKUP_DIR, name));
      files.push(name);
      console.log(`backup ${name}`);
    }
    for (const f of files.sort().slice(0, -KEEP)) rmSync(join(BACKUP_DIR, f));
  } catch (e) {
    console.error("backup failed", e);
    vigie.error(e, { job: "backup" });
  }
}

backup();
const timer = setInterval(backup, 3600_000);

const server = createServer(createApp({ store, staticDir: STATIC_DIR, vigie }));
server.listen(PORT, () => console.log(`cyclades on :${PORT}, saves in ${DB_PATH}`));

function stop(): void {
  clearInterval(timer);
  server.close(() => {
    store.close();
    void vigie.flush().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
