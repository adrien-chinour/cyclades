import { defineConfig } from "vite-plus";
import { releaseDefine } from "./scripts/release.ts";

export default defineConfig({
  base: "./",
  define: releaseDefine(),
  oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
  build: { chunkSizeWarningLimit: 1600, target: "es2022" },
  fmt: { ignorePatterns: ["**/*.md"], printWidth: 120 },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  test: { environment: "node", include: ["src/**/*.test.ts", "server/**/*.test.ts", "scripts/*.test.ts"] },
});
