import { describe, expect, it } from "vitest";
import type { DemoState, Sprint, SprintStatus } from "../domain/types";
import { agileReducer, sprintStartBlocker } from "./agile-reducer";
import type { ActionMeta } from "./reducer";
import { createSeedState } from "./seed";

// Seed (agile-seed.ts): prj-101 → spr-001, spr-002 Tamamlandı · spr-003 Aktif · spr-004 Planlandı;
// prj-104 → spr-005 Planlandı.
const meta: ActionMeta = { now: "2026-11-27T09:00:00.000Z", newId: () => "test-id" };

const sprint = (s: DemoState, id: string): Sprint => {
  const found = s.sprints.find((sp) => sp.id === id);
  if (!found) throw new Error(`seed'de ${id} yok`);
  return found;
};

const withSprintStatus = (s: DemoState, id: string, status: SprintStatus): DemoState => ({
  ...s,
  sprints: s.sprints.map((sp) => (sp.id === id ? { ...sp, status } : sp)),
});

const start = (s: DemoState, sprintId: string) => agileReducer(s, { type: "sprint/start", meta, sprintId });

describe("BR-4 — bir projede en fazla bir aktif sprint", () => {
  it("AC-5: projesinde aktif sprint yokken planlanan sprint başlatılınca Aktif olur", () => {
    // prj-101'in aktif sprinti spr-003 tamamlanmış sayılır; spr-004 artık başlatılabilir.
    const state = withSprintStatus(createSeedState(), "spr-003", "Tamamlandı");

    const next = start(state, "spr-004");

    expect(sprint(next, "spr-004").status).toBe("Aktif");
    expect(next.sprints.filter((sp) => sp.projectId === "prj-101" && sp.status === "Aktif")).toHaveLength(1);
  });

  it("AC-6: aynı projede aktif sprint varken planlanan sprint başlatılamaz ve neden aktif sprinti adlandırır", () => {
    const state = createSeedState();

    const next = start(state, "spr-004");

    expect(next).toBe(state);
    expect(sprint(next, "spr-004").status).toBe("Planlandı");
    expect(sprintStartBlocker(state, sprint(state, "spr-004"))).toContain("SPR-003");
  });

  it("AC-7: başka projedeki aktif sprint engel değildir", () => {
    const state = createSeedState(); // spr-003 (prj-101) aktif

    const next = start(state, "spr-005"); // prj-104

    expect(sprint(next, "spr-005").status).toBe("Aktif");
    expect(sprint(next, "spr-003").status).toBe("Aktif");
  });

  it.each([
    ["Aktif", "spr-003"],
    ["Tamamlandı", "spr-001"],
  ] as const)("AC-7: %s durumundaki sprint başlatılamaz ve durumu değişmez", (status, id) => {
    const state = createSeedState();

    const next = start(state, id);

    expect(next).toBe(state);
    expect(sprint(next, id).status).toBe(status);
    expect(sprintStartBlocker(state, sprint(state, id))).not.toBeNull();
  });
});
