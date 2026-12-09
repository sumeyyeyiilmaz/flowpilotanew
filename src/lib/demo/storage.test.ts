// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DemoStateV1 } from "@/lib/domain/types";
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

// Spec 0007 adım 1 — tarayıcı depolamasının karakterizasyonu (BR-9: veri silinmez, yedeklenir).
const V1_KEYS = ["projects", "requests", "analyses", "requirements", "testCases", "testRuns", "defects"] as const;

function seedV1Raw(): string {
  const s = createSeedState();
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

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("readDemoStorage — temel durumlar", () => {
  it("kayıt yoksa empty", () => {
    expect(readDemoStorage()).toEqual({ kind: "empty" });
  });

  it("geçerli güncel veri yedeksiz okunur", () => {
    const state = createSeedState();
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    expect(readDemoStorage()).toEqual({ kind: "ok", state, migratedFrom: null });
    expect(backupEntries()).toEqual([]);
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

  it("yedek yazılamazsa failed; ana veri değişmez", () => {
    window.localStorage.setItem(DEMO_STORAGE_KEY, "{bozuk");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("dolu", "QuotaExceededError");
    });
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

  it("bilinmeyen şema sürümü kurtarmaya düşer, ham veri yedeklenir", () => {
    const raw = JSON.stringify({ schemaVersion: 99 });
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    expect(readDemoStorage()).toMatchObject({ kind: "invalid", problem: "Desteklenmeyen şema sürümü (99).", backup: "created" });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
  });
});

describe("readDemoStorage — v1 geçişi ve geçiş öncesi yedek", () => {
  it("geçerli v1: ham metin geçiş öncesi yedeğe yazılır, veri bellekte geçirilir, ana veri değişmez", () => {
    const raw = seedV1Raw();
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    expect(readDemoStorage()).toMatchObject({ kind: "ok", migratedFrom: 1 });
    const backups = backupEntries();
    expect(backups).toHaveLength(1);
    expect(backups[0][0]).toMatch(/-gecis-oncesi-v1$/);
    expect(backups[0][1]).toBe(raw);
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
    expect(listBackups()[0]).toMatchObject({ key: backups[0][0], preMigration: true, size: raw.length });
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

  it("geçiş öncesi yedek yazılamazsa v1 geçirilmez (failed)", () => {
    const raw = seedV1Raw();
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("dolu", "QuotaExceededError");
    });
    expect(readDemoStorage()).toMatchObject({ kind: "invalid", raw, backup: "failed" });
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
  });
});

describe("yedek listesi ve yazma", () => {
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
