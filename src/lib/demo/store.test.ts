// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DemoStateV2 } from "@/lib/domain/types";
import { seedRequests } from "@/test/seed-requests";
import { createSeedState } from "./seed";
import { DEMO_STORAGE_KEY } from "./storage";

// Spec 0007 — store: geçiş bellekte, depoya ilk kullanıcı değişikliğinde yazılır (AC-2);
// sıfırlama talepsiz başlangıç verisi verir (AC-8); tarayıcıya talep yazan yol yok (AC-9).
async function freshStore() {
  vi.resetModules();
  return (await import("./store")).demoActions;
}

const stored = () => JSON.parse(window.localStorage.getItem(DEMO_STORAGE_KEY) ?? "null");
const newAnalysis = { requestId: "tlp-001", requestType: "new" as const, title: "Geçiş sonrası analiz", author: "Demo", usePresetSections: false };

beforeEach(() => window.localStorage.clear());

describe("store — geçişten sonra yazma zamanı (AC-2, G1)", () => {
  it("v2 veri okununca depo değişmez; ilk değişiklikten sonra depo v3'tür ve talep içermez", async () => {
    const v2: DemoStateV2 = { ...createSeedState(), schemaVersion: 2, requests: seedRequests };
    const raw = JSON.stringify(v2);
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    const actions = await freshStore();

    actions.retryLoad();
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);

    expect(actions.createAnalysis(newAnalysis)).not.toBeNull();
    const after = stored();
    expect(after.schemaVersion).toBe(3);
    expect(after).not.toHaveProperty("requests");
    expect(after.analyses.slice(0, -1)).toEqual(v2.analyses);
    expect(after.analyses.at(-1)).toMatchObject({ title: "Geçiş sonrası analiz", requestId: "tlp-001" });
    expect(after.workItems).toEqual(v2.workItems);
  });

  it("güncel veride kalmış talep alanı ilk değişiklikte depodan çıkar (G1)", async () => {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify({ ...createSeedState(), requests: seedRequests }));
    const actions = await freshStore();
    actions.retryLoad();
    actions.createAnalysis(newAnalysis);
    expect(stored().schemaVersion).toBe(3);
    expect(stored()).not.toHaveProperty("requests");
  });
});

describe("store — yükleme depoya yazmaz (spec 0008 PB-1)", () => {
  it("güncel veride kalmış talep alanı, kullanıcı değişikliğine kadar depoda karakteri karakterine aynı kalır", async () => {
    const raw = JSON.stringify({ ...createSeedState(), requests: seedRequests });
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    const actions = await freshStore();
    const setItem = vi.spyOn(Storage.prototype, "setItem");

    actions.retryLoad();
    actions.retryLoad();
    expect(actions.getCurrentRawData()).toBe(raw);
    expect(setItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);
    setItem.mockRestore();
  });

  it("başka sekme talep alanı kalmış veri yazınca bu sekme yeniden okur ama depoya yazmaz", async () => {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(createSeedState()));
    vi.resetModules();
    const store = await import("./store");
    const { renderHook } = await import("@testing-library/react");
    const hook = renderHook(() => store.useDemoState());

    const raw = JSON.stringify({ ...createSeedState(), requests: seedRequests });
    window.localStorage.setItem(DEMO_STORAGE_KEY, raw);
    const setItem = vi.spyOn(Storage.prototype, "setItem");

    window.dispatchEvent(new StorageEvent("storage", { key: DEMO_STORAGE_KEY }));
    expect(store.demoActions.getCurrentRawData()).toBe(raw);
    expect(setItem).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(raw);

    setItem.mockRestore();
    hook.unmount();
  });
});

describe("store — sıfırlama ve talep eylemleri (AC-8, AC-9)", () => {
  it("'Demo verisini sıfırla' talepsiz başlangıç verisi verir; sonraki yazım talepsizdir", async () => {
    expect(createSeedState()).not.toHaveProperty("requests");
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify({ ...createSeedState(), schemaVersion: 2, requests: seedRequests }));
    const actions = await freshStore();

    expect(actions.resetDemoData()).toBe(true);
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBeNull();
    actions.createAnalysis(newAnalysis);
    const after = stored();
    expect(after).not.toHaveProperty("requests");
    expect(after.analyses.slice(0, -1)).toEqual(createSeedState().analyses);
  });

  it("store'da talep oluşturan veya değiştiren işlem yoktur", async () => {
    const actions = await freshStore();
    expect(Object.keys(actions).filter((name) => /request/i.test(name))).toEqual([]);
  });
});
