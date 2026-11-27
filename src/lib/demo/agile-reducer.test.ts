import { describe, expect, it } from "vitest";
import type { DemoState, Sprint, SprintStatus, WorkItem } from "../domain/types";
import { agileReducer, sprintStartBlocker, workItemDeleteBlocker, type WorkItemChanges } from "./agile-reducer";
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

const item = (s: DemoState, id: string): WorkItem => {
  const found = s.workItems.find((w) => w.id === id);
  if (!found) throw new Error(`seed'de ${id} yok`);
  return found;
};

const update = (s: DemoState, workItemId: string, changes: WorkItemChanges) =>
  agileReducer(s, { type: "workItem/update", meta, workItemId, changes });

const remove = (s: DemoState, workItemId: string) => agileReducer(s, { type: "workItem/delete", meta, workItemId });

// Seed: pbi-001 tamamlanmış spr-001'de (Story, 5 SP). pbi-006, spr-002'nin kapanış özetinde
// (carriedOverItemIds) ve şimdi Product Backlog'da. pbi-013 hiçbir sprint geçmişinde olmayan backlog işi.
describe("BR-6 — tamamlanmış sprintteki işler kilitlidir", () => {
  // prj-101'e (req-001 → tlp-001) ait, hiçbir işe bağlı olmayan bir hata kaydı: bağlantı yalnızca
  // kilit nedeniyle reddedilebilsin (BR-3'ün proje/tekillik kuralları sağlanmış olsun).
  const withFreeDefect = (s: DemoState): DemoState => ({
    ...s,
    defects: [
      ...s.defects,
      { id: "bug-test", code: "BUG-900", title: "Test hata kaydı", severity: "Orta", status: "Açık", requirementId: "req-001", createdAt: meta.now },
    ],
  });

  const lockedChanges: [string, WorkItemChanges][] = [
    ["tür", { type: "Görev" }],
    ["Story Point", { storyPoints: 8 }],
    ["tahmini efor", { estimateHours: 4 }],
    ["hata bağlantısı", { type: "Hata", defectId: "bug-test" }],
  ];

  it.each(lockedChanges)("AC-8: tamamlanmış sprintteki işte %s değişikliği reddedilir", (_label, changes) => {
    const state = withFreeDefect(createSeedState());

    const next = update(state, "pbi-001", changes);

    expect(item(next, "pbi-001")).toEqual(item(state, "pbi-001"));
  });

  it.each(lockedChanges)("AC-8 (kontrol): sprint tamamlanmamışken aynı %s değişikliği kabul edilir", (_label, changes) => {
    // Reddin nedeninin kilit olduğunu kanıtlar: aynı değişiklik kilitsiz işte geçerlidir.
    const state = withSprintStatus(withFreeDefect(createSeedState()), "spr-001", "Planlandı");

    const next = update(state, "pbi-001", changes);

    expect(item(next, "pbi-001")).not.toEqual(item(state, "pbi-001"));
  });

  it("AC-8: tamamlanmış sprintteki işin başlığı ve açıklaması değiştirilebilir", () => {
    const state = createSeedState();

    const next = update(state, "pbi-001", { title: "Yeni başlık", description: "Yeni açıklama" });

    expect(item(next, "pbi-001")).toMatchObject({ title: "Yeni başlık", description: "Yeni açıklama", storyPoints: 5, type: "Story" });
  });

  // pbi-008: "Hata" türü, bug-001'e bağlı, spr-003'te. Tür değişmeden yalnızca hata bağlantısı
  // değiştirilir; böylece kilidin `defectId` dalı tek başına sınanır.
  it("AC-8: tamamlanmış sprintteki Hata işinin yalnızca hata bağlantısı değişikliği reddedilir", () => {
    const state = withSprintStatus(withFreeDefect(createSeedState()), "spr-003", "Tamamlandı");
    expect(item(state, "pbi-008")).toMatchObject({ type: "Hata", defectId: "bug-001" });

    const next = update(state, "pbi-008", { defectId: "bug-test" });

    expect(item(next, "pbi-008")).toEqual(item(state, "pbi-008"));
  });

  it("AC-8 (kontrol): sprint aktifken Hata işinin yalnızca hata bağlantısı değişikliği kabul edilir", () => {
    const state = withFreeDefect(createSeedState()); // spr-003 Aktif

    const next = update(state, "pbi-008", { defectId: "bug-test" });

    expect(item(next, "pbi-008").defectId).toBe("bug-test");
  });

  it("AC-9: tamamlanmış sprintteki iş silinemez ve kullanıcıya neden gösterilir", () => {
    const state = createSeedState();

    const next = remove(state, "pbi-001");

    expect(next).toBe(state);
    expect(workItemDeleteBlocker(state, item(state, "pbi-001"))).toBeTruthy();
  });

  it("AC-9: kapanış özetinde yer alıp backlog'a dönmüş iş silinemez ve neden sprinti adlandırır", () => {
    const state = createSeedState();
    expect(item(state, "pbi-006").sprintId).toBeNull();

    const next = remove(state, "pbi-006");

    expect(next).toBe(state);
    expect(workItemDeleteBlocker(state, item(state, "pbi-006"))).toContain("SPR-002");
  });

  it("AC-10: hiçbir sprint geçmişinde olmayan backlog işi silinebilir", () => {
    const state = createSeedState();
    expect(workItemDeleteBlocker(state, item(state, "pbi-013"))).toBeNull();

    const next = remove(state, "pbi-013");

    expect(next.workItems.some((w) => w.id === "pbi-013")).toBe(false);
    expect(next.workItems).toHaveLength(state.workItems.length - 1);
  });
});
