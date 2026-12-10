import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { createRequire } from "node:module";
import path from "node:path";

// Mimari sınırlar — docs/architecture.md "Forbidden dependencies" (spec 0009). Kural 5 review ile
// uygulanır. Flat config'te aynı kural adını taşıyan sonraki blok öncekini ezer: her blok kendi
// kapsamındaki yasakların hepsini taşır, bloklar genelden özele sıralıdır. Denetim testi:
// src/architecture-boundaries.test.ts.
// Yeni bir özellik klasörü buraya ve denetim testindeki listeye eklenir (test klasörleri sınıflandırır).
const FEATURES = ["agile", "analysis", "projects", "requests", "dashboard"];
// .js/.jsx/.mjs de denetlenir (tsconfig allowJs); src'de CommonJS (.cjs) yoktur — import eklentisi .cjs'de çalışmaz.
const SRC = "{js,jsx,mjs,ts,tsx}";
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
const featureImport = (modules, rest = "(/|$)", message = CROSS_FEATURE) => ({
  regex: `^(@/components/|(\\.\\./)+)(${modules.join("|")})${rest}`,
  message,
});
const featureBlock = (feature) => ({
  files: [`src/components/${feature}/**/*.${SRC}`],
  rules: { "no-restricted-imports": restrictImports(featureImport(FEATURES.filter((f) => f !== feature)), dotDot(6)) },
});
// Kural 6'nın parçası (spec 0011, B-20): ortak alanlar hiçbir özellik modülünü import etmez; aksi hâlde
// ortak alandaki aracı bir dosya özellik modülleri arasındaki yasağı dolaylı atlatırdı. Testler muaf değil.
const SHARED_AREAS = ["common", "layout"];
const SHARED_TO_FEATURE = rule(6, "ortak alanlar (components/common, components/layout) özellik modülü import etmez.");
const sharedBlock = (area) => ({
  files: [`src/components/${area}/**/*.${SRC}`],
  rules: { "no-restricted-imports": restrictImports(featureImport(FEATURES, "(/|$)", SHARED_TO_FEATURE), dotDot(6)) },
});
// Bilinen istisna (docs/architecture.md, kural 6): tek dosya, tek hedef modül. B-2 (project-detail →
// requests/request-list) spec 0010 ile kapandı; talep listesi components/common'da.
// - spec 0006 entegrasyon testi: analysis-workspace.test.tsx → requests/requests-workspace (dinamik import).
const EXCEPTIONS = [
  { file: "src/components/analysis/analysis-workspace.test.tsx", feature: "analysis", other: "requests", module: "requests-workspace" },
];
const exceptionFiles = (feature) => EXCEPTIONS.filter((e) => e.feature === feature).map((e) => e.file);
const exceptionImportBlock = ({ file, feature, other, module }) => ({
  files: [file],
  rules: {
    "no-restricted-imports": restrictImports(
      featureImport(FEATURES.filter((f) => f !== feature && f !== other)),
      featureImport([other], `(?!/${module}$)(/|$)`),
      dotDot(6)
    ),
  },
});

// Çözümlenmiş yola göre denetim (plan 0009 A-1): `import/no-restricted-paths` importu gerçek dosyaya
// çözer, yazım biçimi (`../../components/…`, `../../../src/…`, `/./`, `//`) önemsizdir. Yukarıdaki
// kalıp kuralları sade yazımı, paketleri ve var olmayan hedefleri denetlemeye devam eder. Kapsam ESLint
// `files`/`ignores` ile verilir; zone hedefi her blokta tüm `src`'dir (Windows'ta zone glob'ları
// ters eğik çizgi yüzünden güvenilir değil).
const restrictPaths = (...zones) => [
  "error",
  { basePath: import.meta.dirname, zones: zones.map((zone) => ({ target: "./src", ...zone })) },
];
const otherFeatures = (feature, except = {}) =>
  FEATURES.filter((f) => f !== feature).map((f) => ({ from: `./src/components/${f}`, ...(except[f] ? { except: except[f] } : {}), message: CROSS_FEATURE }));
