import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { beforeAll, describe, expect, it, vi } from "vitest";

// Spec 0009 — docs/architecture.md "Forbidden dependencies" kuralları ESLint ile denetlenir
// (eslint.config.mjs). Bu dosya depo yapılandırmasını örnek kodlara çalıştırır: yasak örnek ilgili
// kuralın mesajını, izinli örnek hiçbir sınır mesajını vermez. Kural kapatılır veya gevşetilirse
// kırmızıdır (CB-6). Örnek dosyalar diskte yoktur; yalnızca yolları kullanılır.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SAMPLE = "__sinir_ornegi__";

// ESLint ilk çağrıda yapılandırmayı ve eklentileri yükler; paralel test yükü altında bu birkaç saniye
// sürer (plan R3). Isınma beforeAll'da yapılır, tek örnek paylaşılır.
vi.setConfig({ testTimeout: 60_000 });

let eslint: ESLint;
beforeAll(async () => {
  eslint = new ESLint({ cwd: ROOT });
  await eslint.lintText("export {};\n", { filePath: path.join(ROOT, `src/lib/${SAMPLE}.ts`) });
}, 60_000);

type Lint = { boundary: string[]; ruleIds: string[] };

async function lint(file: string, code: string): Promise<Lint> {
  const filePath = path.join(ROOT, file);
  // Sahte yeşil koruması (plan R4): örnek yol yok sayılmamalı ve kod ayrıştırılabilmeli.
  expect(await eslint.isPathIgnored(filePath), `${file} lint dışında kalmamalı`).toBe(false);
  const [result] = await eslint.lintText(code, { filePath });
  expect(result.messages.filter((m) => m.fatal)).toEqual([]);
  return {
    boundary: result.messages.filter((m) => m.message.includes("Mimari kural ")).map((m) => m.message),
    ruleIds: result.messages.map((m) => m.ruleId ?? ""),
  };
}

async function expectForbidden(file: string, code: string, rule: number) {
  const { boundary } = await lint(file, code);
  expect(boundary.length, `${file}: ${code}`).toBeGreaterThan(0);
  for (const message of boundary) expect(message).toMatch(new RegExp(`Mimari kural ${rule} \\(docs/architecture\\.md\\): `));
}

async function expectAllowed(file: string, code: string) {
  expect((await lint(file, code)).boundary, `${file}: ${code}`).toEqual([]);
}

describe("kural 4 — localStorage yalnızca storage.ts içinde (CB-4)", () => {
  const forbidden = ['localStorage.getItem("a");', 'window.localStorage.setItem("a", "b");', "globalThis.localStorage.clear();"];
  const files = [`src/lib/demo/${SAMPLE}.ts`, `src/components/common/${SAMPLE}.tsx`, `src/app/${SAMPLE}.tsx`, `src/lib/api/${SAMPLE}.ts`];

  it.each(files.flatMap((file) => forbidden.map((code) => [file, code])))("%s: %s → hata", async (file, code) => {
    await expectForbidden(file, `${code}\nexport {};\n`, 4);
  });

  it.each(["src/lib/demo/storage.ts", `src/components/layout/${SAMPLE}.test.ts`, `src/lib/demo/${SAMPLE}.test.tsx`, `src/test/${SAMPLE}.ts`].flatMap((file) =>
    forbidden.map((code) => [file, code])
  ))("%s: %s → izinli", async (file, code) => {
    await expectAllowed(file, `${code}\nexport {};\n`);
  });
});

describe("kural 1 — lib, components ve app'i import etmez (CB-1)", () => {
  const forbidden = [
    'import { a } from "@/components/common/x";',
    'import { a } from "@/app/talepler/actions";',
    'import { a } from "../../components/requests/request-list";',
    'import { a } from "../../app/layout";',
    'import type { A } from "@/components/ui/button";',
    'export { a } from "@/app/layout";',
  ];
  it.each([`src/lib/demo/${SAMPLE}.ts`, `src/lib/api/${SAMPLE}.ts`, `src/lib/${SAMPLE}.ts`, `src/lib/demo/${SAMPLE}.test.ts`].flatMap((file) =>
    forbidden.map((code) => [file, code])
  ))("%s: %s → hata", async (file, code) => {
    await expectForbidden(file, `${code}\nexport const b = 1;\n`, 1);
  });

  it("lib/domain'de de hata verir (kural 2 kapsar)", async () => {
    await expectForbidden(`src/lib/domain/${SAMPLE}.ts`, 'import { a } from "@/components/common/x";\nexport const b = a;\n', 2);
  });

  it.each([
    'import { a } from "@/lib/domain/types";',
    'import { a } from "../domain/types";',
    'import { a } from "./seed";',
    'import { useState } from "react";',
    'import { a } from "@/lib/utils";',
  ])(`src/lib/demo/${SAMPLE}.ts: %s → izinli`, async (code) => {
    await expectAllowed(`src/lib/demo/${SAMPLE}.ts`, `${code}\nexport const b = 1;\n`);
  });
});

