// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import { seedRequests } from "@/test/seed-requests";

// Spec 0003/0006 — Projeler sayfasının sunucu bölümü: projeler ve talepler API'den, hata/boş durumları.
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const { ProjectsSection } = await import("./page");

const seed = createSeedState();
const fetchMock = vi.fn<typeof fetch>();

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** /api/requests ve /api/projects isteklerini ayrı yanıtlar (her çağrıda yeni Response). */
function route(projects: () => Response | Promise<Response>, requests: () => Response | Promise<Response> = () => json(seedRequests)) {
  fetchMock.mockImplementation(async (input) => (String(input).includes("/api/requests") ? requests() : projects()));
}

beforeEach(() => {
  window.localStorage.clear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Projeler sayfası", () => {
  it("API'nin döndürdüğü projeleri gösterir (AC-1)", async () => {
    const fromApi = [{ ...seed.projects[0], name: "Sunucudaki ad" }];
    route(() => json(fromApi));
    render(await ProjectsSection());

    expect(screen.getByRole("heading", { name: "Sunucudaki ad" })).toBeTruthy();
    expect(screen.queryByText(seed.projects[0].name)).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("API boş liste döndürünce boş durumu gösterir (AC-4)", async () => {
    route(() => json([]));
    render(await ProjectsSection());
    expect(screen.getByRole("status").textContent).toBe("Henüz proje yok");
  });

  it("kartlardaki talep sayıları sunucudaki taleplerdendir (spec 0006 AC-1)", async () => {
    const project = seed.projects.find((p) => p.id === "prj-115")!; // tarayıcı verisinde talebi yok
    const serverOnly = { ...seedRequests[0], id: "srv-001", code: "TLP-007", projectId: project.id };
    route(() => json([project]), () => json([serverOnly]));
    render(await ProjectsSection());

    const values = screen.getAllByRole("definition").map((dd) => dd.textContent);
    expect(values[0]).toBe("1");
    expect(screen.getByText("1 yeni iş · 0 değişiklik")).toBeTruthy();
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith("/api/requests"))).toBe(true);
  });

  it.each([
    ["ulaşılamıyor", () => fetchMock.mockRejectedValue(new TypeError("fetch failed"))],
    ["5xx", () => fetchMock.mockResolvedValue(new Response("{}", { status: 500 }))],
    ["bozuk yanıt", () => fetchMock.mockResolvedValue(new Response("{bozuk", { status: 200 }))],
  ])("API %s iken hata durumu ve Tekrar dene gösterir; tarayıcı projeleri gösterilmez (AC-5)", async (_label, arrange) => {
    arrange();
    render(await ProjectsSection());

    expect(screen.getByRole("alert").textContent).toContain("Projeler yüklenemedi");
    expect(screen.getByRole("button", { name: "Tekrar dene" })).toBeTruthy();
    for (const project of seed.projects) expect(screen.queryByText(project.name)).toBeNull();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it.each([
    ["ulaşılamıyor", () => Promise.reject(new TypeError("fetch failed"))],
    ["5xx", () => json(seedRequests, 500)],
    ["bozuk yanıt", () => new Response("{bozuk", { status: 200 })],
  ])("projeler okunup talepler %s iken de hata durumu gösterilir; yarım sayı yok (spec 0006 AC-4, G4)", async (_label, requests) => {
    route(() => json(seed.projects), requests as () => Response);
    render(await ProjectsSection());

    expect(screen.getByRole("alert").textContent).toContain("Projeler yüklenemedi");
    expect(screen.getByRole("button", { name: "Tekrar dene" })).toBeTruthy();
    for (const project of seed.projects) expect(screen.queryByText(project.name)).toBeNull();
    expect(screen.queryAllByRole("definition")).toHaveLength(0);
  });
});
