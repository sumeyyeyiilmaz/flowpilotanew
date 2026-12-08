// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import type { Project, WorkRequest } from "@/lib/domain/types";
import { formatShortDate } from "@/lib/format";

// Spec 0005 — Talepler ekranı: talepler ve projeler prop'tan (sunucu), analizler tarayıcıdan.
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/talepler/actions", () => ({
  createRequestAction: vi.fn(),
  updateRequestAction: vi.fn(),
}));

const { RequestsWorkspace } = await import("./requests-workspace");

const seed = createSeedState();
const serverProject: Project = { ...seed.projects[0], id: "prj-900", code: "PRJ-900", name: "Yalnızca sunucuda" };

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

function renderOk(requests: WorkRequest[], projects: Project[] = seed.projects) {
  return render(<RequestsWorkspace data={{ kind: "ok", requests, projects }} />);
}

function rows() {
  return screen.getAllByRole("row").filter((row) => row.hasAttribute("data-request-id"));
}

describe("RequestsWorkspace — liste (AC-1)", () => {
  it("sunucu taleplerini güncellenme zamanına göre en yeni önce, sunucu değerleriyle gösterir", () => {
    const older = { ...seed.requests[0], title: "Sunucudaki eski talep", updatedAt: "2026-01-01T00:00:00.000Z" };
    const newer = {
      ...seed.requests[1],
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
    renderOk([seed.requests[0]]);
    expect(rows()).toHaveLength(1);
    for (const request of seed.requests.slice(1)) expect(screen.queryByText(request.title)).toBeNull();
  });
});

describe("RequestsWorkspace — filtreler ve arama (AC-3)", () => {
  it("tür sekmeleri sayıları sunucu verisinden verir ve filtreler", () => {
    const requests = seed.requests;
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
    const onServerProject = { ...seed.requests[0], id: "srv-1", code: "TLP-050", projectId: serverProject.id };
    renderOk([seed.requests[1], onServerProject], [seed.projects[0], serverProject]);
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
    const requests = seed.requests;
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
    render(<RequestsWorkspace data={{ kind: "error" }} />);
    expect(screen.getByRole("alert").textContent).toContain("Talepler yüklenemedi");
    expect(screen.getByRole("button", { name: "Tekrar dene" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Yeni talep" })).toBeNull();
    for (const request of seed.requests) expect(screen.queryByText(request.title)).toBeNull();
  });
});

describe("RequestsWorkspace — analiz sayıları (AC-11)", () => {
  it("seed taleplerinin analiz sayıları tarayıcı analizlerinden; sunucuda yeni talep 0", () => {
    const fresh = { ...seed.requests[0], id: "srv-yeni", code: "TLP-007", title: "Sunucuda yeni talep" };
    renderOk([...seed.requests, fresh]);

    for (const request of seed.requests) {
      const expected = seed.analyses.filter((a) => a.requestId === request.id).length;
      const link = screen.getByRole("link", { name: `${request.code} analizleri (${expected})` });
      expect(link.getAttribute("href")).toContain(request.id);
    }
    expect(screen.getByRole("link", { name: "TLP-007 analizleri (0)" })).toBeTruthy();
  });
});
