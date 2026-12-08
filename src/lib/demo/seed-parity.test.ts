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
