import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedState } from "@/lib/demo/seed";

// Spec 0005 — sunucu eylemleri: API'yi çağırır, başarıda ekranı yeniler (AC-7, AC-8, AC-9, AC-10).
const refresh = vi.fn();
vi.mock("next/cache", () => ({ refresh }));
const api = vi.hoisted(() => ({ createRequest: vi.fn(), updateRequest: vi.fn() }));
vi.mock("@/lib/api/requests", () => api);

const { createRequestAction, updateRequestAction } = await import("./actions");

const seed = createSeedState();
const input = {
  projectId: "prj-101",
  type: "new" as const,
  title: "Yeni talep başlığı",
  description: "Yeni talebin açıklaması",
  requester: "Demo Kullanıcı",
  priority: "Orta" as const,
  status: "Taslak" as const,
  details: { businessGoal: "", targetUsers: "", expectedBenefit: "" },
};

beforeEach(() => {
  refresh.mockReset();
  api.createRequest.mockReset();
  api.updateRequest.mockReset();
});

describe("createRequestAction", () => {
  it("başarıda sunucunun kimlik ve kodunu döndürür ve ekranı yeniler", async () => {
    api.createRequest.mockResolvedValue({ kind: "ok", data: { ...seed.requests[0], id: "srv-1", code: "TLP-007" } });
    expect(await createRequestAction(input)).toEqual({ kind: "ok", id: "srv-1", code: "TLP-007" });
    expect(api.createRequest).toHaveBeenCalledWith(input);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it.each([
    [{ kind: "invalid", errors: { projectId: "Seçilen proje bulunamadı." } }],
    [{ kind: "error" }],
  ])("başarısızlıkta sonucu aynen döndürür, ekranı yenilemez: %o", async (failure) => {
    api.createRequest.mockResolvedValue(failure);
    expect(await createRequestAction(input)).toEqual(failure);
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("updateRequestAction", () => {
  it("kimlik ve değişikliklerle çağırır; başarıda ekranı yeniler", async () => {
    api.updateRequest.mockResolvedValue({ kind: "ok", data: seed.requests[1] });
    expect(await updateRequestAction("tlp-002", { title: "Yeni başlık" })).toEqual({
      kind: "ok",
      id: seed.requests[1].id,
      code: seed.requests[1].code,
    });
    expect(api.updateRequest).toHaveBeenCalledWith("tlp-002", { title: "Yeni başlık" });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("hata sonucunda ekranı yenilemez", async () => {
    api.updateRequest.mockResolvedValue({ kind: "error" });
    expect(await updateRequestAction("tlp-yok", { title: "Yeni başlık" })).toEqual({ kind: "error" });
    expect(refresh).not.toHaveBeenCalled();
  });
});
