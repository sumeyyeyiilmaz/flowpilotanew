import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { API_TIMEOUT_MS } from "@/lib/api/projects";
import { createSeedState } from "@/lib/demo/seed";
import { proxy } from "./proxy";

// Spec 0003: bilinen-kimlik kararı API'den gelir. API, fetch taklidiyle seed projelerini sunar.
const seedProjects = createSeedState().projects;
const fetchMock = vi.fn<typeof fetch>();

/** API taklidi: verilen projeleri tek proje uç noktasında sunar, gerisine 404 döner. */
function serveProjects(projects: { id: string }[]) {
  fetchMock.mockImplementation(async (input) => {
    const id = decodeURIComponent(String(input).split("/api/projects/")[1] ?? "");
    const project = projects.find((p) => p.id === id);
    return project
      ? new Response(JSON.stringify(project), { status: 200 })
      : new Response(JSON.stringify({ title: "Proje bulunamadı" }), { status: 404 });
  });
}

/** Proxy'yi bir proje detay adresiyle çağırır. */
function callProxy(path: string) {
  return proxy(new NextRequest(`http://localhost${path}`));
}

/** İsteğin gerçekten geçirildiğini doğrular: 200 ve NextResponse.next() işareti (B-9). */
function expectPassThrough(response: Response) {
  expect(response.status).not.toBe(404);
  expect(response.status).toBe(200);
  expect(response.headers.get("x-middleware-next")).toBe("1");
}

/** 404 durumunu ve iç 404 adresine yönlendirmeyi birlikte doğrular (B-9). */
function expectNotFound(response: Response) {
  expect(response.status).toBe(404);
  expect(response.headers.get("x-middleware-rewrite")).toMatch(/\/__flowpilot-bulunamadi$/);
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  serveProjects(seedProjects);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("proxy — /projeler/:projeId durum kodu", () => {
  it("var olan proje kimliğinde isteği geçirir (404 değil)", async () => {
    expectPassThrough(await callProxy("/projeler/prj-101"));
  });

  it("bilinmeyen proje kimliğinde 404 döndürür", async () => {
    expectNotFound(await callProxy("/projeler/bilinmeyen"));
  });

  // BUG-001: bozuk yüzde kodlaması decodeURIComponent'te URIError fırlatıyor → HTTP 500.
  it("bozuk yüzde kodlamasında (%E0%A4%A) hata fırlatmadan 404 döndürür", async () => {
    expectNotFound(await callProxy("/projeler/%E0%A4%A"));
  });

  it("bozuk yüzde kodlamasında API'ye istek göndermez", async () => {
    await callProxy("/projeler/%E0%A4%A");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("proxy — kararın kaynağı API (spec 0003, AC-8, AC-9)", () => {
  it("API'de olup tarayıcı başlangıç verisinde olmayan kimlikte 404 vermez", async () => {
    serveProjects([...seedProjects, { ...seedProjects[0], id: "prj-yeni", code: "PRJ-999" }]);
    expectPassThrough(await callProxy("/projeler/prj-yeni"));
  });

  it("başlangıç verisinde olup API'de olmayan kimlikte 404 döndürür", async () => {
    serveProjects([]);
    expectNotFound(await callProxy("/projeler/prj-101"));
  });

  it("API'ye ulaşılamıyorsa 404 vermez (hata durumunu sayfa gösterir)", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expectPassThrough(await callProxy("/projeler/prj-101"));
  });

  it("API 5xx döndürürse 404 vermez", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 500 }));
    expectPassThrough(await callProxy("/projeler/prj-101"));
  });

  it("API 10 saniyede yanıt vermezse 404 vermez", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    );
    const pending = callProxy("/projeler/prj-101");
    await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS);
    expectPassThrough(await pending);
  });
});
