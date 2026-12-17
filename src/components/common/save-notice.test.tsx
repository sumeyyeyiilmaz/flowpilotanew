// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DemoStorageStatus } from "@/lib/demo/store";

// Spec 0014 — Kayıt bildirimi: tarayıcıya yazan ekranlarda depo durumuna bağlı (PB-1),
// sunucuya kaydedilen kayıtta bağımsız (CB-1…CB-3). Depo durumu test içinden kontrol edilir.
const storage = vi.hoisted(() => ({
  value: { kind: "ok" } as { kind: string },
  listeners: new Set<() => void>(),
}));

vi.mock("@/lib/demo/store", async (importOriginal) => {
  const { useSyncExternalStore } = await import("react");
  const subscribe = (listener: () => void) => {
    storage.listeners.add(listener);
    return () => storage.listeners.delete(listener);
  };
  return {
    ...(await importOriginal<typeof import("@/lib/demo/store")>()),
    useDemoStorageStatus: () => useSyncExternalStore(subscribe, () => storage.value, () => storage.value),
  };
});

const { SaveNotice } = await import("./save-notice");

const WARNING = "Ancak değişiklik tarayıcıya kaydedilmedi.";
const NOT_OK: DemoStorageStatus[] = [
  { kind: "recovery", problem: "Kayıtlı veri okunamadı.", backup: "created" },
  { kind: "unavailable" },
  { kind: "save-error" },
];

function setStatus(next: DemoStorageStatus) {
  storage.value = next;
  for (const listener of storage.listeners) listener();
}

function notice() {
  return document.querySelector("[data-saved]") as HTMLElement;
}

afterEach(() => {
  cleanup();
  setStatus({ kind: "ok" });
});

describe("SaveNotice — varsayılan: tarayıcıya kaydedilen kayıt (PB-1)", () => {
  it("depo 'ok' iken yeşil başarı görünümü, uyarı yok", () => {
    render(<SaveNotice message="Kaydedildi." onDismiss={vi.fn()} />);
    expect(notice().getAttribute("data-saved")).toBe("true");
    expect(notice().textContent).not.toContain(WARNING);
  });

  for (const status of NOT_OK) {
    it(`depo '${status.kind}' iken sarı görünüm ve tarayıcı uyarısı`, () => {
      setStatus(status);
      render(<SaveNotice message="Kaydedildi." onDismiss={vi.fn()} />);
      expect(notice().getAttribute("data-saved")).toBe("false");
      expect(notice().textContent).toContain(WARNING);
    });
  }

  it("bildirim açıkken depo bozulursa sarıya döner", () => {
    render(<SaveNotice message="Kaydedildi." onDismiss={vi.fn()} />);
    act(() => setStatus({ kind: "save-error" }));
    expect(notice().getAttribute("data-saved")).toBe("false");
    expect(notice().textContent).toContain(WARNING);
  });
});

describe("SaveNotice — savedTo='server': sunucuya kaydedilen kayıt (spec 0014)", () => {
  for (const status of [{ kind: "ok" } as DemoStorageStatus, ...NOT_OK]) {
    it(`depo '${status.kind}' iken yeşil başarı görünümü, uyarı ve ek not yok (CB-1, CB-2)`, () => {
      setStatus(status);
      render(<SaveNotice savedTo="server" message="TLP-007 oluşturuldu." onDismiss={vi.fn()} />);
      expect(notice().getAttribute("data-saved")).toBe("true");
      expect(notice().textContent).toBe("TLP-007 oluşturuldu.");
      expect(screen.getByRole("button", { name: "Bildirimi kapat" })).toBeTruthy();
    });
  }

  it("bildirim açıkken depo bozulursa değişmez (CB-3)", () => {
    render(<SaveNotice savedTo="server" message="TLP-007 oluşturuldu." onDismiss={vi.fn()} />);
    act(() => setStatus({ kind: "save-error" }));
    expect(notice().getAttribute("data-saved")).toBe("true");
    expect(notice().textContent).toBe("TLP-007 oluşturuldu.");
  });
});