// TypeScript çözücüsü tsconfig'i varsayılan olarak çalışma klasöründen arar; başka klasörden çalışan
// ESLint'te (editör, alt klasör) `@/` çözülmez ve bu katman sessizce devre dışı kalırdı. Ayar,
// eslint-config-next'in kendi çözücü anahtarına mutlak tsconfig yolunu ekler (ayarlar birleşir).
const nextRequire = createRequire(createRequire(import.meta.url).resolve("eslint-config-next"));
const RESOLVER_SETTINGS = {
  files: [`src/**/*.${SRC}`],
  settings: {
    "import/resolver": {
      [nextRequire.resolve("eslint-import-resolver-typescript")]: {
        alwaysTryTypes: true,
        project: path.join(import.meta.dirname, "tsconfig.json"),
      },
    },
  },
};
const RESOLVED_PATH_BLOCKS = [
  RESOLVER_SETTINGS,
  {
    files: [`src/lib/**/*.${SRC}`],
    ignores: ["src/lib/domain/**"],
    rules: { "import/no-restricted-paths": restrictPaths({ from: ["./src/components", "./src/app"], message: rule(1, "src/lib, src/components veya src/app import etmez.") }) },
  },
  {
    files: [`src/lib/domain/**/*.${SRC}`],
    // Bütün depo: src dışına çıkan yazımlar (`.//../../../node_modules/…`) ve paketler de yasak.
    rules: { "import/no-restricted-paths": restrictPaths({ from: ".", except: ["./src/lib/domain"], message: rule(2, "src/lib/domain yalnızca kendi içinden import eder (proje modülü veya paket yok).") }) },
  },
  {
    files: [`src/components/ui/**/*.${SRC}`],
    rules: { "import/no-restricted-paths": restrictPaths({ from: "./src", except: ["./components/ui", "./lib/utils.ts"], message: rule(3, "src/components/ui yalnızca components/ui ve lib/utils import eder.") }) },
  },
  ...FEATURES.map((feature) => ({
    files: [`src/components/${feature}/**/*.${SRC}`],
    ignores: exceptionFiles(feature),
    rules: { "import/no-restricted-paths": restrictPaths(...otherFeatures(feature)) },
  })),
  ...EXCEPTIONS.map(({ file, feature, other, module }) => ({
    files: [file],
    rules: { "import/no-restricted-paths": restrictPaths(...otherFeatures(feature, { [other]: [`./${module}.tsx`] })) },
  })),
  ...SHARED_AREAS.map((area) => ({
    files: [`src/components/${area}/**/*.${SRC}`],
    rules: { "import/no-restricted-paths": restrictPaths(...FEATURES.map((f) => ({ from: `./src/components/${f}`, message: SHARED_TO_FEATURE }))) },
  })),
];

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
        ...["window", "self", "document", "localStorage", "sessionStorage", "navigator"].map((name) => ({ name, message: DOMAIN_GLOBAL })),
      ],
      "no-restricted-properties": [
        "error",
        ...["window", "globalThis"].flatMap((object) =>
          ["localStorage", "sessionStorage", "document", "navigator"].map((property) => ({ object, property, message: DOMAIN_GLOBAL }))
        ),
        ...["window", "self"].map((property) => ({ object: "globalThis", property, message: DOMAIN_GLOBAL })),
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
  ...EXCEPTIONS.map(exceptionImportBlock),
  // Kural 6 — ortak alanlar özellik modülü import etmez (spec 0011).
  ...SHARED_AREAS.map(sharedBlock),
  ...RESOLVED_PATH_BLOCKS,
  {
    // Dinamik import yolu düz metin olmalı: template literal ya da değişkenle yazılan yol iki katmanı da
    // atlatırdı (VERIFY 1, F1). src'de böyle bir kullanım yok.
    files: [`src/**/*.${SRC}`],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression[source.type!='Literal']",
          message: "Mimari sınır denetimi (docs/architecture.md): dinamik import yolu düz metin olarak yazılır (template literal ya da değişken yok).",
        },
      ],
    },
  },
]);

export default eslintConfig;
