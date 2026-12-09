// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_BACKUP_PREFIX, listBackups } from "@/lib/demo/storage";
import { downloadBackup } from "./demo-backup";

// Spec 0007, AC-2 / G3 — indirilen yedeğin dosya adı yedeğin hangi şemadan alındığını gösterir.
let downloaded: { name: string; href: string }[] = [];

beforeEach(() => {
  window.localStorage.clear();
  downloaded = [];
  vi.stubGlobal("URL", { ...URL, createObjectURL: vi.fn(() => "blob:yedek"), revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    downloaded.push({ name: this.download, href: this.href });
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function download(key: string) {
  window.localStorage.setItem(key, "{}");
  const backup = listBackups().find((b) => b.key === key)!;
  expect(downloadBackup(backup)).toBe(true);
  return downloaded.at(-1)!.name;
}

describe("downloadBackup — dosya adı", () => {
  it("v2'den alınan geçiş öncesi yedek: …-gecis-oncesi-v2.json", () => {
    expect(download(`${DEMO_BACKUP_PREFIX}.2026-12-09T08:30:15.000Z-gecis-oncesi-v2`)).toBe(
      "flowpilot-demo-YEDEK-2026-12-09-08-30-15-gecis-oncesi-v2.json"
    );
  });

  it("v1 → v2 döneminden kalan geçiş öncesi yedek v1'i göstermeye devam eder (G3)", () => {
    expect(download(`${DEMO_BACKUP_PREFIX}.2026-05-01T10:00:00.000Z-gecis-oncesi-v1`)).toBe(
      "flowpilot-demo-YEDEK-2026-05-01-10-00-00-gecis-oncesi-v1.json"
    );
  });

  it("geçiş öncesi olmayan yedek ve önceki sürümün tekil yedeği sürüm eki taşımaz", () => {
    expect(download(`${DEMO_BACKUP_PREFIX}.2026-12-09T08:30:15.000Z`)).toBe("flowpilot-demo-YEDEK-2026-12-09-08-30-15.json");
    expect(download(DEMO_BACKUP_PREFIX)).toBe("flowpilot-demo-YEDEK-onceki-surum.json");
  });
});
