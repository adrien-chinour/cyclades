import { sourceMaps } from "@adrien-chinour/vigie/vite";
import { defineConfig, type Plugin } from "vite-plus";
import { gameRelease, releaseDefine } from "./scripts/release.ts";

/** Read by the server, so that its signals carry the same release as the game it serves. */
const releaseFile = (): Plugin => ({
  name: "cyclades-release",
  generateBundle() {
    const source = JSON.stringify({ release: gameRelease().version });
    this.emitFile({ type: "asset", fileName: "release.json", source });
  },
});

export default defineConfig({
  base: "./",
  // The source maps go next to dist/, never in it: the server gives them to Vigie (server/main.ts).
  plugins: [releaseFile(), sourceMaps(new URL("./dist-maps", import.meta.url).pathname)],
  define: releaseDefine(),
  oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
  build: { chunkSizeWarningLimit: 1600, target: "es2022" },
  fmt: { ignorePatterns: ["**/*.md"], printWidth: 120 },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  test: {
    // Some tests play days of game, minute by minute: seconds of work on a busy machine.
    testTimeout: 30_000,
    environment: "node",
    include: ["src/**/*.test.ts", "server/**/*.test.ts", "scripts/*.test.ts"],
  },
});
