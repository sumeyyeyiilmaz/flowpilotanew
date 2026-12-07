import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import { API_TIMEOUT_MS, DEFAULT_API_URL, fetchProject, fetchProjects } from "./projects";

// Spec 0003 — API istemcisi. fetch taklit edilir; gerçek ağ yok.
const seedProjects = createSeedState().projects;
const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** İstek iptal edilene kadar asılı kalan fetch (zaman aşımı testi). */
function hangingFetch(_input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("FLOWPILOT_API_URL", "");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("fetchProjects", () => {
  it("başarılı liste yanıtını sırasıyla ve alanlarıyla döndürür", async () => {
    fetchMock.mockResolvedValue(jsonResponse(seedProjects));
    const result = await fetchProjects();
    expect(result).toEqual({ kind: "ok", data: seedProjects });
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${DEFAULT_API_URL}/api/projects`);
  });

  it("boş diziyi boş liste olarak döndürür (hata değil)", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    expect(await fetchProjects()).toEqual({ kind: "ok", data: [] });
  });

  it("her çağrı no-store ile yapılır (önbellekten eski veri gelmez)", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    await fetchProjects();
    expect(fetchMock.mock.calls[0][1]?.cache).toBe("no-store");
  });

  it("FLOWPILOT_API_URL tanımlıysa o adresi kullanır", async () => {
    vi.stubEnv("FLOWPILOT_API_URL", "http://localhost:6000/");
    fetchMock.mockResolvedValue(jsonResponse([]));
    await fetchProjects();
    expect(String(fetchMock.mock.calls[0][0])).toBe("http://localhost:6000/api/projects");
  });

  it("yanıtta Project dışındaki alanları taşımaz", async () => {
    fetchMock.mockResolvedValue(jsonResponse([{ ...seedProjects[0], gizli: "x" }]));
    expect(await fetchProjects()).toEqual({ kind: "ok", data: [seedProjects[0]] });
  });

  it.each([
    ["5xx", () => jsonResponse({ title: "Hata" }, 500)],
    ["400", () => jsonResponse({ title: "Hata" }, 400)],
    ["404", () => jsonResponse({ title: "Yok" }, 404)],
    ["bozuk JSON", () => new Response("{bozuk", { status: 200 })],
    ["dizi olmayan gövde", () => jsonResponse({ projects: [] })],
    ["eksik alan", () => jsonResponse([{ ...seedProjects[0], name: undefined }])],
    ["geçersiz durum", () => jsonResponse([{ ...seedProjects[0], status: "Silindi" }])],
  ])("%s yanıtında error döndürür", async (_label, response) => {
    fetchMock.mockResolvedValue(response());
    expect(await fetchProjects()).toEqual({ kind: "error" });
  });

  it("ağ hatasında exception fırlatmadan error döndürür", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await fetchProjects()).toEqual({ kind: "error" });
  });

  it("zaman aşımı sözleşmedeki 10 saniyedir (AC-5, AC-9; VERIFY F-1)", () => {
    expect(API_TIMEOUT_MS).toBe(10_000);
  });

  it("10 saniye içinde yanıt gelmezse isteği iptal eder ve error döndürür", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(hangingFetch);
    const pending = fetchProjects();
    await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS - 1);
    const early = await Promise.race([pending, Promise.resolve("bekliyor")]);
    expect(early).toBe("bekliyor");
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toEqual({ kind: "error" });
  });
});

describe("fetchProject", () => {
  it("var olan projeyi döndürür", async () => {
    fetchMock.mockResolvedValue(jsonResponse(seedProjects[1]));
    expect(await fetchProject(seedProjects[1].id)).toEqual({ kind: "ok", data: seedProjects[1] });
  });

  it("404 yanıtında not-found döndürür", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ title: "Proje bulunamadı" }, 404));
    expect(await fetchProject("bilinmeyen")).toEqual({ kind: "not-found" });
  });

  it("kimliği adreste kodlar", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 404));
    await fetchProject("a/b ?c");
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${DEFAULT_API_URL}/api/projects/a%2Fb%20%3Fc`);
  });

  it.each([
    ["5xx", () => jsonResponse({}, 503)],
    ["bozuk yanıt", () => jsonResponse({ id: "prj-101" })],
  ])("%s durumunda error döndürür", async (_label, response) => {
    fetchMock.mockResolvedValue(response());
    expect(await fetchProject("prj-101")).toEqual({ kind: "error" });
  });

  it("ağ hatasında ve zaman aşımında error döndürür", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await fetchProject("prj-101")).toEqual({ kind: "error" });

    vi.useFakeTimers();
    fetchMock.mockImplementation(hangingFetch);
    const pending = fetchProject("prj-101");
    await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS);
    expect(await pending).toEqual({ kind: "error" });
  });
});
