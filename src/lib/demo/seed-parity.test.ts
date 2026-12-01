import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { createSeedState } from "./seed";

// Spec 0002, AC-3 (frontend tarafı): backend'in geliştirme seed'i frontend seed'indeki projelerin
// birebir kopyasıdır. Biri değişip diğeri değişmezse bu test kırmızı olur.
const BACKEND_SEED = new URL(
  "../../../backend/src/FlowPilot.Api/Infrastructure/Seed/projects.json",
  import.meta.url,
);

describe("backend proje seed'i", () => {
  it("frontend seed'indeki projelerle alan alan ve sırasıyla aynıdır", () => {
    const backendProjects: unknown = JSON.parse(readFileSync(BACKEND_SEED, "utf8"));

    expect(backendProjects).toStrictEqual(createSeedState().projects);
  });
});
