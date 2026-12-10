import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Mimari sınırlar — docs/architecture.md "Forbidden dependencies" (spec 0009). Kural 5 review ile
// uygulanır. Flat config'te aynı kural adını taşıyan sonraki blok öncekini ezer: her blok kendi
// kapsamındaki yasakların hepsini taşır, bloklar genelden özele sıralıdır. Denetim testi:
// src/architecture-boundaries.test.ts.
// Yeni bir özellik klasörü buraya ve denetim testindeki listeye eklenir (test klasörleri sınıflandırır).
const FEATURES = ["agile", "analysis", "projects", "requests", "dashboard"];
// .js/.jsx/.mjs/.cjs de denetlenir (tsconfig allowJs).
const SRC = "{js,jsx,mjs,cjs,ts,tsx}";
const TEST_FILES = [`src/**/*.test.${SRC}`, "src/test/**"];
const rule = (n, text) => `Mimari kural ${n} (docs/architecture.md): ${text}`;

const LOCAL_STORAGE = rule(4, "localStorage erişimi yalnızca src/lib/demo/storage.ts içindedir.");
const DOMAIN_GLOBAL = rule(2, "src/lib/domain tarayıcı API'si kullanmaz.");

// `import`, `import type` ve `export … from` için (allowTypeImports kapalı); hem `@/` hem göreli yol.
const restrictImports = (...patterns) => ["error", { patterns }];
// Yolun ortasındaki `..` (`./../x`, `@/lib/../components/x`) sınırları atlatmasın: sade olmayan yol
// her sınır bloğunda yasaktır. Baştaki `../../` zinciri sade sayılır.
const dotDot = (n) => ({
  regex: "(^|/)(?!\\.\\.(/|$))[^/]+/\\.\\.(/|$)",
  message: rule(n, "yolun ortasında `..` kullanılmaz; yol sade yazılır."),
});

const CROSS_FEATURE = rule(6, "bir özellik modülü başka bir özellik modülünü import etmez; paylaşılan parça components/common'a taşınır.");
const featureImport = (modules, rest = "(/|$)") => ({
  regex: `^(@/components/|(\\.\\./)+)(${modules.join("|")})${rest}`,
  message: CROSS_FEATURE,
});
const featureBlock = (feature) => ({
  files: [`src/components/${feature}/**/*.${SRC}`],
  rules: { "no-restricted-imports": restrictImports(featureImport(FEATURES.filter((f) => f !== feature)), dotDot(6)) },
});
// Bilinen istisna (B-2): yalnızca bu dosyanın requests/request-list importu izinli; backlog B-2 kapanınca silinir.
const B2_FILE = "src/components/projects/project-detail.tsx";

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
    files: [`src/**/*.${SRC}`],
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
  {
    // Kural 1 — lib, components ve app'i import etmez.
    files: [`src/lib/**/*.${SRC}`],
    rules: {
      "no-restricted-imports": restrictImports({
        regex: "^(@/|(\\.\\./)+)(components|app)(/|$)",
        message: rule(1, "src/lib, src/components veya src/app import etmez."),
      }, dotDot(1)),
    },
  },
  {
    // Kural 2 — domain yalnızca kendi içinden import eder (kural 1'i de kapsar); tarayıcı API'si yok.
    files: [`src/lib/domain/**/*.${SRC}`],
    rules: {
      "no-restricted-imports": restrictImports({
        regex: "^(?!\\./|@/lib/domain/)",
        message: rule(2, "src/lib/domain yalnızca kendi içinden import eder (proje modülü veya paket yok)."),
      }, dotDot(2)),
      "no-restricted-globals": [
        "error",
        ...["window", "document", "localStorage", "sessionStorage", "navigator"].map((name) => ({ name, message: DOMAIN_GLOBAL })),
      ],
      "no-restricted-properties": [
        "error",
        ...["window", "globalThis"].flatMap((object) =>
          ["localStorage", "sessionStorage", "document", "navigator"].map((property) => ({ object, property, message: DOMAIN_GLOBAL }))
        ),
      ],
    },
  },
  {
    // Kural 3 — ui yalnızca components/ui ve lib/utils import eder (paketler serbest).
    files: [`src/components/ui/**/*.${SRC}`],
    rules: {
      "no-restricted-imports": restrictImports(
        {
          regex: "^@/(?!components/ui(/|$)|lib/utils$)",
          message: rule(3, "src/components/ui yalnızca components/ui ve lib/utils import eder."),
        },
        {
          regex: "^\\.\\./(?!\\.\\./lib/utils$)",
          message: rule(3, "src/components/ui yalnızca components/ui ve lib/utils import eder."),
        },
        dotDot(3)
      ),
    },
  },
  // Kural 6 — özellik modülleri arası import yok.
  ...FEATURES.map(featureBlock),
  {
    files: [B2_FILE],
    rules: {
      "no-restricted-imports": restrictImports(
        featureImport(FEATURES.filter((f) => f !== "projects" && f !== "requests")),
        featureImport(["requests"], "(?!/request-list$)(/|$)"),
        dotDot(6)
      ),
    },
  },
]);

export default eslintConfig;
