// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import { demoActions } from "@/lib/demo/store";
import type { Project, WorkRequest } from "@/lib/domain/types";
import { formatShortDate } from "@/lib/format";
import { seedRequests } from "@/test/seed-requests";

// Spec 0005 — Talepler ekranı: talepler ve projeler prop'tan (sunucu), analizler tarayıcıdan.
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const actions = { createRequestAction: vi.fn(), updateRequestAction: vi.fn() };
const saveActions = { create: actions.createRequestAction, update: actions.updateRequestAction };

const { RequestsWorkspace } = await import("./requests-workspace");
const { SaveNotice } = await import("@/components/common/save-notice");

const seed = createSeedState();
const serverProject: Project = { ...seed.projects[0], id: "prj-900", code: "PRJ-900", name: "Yalnızca sunucuda" };

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

function renderOk(requests: WorkRequest[], projects: Project[] = seed.projects) {
  return render(<RequestsWorkspace actions={saveActions} data={{ kind: "ok", requests, projects }} />);
}

function rows() {
  return screen.getAllByRole("row").filter((row) => row.hasAttribute("data-request-id"));
}

describe("RequestsWorkspace — liste (AC-1)", () => {
  it("sunucu taleplerini güncellenme zamanına göre en yeni önce, sunucu değerleriyle gösterir", () => {
    const older = { ...seedRequests[0], title: "Sunucudaki eski talep", updatedAt: "2026-01-01T00:00:00.000Z" };
    const newer = {
      ...seedRequests[1],
      title: "Sunucudaki yeni talep",
      status: "Testte" as const,
      priority: "Kritik" as const,
      updatedAt: "2026-12-01T09:30:00.000Z",
    };
    renderOk([older, newer]);

    const shown = rows();
    expect(shown.map((row) => row.getAttribute("data-request-id"))).toEqual([newer.id, older.id]);
    const first = within(shown[0]);
    expect(first.getByText("Sunucudaki yeni talep")).toBeTruthy();
    expect(first.getByText(`${newer.code} · ${seed.projects.find((p) => p.id === newer.projectId)!.name}`)).toBeTruthy();
    expect(first.getByText("Testte")).toBeTruthy();
    expect(first.getByText("Kritik")).toBeTruthy();
    expect(first.getByText(formatShortDate(newer.updatedAt))).toBeTruthy();
    expect(screen.getByText("2 / 2 talep gösteriliyor")).toBeTruthy();
  });

  it("yalnızca tarayıcı verisindeki talepleri göstermez (AC-2)", () => {
    renderOk([seedRequests[0]]);
    expect(rows()).toHaveLength(1);
    for (const request of seedRequests.slice(1)) expect(screen.queryByText(request.title)).toBeNull();
  });
});

describe("RequestsWorkspace — filtreler ve arama (AC-3)", () => {
  it("tür sekmeleri sayıları sunucu verisinden verir ve filtreler", () => {
    const requests = seedRequests;
    renderOk(requests);
    const group = within(screen.getByRole("group", { name: "Talep türü filtresi" }));
    const newCount = requests.filter((r) => r.type === "new").length;
    const changeCount = requests.filter((r) => r.type === "change").length;

    expect(group.getByRole("button", { name: new RegExp(`^Tümü\s*${requests.length}$`) })).toBeTruthy();
    fireEvent.click(group.getByRole("button", { name: new RegExp(`^Yeni İş\s*${newCount}$`) }));
    expect(rows()).toHaveLength(newCount);
    fireEvent.click(group.getByRole("button", { name: new RegExp(`^Değişiklik\s*${changeCount}$`) }));
    expect(rows()).toHaveLength(changeCount);
    expect(screen.getByText(`${changeCount} / ${requests.length} talep gösteriliyor`)).toBeTruthy();
  });

  it("proje filtresi sunucu projelerini listeler; yalnızca sunucudaki proje de seçilebilir", () => {
    const onServerProject = { ...seedRequests[0], id: "srv-1", code: "TLP-050", projectId: serverProject.id };
    renderOk([seedRequests[1], onServerProject], [seed.projects[0], serverProject]);
    const select = screen.getByRole("combobox", { name: "Proje filtresi" }) as HTMLSelectElement;

    expect(Array.from(select.options).map((o) => o.textContent)).toEqual([
      "Tüm projeler",
      seed.projects[0].name,
      serverProject.name,
    ]);
    fireEvent.change(select, { target: { value: serverProject.id } });
    expect(rows().map((row) => row.getAttribute("data-request-id"))).toEqual(["srv-1"]);
  });

  it("durum filtresi ve arama sunucu verisi üzerinde çalışır", () => {
    const requests = seedRequests;
    renderOk(requests);
    const target = requests[2];

    fireEvent.change(screen.getByRole("combobox", { name: "Durum filtresi" }), { target: { value: target.status } });
    expect(rows().length).toBe(requests.filter((r) => r.status === target.status).length);

    fireEvent.change(screen.getByRole("searchbox", { name: "Taleplerde ara" }), { target: { value: target.code } });
    expect(rows().map((row) => row.getAttribute("data-request-id"))).toEqual([target.id]);

    fireEvent.change(screen.getByRole("searchbox", { name: "Taleplerde ara" }), { target: { value: "eşleşmeyen-xyz" } });
    expect(screen.getByText("Filtrelerle eşleşen talep bulunamadı.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Filtreleri temizle" }));
    expect(rows()).toHaveLength(requests.length);
  });
});

