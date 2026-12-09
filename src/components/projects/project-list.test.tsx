// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import { getProjectStats } from "@/lib/demo/selectors";
import type { Project } from "@/lib/domain/types";
import { formatDate } from "@/lib/format";
import { ProjectList } from "./project-list";
import { seedRequests } from "@/test/seed-requests";

// Spec 0003/0006 — proje kayıtları ve talepler prop'tan (API), analiz/gereksinim/hata sayıları tarayıcı verisinden.
const seed = createSeedState();

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

function cards() {
  return screen.getAllByRole("link");
}

describe("ProjectList", () => {
  it("API projelerini verilen sırayla ve alanlarıyla gösterir (AC-1)", () => {
    const fromApi: Project[] = [
      { ...seed.projects[1], name: "API'den gelen ad", status: "Beklemede" },
      seed.projects[0],
    ];
    render(<ProjectList projects={fromApi} requests={seedRequests} />);

    const links = cards();
    expect(links).toHaveLength(2);
    fromApi.forEach((project, index) => {
      const card = within(links[index]);
      expect(links[index].getAttribute("href")).toBe(`/projeler/${project.id}`);
      expect(card.getByText(project.code)).toBeTruthy();
      expect(card.getByRole("heading", { name: project.name })).toBeTruthy();
      expect(card.getByText(project.description)).toBeTruthy();
      expect(card.getByText(project.owner)).toBeTruthy();
      expect(card.getByText(project.status)).toBeTruthy();
      expect(card.getByText(`Hedef: ${formatDate(project.targetDate)}`)).toBeTruthy();
    });
  });

  it("tarayıcı verisindeki projeleri değil yalnızca verilen projeleri gösterir", () => {
    render(<ProjectList projects={[seed.projects[0]]} requests={seedRequests} />);
    expect(cards()).toHaveLength(1);
    expect(screen.queryByText(seed.projects[1].name)).toBeNull();
  });

  it("sayılar tarayıcıdaki demo verisinden hesaplanır (AC-3)", () => {
    render(<ProjectList projects={seed.projects} requests={seedRequests} />);
    seed.projects.forEach((project, index) => {
      const stats = getProjectStats(seed, seedRequests, project.id);
      const card = within(cards()[index]);
      const values = card.getAllByRole("definition").map((dd) => dd.textContent);
      expect(values).toEqual([stats.requests, stats.analyses, stats.requirements, stats.openDefects].map(String));
    });
  });

  it("demo verisinde karşılığı olmayan projede sayılar 0 ve 'Henüz talep yok' gösterir", () => {
    render(<ProjectList projects={[{ ...seed.projects[0], id: "prj-yeni" }]} requests={seedRequests} />);
    const card = within(cards()[0]);
    expect(card.getAllByRole("definition").map((dd) => dd.textContent)).toEqual(["0", "0", "0", "0"]);
    expect(card.getByText("Henüz talep yok")).toBeTruthy();
  });

  it("boş listede 'Henüz proje yok' durum mesajını gösterir, hata göstermez (AC-4)", () => {
    render(<ProjectList projects={[]} requests={seedRequests} />);
    expect(screen.getByRole("status").textContent).toBe("Henüz proje yok");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("talep sayıları verilen (sunucu) taleplerden; yalnızca tarayıcıda bulunan talep ve ona bağlı analiz sayılmaz (spec 0006 AC-1, AC-2)", () => {
    const project = seed.projects.find((p) => p.id === "prj-101")!;
    const serverOnly = { ...seedRequests[0], id: "srv-001", code: "TLP-007" }; // prj-101, Yeni İş
    const server = [...seedRequests.filter((r) => r.id !== "tlp-002"), serverOnly]; // tlp-002 yalnızca tarayıcıda
    render(<ProjectList projects={[project]} requests={server} />);

    const stats = getProjectStats(seed, server, project.id);
    expect(stats).toMatchObject({ requests: 2, newWorkRequests: 2, changeRequests: 0, analyses: 1 });
    const card = within(cards()[0]);
    const values = card.getAllByRole("definition").map((dd) => dd.textContent);
    expect(values).toEqual([stats.requests, stats.analyses, stats.requirements, stats.openDefects].map(String));
    expect(card.getByText("2 yeni iş · 0 değişiklik")).toBeTruthy();
  });
});