describe("kural 2 — domain yalnızca kendi içinden import eder, tarayıcı API'si yok (CB-2)", () => {
  const file = `src/lib/domain/${SAMPLE}.ts`;

  it.each([
    'import { useState } from "react";',
    'import { a } from "@/lib/demo/seed";',
    'import { a } from "../demo/seed";',
    'import { a } from "@/lib/utils";',
    'import type { A } from "@/lib/api/projects";',
    'export * from "zod";',
    'import { a } from "@/lib/domain-disi/x";',
  ])(`${file}: %s → hata`, async (code) => {
    await expectForbidden(file, `${code}\nexport const b = 1;\n`, 2);
  });

  it.each([
    'window.alert("a");',
    "document.title;",
    'localStorage.getItem("a");',
    "sessionStorage.clear();",
    "navigator.language;",
    "globalThis.sessionStorage.clear();",
    "window.document.title;",
  ])(`${file}: %s → hata`, async (code) => {
    await expectForbidden(file, `${code}\nexport {};\n`, 2);
  });

  it(`${SAMPLE}.test.ts: domain testinde de tarayıcı API'si yasak (muafiyet yalnızca kural 4)`, async () => {
    await expectForbidden(`src/lib/domain/${SAMPLE}.test.ts`, "document.title;\nexport {};\n", 2);
  });

  it.each([
    'import { a } from "./types";',
    'import type { A } from "@/lib/domain/types";',
    "export const now = () => new Date().toISOString();",
  ])(`${file}: %s → izinli`, async (code) => {
    await expectAllowed(file, `${code}\nexport const b = 1;\n`);
  });
});

describe("kural 3 — ui yalnızca components/ui ve lib/utils import eder (CB-3)", () => {
  const file = `src/components/ui/${SAMPLE}.tsx`;

  it.each([
    'import { a } from "@/components/common/x";',
    'import { a } from "@/components/requests/request-list";',
    'import { a } from "@/components/layout/x";',
    'import { a } from "@/lib/demo/store";',
    'import type { A } from "@/lib/domain/types";',
    'import { a } from "@/lib/utils-disi";',
    'import { a } from "@/app/layout";',
    'import { a } from "../common/x";',
    'import { a } from "../../lib/demo/store";',
    'export { a } from "@/components/agile/x";',
  ])(`${file}: %s → hata`, async (code) => {
    await expectForbidden(file, `${code}\nexport const b = 1;\n`, 3);
  });

  it.each([
    'import { Button } from "@/components/ui/button";',
    'import { Button } from "./button";',
    'import { cn } from "@/lib/utils";',
    'import { cn } from "../../lib/utils";',
    'import { cva } from "class-variance-authority";',
    'import * as React from "react";',
  ])(`${file}: %s → izinli`, async (code) => {
    await expectAllowed(file, `${code}\nexport const b = 1;\n`);
  });
});

// Denetim testindeki liste, eslint.config.mjs'deki FEATURES ile aynı tutulur: biri eksik kalırsa
// çift tablosu ya da klasör sınıflandırması kırmızıdır.
const FEATURES = ["agile", "analysis", "projects", "requests", "dashboard"];
const SHARED = ["common", "layout", "ui"];