describe("RequestsWorkspace — boş ve hata durumları (AC-4, AC-5)", () => {
  it("boş listede boş durum ve Yeni talep gösterir; hata göstermez", () => {
    renderOk([]);
    expect(screen.getByText("Henüz talep yok. İlk talebi oluşturun.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Yeni talep" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("hata durumunda Talepler yüklenemedi ve Tekrar dene gösterir; tarayıcı talepleri gösterilmez", () => {
    render(<RequestsWorkspace actions={saveActions} data={{ kind: "error" }} />);
    expect(screen.getByRole("alert").textContent).toContain("Talepler yüklenemedi");
    expect(screen.getByRole("button", { name: "Tekrar dene" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Yeni talep" })).toBeNull();
    for (const request of seedRequests) expect(screen.queryByText(request.title)).toBeNull();
  });
});

describe("RequestsWorkspace — analiz sayıları (AC-11)", () => {
  it("seed taleplerinin analiz sayıları tarayıcı analizlerinden; sunucuda yeni talep 0", () => {
    const fresh = { ...seedRequests[0], id: "srv-yeni", code: "TLP-007", title: "Sunucuda yeni talep" };
    renderOk([...seedRequests, fresh]);

    for (const request of seedRequests) {
      const expected = seed.analyses.filter((a) => a.requestId === request.id).length;
      const link = screen.getByRole("link", { name: `${request.code} analizleri (${expected})` });
      expect(link.getAttribute("href")).toContain(request.id);
    }
    expect(screen.getByRole("link", { name: "TLP-007 analizleri (0)" })).toBeTruthy();
  });
});

describe("RequestsWorkspace — kayıt sonrası (AC-7, AC-8, AC-10/G6)", () => {
  function fillCreate() {
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("Başlık"), { target: { value: "Sunucuda yeni talep" } });
    fireEvent.change(dialog.getByLabelText("Açıklama"), { target: { value: "Sunucuda yeni talebin açıklaması" } });
    fireEvent.change(dialog.getByLabelText("Proje"), { target: { value: seed.projects[0].id } });
    fireEvent.click(dialog.getByRole("radio", { name: /Yeni iş ihtiyacı/ }));
  }

  it("oluşturma: form kapanır, sunucunun koduyla bildirim, filtreler temizlenir; yenilenen listede satır vurgulanır", async () => {
    actions.createRequestAction.mockResolvedValue({ kind: "ok", id: "srv-1", code: "TLP-007" });
    const { rerender } = renderOk(seedRequests);
    fireEvent.change(screen.getByRole("searchbox", { name: "Taleplerde ara" }), { target: { value: "xyz" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Yeni talep" })[0]);
    fillCreate();
    await act(async () => fireEvent.submit(screen.getByRole("dialog").querySelector("form")!));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("TLP-007 oluşturuldu.");
    expect((screen.getByRole("searchbox", { name: "Taleplerde ara" }) as HTMLInputElement).value).toBe("");

    // Sunucu eylemi refresh() çağırdı; sayfa yeni veriyle yeniden render edilir.
    const created = { ...seedRequests[0], id: "srv-1", code: "TLP-007", title: "Sunucuda yeni talep", updatedAt: "2026-12-08T10:00:00.000Z" };
    rerender(<RequestsWorkspace actions={saveActions} data={{ kind: "ok", requests: [...seedRequests, created], projects: seed.projects }} />);
    const first = rows()[0];
    expect(first.getAttribute("data-request-id")).toBe("srv-1");
    expect(first.className).toContain("ring-primary/30");
    expect(screen.getByRole("status").textContent).toContain("TLP-007 oluşturuldu.");
  });

  it("düzenleme: bildirim, sunucunun güncellenme zamanıyla en üste çıkar ve vurgulanır", async () => {
    const target = seedRequests[seedRequests.length - 1];
    actions.updateRequestAction.mockResolvedValue({ kind: "ok", id: target.id, code: target.code });
    const { rerender } = renderOk(seedRequests);
    fireEvent.click(screen.getByRole("button", { name: `${target.code} ${target.title} talebini düzenle` }));
    fireEvent.change(within(screen.getByRole("dialog")).getByLabelText("Başlık"), { target: { value: "Güncellenmiş başlık" } });
    await act(async () => fireEvent.submit(screen.getByRole("dialog").querySelector("form")!));

    expect(screen.getByRole("status").textContent).toContain(`${target.code} güncellendi.`);
    const updated = { ...target, title: "Güncellenmiş başlık", updatedAt: "2026-12-08T11:00:00.000Z" };
    rerender(
      <RequestsWorkspace
        actions={saveActions}
        data={{ kind: "ok", requests: seedRequests.map((r) => (r.id === target.id ? updated : r)), projects: seed.projects }}
      />
    );
    const first = rows()[0];
    expect(first.getAttribute("data-request-id")).toBe(target.id);
    expect(within(first).getByText("Güncellenmiş başlık")).toBeTruthy();
    expect(first.className).toContain("ring-primary/30");
  });

  it("kayıt başarılı olup liste ardından okunamazsa bildirim kalır ve liste hata durumunu gösterir (G6)", async () => {
    actions.createRequestAction.mockResolvedValue({ kind: "ok", id: "srv-1", code: "TLP-007" });
    const { rerender } = renderOk(seedRequests);
    fireEvent.click(screen.getAllByRole("button", { name: "Yeni talep" })[0]);
    fillCreate();
    await act(async () => fireEvent.submit(screen.getByRole("dialog").querySelector("form")!));

    rerender(<RequestsWorkspace actions={saveActions} data={{ kind: "error" }} />);
    expect(screen.getByRole("status").textContent).toContain("TLP-007 oluşturuldu.");
    expect(screen.getByRole("alert").textContent).toContain("Talepler yüklenemedi");
    expect(screen.getByRole("button", { name: "Tekrar dene" })).toBeTruthy();
  });

  it("tarayıcı verisine talep eklemez", async () => {
    actions.createRequestAction.mockResolvedValue({ kind: "ok", id: "srv-1", code: "TLP-007" });
    renderOk(seedRequests);
    const before = JSON.stringify(window.localStorage);
    fireEvent.click(screen.getAllByRole("button", { name: "Yeni talep" })[0]);
    fillCreate();
    await act(async () => fireEvent.submit(screen.getByRole("dialog").querySelector("form")!));
    expect(JSON.stringify(window.localStorage)).toBe(before);
  });
});

describe("RequestsWorkspace — tarayıcı deposu bozukken talep bildirimi (spec 0014)", () => {
  const WARNING = "Ancak değişiklik tarayıcıya kaydedilmedi.";
  let restoreStorage: (() => void) | null = null;

  /** Gerçek store'u bozuk depo durumuna getirir (depo yazımı ya da silme başarısız). */
  function damageStorage(kind: "save-error" | "unavailable") {
    if (kind === "save-error") {
      const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("Depolama dolu", "QuotaExceededError");
      });
      restoreStorage = () => spy.mockRestore();
      demoActions.addSection(seed.analyses[0].id, "Depo testi", "text");
    } else {
      const spy = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
        throw new Error("Depolama erişilemiyor");
      });
      restoreStorage = () => spy.mockRestore();
      expect(demoActions.resetDemoData()).toBe(false);
    }
  }

  /** Bozar ve durumun gerçekten "ok" olmadığını doğrular. */
  function breakStorage(kind: "save-error" | "unavailable") {
    damageStorage(kind);
    // Ön koşul: tarayıcıya yazan bir bildirim bu durumda sarıdır (sahte yeşile karşı).
    const probe = render(<SaveNotice message="Deneme" onDismiss={vi.fn()} />);
    expect(probe.container.querySelector("[data-saved]")!.getAttribute("data-saved")).toBe("false");
    probe.unmount();
  }

  function requestNotice() {
    return screen.getByRole("status").querySelector("[data-saved]") as HTMLElement;
  }

  function fillCreateForm() {
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByLabelText("Başlık"), { target: { value: "Sunucuda yeni talep" } });
    fireEvent.change(dialog.getByLabelText("Açıklama"), { target: { value: "Sunucuda yeni talebin açıklaması" } });
    fireEvent.change(dialog.getByLabelText("Proje"), { target: { value: seed.projects[0].id } });
    fireEvent.click(dialog.getByRole("radio", { name: /Yeni iş ihtiyacı/ }));
  }

  async function create() {
    actions.createRequestAction.mockResolvedValue({ kind: "ok", id: "srv-1", code: "TLP-007" });
    fireEvent.click(screen.getAllByRole("button", { name: "Yeni talep" })[0]);
    fillCreateForm();
    await act(async () => fireEvent.submit(screen.getByRole("dialog").querySelector("form")!));
  }

  afterEach(() => {
    restoreStorage?.();
    restoreStorage = null;
    demoActions.resetDemoData();
  });

  for (const kind of ["save-error", "unavailable"] as const) {
    it(`depo '${kind}' iken oluşturma bildirimi yeşil ve uyarısız (CB-1)`, async () => {
      breakStorage(kind);
      renderOk(seedRequests);
      await create();

      expect(requestNotice().getAttribute("data-saved")).toBe("true");
      expect(requestNotice().textContent).toBe("TLP-007 oluşturuldu.");
      expect(screen.getByRole("status").textContent).not.toContain(WARNING);
    });

    it(`depo '${kind}' iken düzenleme bildirimi yeşil ve uyarısız (CB-2)`, async () => {
      const target = seedRequests[seedRequests.length - 1];
      actions.updateRequestAction.mockResolvedValue({ kind: "ok", id: target.id, code: target.code });
      breakStorage(kind);
      renderOk(seedRequests);
      fireEvent.click(screen.getByRole("button", { name: `${target.code} ${target.title} talebini düzenle` }));
      fireEvent.change(within(screen.getByRole("dialog")).getByLabelText("Başlık"), { target: { value: "Güncellenmiş başlık" } });
      await act(async () => fireEvent.submit(screen.getByRole("dialog").querySelector("form")!));

      expect(requestNotice().getAttribute("data-saved")).toBe("true");
      expect(requestNotice().textContent).toBe(`${target.code} güncellendi.`);
      expect(screen.getByRole("status").textContent).not.toContain(WARNING);
    });
  }

  it("bildirim açıkken depo bozulursa talep bildirimi değişmez (CB-3)", async () => {
    renderOk(seedRequests);
    await create();
    expect(requestNotice().getAttribute("data-saved")).toBe("true");

    act(() => damageStorage("save-error"));

    expect(requestNotice().getAttribute("data-saved")).toBe("true");
    expect(requestNotice().textContent).toBe("TLP-007 oluşturuldu.");
    // Ön koşul: depo gerçekten bozuldu — tarayıcıya yazan bildirim sarı.
    const probe = render(<SaveNotice message="Deneme" onDismiss={vi.fn()} />);
    expect(probe.container.querySelector("[data-saved]")!.getAttribute("data-saved")).toBe("false");
  });
});
