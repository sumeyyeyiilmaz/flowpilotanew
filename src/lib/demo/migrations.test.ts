import { describe, expect, it } from "vitest";
import { DEMO_SCHEMA_VERSION, type DemoState, type DemoStateV1, type DemoStateV2, type WorkRequest } from "@/lib/domain/types";
import { seedRequests } from "@/test/seed-requests";
import { V1_KEYS, V3_KEYS, findLossProblem, migrateToCurrent, migrateV1ToV2, migrateV2ToV3, stepV1ToV2, stepV2ToV3 } from "./migrations";
import { createSeedState } from "./seed";

// Spec 0007 — şema geçişleri (hassas alan "Veri saklama ve şema geçişi").
// Adım 1'de bugünkü davranış sabitlendi; v3 ile talepler tarayıcı verisinden çıkar.
const AGILE_KEYS = ["teamMembers", "workItems", "sprints", "dailyScrums"] as const;

/** Spec 0007'den önceki biçim: talepli v2. */
function seedV2(requests: WorkRequest[] = seedRequests): DemoStateV2 {
  return { ...createSeedState(), schemaVersion: 2, requests };
}

function seedV1(): DemoStateV1 {
  const v2 = seedV2();
  return { schemaVersion: 1, ...Object.fromEntries(V1_KEYS.map((k) => [k, v2[k]])) } as DemoStateV1;
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

describe("migrateToCurrent — güncel şema (v3)", () => {
  it("geçerli veri geçişsiz döner (migratedFrom null), içerik aynı", () => {
    const state = createSeedState();
    expect(state.schemaVersion).toBe(3);
    const result = migrateToCurrent(clone(state));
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
    const state: DemoState = { ...createSeedState(), workItems: [], sprints: [], dailyScrums: [] };
    const result = migrateToCurrent(state);
    expect(result).toMatchObject({ ok: true, agileSeeded: false });
    if (result.ok) expect(result.state.workItems).toEqual([]);
  });

  it("doğrulanamayan güncel veri reddedilir", () => {
    expect(migrateToCurrent({ ...createSeedState(), analyses: "bozuk" }).ok).toBe(false);
  });

  it("güncel veride Agile ilişki kuralı bozuksa veri doğrulanamaz (spec 0008 PB-5)", () => {
    const state = createSeedState();
    const broken = { ...state, workItems: [{ ...state.workItems[0], projectId: "prj-yok" }, ...state.workItems.slice(1)] };
    const result = migrateToCurrent(broken);
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.problem).toMatch(/olmayan bir projeye bağlı\.$/);
  });

  it("güncel veride talep alanı kalmış olsa da Agile ilişki kuralı denetlenir (spec 0008 PB-5)", () => {
    const state = createSeedState();
    const broken = {
      ...state,
      workItems: [{ ...state.workItems[0], projectId: "prj-yok" }, ...state.workItems.slice(1)],
      requests: [{ bozuk: true }],
    };
    const result = migrateToCurrent(broken);
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.problem).toMatch(/olmayan bir projeye bağlı\.$/);
  });

  it("G1: güncel veride talep alanı kalmışsa kurtarmaya düşülmez, alan ayıklanır (AC-6)", () => {
    const state = createSeedState();
    const result = migrateToCurrent({ ...clone(state), requests: [{ bozuk: true }] });
    expect(result).toMatchObject({ ok: true, migratedFrom: null });
    if (!result.ok) return;
    expect(result.state).not.toHaveProperty("requests");
    expect(result.state).toEqual(state);
  });
});

