import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Mimari sınırlar — docs/architecture.md "Forbidden dependencies" (spec 0009). Kural 5 review ile
// uygulanır. Flat config'te aynı kural adını taşıyan sonraki blok öncekini ezer: her blok kendi
// kapsamındaki yasakların hepsini taşır, bloklar genelden özele sıralıdır. Denetim testi:
// src/architecture-boundaries.test.ts.
const TEST_FILES = ["src/**/*.test.ts", "src/**/*.test.tsx", "src/test/**"];
const rule = (n, text) => `Mimari kural ${n} (docs/architecture.md): ${text}`;

const LOCAL_STORAGE = rule(4, "localStorage erişimi yalnızca src/lib/demo/storage.ts içindedir.");

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    // Kural 4 — test dosyaları yalnızca bu kuraldan muaftır.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/demo/storage.ts", ...TEST_FILES],
    rules: {
      "no-restricted-globals": ["error", { name: "localStorage", message: LOCAL_STORAGE }],
      "no-restricted-properties": [
        "error",
        { object: "window", property: "localStorage", message: LOCAL_STORAGE },
        { object: "globalThis", property: "localStorage", message: LOCAL_STORAGE },
      ],
    },
  },
]);

export default eslintConfig;
