// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import { DEFAULT_SECTIONS_BY_REQUEST_TYPE } from "@/lib/demo/section-presets";
import { DEMO_STORAGE_KEY } from "@/lib/demo/storage";
import { demoActions } from "@/lib/demo/store";
import type { WorkRequest } from "@/lib/domain/types";
import { seedRequests } from "@/test/seed-requests";

// Spec 0006 — Analiz çalışma alanı: talep sunucudan (prop), analizler tarayıcıdan.
const search = { params: new URLSearchParams() };
const router = { replace: vi.fn(), refresh: vi.fn() };
const replaceState = vi.spyOn(window.history, "replaceState");
vi.mock("next/navigation", () => ({ useSearchParams: () => search.params, useRouter: () => router }));

const { AnalysisWorkspace } = await import("./analysis-workspace");
const { RequestsWorkspace } = await import("@/components/requests/requests-workspace");

const seed = createSeedState();
const tlp001 = seedRequests.find((r) => r.id === "tlp-001")!;
const prj101 = seed.projects.find((p) => p.id === "prj-101")!;
const serverOnly: WorkRequest = {
  ...seedRequests.find((r) => r.id === "tlp-002")!, // "change" türü
  id: "srv-001",
  code: "TLP-007",
  title: "Sunucuda oluşturulan talep",
};

beforeEach(() => {
  window.localStorage.clear();
  demoActions.resetDemoData();
  search.params = new URLSearchParams();
  router.replace.mockReset();
  replaceState.mockReset();
});

/** `history.replaceState` ile yazılan son adres (seçim sunucu bileşenini yeniden çalıştırmaz — M-1). */
const lastReplacedUrl = () => replaceState.mock.calls.at(-1)?.[2] as string | undefined;
afterEach(cleanup);

describe("AnalysisWorkspace — sunucu talebi (AC-5)", () => {
  it("başlık bilgileri sunucudaki değerlerdir; seed talebinin analizleri bugünkü gibi listelenir", () => {
    const fromServer = { ...tlp001, title: "Sunucudaki yeni başlık", status: "Testte" as const };
    render(<AnalysisWorkspace data={{ kind: "ok", request: fromServer, project: { ...prj101, name: "Sunucudaki proje" } }} />);

    expect(screen.getByRole("heading", { level: 1, name: "Sunucudaki yeni başlık" })).toBeTruthy();
    expect(screen.getByText(`${tlp001.code} · Sunucudaki proje · Analiz çalışma alanı`)).toBeTruthy();
    expect(screen.getByText("Testte")).toBeTruthy();
    expect(screen.queryByText(tlp001.title)).toBeNull();
    for (const analysis of seed.analyses.filter((a) => a.requestId === tlp001.id)) {
      expect(screen.getAllByText(analysis.title).length).toBeGreaterThan(0);
    }
  });

  it("proje sunucuda yoksa proje adı gösterilmez", () => {
    render(<AnalysisWorkspace data={{ kind: "ok", request: tlp001, project: null }} />);
    expect(screen.getByText(`${tlp001.code} · Analiz çalışma alanı`)).toBeTruthy();
    expect(screen.queryByText(new RegExp(prj101.name))).toBeNull();
  });
});

describe("AnalysisWorkspace — sunucuda oluşturulan talep için analiz (AC-6)", () => {
  it("talebin türüne göre önerilen bölümlerle analiz oluşturulur; tarayıcıda kalır ve Talepler sayısı 1 olur", async () => {
    const { unmount } = render(<AnalysisWorkspace data={{ kind: "ok", request: serverOnly, project: prj101 }} />);
    expect(screen.getByRole("heading", { level: 1, name: "Sunucuda oluşturulan talep" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Yeni analiz/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Başlık"), { target: { value: "Sunucu talebinin analizi" } });
    await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Analizi oluştur" })));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("Yeni analiz oluşturuldu. Önceki analizler korunuyor.")).toBeTruthy();
    const createdId = lastReplacedUrl();
    expect(router.replace).not.toHaveBeenCalled();
    expect(createdId).toMatch(/^\/talepler\/analiz\?talep=srv-001&analiz=/);

    const stored = JSON.parse(window.localStorage.getItem(DEMO_STORAGE_KEY) ?? "{}");
    const created = stored.analyses.find((a: { requestId: string }) => a.requestId === "srv-001");
    expect(created).toMatchObject({ title: "Sunucu talebinin analizi", requestId: "srv-001" });
    expect(created.sections.map((s: { title: string }) => s.title)).toEqual(
      DEFAULT_SECTIONS_BY_REQUEST_TYPE.change.map((p) => p.title)
    );
    expect(stored).not.toHaveProperty("requests"); // depoda talep kopyası yok (spec 0007)
    unmount();

    // Talepler ekranında bu talebin analiz sayısı 1 (analiz sayıları tarayıcıdan, talep kimliğiyle).
    render(<RequestsWorkspace actions={{ create: vi.fn(), update: vi.fn() }} data={{ kind: "ok", requests: [serverOnly], projects: [prj101] }} />);
    expect(screen.getByRole("link", { name: "TLP-007 analizleri (1)" })).toBeTruthy();
  });
});

describe("AnalysisWorkspace — depo bozukken kayıt bildirimi (spec 0014, PB-1)", () => {
  it("depo yazımı başarısızken analiz bildirimi sarı ve tarayıcı uyarısı içerir", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Depolama dolu", "QuotaExceededError");
    });
    try {
      render(<AnalysisWorkspace data={{ kind: "ok", request: serverOnly, project: prj101 }} />);
      fireEvent.click(screen.getByRole("button", { name: /Yeni analiz/ }));
      const dialog = screen.getByRole("dialog");
      fireEvent.change(within(dialog).getByLabelText("Başlık"), { target: { value: "Depo bozukken analiz" } });
      await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Analizi oluştur" })));

      const notice = document.querySelector("[data-saved]") as HTMLElement;
      expect(notice.getAttribute("data-saved")).toBe("false");
      expect(notice.textContent).toContain("Yeni analiz oluşturuldu.");
      expect(notice.textContent).toContain("Ancak değişiklik tarayıcıya kaydedilmedi.");
    } finally {
      setItem.mockRestore();
    }
  });
});

