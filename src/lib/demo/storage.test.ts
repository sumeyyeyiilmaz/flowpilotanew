// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DemoStateV1, DemoStateV2 } from "@/lib/domain/types";
import { seedRequests } from "@/test/seed-requests";
import { V1_KEYS } from "./migrations";
import { createSeedState } from "./seed";
import {
  DEMO_BACKUP_PREFIX,
  DEMO_STORAGE_KEY,
  MAX_BACKUPS,
  clearDemoStorage,
  deleteBackup,
  listBackups,
  readBackup,
  readDemoStorage,
  writeDemoStorage,
} from "./storage";

// Spec 0007 — tarayıcı depolaması (BR-9: veri silinmez, yedeklenir). Adım 1'de bugünkü davranış
// sabitlendi; v3 ile v2 de geçiş öncesi yedekle güncel şemaya geçer.
const seedV2 = (): DemoStateV2 => ({ ...createSeedState(), schemaVersion: 2, requests: seedRequests });
const seedV2Raw = () => JSON.stringify(seedV2());

function seedV1Raw(): string {
  const s = seedV2();
  const v1 = { schemaVersion: 1, ...Object.fromEntries(V1_KEYS.map((k) => [k, s[k]])) } as DemoStateV1;
  return JSON.stringify(v1);
}

const backupEntries = () =>
  Object.keys(window.localStorage)
    .filter((k) => k.startsWith(DEMO_BACKUP_PREFIX))
    .sort()
    .map((k) => [k, window.localStorage.getItem(k)] as const);

function fillBackups(n: number) {
  for (let i = 0; i < n; i++) window.localStorage.setItem(`${DEMO_BACKUP_PREFIX}.2026-01-0${i + 1}T00:00:00.000Z`, `eski-${i}`);
}

function failWrites() {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("dolu", "QuotaExceededError");
  });
}

