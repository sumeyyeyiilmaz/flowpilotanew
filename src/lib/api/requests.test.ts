import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import { API_TIMEOUT_MS, DEFAULT_API_URL } from "./http";
import { createRequest, fetchRequest, fetchRequests, updateRequest, type RequestCreateInput } from "./requests";

// Spec 0005 — Talepler API istemcisi. fetch taklit edilir; gerçek ağ yok.
const seedRequests = createSeedState().requests;
const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function hangingFetch(_input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
  });
}

const createInput: RequestCreateInput = {
  projectId: "prj-101",
  type: "new",
  title: "Yeni talep başlığı",
  description: "Yeni talebin açıklaması",
  requester: "Demo Kullanıcı",
  priority: "Orta",
  status: "Taslak",
  details: { businessGoal: "", targetUsers: "", expectedBenefit: "" },
};

const created = { ...seedRequests[0], id: "a1b2", code: "TLP-007", title: "Yeni talep başlığı" };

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

describe("fetchRequests (AC-1, AC-5)", () => {
  it("talepleri API sırasıyla ve WorkRequest alanlarıyla döndürür", async () => {
    fetchMock.mockResolvedValue(jsonResponse(seedRequests));
    expect(await fetchRequests()).toEqual({ kind: "ok", data: seedRequests });
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${DEFAULT_API_URL}/api/requests`);
    expect(fetchMock.mock.calls[0][1]?.cache).toBe("no-store");
  });

  it("boş diziyi boş liste olarak döndürür", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    expect(await fetchRequests()).toEqual({ kind: "ok", data: [] });
  });

  it("WorkRequest dışındaki alanları taşımaz; dueDate yoksa alan da yoktur", async () => {
    const withoutDue = seedRequests.find((r) => r.dueDate === undefined)!;
    fetchMock.mockResolvedValue(
      jsonResponse([{ ...withoutDue, gizli: "x", details: { ...withoutDue.details, fazla: "y" } }])
    );
    const result = await fetchRequests();
    expect(result).toEqual({ kind: "ok", data: [withoutDue] });
    if (result.kind === "ok") expect("dueDate" in result.data[0]).toBe(false);
  });

  it.each([
    ["ulaşılamıyor", () => fetchMock.mockRejectedValue(new TypeError("fetch failed"))],
    ["5xx", () => fetchMock.mockResolvedValue(jsonResponse({}, 500))],
    // B-13: gövde geçerli bir talep listesi olsa da 2xx dışı yanıt hatadır.
    ["geçerli gövdeli 5xx", () => fetchMock.mockResolvedValue(jsonResponse(seedRequests, 503))],
    ["404", () => fetchMock.mockResolvedValue(jsonResponse({}, 404))],
    ["bozuk JSON", () => fetchMock.mockResolvedValue(new Response("{bozuk", { status: 200 }))],
    ["dizi değil", () => fetchMock.mockResolvedValue(jsonResponse({ items: [] }))],
    ["tanımsız durum", () => fetchMock.mockResolvedValue(jsonResponse([{ ...seedRequests[0], status: "Bitti" }]))],
    ["tanımsız tür", () => fetchMock.mockResolvedValue(jsonResponse([{ ...seedRequests[0], type: "bug" }]))],
    ["tanımsız öncelik", () => fetchMock.mockResolvedValue(jsonResponse([{ ...seedRequests[0], priority: "Acil" }]))],
    ["eksik alan", () => fetchMock.mockResolvedValue(jsonResponse([{ ...seedRequests[0], code: undefined }]))],
    [
      "türe uymayan ayrıntı",
      () => fetchMock.mockResolvedValue(jsonResponse([{ ...seedRequests[0], type: "change" }])),
    ],
  ])("%s → error", async (_label, arrange) => {
    arrange();
    expect(await fetchRequests()).toEqual({ kind: "error" });
  });

  it("10 saniyede yanıt gelmezse error döner", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(hangingFetch);
    const pending = fetchRequests();
    await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS);
    expect(await pending).toEqual({ kind: "error" });
  });
});

describe("fetchRequest (spec 0006 AC-5, AC-7, AC-8)", () => {
  it("talebi kimliği kodlayarak okur ve WorkRequest alanlarıyla döndürür", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ...seedRequests[0], gizli: "x" }));
    expect(await fetchRequest("tlp 001")).toEqual({ kind: "ok", data: seedRequests[0] });
    expect(fetchMock).toHaveBeenCalledWith(`${DEFAULT_API_URL}/api/requests/tlp%20001`, expect.anything());
  });

  it("404 → not-found", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ title: "Talep bulunamadı" }, 404));
    expect(await fetchRequest("tlp-yok")).toEqual({ kind: "not-found" });
  });

  it.each([
    ["ulaşılamıyor", () => fetchMock.mockRejectedValue(new TypeError("fetch failed"))],
    ["5xx", () => fetchMock.mockResolvedValue(jsonResponse({}, 500))],
    // B-13: gövde geçerli bir talep olsa da 2xx dışı yanıt hatadır.
    ["geçerli gövdeli 5xx", () => fetchMock.mockResolvedValue(jsonResponse(seedRequests[0], 500))],
    ["409", () => fetchMock.mockResolvedValue(jsonResponse(seedRequests[0], 409))],
    ["bozuk JSON", () => fetchMock.mockResolvedValue(new Response("{bozuk", { status: 200 }))],
    ["talep biçiminde değil", () => fetchMock.mockResolvedValue(jsonResponse({ ...seedRequests[0], type: "bug" }))],
  ])("%s → error", async (_label, arrange) => {
    arrange();
    expect(await fetchRequest("tlp-001")).toEqual({ kind: "error" });
  });

  it("10 saniyede yanıt gelmezse error döner", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(hangingFetch);
    const pending = fetchRequest("tlp-001");
    await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS);
    expect(await pending).toEqual({ kind: "error" });
  });
});

describe("createRequest (AC-7, AC-9, AC-10)", () => {
  it("POST gövdesiyle gönderir ve sunucunun kaydını döndürür", async () => {
    fetchMock.mockResolvedValue(jsonResponse(created, 201));
    expect(await createRequest(createInput)).toEqual({ kind: "ok", data: created });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${DEFAULT_API_URL}/api/requests`);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual(createInput);
    expect(new Headers(init?.headers).get("Content-Type")).toBe("application/json");
  });

  it("400 ValidationProblem alan hatalarını alan → ilk mesaj olarak döndürür", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          title: "Talep doğrulanamadı",
          status: 400,
          errors: { projectId: ["Seçilen proje bulunamadı.", "ikinci"], title: ["Başlık en az 5 karakter olmalıdır."] },
        },
        400
      )
    );
    expect(await createRequest(createInput)).toEqual({
      kind: "invalid",
      errors: { projectId: "Seçilen proje bulunamadı.", title: "Başlık en az 5 karakter olmalıdır." },
    });
  });

  it.each([
    ["alan hatası olmayan 400", () => fetchMock.mockResolvedValue(jsonResponse({ title: "Geçersiz istek gövdesi" }, 400))],
    ["409", () => fetchMock.mockResolvedValue(jsonResponse({ title: "Talep kodu çakıştı" }, 409))],
    ["500", () => fetchMock.mockResolvedValue(jsonResponse({}, 500))],
    // B-13: gövde geçerli bir talep olsa da 2xx dışı yanıt hatadır.
    ["geçerli gövdeli 500", () => fetchMock.mockResolvedValue(jsonResponse(created, 500))],
    ["ulaşılamıyor", () => fetchMock.mockRejectedValue(new TypeError("fetch failed"))],
    ["bozuk 201 gövdesi", () => fetchMock.mockResolvedValue(jsonResponse({ id: "x" }, 201))],
  ])("%s → error", async (_label, arrange) => {
    arrange();
    expect(await createRequest(createInput)).toEqual({ kind: "error" });
  });

  it("10 saniyede yanıt gelmezse error döner", async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(hangingFetch);
    const pending = createRequest(createInput);
    await vi.advanceTimersByTimeAsync(API_TIMEOUT_MS);
    expect(await pending).toEqual({ kind: "error" });
  });
});

describe("updateRequest (AC-8, AC-9, AC-10)", () => {
  it("yalnızca verilen alanları PATCH ile, kimliği kodlayarak gönderir", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ...seedRequests[1], title: "Yeni başlık" }));
    const result = await updateRequest("tlp 002/x", { title: "Yeni başlık" });

    expect(result.kind).toBe("ok");
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(`${DEFAULT_API_URL}/api/requests/tlp%20002%2Fx`);
    expect(init?.method).toBe("PATCH");
    expect(JSON.parse(String(init?.body))).toEqual({ title: "Yeni başlık" });
  });

  it("404 (talep sunucuda yok) genel hata olarak döner (G4)", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ title: "Talep bulunamadı" }, 404));
    expect(await updateRequest("tlp-yok", { title: "Yeni başlık" })).toEqual({ kind: "error" });
  });

  it("400 alan hatalarını döndürür", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ errors: { status: ["Geçersiz durum."] } }, 400));
    expect(await updateRequest("tlp-001", { status: "Taslak" })).toEqual({
      kind: "invalid",
      errors: { status: "Geçersiz durum." },
    });
  });
});
