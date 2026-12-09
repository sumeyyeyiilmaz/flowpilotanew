// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import { seedRequests } from "@/test/seed-requests";

// Spec 0003/0006 — proje detayı: proje ve talepler API'den, bulunamadı / hata durumları ve sekme başlığı.
const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
vi.mock("next/navigation", () => ({ notFound, useRouter: () => ({ refresh: vi.fn() }) }));

const { ProjectDetailForParams, generateMetadata } = await import("./page");

const seed = createSeedState();
const project = seed.projects[0];
const fetchMock = vi.fn<typeof fetch>();

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** /api/requests ve /api/projects/{id} isteklerini ayrı yanıtlar (her çağrıda yeni Response). */
function route(projectResponse: () => Response | Promise<Response>, requests: () => Response | Promise<Response> = () => json(seedRequests)) {
  fetchMock.mockImplementation(async (input) => (String(input).includes("/api/requests") ? requests() : projectResponse()));
}

function paramsFor(projeId: string) {
  return Promise.resolve({ projeId });
}

function metadataFor(projeId: string) {
  return generateMetadata({ params: paramsFor(projeId), searchParams: Promise.resolve({}) });
}

beforeEach(() => {
  window.localStorage.clear();
  notFound.mockClear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Proje detay sayfası", () => {
  it("API'deki proje bilgilerini gösterir; sekme başlığı proje adıdır (AC-7)", async () => {
    const fromApi = { ...project, name: "Sunucudaki proje" };
    route(() => json(fromApi));

    render(await ProjectDetailForParams({ params: paramsFor(project.id) }));
    expect(screen.getByRole("heading", { level: 1, name: "Sunucudaki proje" })).toBeTruthy();
    expect(await metadataFor(project.id)).toEqual({ title: "Sunucudaki proje" });
  });

  it("API 404 döndürünce notFound çağrılır; başlık 'Proje bulunamadı' (AC-8)", async () => {
    route(() => json({ title: "Proje bulunamadı" }, 404));

    await expect(ProjectDetailForParams({ params: paramsFor("bilinmeyen") })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalledTimes(1);
    expect(await metadataFor("bilinmeyen")).toEqual({ title: "Proje bulunamadı" });
  });

  it.each([
    ["ulaşılamıyor", () => fetchMock.mockRejectedValue(new TypeError("fetch failed"))],
    ["5xx", () => fetchMock.mockImplementation(async () => new Response("{}", { status: 503 }))],
    ["bozuk yanıt", () => fetchMock.mockImplementation(async () => new Response("{}", { status: 200 }))],
  ])("API %s iken 404 değil hata durumu, Tekrar dene ve Projeler bağlantısı; başlık 'Proje' (AC-9)", async (_label, arrange) => {
    arrange();

    render(await ProjectDetailForParams({ params: paramsFor(project.id) }));
    expect(notFound).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Proje yüklenemedi");
    expect(screen.getByRole("button", { name: "Tekrar dene" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Projeler" }).getAttribute("href")).toBe("/projeler");
    expect(screen.queryByText(project.name)).toBeNull();
    expect(await metadataFor(project.id)).toEqual({ title: "Proje" });
  });

  it("talep listesi ve sayıları sunucudaki taleplerdendir (spec 0006 AC-3)", async () => {
    const serverOnly = { ...seedRequests[0], id: "srv-001", code: "TLP-007", projectId: project.id, title: "Sunucuda oluşturulan talep" };
    route(() => json(project), () => json([serverOnly]));

    render(await ProjectDetailForParams({ params: paramsFor(project.id) }));
    expect(screen.getByText("Sunucuda oluşturulan talep")).toBeTruthy();
    for (const r of seedRequests) expect(screen.queryByText(r.title)).toBeNull();
  });

  it.each([
    ["ulaşılamıyor", () => Promise.reject(new TypeError("fetch failed"))],
    ["5xx", () => json(seedRequests, 503)],
    ["bozuk yanıt", () => json({ items: [] })],
  ])("proje okunup talepler %s iken hata durumu ve Tekrar dene (spec 0006 AC-4, G4)", async (_label, requests) => {
    route(() => json(project), requests as () => Response);

    render(await ProjectDetailForParams({ params: paramsFor(project.id) }));
    expect(notFound).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Proje yüklenemedi");
    expect(screen.getByRole("button", { name: "Tekrar dene" })).toBeTruthy();
    expect(screen.queryByText(project.name)).toBeNull();
  });
});
