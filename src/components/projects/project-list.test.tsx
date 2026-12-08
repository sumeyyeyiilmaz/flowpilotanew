// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import { getProjectStats } from "@/lib/demo/selectors";
import type { Project } from "@/lib/domain/types";
import { formatDate } from "@/lib/format";
import { ProjectList } from "./project-list";

// Spec 0003 — proje kayıtları prop'tan (API), sayılar tarayıcı verisinden.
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
    render(<ProjectList projects={fromApi} />);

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
    render(<ProjectList projects={[seed.projects[0]]} />);
    expect(cards()).toHaveLength(1);
    expect(screen.queryByText(seed.projects[1].name)).toBeNull();
  });

  it("sayılar tarayıcıdaki demo verisinden hesaplanır (AC-3)", () => {
    render(<ProjectList projects={seed.projects} />);
    seed.projects.forEach((project, index) => {
      const stats = getProjectStats(seed, seed.requests, project.id);
      const card = within(cards()[index]);
      const values = card.getAllByRole("definition").map((dd) => dd.textContent);
      expect(values).toEqual([stats.requests, stats.analyses, stats.requirements, stats.openDefects].map(String));
    });
  });

  it("demo verisinde karşılığı olmayan projede sayılar 0 ve 'Henüz talep yok' gösterir", () => {
    render(<ProjectList projects={[{ ...seed.projects[0], id: "prj-yeni" }]} />);
    const card = within(cards()[0]);
    expect(card.getAllByRole("definition").map((dd) => dd.textContent)).toEqual(["0", "0", "0", "0"]);
    expect(card.getByText("Henüz talep yok")).toBeTruthy();
  });

  it("boş listede 'Henüz proje yok' durum mesajını gösterir, hata göstermez (AC-4)", () => {
    render(<ProjectList projects={[]} />);
    expect(screen.getByRole("status").textContent).toBe("Henüz proje yok");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});
