// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { API_TIMEOUT_MS } from "@/lib/api/http";
import { createSeedState } from "@/lib/demo/seed";
import { seedRequests } from "@/test/seed-requests";

// Spec 0005 — Talepler sayfasının sunucu bölümü: talepler ve projeler API'den, hata/boş durumları.
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/talepler/actions", () => ({
  createRequestAction: vi.fn(),
  updateRequestAction: vi.fn(),
}));

const { RequestsSection } = await import("./page");

const seed = createSeedState();
const fetchMock = vi.fn<typeof fetch>();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** Adrese göre yanıt: talepler ve projeler ayrı ayrı ayarlanır. */
function serve(requests: () => Promise<Response>, projects: () => Promise<Response> = async () => json(seed.projects)) {
  fetchMock.mockImplementation((input) => (String(input).endsWith("/api/requests") ? requests() : projects()));
}

function hang(_input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
  });
}

beforeEach(() => {
  window.localStorage.clear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Talepler sayfası", () => {
  it("API'nin döndürdüğü talepleri gösterir; tarayıcı talepleri gösterilmez, tarayıcı verisi değişmez (AC-1, AC-2)", async () => {
    const before = JSON.stringify(window.localStorage);
    serve(async () => json([{ ...seedRequests[0], title: "Sunucudaki başlık" }]));
    render(await RequestsSection());

    expect(screen.getByText("Sunucudaki başlık")).toBeTruthy();
    for (const request of seedRequests) expect(screen.queryByText(request.title)).toBeNull();
    expect(screen.getByText("1 / 1 talep gösteriliyor")).toBeTruthy();
    expect(JSON.stringify(window.localStorage)).toBe(before);
  });

  it("talepleri ve projeleri her açılışta no-store ile ister (AC-2)", async () => {
    serve(async () => json([]));
    await RequestsSection();
    await RequestsSection();

    const urls = fetchMock.mock.calls.map(([input]) => new URL(String(input)).pathname);
    expect(urls.filter((u) => u === "/api/requests")).toHaveLength(2);
    expect(urls.filter((u) => u === "/api/projects")).toHaveLength(2);
    for (const [, init] of fetchMock.mock.calls) expect(init?.cache).toBe("no-store");
  });

  it("API boş liste döndürünce boş durumu gösterir, hata göstermez (AC-4)", async () => {
    serve(async () => json([]));
    render(await RequestsSection());
    expect(screen.getByText("Henüz talep yok. İlk talebi oluşturun.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["talepler ulaşılamıyor", () => serve(async () => Promise.reject(new TypeError("fetch failed")))],
    ["talepler 5xx", () => serve(async () => json({}, 500))],
    ["talepler bozuk", () => serve(async () => new Response("{bozuk", { status: 200 }))],
    ["talepte tanımsız durum", () => serve(async () => json([{ ...seedRequests[0], status: "Bitti" }]))],
    ["projeler ulaşılamıyor", () => serve(async () => json(seedRequests), async () => Promise.reject(new TypeError("x")))],
    ["projeler 5xx", () => serve(async () => json(seedRequests), async () => json({}, 503))],
  ])("%s → hata durumu ve Tekrar dene; tarayıcı talepleri gösterilmez (AC-5)", async (_label, arrange) => {
    arrange();
    render(await RequestsSection());

    expect(screen.getByRole("alert").textContent).toContain("Talepler yüklenemedi");
    expect(screen.getByRole("button", { name: "Tekrar dene" })).toBeTruthy();
    for (const request of seedRequests) expect(screen.queryByText(request.title)).toBeNull();
  });

  it("API 10 saniyede yanıt vermezse hata durumunu gösterir (AC-5)", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(hang);
    const pending = RequestsSection();
    await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS);
    render(await pending);
    expect(screen.getByRole("alert").textContent).toContain("Talepler yüklenemedi");
  });
});