describe("AnalysisWorkspace — seçim yalnızca adresi eşitler (review M-1)", () => {
  const tlp001Analyses = seed.analyses.filter((a) => a.requestId === tlp001.id);

  it("analiz seçimi router.replace kullanmaz (sunucu bileşeni yeniden çalışmaz); adres history.replaceState ile yazılır", () => {
    const target = demoActions.createAnalysis({ requestId: tlp001.id, requestType: tlp001.type, title: "İkinci analiz", author: "Demo", usePresetSections: false });
    render(<AnalysisWorkspace data={{ kind: "ok", request: tlp001, project: prj101 }} />);
    const picker = screen.getByLabelText(/^Analiz \(/) as HTMLSelectElement;
    expect(picker.options).toHaveLength(2);
    fireEvent.change(picker, { target: { value: target } });

    expect(router.replace).not.toHaveBeenCalled();
    expect(lastReplacedUrl()).toBe(`/talepler/analiz?talep=${tlp001.id}&analiz=${target}`);
  });

  it("geçersiz analiz parametresi ve uyarıyı kapatma da router.replace kullanmaz", () => {
    search.params = new URLSearchParams({ talep: tlp001.id, analiz: "yok-boyle-analiz" });
    render(<AnalysisWorkspace data={{ kind: "ok", request: tlp001, project: prj101 }} />);
    expect(lastReplacedUrl()).toBe(`/talepler/analiz?talep=${tlp001.id}&analiz=${tlp001Analyses[0].id}&uyari=analiz-bulunamadi`);

    cleanup();
    replaceState.mockReset();
    search.params = new URLSearchParams({ talep: tlp001.id, uyari: "analiz-bulunamadi" });
    render(<AnalysisWorkspace data={{ kind: "ok", request: tlp001, project: prj101 }} />);
    fireEvent.click(screen.getByRole("button", { name: "Uyarıyı kapat" }));

    expect(router.replace).not.toHaveBeenCalled();
    expect(lastReplacedUrl()).toBe(`/talepler/analiz?talep=${tlp001.id}&analiz=${tlp001Analyses[0].id}`);
  });
});

describe("AnalysisWorkspace — talep bulunamadı ve hata (AC-7, AC-8)", () => {
  it("talep sunucuda yoksa 'Talep bulunamadı' ve Taleplere dön gösterilir; tarayıcı kayıtları silinmez (AC-7)", () => {
    demoActions.createAnalysis({ requestId: "tlp-yetim", requestType: "new", title: "Yetim analiz", author: "Demo", usePresetSections: false });
    const before = window.localStorage.getItem(DEMO_STORAGE_KEY);
    expect(before).toContain("tlp-yetim");

    render(<AnalysisWorkspace data={{ kind: "not-found" }} />);

    expect(screen.getByText("Talep bulunamadı")).toBeTruthy();
    expect(screen.getByText("Bağlantıdaki talep sunucuda yok. Silinmiş ya da bağlantı hatalı olabilir.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Taleplere dön" }).getAttribute("href")).toBe("/talepler");
    expect(screen.queryByText(/demo verisinde/)).toBeNull();
    expect(window.localStorage.getItem(DEMO_STORAGE_KEY)).toBe(before);
  });

  it("talep okunamazsa 'Talep yüklenemedi' (alert) ve Tekrar dene gösterilir (AC-8)", () => {
    render(<AnalysisWorkspace data={{ kind: "error" }} />);

    expect(screen.getByRole("alert").textContent).toContain("Talep yüklenemedi");
    fireEvent.click(screen.getByRole("button", { name: "Tekrar dene" }));
    expect(router.refresh).toHaveBeenCalled();
    expect(screen.queryByText("Talep bulunamadı")).toBeNull();
  });
});
