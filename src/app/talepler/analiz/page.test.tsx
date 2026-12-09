// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { API_TIMEOUT_MS, DEFAULT_API_URL } from "@/lib/api/http";
import { createSeedState } from "@/lib/demo/seed";
import { seedRequests } from "@/test/seed-requests";

// Spec 0006 — Analiz sayfasının sunucu bölümü: talep ve projesi API'den; bulunamadı / hata durumları.
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

const { AnalysisSection } = await import("./page");

const seed = createSeedState();
const tlp001 = seedRequests.find((r) => r.id === "tlp-001")!;
const prj101 = seed.projects.find((p) => p.id === "prj-101")!;
const fetchMock = vi.fn<typeof fetch>();

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function route(request: () => Response | Promise<Response>, project: () => Response | Promise<Response> = () => json(prj101)) {
  fetchMock.mockImplementation(async (input) => (String(input).includes("/api/requests/") ? request() : project()));
}

const section = (talep?: string | string[]) =>
  AnalysisSection({ searchParams: Promise.resolve(talep === undefined ? {} : { talep }) });

beforeEach(() => {
  window.localStorage.clear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("FLOWPILOT_API_URL", "");
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Analiz sayfası", () => {
  it("bağlantıdaki talebi ve projesini sunucudan okur; sunucudaki değerler gösterilir (AC-5)", async () => {
    route(() => json({ ...tlp001, title: "Sunucudaki başlık" }), () => json({ ...prj101, name: "Sunucudaki proje" }));
    render(await section("tlp-001"));

    expect(screen.getByRole("heading", { level: 1, name: "Sunucudaki başlık" })).toBeTruthy();
    expect(screen.getByText(`${tlp001.code} · Sunucudaki proje · Analiz çalışma alanı`)).toBeTruthy();
    const urls = fetchMock.mock.calls.map(([input]) => String(input));
    expect(urls).toEqual([`${DEFAULT_API_URL}/api/requests/tlp-001`, `${DEFAULT_API_URL}/api/projects/prj-101`]);
  });

  it("projesi sunucuda yoksa talep yine gösterilir, proje adı gösterilmez", async () => {
    route(() => json(tlp001), () => json({ title: "Proje bulunamadı" }, 404));
    render(await section("tlp-001"));
    expect(screen.getByText(`${tlp001.code} · Analiz çalışma alanı`)).toBeTruthy();
  });

  it.each([
    ["sunucuda yok (404)", "tlp-yok"],
    ["bağlantıda talep yok", undefined],
    ["talep birden çok verilmiş", ["tlp-001", "tlp-002"]],
  ])("talep %s → 'Talep bulunamadı' (AC-7)", async (_label, talep) => {
    route(() => json({ title: "Talep bulunamadı" }, 404));
    render(await section(talep as string | undefined));

    expect(screen.getByText("Talep bulunamadı")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Taleplere dön" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["ulaşılamıyor", () => route(() => Promise.reject(new TypeError("fetch failed")))],
    ["5xx", () => route(() => json(tlp001, 500))],
    ["bozuk yanıt", () => route(() => new Response("{bozuk", { status: 200 }))],
    ["proje okunamadı", () => route(() => json(tlp001), () => json({}, 503))],
  ])("talep okunurken %s → 'Talep yüklenemedi' ve Tekrar dene (AC-8)", async (_label, arrange) => {
    arrange();
    render(await section("tlp-001"));

    expect(screen.getByRole("alert").textContent).toContain("Talep yüklenemedi");
    expect(screen.getByRole("button", { name: "Tekrar dene" })).toBeTruthy();
    expect(screen.queryByText(tlp001.title)).toBeNull();
  });

  it("10 saniyede yanıt gelmezse 'Talep yüklenemedi' (AC-8)", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation((_input, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    }));
    const pending = section("tlp-001");
    await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS);
    render(await pending);
    expect(screen.getByRole("alert").textContent).toContain("Talep yüklenemedi");
  });
});