describe("migrateToCurrent — v2 → v3 (AC-1, AC-7)", () => {
  it("talepler çıkar; talepler dışındaki 10 koleksiyon içerik ve sırayla birebir aynıdır", () => {
    const v2 = seedV2();
    const result = migrateToCurrent(clone(v2));
    expect(result).toMatchObject({ ok: true, migratedFrom: 2, agileSeeded: false });
    if (!result.ok) return;
    expect(result.state.schemaVersion).toBe(DEMO_SCHEMA_VERSION);
    expect(result.state).not.toHaveProperty("requests");
    expect(V3_KEYS).toHaveLength(10);
    for (const key of V3_KEYS) expect(JSON.stringify(result.state[key]), key).toBe(JSON.stringify(v2[key]));
    expect(Object.keys(result.state).sort()).toEqual(["schemaVersion", ...V3_KEYS].sort());
  });

  it("yalnızca tarayıcıda olan talebe bağlı analiz, gereksinim ve iş silinmez (AC-7)", () => {
    const browserOnly: WorkRequest = { ...seedRequests[0], id: "tlp-yalniz-tarayici", code: "TLP-090" };
    const base = seedV2([...seedRequests, browserOnly]);
    const analysis = { ...base.analyses[0], id: "anl-yetim", code: "ANL-090", requestId: browserOnly.id };
    const requirement = { ...base.requirements[0], id: "req-yetim", code: "REQ-090", requestId: browserOnly.id, analysisId: analysis.id };
    const item = { ...base.workItems.find((w) => w.projectId === browserOnly.projectId && w.type !== "Hata")!, id: "pbi-yetim", code: "PBI-090", requestId: browserOnly.id, requirementIds: [requirement.id], rank: 999 };
    const v2: DemoStateV2 = { ...base, analyses: [...base.analyses, analysis], requirements: [...base.requirements, requirement], workItems: [...base.workItems, item] };

    const result = migrateToCurrent(clone(v2));
    expect(result).toMatchObject({ ok: true, migratedFrom: 2 });
    if (!result.ok) return;
    expect(result.state.analyses.at(-1)).toEqual(analysis);
    expect(result.state.requirements.at(-1)).toEqual(requirement);
    expect(result.state.workItems.at(-1)).toEqual(item);
  });

  it("Agile koleksiyonlarının dördü de boş v2'de başlangıç verisi eklenir (bugünkü kural)", () => {
    const result = migrateToCurrent({ ...seedV2(), teamMembers: [], workItems: [], sprints: [], dailyScrums: [] });
    expect(result).toMatchObject({ ok: true, migratedFrom: 2, agileSeeded: true });
  });

  it("doğrulanamayan v2 reddedilir (AC-5)", () => {
    const result = migrateToCurrent({ ...seedV2(), requests: [{ id: 1 }] });
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.problem).toMatch(/^Şema v2 verisi okunamadı: "requests" listesindeki 1\. kayıt hatalı\.$/);
  });

  it("v2'nin Agile ilişki kuralları da denetlenir (AC-5)", () => {
    const v2 = seedV2();
    const result = migrateToCurrent({ ...v2, workItems: [{ ...v2.workItems[0], projectId: "prj-yok" }, ...v2.workItems.slice(1)] });
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.problem).toMatch(/^Şema v2 verisi okunamadı: .*olmayan bir projeye bağlı\.$/);
  });
});

describe("migrateToCurrent — v1 → v2 → v3 (AC-4)", () => {
  it("v1 kayıtları (talepler hariç) birebir korunur; Agile boş olduğu için başlangıç verisi eklenir", () => {
    const v1 = seedV1();
    const result = migrateToCurrent(clone(v1));
    expect(result).toMatchObject({ ok: true, migratedFrom: 1, agileSeeded: true });
    if (!result.ok) return;
    expect(result.state.schemaVersion).toBe(DEMO_SCHEMA_VERSION);
    expect(result.state).not.toHaveProperty("requests");
    for (const key of V1_KEYS.filter((k) => k !== "requests")) {
      expect(JSON.stringify(result.state[key]), key).toBe(JSON.stringify(v1[key]));
    }
    for (const key of AGILE_KEYS) expect(result.state[key].length).toBeGreaterThan(0);
  });

  it("doğrulanamayan v1 veri reddedilir", () => {
    const result = migrateToCurrent({ ...seedV1(), projects: [{ id: 1 }] });
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.problem).toMatch(/^Şema v1 verisi okunamadı: /);
  });
});

describe("findLossProblem — kayıpsızlık denetimi (AC-5)", () => {
  it("korunan koleksiyonlar aynıysa sorun yok", () => {
    const v2 = seedV2();
    expect(findLossProblem(v2, { ...v2, requests: undefined }, V3_KEYS)).toBeNull();
  });

  it.each(V3_KEYS)("%s içeriği değişirse geçiş iptal edilir", (key) => {
    const v2 = seedV2();
    const after = { ...v2, [key]: [...v2[key]].reverse().concat([{ id: "fazla" }] as never[]) };
    expect(findLossProblem(v2, after, V3_KEYS)).toBe(`Geçiş "${key}" kayıtlarını değiştirdi; geçiş iptal edildi.`);
  });

  it("yalnızca sıra değişse de geçiş iptal edilir", () => {
    const v2 = seedV2();
    expect(v2.analyses.length).toBeGreaterThan(1);
    expect(findLossProblem(v2, { ...v2, analyses: [...v2.analyses].reverse() }, V3_KEYS)).toMatch(/"analyses"/);
  });
});

