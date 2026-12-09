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