const BLOCKED_V2 =
  "Veriniz eski şemada (v2). Güncel sürüme geçirilmeden önce yedeklenmesi gerekiyor, ancak yedek alınamadı; geçiş yapılmadı ve veriniz olduğu gibi korunuyor.";

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("readDemoStorage — temel durumlar", () => {
  it("kayıt yoksa empty", () => {
    expect(readDemoStorage()).toEqual({ kind: "empty" });
  });

  it("geçerli güncel (v3) veri geçişsiz ve yedeksiz okunur; ikinci okumada da yedek alınmaz (AC-6)", () => {
    const state = createSeedState();
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    expect(readDemoStorage()).toEqual({ kind: "ok", state, migratedFrom: null });
    expect(readDemoStorage()).toEqual({ kind: "ok", state, migratedFrom: null });
    expect(backupEntries()).toEqual([]);
  });

  it("güncel veride kalmış talep alanı okunurken depoya hiç yazılmaz (spec 0008 PB-1)", () => {
    const raw = JSON.stringify({ ...createSeedState(), requests: seedRequests });
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    expect(readDemoStorage()).toMatchObject({ kind: "ok", migratedFrom: null });
    expect(readDemoStorage()).toMatchObject({ kind: "ok", migratedFrom: null });
    expect(setItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
  });

  it("bozuk JSON: ana veri olduğu gibi kalır, ham metin yedeklenir", () => {
    window.localStorage.setItem(DEMO_STORAGE_KEY, "{bozuk");
    expect(readDemoStorage()).toEqual({ kind: "invalid", raw: "{bozuk", problem: "Veri geçerli JSON değil.", backup: "created" });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe("{bozuk");
    expect(backupEntries().map(([, v]) => v)).toEqual(["{bozuk"]);
  });

  it("aynı bozuk içerik ikinci kez okununca yeni yedek alınmaz (exists)", () => {
    window.localStorage.setItem(DEMO_STORAGE_KEY, "{bozuk");
    readDemoStorage();
    expect(readDemoStorage()).toMatchObject({ kind: "invalid", backup: "exists" });
    expect(backupEntries()).toHaveLength(1);
  });

  it("yedek sınırı doluyken yeni yedek alınmaz, mevcutlar silinmez (limit)", () => {
    fillBackups(MAX_BACKUPS);
    const before = backupEntries();
    window.localStorage.setItem(DEMO_STORAGE_KEY, "{bozuk");
    expect(readDemoStorage()).toMatchObject({ kind: "invalid", backup: "limit" });
    expect(backupEntries()).toEqual(before);
  });

  it("yedek sınırı 3'tür: 2 yedekte yeni yedek alınır, 3 yedekte alınmaz (spec 0008 PB-4)", () => {
    expect(MAX_BACKUPS).toBe(3);
    fillBackups(2);
    window.localStorage.setItem(DEMO_STORAGE_KEY, "{bozuk");
    expect(readDemoStorage()).toMatchObject({ kind: "invalid", backup: "created" });
    expect(backupEntries()).toHaveLength(3);

    window.localStorage.setItem(DEMO_STORAGE_KEY, "{baska-bozuk");
    const before = backupEntries();
    expect(readDemoStorage()).toMatchObject({ kind: "invalid", backup: "limit" });
    expect(backupEntries()).toEqual(before);
  });

  it("yedek yazılamazsa failed; ana veri değişmez", () => {
    window.localStorage.setItem(DEMO_STORAGE_KEY, "{bozuk");
    failWrites();
    expect(readDemoStorage()).toMatchObject({ kind: "invalid", backup: "failed" });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe("{bozuk");
  });

  it("doğrulanamayan güncel veri: ham veri korunur ve yedeklenir", () => {
    const raw = JSON.stringify({ ...createSeedState(), analyses: "bozuk" });
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    expect(readDemoStorage()).toMatchObject({ kind: "invalid", raw, backup: "created" });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
    expect(backupEntries().map(([, v]) => v)).toEqual([raw]);
  });

  it.each([4, 99])("tanınmayan şema sürümü (%i) kurtarmaya düşer, ham veri yedeklenir (AC-5, G2)", (version) => {
    const raw = JSON.stringify({ ...createSeedState(), schemaVersion: version });
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    expect(readDemoStorage()).toMatchObject({ kind: "invalid", problem: `Desteklenmeyen şema sürümü (${version}).`, backup: "created" });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
    expect(listBackups()).toMatchObject([{ preMigration: false, preMigrationFrom: null }]);
  });

  it("doğrulanamayan v2: geçiş öncesi yedek değil, bozuk veri yedeği alınır; ham veri korunur (AC-5)", () => {
    const raw = JSON.stringify({ ...seedV2(), requests: [{ id: 1 }] });
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    expect(readDemoStorage()).toMatchObject({ kind: "invalid", raw, backup: "created" });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
    expect(listBackups()).toMatchObject([{ preMigration: false, preMigrationFrom: null }]);
  });
});

describe("readDemoStorage — v2 → v3 geçişi ve geçiş öncesi yedek (AC-1, AC-2, AC-3, AC-6)", () => {
  it("geçerli v2: ham metin tek geçiş öncesi yedeğe (-v2) yazılır, veri talepsiz geçirilir, ana veri değişmez", () => {
    const raw = seedV2Raw();
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    const result = readDemoStorage();
    expect(result).toMatchObject({ kind: "ok", migratedFrom: 2 });
    if (result.kind === "ok") {
      expect(result.state).not.toHaveProperty("requests");
      expect(result.state).toEqual(createSeedState());
    }
    const backups = backupEntries();
    expect(backups).toHaveLength(1);
    expect(backups[0][0]).toMatch(/-gecis-oncesi-v2$/);
    expect(backups[0][1]).toBe(raw);
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
    expect(listBackups()[0]).toMatchObject({ key: backups[0][0], preMigration: true, preMigrationFrom: 2, size: raw.length });
  });

  it("aynı v2 içerik yeniden okununca (ör. başka sekme v2 yazdı) yeniden geçirilir ama ikinci yedek alınmaz", () => {
    window.localStorage.setItem(DEMO_STORAGE_KEY, seedV2Raw());
    readDemoStorage();
    expect(readDemoStorage()).toMatchObject({ kind: "ok", migratedFrom: 2 });
    expect(backupEntries()).toHaveLength(1);
  });

  it("tek karakter farklı v2 içerik ayrı bir geçiş öncesi yedek alır (G4: aynı içerik = aynı metin)", () => {
    window.localStorage.setItem(DEMO_STORAGE_KEY, seedV2Raw());
    readDemoStorage();
    const changed = `${seedV2Raw().slice(0, -1)} }`;
    window.localStorage.setItem(DEMO_STORAGE_KEY, changed);
    expect(readDemoStorage()).toMatchObject({ kind: "ok", migratedFrom: 2 });
    expect(backupEntries().map(([, v]) => v).sort()).toEqual([seedV2Raw(), changed].sort());
  });

  it("yedek sınırı doluyken v2 geçirilmez; veri ve yedekler aynı, sebep v2 ile bildirilir (AC-3)", () => {
    fillBackups(MAX_BACKUPS);
    const before = backupEntries();
    const raw = seedV2Raw();
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    expect(readDemoStorage()).toEqual({ kind: "invalid", raw, backup: "limit", problem: BLOCKED_V2 });
    expect(backupEntries()).toEqual(before);
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
  });

  it("sınır doluyken aynı v2 içeriğin geçiş öncesi yedeği zaten varsa geçiş sürer, yedek alınmaz (exists, review L-1)", () => {
    fillBackups(MAX_BACKUPS - 1);
    const raw = seedV2Raw();
    window.localStorage.setItem(`${DEMO_BACKUP_PREFIX}.2026-12-09T08:00:00.000Z-gecis-oncesi-v2`, raw);
    const before = backupEntries();
    expect(before).toHaveLength(MAX_BACKUPS);
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    expect(readDemoStorage()).toMatchObject({ kind: "ok", migratedFrom: 2 });
    expect(backupEntries()).toEqual(before);
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
  });

  it("geçiş öncesi yedek yazılamazsa v2 geçirilmez (failed, AC-3)", () => {
    const raw = seedV2Raw();
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    failWrites();
    expect(readDemoStorage()).toEqual({ kind: "invalid", raw, backup: "failed", problem: BLOCKED_V2 });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
  });
});

describe("readDemoStorage — v1 geçişi ve geçiş öncesi yedek (AC-4)", () => {
  it("geçerli v1: ham metin tek geçiş öncesi yedeğe (-v1) yazılır, veri talepsiz geçirilir, ana veri değişmez", () => {
    const raw = seedV1Raw();
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    const result = readDemoStorage();
    expect(result).toMatchObject({ kind: "ok", migratedFrom: 1 });
    if (result.kind === "ok") expect(result.state).not.toHaveProperty("requests");
    const backups = backupEntries();
    expect(backups).toHaveLength(1);
    expect(backups[0][0]).toMatch(/-gecis-oncesi-v1$/);
    expect(backups[0][1]).toBe(raw);
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
    expect(listBackups()[0]).toMatchObject({ key: backups[0][0], preMigration: true, preMigrationFrom: 1, size: raw.length });
  });

  it("aynı v1 içerik yeniden okununca ikinci yedek alınmaz", () => {
    window.localStorage.setItem(DEMO_STORAGE_KEY, seedV1Raw());
    readDemoStorage();
    expect(readDemoStorage()).toMatchObject({ kind: "ok", migratedFrom: 1 });
    expect(backupEntries()).toHaveLength(1);
  });

  it("yedek sınırı doluyken v1 geçirilmez; veri ve yedekler aynı kalır, sebep bildirilir", () => {
    fillBackups(MAX_BACKUPS);
    const before = backupEntries();
    const raw = seedV1Raw();
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    const result = readDemoStorage();
    expect(result).toMatchObject({ kind: "invalid", raw, backup: "limit" });
    if (result.kind === "invalid") expect(result.problem).toMatch(/eski şemada \(v1\).*yedek alınamadı; geçiş yapılmadı/);
    expect(backupEntries()).toEqual(before);
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
  });

  it("sınır doluyken aynı v1 içeriğin geçiş öncesi yedeği zaten varsa geçiş sürer, yedek alınmaz (exists, review L-1)", () => {
    fillBackups(MAX_BACKUPS - 1);
    const raw = seedV1Raw();
    window.localStorage.setItem(`${DEMO_BACKUP_PREFIX}.2026-05-01T10:00:00.000Z-gecis-oncesi-v1`, raw);
    const before = backupEntries();
    expect(before).toHaveLength(MAX_BACKUPS);
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    expect(readDemoStorage()).toMatchObject({ kind: "ok", migratedFrom: 1 });
    expect(backupEntries()).toEqual(before);
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
  });

  it("geçiş öncesi yedek yazılamazsa v1 geçirilmez (failed)", () => {
    const raw = seedV1Raw();
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    failWrites();
    expect(readDemoStorage()).toMatchObject({ kind: "invalid", raw, backup: "failed" });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
  });
});

describe("yedek listesi ve yazma", () => {
  it("v1 → v2 döneminden kalan geçiş öncesi yedek aynen tanınır (G3)", () => {
    const key = `${DEMO_BACKUP_PREFIX}.2026-05-01T10:00:00.000Z-gecis-oncesi-v1`;
    window.localStorage.setItem(key, "eski-v1");
    expect(listBackups()).toEqual([{ key, createdAt: "2026-05-01T10:00:00.000Z", size: 7, preMigration: true, preMigrationFrom: 1 }]);
  });

  it("önceki sürümün tekil yedeği listede en sonda, zamanı bilinmez; yalnızca yedek anahtarları okunur/silinir", () => {
    window.localStorage.setItem(DEMO_BACKUP_PREFIX, "tekil");
    fillBackups(1);
    expect(listBackups().map((b) => [b.key, b.createdAt, b.preMigration])).toEqual([
      [`${DEMO_BACKUP_PREFIX}.2026-01-01T00:00:00.000Z`, "2026-01-01T00:00:00.000Z", false],
      [DEMO_BACKUP_PREFIX, null, false],
    ]);
    window.localStorage.setItem(DEMO_STORAGE_KEY, "ana");
    expect(readBackup(DEMO_STORAGE_KEY)).toBeNull();
    expect(deleteBackup(DEMO_STORAGE_KEY)).toBe(false);
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe("ana");
    expect(readBackup(DEMO_BACKUP_PREFIX)).toBe("tekil");
    expect(deleteBackup(DEMO_BACKUP_PREFIX)).toBe(true);
    expect(window.localStorage.getItem(DEMO_BACKUP_PREFIX)).toBeNull();
  });

  it("yazma ve sıfırlama ana anahtara dokunur, yedeklere dokunmaz", () => {
    fillBackups(1);
    const before = backupEntries();
    const state = createSeedState();
    expect(writeDemoStorage(state)).toEqual({ ok: true });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(JSON.stringify(state));
    expect(clearDemoStorage()).toEqual({ ok: true });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBeNull();
    expect(backupEntries()).toEqual(before);
  });
});