describe("stepV2ToV3 — hatalı geçişi yakalar (AC-5)", () => {
  it("varsayılan geçiş denetimlerden geçer", () => {
    expect(stepV2ToV3(seedV2())).toMatchObject({ ok: true });
  });

  it("bir kaydı değiştiren geçiş kayıpsızlık denetimine takılır", () => {
    const lossy = (v2: DemoStateV2) => {
      const s = migrateV2ToV3(v2);
      return { ...s, analyses: s.analyses.slice(1) };
    };
    expect(stepV2ToV3(seedV2(), lossy)).toEqual({ ok: false, problem: 'Geçiş "analyses" kayıtlarını değiştirdi; geçiş iptal edildi.' });
  });

  it("talepleri bırakan geçiş reddedilir", () => {
    const keeps = (v2: DemoStateV2) => ({ ...migrateV2ToV3(v2), requests: v2.requests }) as DemoState;
    expect(stepV2ToV3(seedV2(), keeps)).toMatchObject({ ok: false, problem: expect.stringMatching(/talepleri çıkarmadı/) });
  });

  it("geçersiz sonuç üreten geçiş doğrulamaya takılır; hata fırlatan geçiş yakalanır", () => {
    const invalid = (v2: DemoStateV2) => ({ ...migrateV2ToV3(v2), schemaVersion: 2 }) as unknown as DemoState;
    expect(stepV2ToV3(seedV2(), invalid)).toMatchObject({ ok: false, problem: expect.stringMatching(/^Şema v2 → v3 geçişi doğrulanamadı: /) });
    const throws = () => {
      throw new Error("x");
    };
    expect(stepV2ToV3(seedV2(), throws)).toEqual({ ok: false, problem: "Şema v2 → v3 geçişi sırasında beklenmeyen hata oluştu." });
  });
});

describe("stepV1ToV2 — hatalı v1 → v2 geçişini yakalar (spec 0008 PB-3)", () => {
  it("varsayılan geçiş denetimlerden geçer; v1 kayıtları aynen taşınır", () => {
    const v1 = seedV1();
    const step = stepV1ToV2(clone(v1));
    expect(step).toMatchObject({ ok: true });
    if (step.ok) for (const key of V1_KEYS) expect(JSON.stringify(step.state[key]), key).toBe(JSON.stringify(v1[key]));
  });

  it.each([
    ["kayıt silen", (s: DemoStateV2) => ({ ...s, analyses: s.analyses.slice(1) }), "analyses"],
    ["kayıt ekleyen", (s: DemoStateV2) => ({ ...s, requests: [...s.requests, { ...s.requests[0], id: "tlp-fazla" }] }), "requests"],
    ["sırayı bozan", (s: DemoStateV2) => ({ ...s, requirements: [...s.requirements].reverse() }), "requirements"],
  ] as const)("%s geçiş kayıpsızlık denetimine takılır", (_label, change, key) => {
    const lossy = (v1: DemoStateV1) => change(migrateV1ToV2(v1));
    expect(stepV1ToV2(seedV1(), lossy)).toEqual({ ok: false, problem: `Geçiş "${key}" kayıtlarını değiştirdi; geçiş iptal edildi.` });
  });

  it("geçersiz sonuç üreten geçiş doğrulamaya takılır; hata fırlatan geçiş yakalanır", () => {
    const invalid = (v1: DemoStateV1) => ({ ...migrateV1ToV2(v1), workItems: "bozuk" }) as unknown as DemoStateV2;
    expect(stepV1ToV2(seedV1(), invalid)).toMatchObject({ ok: false, problem: expect.stringMatching(/^Şema v1 → v2 geçişi doğrulanamadı: /) });
    const throws = () => {
      throw new Error("x");
    };
    expect(stepV1ToV2(seedV1(), throws)).toEqual({ ok: false, problem: "Şema v1 → v2 geçişi sırasında beklenmeyen hata oluştu." });
  });
});

describe("migrateToCurrent — tanınmayan veri (AC-5, G2)", () => {
  it.each([
    ["daha yeni sürüm", { schemaVersion: 4 }, "Desteklenmeyen şema sürümü (4)."],
    ["bilinmeyen sürüm", { schemaVersion: 99 }, "Desteklenmeyen şema sürümü (99)."],
    ["sürümsüz nesne", {}, "Desteklenmeyen şema sürümü (undefined)."],
    ["dizi", [], "Veri bir nesne değil."],
    ["null", null, "Veri bir nesne değil."],
    ["metin", "x", "Veri bir nesne değil."],
  ])("%s reddedilir", (_label, value, problem) => {
    expect(migrateToCurrent(value)).toEqual({ ok: false, problem });
  });
});