describe("kural 6 — özellik modülleri arası import yok (CB-5)", () => {
  const pairs = FEATURES.flatMap((from) => FEATURES.filter((to) => to !== from).map((to) => [from, to]));

  it.each(pairs)("%s → %s (@/ yolu) → hata", async (from, to) => {
    await expectForbidden(`src/components/${from}/${SAMPLE}.tsx`, `import { a } from "@/components/${to}/x";\nexport const b = a;\n`, 6);
  });

  it.each(pairs)("%s → %s (göreli yol) → hata", async (from, to) => {
    await expectForbidden(`src/components/${from}/${SAMPLE}.tsx`, `import { a } from "../${to}/x";\nexport const b = a;\n`, 6);
  });

  it.each([
    'import type { A } from "@/components/requests/x";',
    'export { a } from "@/components/requests/x";',
    'import { RequestList } from "@/components/requests/request-list";',
  ])(`projects/${SAMPLE}.tsx: %s → hata (istisna başka dosyaya geçmez)`, async (code) => {
    await expectForbidden(`src/components/projects/${SAMPLE}.tsx`, `${code}\nexport const b = 1;\n`, 6);
  });

  describe("B-2 kapandı (spec 0010) — project-detail.tsx requests'ten hiçbir şey import edemez", () => {
    const file = "src/components/projects/project-detail.tsx";

    it.each(['import { RequestList } from "@/components/requests/request-list";', 'import { RequestList } from "../requests/request-list";'])(
      "%s → hata (eski istisna)",
      async (code) => {
        await expectForbidden(file, `${code}\nexport const b = RequestList;\n`, 6);
      }
    );

    it.each([
      'import { a } from "@/components/requests/request-form-dialog";',
      'import { a } from "@/components/requests";',
      'import { a } from "@/components/requests/request-list/x";',
      'import { a } from "@/components/requests/request-list-v2";',
      'import { a } from "../requests/requests-workspace";',
      'import { a } from "@/components/agile/x";',
      'import { a } from "@/components/analysis/x";',
      'import { a } from "@/components/dashboard/x";',
    ])("%s → hata", async (code) => {
      await expectForbidden(file, `${code}\nexport const b = 1;\n`, 6);
    });
  });

  it.each(FEATURES.flatMap((feature) =>
    [
      'import { a } from "@/components/common/x";',
      'import { Button } from "@/components/ui/button";',
      'import { a } from "@/components/layout/x";',
      `import { a } from "@/components/${feature}/y";`,
      'import { a } from "./y";',
      'import { a } from "@/lib/demo/store";',
      'import { a } from "../common/x";',
    ].map((code) => [feature, code])
  ))("%s: %s → izinli", async (feature, code) => {
    await expectAllowed(`src/components/${feature}/${SAMPLE}.tsx`, `${code}\nexport const b = 1;\n`);
  });

  it("src/components altındaki her klasör sınıflandırılmıştır (özellik ya da paylaşılan)", () => {
    const dirs = readdirSync(path.join(ROOT, "src/components"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(dirs).toEqual([...FEATURES, ...SHARED].sort());
  });
});

describe("bugünkü kod ve mevcut kurallar (PB-1, PB-3)", () => {
  it("src altındaki hiçbir dosyada sınır ihlali yoktur", async () => {
    const results = await eslint.lintFiles(["src"]);
    expect(results.length).toBeGreaterThan(100);
    const violations = results.flatMap((result) =>
      result.messages.filter((m) => m.message.includes("Mimari kural ")).map((m) => `${path.relative(ROOT, result.filePath)}: ${m.message}`)
    );
    expect(violations).toEqual([]);
  });

  it("next yapılandırmasının kuralları etkin kalır (react-hooks/rules-of-hooks)", async () => {
    const { ruleIds } = await lint(
      `src/components/common/${SAMPLE}.tsx`,
      'import { useState } from "react";\nexport function C({ on }: { on: boolean }) {\n  if (on) useState(0);\n  return null;\n}\n'
    );
    expect(ruleIds).toContain("react-hooks/rules-of-hooks");
  });
});

describe("yolun ortasında `..` sınırları atlatamaz (review 1, bulgu 1)", () => {
  it.each([
    [`src/lib/demo/${SAMPLE}.ts`, "./../../components/common/x", 1],
    [`src/lib/demo/${SAMPLE}.ts`, "@/lib/../components/common/x", 1],
    [`src/lib/domain/${SAMPLE}.ts`, "./../demo/seed", 2],
    [`src/lib/domain/${SAMPLE}.ts`, "@/lib/domain/../demo/seed", 2],
    [`src/components/ui/${SAMPLE}.tsx`, "./../common/x", 3],
    [`src/components/ui/${SAMPLE}.tsx`, "@/components/ui/../common/x", 3],
    [`src/components/projects/${SAMPLE}.tsx`, "./../requests/x", 6],
    [`src/components/projects/${SAMPLE}.tsx`, "@/components/common/../requests/x", 6],
    ["src/components/projects/project-detail.tsx", "@/components/requests/../requests/request-list", 6],
    ["src/components/projects/project-detail.tsx", "@/components/requests/request-list/../request-form-dialog", 6],
  ] as const)("%s: %s → hata (kural %i)", async (file, source, rule) => {
    await expectForbidden(file, `import { a } from "${source}";\nexport const b = a;\n`, rule);
  });

  it.each([
    [`src/components/ui/${SAMPLE}.tsx`, "../../lib/utils"],
    [`src/lib/demo/${SAMPLE}.ts`, "../domain/types"],
    [`src/lib/demo/${SAMPLE}.ts`, "../../lib/domain/types"],
    [`src/components/projects/${SAMPLE}.tsx`, "../../components/common/x"],
  ])("%s: %s → izinli (baştaki ../ zinciri sade)", async (file, source) => {
    await expectAllowed(file, `import { a } from "${source}";\nexport const b = a;\n`);
  });
});

describe("JavaScript dosyaları da denetlenir (review 1, bulgu 2)", () => {
  it.each([
    [`src/components/common/${SAMPLE}.js`, 'localStorage.getItem("a");\nexport {};\n', 4],
    [`src/app/${SAMPLE}.jsx`, 'window.localStorage.clear();\nexport {};\n', 4],
    [`src/lib/${SAMPLE}.mjs`, 'import { a } from "@/components/common/x";\nexport const b = a;\n', 1],
    [`src/lib/domain/${SAMPLE}.js`, 'import { a } from "@/lib/demo/seed";\nexport const b = a;\n', 2],
    [`src/components/ui/${SAMPLE}.jsx`, 'import { a } from "@/lib/demo/store";\nexport const b = a;\n', 3],
    [`src/components/projects/${SAMPLE}.jsx`, 'import { a } from "@/components/requests/x";\nexport const b = a;\n', 6],
  ] as const)("%s → hata (kural %i)", async (file, code, rule) => {
    await expectForbidden(file, code, rule);
  });

  it(`src/components/layout/${SAMPLE}.test.js: test dosyası kural 4'ten muaf`, async () => {
    await expectAllowed(`src/components/layout/${SAMPLE}.test.js`, 'localStorage.getItem("a");\nexport {};\n');
  });
});

describe("en dar dosyada da sınanır (review 1, bulgu 3 ve 5)", () => {
  it.each(['localStorage.getItem("a");', 'window.localStorage.setItem("a", "b");', "globalThis.localStorage.clear();"])(
    `src/lib/domain/${SAMPLE}.ts: %s → hata (kural 2 bloğu kural 4'ü de taşır)`,
    async (code) => {
      await expectForbidden(`src/lib/domain/${SAMPLE}.ts`, `${code}\nexport {};\n`, 2);
    }
  );

  it.each(['import { ProjectList } from "@/components/projects/project-list";', 'import { a } from "@/lib/api/projects";'])(
    `src/app/${SAMPLE}.tsx: %s → izinli (app → components, lib)`,
    async (code) => {
      await expectAllowed(`src/app/${SAMPLE}.tsx`, `${code}\nexport const b = 1;\n`);
    }
  );
});

// Plan 0009 A-1 (review 2): import gerçek dosyaya çözülerek de denetlenir; yazım biçimi önemsizdir.
// Bu örneklerin hedefleri depoda gerçekten vardır (çözümlenmeyen hedef bu denetime girmez; tsc yakalar).
const staticImport = (source: string) => `import type { A } from "${source}";\nexport type B = A;\n`;
const dynamicImport = (source: string) => `export const m = () => import("${source}");\n`;

describe("çözümlenmiş yola göre denetim — atlatma yazımları (review 2, bulgu 1 ve 2)", () => {
  it.each([
    [`src/lib/demo/${SAMPLE}.ts`, "../../../src/components/common/save-notice", 1],
    [`src/lib/demo/${SAMPLE}.ts`, "@/./components/common/save-notice", 1],
    [`src/lib/demo/${SAMPLE}.ts`, "@/lib//../components/common/save-notice", 1],
    [`src/lib/${SAMPLE}.ts`, "../../src/app/layout", 1],
    [`src/lib/domain/${SAMPLE}.ts`, "../../../src/lib/demo/seed", 2],
    [`src/lib/domain/${SAMPLE}.ts`, ".//../demo/seed", 2],
    [`src/components/ui/${SAMPLE}.tsx`, "../../../src/lib/demo/store", 3],
    [`src/components/projects/${SAMPLE}.tsx`, "../../components/requests/request-form-dialog", 6],
    [`src/components/projects/${SAMPLE}.tsx`, "../../../src/components/requests/request-form-dialog", 6],
    [`src/components/projects/${SAMPLE}.tsx`, "@/components/./requests/request-form-dialog", 6],
    [`src/components/projects/${SAMPLE}.tsx`, "@/components/common//../requests/request-form-dialog", 6],
    [`src/components/projects/${SAMPLE}.tsx`, ".//../requests/request-form-dialog", 6],
    [`src/components/agile/${SAMPLE}.tsx`, "../../components/analysis/../requests/requests-workspace", 6],
    ["src/components/projects/project-detail.tsx", "../../components/requests/request-form-dialog", 6],
    ["src/components/projects/project-detail.tsx", "../../../src/components/requests/requests-workspace", 6],
  ] as const)("%s: %s → hata (kural %i)", async (file, source, rule) => {
    await expectForbidden(file, staticImport(source), rule);
  });

  it.each([
    [`src/components/projects/${SAMPLE}.tsx`, "@/components/agile/work-item-dialog", 6],
    [`src/lib/demo/${SAMPLE}.ts`, "@/components/common/save-notice", 1],
    [`src/lib/domain/${SAMPLE}.ts`, "@/lib/demo/seed", 2],
    [`src/components/ui/${SAMPLE}.tsx`, "@/lib/demo/store", 3],
  ] as const)("%s: dinamik import(%s) → hata (kural %i)", async (file, source, rule) => {
    await expectForbidden(file, dynamicImport(source), rule);
  });

  it.each([
    [`src/components/projects/${SAMPLE}.tsx`, "@/components/common/save-notice"],
    [`src/components/projects/${SAMPLE}.tsx`, "../../components/common/save-notice"],
    [`src/components/ui/${SAMPLE}.tsx`, "../../lib/utils"],
    [`src/components/ui/${SAMPLE}.tsx`, "@/components/ui/button"],
    [`src/lib/demo/${SAMPLE}.ts`, "@/lib/domain/types"],
    [`src/lib/demo/${SAMPLE}.ts`, "../../../src/lib/domain/types"],
    [`src/lib/domain/${SAMPLE}.ts`, "./types"],
    ["src/components/projects/project-detail.tsx", "../../components/common/request-list"],
    ["src/components/projects/project-detail.tsx", "../../../src/components/common/request-list"],
  ])("%s: %s → izinli (gerçek hedef)", async (file, source) => {
    await expectAllowed(file, staticImport(source));
  });
});

describe("ikinci bilinen istisna — analysis-workspace.test.tsx → requests/requests-workspace (spec 0006 entegrasyon testi)", () => {
  const file = "src/components/analysis/analysis-workspace.test.tsx";

  it.each([dynamicImport("@/components/requests/requests-workspace"), staticImport("@/components/requests/requests-workspace")])(
    "%s → izinli",
    async (code) => {
      await expectAllowed(file, code);
    }
  );

  it.each([
    dynamicImport("@/components/requests/request-form-dialog"),
    staticImport("@/components/requests/request-list"),
    staticImport("../../../src/components/requests/request-form-dialog"),
    dynamicImport("@/components/agile/work-item-dialog"),
  ])("%s → hata", async (code) => {
    await expectForbidden(file, code, 6);
  });

  it.each([
    [`src/components/analysis/${SAMPLE}.test.tsx`, dynamicImport("@/components/requests/requests-workspace")],
    [`src/components/analysis/${SAMPLE}.tsx`, staticImport("@/components/requests/requests-workspace")],
  ])("%s: istisna başka dosyaya geçmez → hata", async (other, code) => {
    await expectForbidden(other, code, 6);
  });
});

describe("review 3 bulguları (fix-3)", () => {
  it.each([".//../../../node_modules/react/index.js", ".//../../../eslint.config.mjs", "../../../node_modules/zod/index.js"])(
    `src/lib/domain/${SAMPLE}.ts: %s → hata (src dışı hedef de yasak, kural 2)`,
    async (source) => {
      await expectForbidden(`src/lib/domain/${SAMPLE}.ts`, staticImport(source), 2);
    }
  );

  it("ESLint başka bir klasörden çalışsa da `@/` gerçek dosyaya çözülür (tsconfig mutlak yolla)", () => {
    // Çözücü tsconfig'i süreç başına önbelleğe alır; bu yüzden aynı süreçte chdir yetmez, çalışma klasörü
    // depo dışında olan temiz bir süreç gerekir. Yalnızca çözümlenmiş yol katmanının yakalayabildiği
    // yazım: `@/components/./requests/…`.
    const script = `
      const path = require("node:path");
      const root = process.argv[1];
      const { ESLint } = require(require.resolve("eslint", { paths: [root] }));
      new ESLint({ cwd: root })
        .lintText('import type { A } from "@/components/./requests/request-form-dialog";\\nexport type B = A;\\n', {
          filePath: path.join(root, "src/components/projects/${SAMPLE}.tsx"),
        })
        .then(([r]) => process.stdout.write(JSON.stringify(r.messages.filter((m) => m.message.includes("Mimari kural ")).map((m) => m.message))));
    `;
    const out = execFileSync(process.execPath, ["-e", script, ROOT], { cwd: os.tmpdir(), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    const messages: string[] = JSON.parse(out);
    expect(messages.length).toBeGreaterThan(0);
    for (const message of messages) expect(message).toMatch(/Mimari kural 6 \(docs\/architecture\.md\): /);
  });

  it(`src/components/projects/${SAMPLE}.cjs: CommonJS dosyası lint'i çökertmez (src'de .cjs yok; sınır denetimi dışında)`, async () => {
    const [result] = await eslint.lintText('module.exports = require("@/components/requests/request-list");\n', {
      filePath: path.join(ROOT, `src/components/projects/${SAMPLE}.cjs`),
    });
    expect(result.messages.filter((m) => m.fatal)).toEqual([]);
  });
});

describe("VERIFY 1 bulguları (fix-4)", () => {
  it.each([
    [`src/components/projects/${SAMPLE}.tsx`, "export const m = () => import(`@/components/requests/request-list`);\n"],
    [`src/lib/domain/${SAMPLE}.ts`, "export const m = () => import(`react`);\n"],
    [`src/lib/demo/${SAMPLE}.ts`, 'const p = "@/components/common/save-notice";\nexport const m = () => import(p);\n'],
    [`src/app/${SAMPLE}.tsx`, "export const m = (x: string) => import(`./${x}`);\n"],
  ])("%s: düz metin olmayan dinamik import yolu → hata (F1)", async (file, code) => {
    const { ruleIds } = await lint(file, code);
    expect(ruleIds).toContain("no-restricted-syntax");
  });

  it(`src/components/projects/${SAMPLE}.tsx: düz metin dinamik import bu kurala takılmaz`, async () => {
    const { ruleIds } = await lint(`src/components/projects/${SAMPLE}.tsx`, dynamicImport("@/components/common/save-notice"));
    expect(ruleIds).not.toContain("no-restricted-syntax");
  });

  it.each(["globalThis.window.alert(\"a\");", "self.localStorage.clear();", "globalThis.self.navigator;"])(
    `src/lib/domain/${SAMPLE}.ts: %s → hata (F3, kural 2)`,
    async (code) => {
      await expectForbidden(`src/lib/domain/${SAMPLE}.ts`, `${code}\nexport {};\n`, 2);
    }
  );

  it.each([`src/components/agile/${SAMPLE}.tsx`, `src/components/ui/${SAMPLE}.tsx`, `src/${SAMPLE}.ts`, `src/hooks/${SAMPLE}.ts`])(
    "%s: localStorage → hata (F4, kural 4 her klasörde)",
    async (file) => {
      await expectForbidden(file, 'localStorage.getItem("a");\nexport {};\n', 4);
    }
  );

  it(`src/lib/api/${SAMPLE}.ts: ../../../src/components/… → hata (F4, kural 1 çözümlenmiş yol)`, async () => {
    await expectForbidden(`src/lib/api/${SAMPLE}.ts`, staticImport("../../../src/components/common/save-notice"), 1);
  });

  it("her gerçek özellik dosyasında diğer özelliklerin hepsi yasak; istisna yalnızca bilinen tek dosya/hedef (F4; spec 0010)", async () => {
    const known: Record<string, Record<string, string[]>> = {
      "src/components/analysis/analysis-workspace.test.tsx": { requests: ["./requests-workspace.tsx"] },
    };
    const files = FEATURES.flatMap((feature) =>
      readdirSync(path.join(ROOT, "src/components", feature), { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && /\.(tsx?|jsx?|mjs)$/.test(entry.name))
        .map((entry) => ({ feature, file: path.relative(ROOT, path.join(entry.parentPath, entry.name)).split(path.sep).join("/") }))
    );
    expect(files.length).toBeGreaterThan(20);
    for (const { feature, file } of files) {
      const config = await eslint.calculateConfigForFile(path.join(ROOT, file));
      const zones: { from: string; except?: string[] }[] = config.rules["import/no-restricted-paths"][1].zones;
      const actual = Object.fromEntries(zones.map((zone) => [zone.from, zone.except ?? []]));
      const expected = Object.fromEntries(
        FEATURES.filter((other) => other !== feature).map((other) => [`./src/components/${other}`, known[file]?.[other] ?? []])
      );
      expect(actual, file).toEqual(expected);
    }
  });
});

// Spec 0011 (B-20) — ortak alanlar (common, layout) özellik modülü import etmez; aksi hâlde bir özellik
// modülü başka bir modülü ortak alandaki aracı dosya üzerinden kullanabilirdi (spec 0010 VERIFY F2).
const SHARED_AREAS = ["common", "layout"];

describe("kural 6 — ortak alanlar özellik modülü import etmez (spec 0011)", () => {
  const pairs = SHARED_AREAS.flatMap((area) => FEATURES.map((feature) => [area, feature]));

  it.each(pairs)("%s → %s (@/ yolu) → hata (CB-1, CB-2)", async (area, feature) => {
    await expectForbidden(`src/components/${area}/${SAMPLE}.tsx`, `import { a } from "@/components/${feature}/x";\nexport const b = a;\n`, 6);
  });

  it.each(pairs)("%s → %s (göreli yol) → hata (CB-1, CB-2)", async (area, feature) => {
    await expectForbidden(`src/components/${area}/${SAMPLE}.tsx`, `import { a } from "../${feature}/x";\nexport const b = a;\n`, 6);
  });

  it.each(SHARED_AREAS.flatMap((area) =>
    [
      'import type { A } from "@/components/requests/x";\nexport type B = A;\n',
      'export { a } from "@/components/requests/x";\n',
      'import { a } from "./../requests/x";\nexport const b = a;\n',
      'import { a } from "@/components/common/../requests/x";\nexport const b = a;\n',
      dynamicImport("@/components/requests/request-form-dialog"),
      staticImport("../../components/requests/request-form-dialog"),
      staticImport("../../../src/components/requests/request-form-dialog"),
      staticImport("@/components/./requests/request-form-dialog"),
    ].map((code) => [area, code])
  ))("%s: %s → hata (CB-3)", async (area, code) => {
    await expectForbidden(`src/components/${area}/${SAMPLE}.tsx`, code, 6);
  });

  it.each([`src/components/common/${SAMPLE}.test.tsx`, `src/components/layout/${SAMPLE}.test.ts`])(
    "%s: test dosyası da muaf değil → hata (CB-1, G3)",
    async (file) => {
      await expectForbidden(file, 'import { a } from "@/components/analysis/x";\nexport const b = a;\n', 6);
      await expectForbidden(file, staticImport("../../components/requests/request-form-dialog"), 6);
    }
  );

  it("spec 0010'daki dolaylı yol: common'da özellik modülünü yeniden dışa aktaran aracı dosya → hata (CB-4)", async () => {
    await expectForbidden(
      `src/components/common/${SAMPLE}.tsx`,
      'export { RequestFormDialog } from "@/components/requests/request-form-dialog";\n',
      6
    );
  });

  it.each(SHARED_AREAS.flatMap((area) =>
    [
      'import { Button } from "@/components/ui/button";',
      'import { cn } from "@/lib/utils";',
      'import { a } from "@/lib/demo/store";',
      'import { a } from "@/components/common/x";',
      'import { a } from "@/components/layout/x";',
      'import { a } from "../common/save-notice";',
      'import { a } from "./y";',
      'import * as React from "react";',
    ].map((code) => [area, code])
  ))("%s: %s → izinli (PB-2)", async (area, code) => {
    await expectAllowed(`src/components/${area}/${SAMPLE}.tsx`, `${code}\nexport const b = 1;\n`);
  });

  it("her gerçek ortak dosyada beş özellik klasörü de yasak, istisna yok (CB-4)", async () => {
    const files = SHARED_AREAS.flatMap((area) =>
      readdirSync(path.join(ROOT, "src/components", area), { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && /\.(tsx?|jsx?|mjs)$/.test(entry.name))
        .map((entry) => path.relative(ROOT, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"))
    );
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      const config = await eslint.calculateConfigForFile(path.join(ROOT, file));
      const zones: { from: string; except?: string[] }[] = config.rules["import/no-restricted-paths"]?.[1]?.zones ?? [];
      const actual = Object.fromEntries(zones.map((zone) => [zone.from, zone.except ?? []]));
      expect(actual, file).toEqual(Object.fromEntries(FEATURES.map((feature) => [`./src/components/${feature}`, []])));
    }
  });
});

// Spec 0013 — ortak alana taşınan bir dosyanın özellik modüllerinde aynı adlı kopyası (dosya ya da
// klasör) kalmaz (B-19). Ad: dosya adından kaynak uzantısı ve ardından `.test` eki atılmış hâli.
// Yalnızca ortak alan → özellik modülü yönü denetlenir (PB-3).
const SOURCE_FILE = /\.(tsx?|jsx?|mjs)$/;
type Entry = { path: string; dir: boolean };

const area = (file: string) => file.split("/")[2];
const stem = (file: string) => path.posix.basename(file).replace(SOURCE_FILE, "").replace(/\.test$/, "");

function findCopies(entries: Entry[]): string[] {
  // Aynı adın test ve kaynak dosyası varsa mesajda kaynak dosya gösterilir.
  const originals = new Map<string, string>();
  entries
    .filter((e) => !e.dir && SOURCE_FILE.test(e.path) && SHARED_AREAS.includes(area(e.path)))
    .sort((a, b) => Number(a.path.includes(".test.")) - Number(b.path.includes(".test.")))
    .forEach((e) => originals.has(stem(e.path)) || originals.set(stem(e.path), e.path));
  return entries
    .filter((e) => FEATURES.includes(area(e.path)) && (e.dir || SOURCE_FILE.test(e.path)))
    .flatMap((e) => {
      const original = originals.get(e.dir ? path.posix.basename(e.path) : stem(e.path));
      return original ? [`${original} ↔ ${e.path}`] : [];
    });
}

const entriesUnder = (folder: string): Entry[] =>
  readdirSync(path.join(ROOT, "src/components", folder), { recursive: true, withFileTypes: true }).map((entry) => ({
    path: path.relative(ROOT, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"),
    dir: entry.isDirectory(),
  }));

describe("ortak bileşenin özellik modülünde kopyası yok (spec 0013)", () => {
  it("bugünkü ağaçta ortak alanlardaki hiçbir adın özellik modüllerinde kopyası yoktur (CB-1, PB-1)", () => {
    const entries = [...FEATURES, ...SHARED].flatMap(entriesUnder);
    const sharedNames = new Set(
      entries.filter((e) => !e.dir && SOURCE_FILE.test(e.path) && SHARED_AREAS.includes(area(e.path))).map((e) => stem(e.path))
    );
    expect(sharedNames.size).toBeGreaterThan(10);
    expect(findCopies(entries), "ortak dosya ↔ özellik modülündeki kopya").toEqual([]);
  });

  const shared: Entry[] = [
    "src/components/common/request-list.tsx",
    "src/components/common/load-error.test.tsx",
    "src/components/common/load-error.tsx",
    "src/components/layout/page-header.tsx",
  ].map((file) => ({ path: file, dir: false }));

  it.each([
    ["src/components/requests/request-list.tsx", false, "src/components/common/request-list.tsx"],
    ["src/components/requests/request-list.ts", false, "src/components/common/request-list.tsx"],
    ["src/components/agile/sub/request-list.jsx", false, "src/components/common/request-list.tsx"],
    ["src/components/projects/load-error.mjs", false, "src/components/common/load-error.tsx"],
    ["src/components/dashboard/page-header.tsx", false, "src/components/layout/page-header.tsx"],
    ["src/components/requests/request-list", true, "src/components/common/request-list.tsx"],
    ["src/components/analysis/x/page-header", true, "src/components/layout/page-header.tsx"],
    ["src/components/requests/request-list.test.tsx", false, "src/components/common/request-list.tsx"],
  ] as const)("%s (klasör: %s) → kopya, mesaj iki yolu gösterir (CB-1–CB-4)", (file, dir, original) => {
    expect(findCopies([...shared, { path: file, dir }])).toEqual([`${original} ↔ ${file}`]);
  });

  it.each([
    ["src/components/requests/request-list-item.tsx", false],
    ["src/components/requests/my-request-list.tsx", false],
    ["src/components/requests/request-list.md", false],
    ["src/components/requests/request-lists", true],
    ["src/components/ui/request-list.tsx", false],
    ["src/components/layout/request-list.tsx", false],
    ["src/components/common/page-header.tsx", false],
  ] as const)("%s (klasör: %s) → kopya değil (PB-3)", (file, dir) => {
    expect(findCopies([...shared, { path: file, dir }])).toEqual([]);
  });
});
