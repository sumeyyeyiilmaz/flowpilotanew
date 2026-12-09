// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import { getProjectStats, getRequestsByProject } from "@/lib/demo/selectors";
import { formatDate } from "@/lib/format";
import { ProjectDetail } from "./project-detail";
import { seedRequests } from "@/test/seed-requests";

// Spec 0003/0006 — proje kaydı ve talepler prop'tan (API), analiz/gereksinim/hata sayıları tarayıcı verisinden.
const seed = createSeedState();
// Filtre testinin anlamlı olması için iki talep türünü de içeren proje.
const project = seed.projects.find((p) => {
  const types = new Set(getRequestsByProject(seedRequests, p.id).map((r) => r.type));
  return types.has("new") && types.has("change");
})!;

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

function statValue(label: string) {
  return screen.getByText(label, { selector: "p" }).nextElementSibling?.textContent;
}

describe("ProjectDetail", () => {
  it("proje bilgilerini verilen (API) değerlerle gösterir (AC-7)", () => {
    const fromApi = { ...project, name: "API'deki ad", owner: "API Birimi", status: "Tamamlandı" as const };
    render(<ProjectDetail project={fromApi} requests={seedRequests} />);

    expect(screen.getByRole("heading", { level: 1, name: "API'deki ad" })).toBeTruthy();
    expect(screen.getByText(fromApi.description)).toBeTruthy();
    expect(screen.getByText(fromApi.code)).toBeTruthy();
    expect(screen.getByText("API Birimi")).toBeTruthy();
    expect(screen.getByText("Tamamlandı")).toBeTruthy();
    expect(screen.getByText(`${formatDate(fromApi.startDate)} – ${formatDate(fromApi.targetDate)}`)).toBeTruthy();
  });

  it("sayı kartları, talep listesi ve filtre tarayıcı verisinden aynen çalışır (AC-3)", () => {
    const stats = getProjectStats(seed, seedRequests, project.id);
    const requests = getRequestsByProject(seedRequests, project.id);
    render(<ProjectDetail project={project} requests={seedRequests} />);

    expect(statValue("Talepler")).toBe(String(stats.requests));
    expect(statValue("Analizler")).toBe(String(stats.analyses));
    expect(statValue("Gereksinimler")).toBe(String(stats.requirements));
    expect(statValue("Açık hatalar")).toBe(String(stats.openDefects));
    requests.forEach((request) => expect(screen.getByText(request.title)).toBeTruthy());

    fireEvent.click(screen.getByRole("button", { name: /Yeni İş/ }));
    requests.forEach((request) => {
      const shown = screen.queryByText(request.title) !== null;
      expect(shown).toBe(request.type === "new");
    });
  });

  it("demo verisinde olmayan projede sayılar 0, liste boş; eski 'bulunamadı' mesajı yok (AC-10)", () => {
    render(<ProjectDetail project={{ ...project, id: "prj-yeni", name: "Yeni proje" }} requests={seedRequests} />);

    expect(screen.getByRole("heading", { level: 1, name: "Yeni proje" })).toBeTruthy();
    for (const label of ["Talepler", "Analizler", "Gereksinimler", "Açık hatalar"]) {
      expect(statValue(label)).toBe("0");
    }
    expect(screen.getByText("Bu projede henüz talep yok.")).toBeTruthy();
    expect(screen.queryByText(/demo verisinde bulunamadı/)).toBeNull();
  });

  it("talep listesi ve talep sayısı sunucudandır; yalnızca tarayıcıda bulunan talep görünmez (spec 0006 AC-3)", () => {
    const prj = seed.projects.find((p) => p.id === "prj-101")!;
    const browserOnly = seedRequests.find((r) => r.id === "tlp-002")!;
    const tlp001 = seedRequests.find((r) => r.id === "tlp-001")!;
    const server = [
      { ...tlp001, title: "Sunucudaki başlık" },
      { ...tlp001, id: "srv-001", code: "TLP-007", title: "Sunucuda oluşturulan talep", createdAt: "2026-12-08T09:00:00.000Z" },
    ];
    render(<ProjectDetail project={prj} requests={server} />);

    expect(statValue("Talepler")).toBe("2");
    const titles = screen.getAllByText(/Sunucu/).map((el) => el.textContent);
    expect(titles).toEqual(["Sunucuda oluşturulan talep", "Sunucudaki başlık"]); // en yeni önce
    expect(screen.queryByText(browserOnly.title)).toBeNull();
    expect(screen.queryByText(tlp001.title)).toBeNull();
  });
});
