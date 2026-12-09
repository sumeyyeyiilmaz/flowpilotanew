import { describe, expect, it } from "vitest";
import type { WorkRequest } from "../domain/types";
import { createSeedState } from "./seed";
import { getProjectStats, getRequestsByProject } from "./selectors";
import { seedRequests } from "@/test/seed-requests";

// Spec 0006 — talepler sunucudan (parametre), analiz/gereksinim/hata tarayıcı verisinden.
const seed = createSeedState();
const serverOnly: WorkRequest = {
  ...seedRequests[0],
  id: "srv-001",
  code: "TLP-007",
  projectId: "prj-101",
  createdAt: "2026-12-08T09:00:00.000Z",
  updatedAt: "2026-12-08T09:00:00.000Z",
};

describe("getProjectStats (AC-1, AC-2)", () => {
  it("seed talepleriyle sayılar bu değişiklikten önceki değerlerin aynısıdır (AC-2)", () => {
    const stats = Object.fromEntries(seed.projects.map((p) => [p.id, getProjectStats(seed, seedRequests, p.id)]));
    expect(stats).toEqual({
      "prj-101": { requests: 2, newWorkRequests: 1, changeRequests: 1, analyses: 2, requirements: 5, openDefects: 1 },
      "prj-104": { requests: 2, newWorkRequests: 1, changeRequests: 1, analyses: 2, requirements: 2, openDefects: 0 },
      "prj-107": { requests: 1, newWorkRequests: 0, changeRequests: 1, analyses: 1, requirements: 2, openDefects: 1 },
      "prj-112": { requests: 1, newWorkRequests: 1, changeRequests: 0, analyses: 0, requirements: 0, openDefects: 0 },
      "prj-115": { requests: 0, newWorkRequests: 0, changeRequests: 0, analyses: 0, requirements: 0, openDefects: 0 },
    });
  });

  it("talep sayıları verilen (sunucu) taleplerden gelir; yalnızca sunucuda olan talep sayılır (AC-1)", () => {
    const stats = getProjectStats(seed, [...seedRequests, serverOnly], "prj-101");
    expect(stats).toMatchObject({ requests: 3, newWorkRequests: 2, changeRequests: 1 });
  });

  it("yalnızca tarayıcı verisinde bulunan talep sayılmaz; ona bağlı analiz, gereksinim ve hata da sayılmaz (AC-1, AC-2)", () => {
    // tlp-002 sunucuda yok (yetim): anl-002, req-004, req-005 ve onlara bağlı hata sayılmaz.
    const server = seedRequests.filter((r) => r.id !== "tlp-002");
    expect(getProjectStats(seed, server, "prj-101")).toMatchObject({
      requests: 1,
      newWorkRequests: 1,
      changeRequests: 0,
      analyses: 1,
      requirements: 3,
    });
    const orphanRequirementIds = new Set(seed.requirements.filter((q) => q.requestId === "tlp-002").map((q) => q.id));
    const before = getProjectStats(seed, seedRequests, "prj-101").openDefects;
    const orphanOpenDefects = seed.defects.filter(
      (d) => d.requirementId && orphanRequirementIds.has(d.requirementId) && (d.status === "Açık" || d.status === "Atandı")
    ).length;
    expect(getProjectStats(seed, server, "prj-101").openDefects).toBe(before - orphanOpenDefects);
  });

  it("sunucu projeyi başka projeye taşıdıysa talep yeni projede sayılır", () => {
    const moved = seedRequests.map((r) => (r.id === "tlp-001" ? { ...r, projectId: "prj-115" } : r));
    expect(getProjectStats(seed, moved, "prj-115")).toMatchObject({ requests: 1, analyses: 1, requirements: 3 });
    expect(getProjectStats(seed, moved, "prj-101")).toMatchObject({ requests: 1, analyses: 1, requirements: 2 });
  });
});

describe("getRequestsByProject (AC-3)", () => {
  it("verilen taleplerden projenin taleplerini en yeniden eskiye döndürür", () => {
    const result = getRequestsByProject([...seedRequests, serverOnly], "prj-101");
    expect(result.map((r) => r.id)).toEqual(["srv-001", ...seedRequests
      .filter((r) => r.projectId === "prj-101")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => r.id)]);
  });

  it("talebi olmayan proje için boş liste döndürür", () => {
    expect(getRequestsByProject(seedRequests, "prj-115")).toEqual([]);
  });
});
