import { describe, expect, it } from "vitest";
import { DEMO_SCHEMA_VERSION, type DemoState, type DemoStateV1 } from "@/lib/domain/types";
import { migrateToCurrent } from "./migrations";
import { createSeedState } from "./seed";

// Spec 0007 adım 1 — şema geçişlerinin karakterizasyonu (hassas alan "Veri saklama ve şema geçişi").
const V1_KEYS = ["projects", "requests", "analyses", "requirements", "testCases", "testRuns", "defects"] as const;
const AGILE_KEYS = ["teamMembers", "workItems", "sprints", "dailyScrums"] as const;

function seedV1(): DemoStateV1 {
  const s = createSeedState();
  return { schemaVersion: 1, ...Object.fromEntries(V1_KEYS.map((k) => [k, s[k]])) } as DemoStateV1;
}

describe("migrateToCurrent — güncel şema", () => {
  it("geçerli veri geçişsiz döner (migratedFrom null), içerik aynı", () => {
    const state = createSeedState();
    const result = migrateToCurrent(JSON.parse(JSON.stringify(state)));
    expect(result).toMatchObject({ ok: true, migratedFrom: null, agileSeeded: false });
    if (result.ok) expect(result.state).toEqual(state);
  });

  it("Agile koleksiyonlarının dördü de boşsa başlangıç verisi eklenir", () => {
    const state: DemoState = { ...createSeedState(), teamMembers: [], workItems: [], sprints: [], dailyScrums: [] };
    const result = migrateToCurrent(state);
    expect(result).toMatchObject({ ok: true, agileSeeded: true });
    if (result.ok) expect(result.state.workItems.length).toBeGreaterThan(0);
  });

  it("Agile koleksiyonlarından biri doluysa başlangıç verisi eklenmez", () => {
    const seed = createSeedState();
    const state: DemoState = { ...seed, workItems: [], sprints: [], dailyScrums: [] };
    const result = migrateToCurrent(state);
    expect(result).toMatchObject({ ok: true, agileSeeded: false });
    if (result.ok) expect(result.state.workItems).toEqual([]);
  });

  it("doğrulanamayan güncel veri reddedilir", () => {
    const result = migrateToCurrent({ ...createSeedState(), analyses: "bozuk" });
    expect(result.ok).toBe(false);
  });
});

describe("migrateToCurrent — v1", () => {
  it("v1 kayıtları birebir korunarak güncel şemaya geçer; Agile boş olduğu için başlangıç verisi eklenir", () => {
    const v1 = seedV1();
    const result = migrateToCurrent(JSON.parse(JSON.stringify(v1)));
    expect(result).toMatchObject({ ok: true, migratedFrom: 1, agileSeeded: true });
    if (!result.ok) return;
    expect(result.state.schemaVersion).toBe(DEMO_SCHEMA_VERSION);
    for (const key of V1_KEYS) {
      if (key in result.state) expect(JSON.stringify((result.state as Record<string, unknown>)[key])).toBe(JSON.stringify(v1[key]));
    }
    for (const key of AGILE_KEYS) expect(Array.isArray(result.state[key])).toBe(true);
  });

  it("doğrulanamayan v1 veri reddedilir", () => {
    const result = migrateToCurrent({ ...seedV1(), projects: [{ id: 1 }] });
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.problem).toMatch(/^Şema v1 verisi okunamadı: /);
  });
});

describe("migrateToCurrent — tanınmayan veri", () => {
  it.each([
    ["bilinmeyen sürüm", { schemaVersion: 99 }, "Desteklenmeyen şema sürümü (99)."],
    ["sürümsüz nesne", {}, "Desteklenmeyen şema sürümü (undefined)."],
    ["dizi", [], "Veri bir nesne değil."],
    ["null", null, "Veri bir nesne değil."],
    ["metin", "x", "Veri bir nesne değil."],
  ])("%s reddedilir", (_label, value, problem) => {
    expect(migrateToCurrent(value)).toEqual({ ok: false, problem });
  });
});
