import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { createSeedState } from "./seed";

// Spec 0002, AC-3 (frontend tarafı): backend'in geliştirme seed'i frontend seed'indeki projelerin
// birebir kopyasıdır. Biri değişip diğeri değişmezse bu test kırmızı olur.
const BACKEND_SEED = new URL(
  "../../../backend/src/FlowPilot.Api/Infrastructure/Seed/projects.json",
  import.meta.url,
);

// Spec 0004, AC-2 (frontend tarafı): talepler için aynı eşlik.
const BACKEND_REQUEST_SEED = new URL(
  "../../../backend/src/FlowPilot.Api/Infrastructure/Seed/requests.json",
  import.meta.url,
);

describe("backend talep seed'i", () => {
  it("frontend seed'indeki taleplerle alan alan ve sırasıyla aynıdır", () => {
    const backendRequests: unknown = JSON.parse(readFileSync(BACKEND_REQUEST_SEED, "utf8"));

    expect(backendRequests).toStrictEqual(createSeedState().requests);
  });
});

describe("backend proje seed'i", () => {
  it("frontend seed'indeki projelerle alan alan ve sırasıyla aynıdır", () => {
    const backendProjects: unknown = JSON.parse(readFileSync(BACKEND_SEED, "utf8"));

    expect(backendProjects).toStrictEqual(createSeedState().projects);
  });
});

// Spec 0007, AC-8: tarayıcı başlangıç verisindeki her talep bağlantısı sunucunun başlangıç
// taleplerinden birine (aynı projede) işaret eder. Biri değişip diğeri değişmezse kırmızı olur.
describe("başlangıç verisinin talep bağlantıları", () => {
  const backendRequests = JSON.parse(readFileSync(BACKEND_REQUEST_SEED, "utf8")) as { id: string; projectId: string }[];
  const projectOf = new Map(backendRequests.map((r) => [r.id, r.projectId]));
  const seed = createSeedState();

  it("analiz ve gereksinimlerin talepleri sunucunun başlangıç taleplerindedir", () => {
    const ids = [...seed.analyses, ...seed.requirements].map((x) => x.requestId);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(projectOf.has(id), id).toBe(true);
  });

  it("işlerin talepleri sunucunun başlangıç taleplerinde ve işle aynı projededir", () => {
    const linked = seed.workItems.filter((w) => w.requestId);
    expect(linked.length).toBeGreaterThan(0);
    for (const w of linked) expect(projectOf.get(w.requestId!), w.id).toBe(w.projectId);
  });
});
