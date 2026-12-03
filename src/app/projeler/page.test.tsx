// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedState } from "@/lib/demo/seed";

// Spec 0003 — Projeler sayfasının sunucu bölümü: veri API'den, hata/boş durumları.
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const { ProjectsSection } = await import("./page");

const seed = createSeedState();
const fetchMock = vi.fn<typeof fetch>();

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
    fetchMock.mockResolvedValue(new Response(JSON.stringify(fromApi), { status: 200 }));
    render(await ProjectsSection());

    expect(screen.getByRole("heading", { name: "Sunucudaki ad" })).toBeTruthy();
    expect(screen.queryByText(seed.projects[0].name)).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("API boş liste döndürünce boş durumu gösterir (AC-4)", async () => {
    fetchMock.mockResolvedValue(new Response("[]", { status: 200 }));
    render(await ProjectsSection());
    expect(screen.getByRole("status").textContent).toBe("Henüz proje yok");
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
});
