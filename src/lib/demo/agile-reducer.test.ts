import { describe, expect, it } from "vitest";
import type { DemoState, Sprint, SprintStatus, WorkItem } from "../domain/types";
import { agileReducer, sprintStartBlocker, toRequestProjects, workItemDeleteBlocker, type WorkItemChanges } from "./agile-reducer";
import type { ActionMeta } from "./reducer";
import { createSeedState } from "./seed";
import { seedRequests } from "@/test/seed-requests";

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
  agileReducer(s, { type: "workItem/update", meta, workItemId, changes, requestProjects: toRequestProjects(seedRequests) });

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

// Spec 0006 — BR-2 sunucudaki taleplerin projesiyle denetlenir (AC-9); talepler okunamazken (null)
// yeni bağlantı kurulamaz, değişmeyen bağlantı korunur (AC-10, G1, G2).
describe("BR-2 — sunucu talepleriyle bağlantı denetimi (spec 0006)", () => {
  const newItem = {
    projectId: "prj-101", type: "Story" as const, title: "Yeni iş", description: "",
    storyPoints: null, assigneeId: null,
  };
  const seedMap = toRequestProjects(seedRequests);
  const createWith = (s: DemoState, links: Partial<typeof newItem> & Record<string, unknown>, requestProjects: Record<string, string> | null) =>
    agileReducer(s, { type: "workItem/create", meta, input: { ...newItem, ...links }, requestProjects });
  const updateWith = (s: DemoState, workItemId: string, changes: WorkItemChanges, requestProjects: Record<string, string> | null) =>
    agileReducer(s, { type: "workItem/update", meta, workItemId, changes, requestProjects });
  const created = (s: DemoState, next: DemoState) => next.workItems.length === s.workItems.length + 1;

  it("AC-9: yalnızca sunucuda bulunan talebe bağlı iş oluşturulur", () => {
    const state = createSeedState();
    const next = createWith(state, { requestId: "srv-001" }, { ...seedMap, "srv-001": "prj-101" });
    expect(created(state, next)).toBe(true);
    expect(next.workItems.at(-1)?.requestId).toBe("srv-001");
  });

  it("AC-9: başka projenin talebine bağlama reddedilir", () => {
    const state = createSeedState();
    expect(createWith(state, { requestId: "tlp-003" }, seedMap)).toBe(state); // tlp-003 → prj-104
  });

  it("AC-9: talebin projesi tarayıcı kopyasından değil sunucudan okunur", () => {
    const state = createSeedState(); // tarayıcıda tlp-001 → prj-101
    const serverMoved = { ...seedMap, "tlp-001": "prj-104" };
    expect(createWith(state, { requestId: "tlp-001" }, serverMoved)).toBe(state);
    expect(createWith(state, { requestId: "tlp-001", analysisId: "anl-001", requirementIds: ["req-001"] }, seedMap)).not.toBe(state);
    expect(createWith(state, { analysisId: "anl-001" }, serverMoved)).toBe(state);
    expect(createWith(state, { requirementIds: ["req-001"] }, serverMoved)).toBe(state);
  });

  it("AC-10: talepler okunamazken talep, analiz veya gereksinim bağlantısı reddedilir; bağlantısız iş oluşturulur", () => {
    const state = createSeedState();
    expect(createWith(state, { requestId: "tlp-001" }, null)).toBe(state);
    expect(createWith(state, { analysisId: "anl-001" }, null)).toBe(state);
    expect(createWith(state, { requirementIds: ["req-001"] }, null)).toBe(state);
    expect(created(state, createWith(state, {}, null))).toBe(true);
  });

  it("AC-10: talepler okunamazken gereksinime bağlı hata kaydıyla Hata işi oluşturulmaz", () => {
    const state = { ...createSeedState(), defects: [...createSeedState().defects, { id: "bug-test", code: "BUG-900", title: "Test", severity: "Orta" as const, status: "Açık" as const, requirementId: "req-001", createdAt: meta.now }] };
    expect(createWith(state, { type: "Hata", defectId: "bug-test" } as never, null)).toBe(state);
    expect(created(state, createWith(state, { type: "Hata", defectId: "bug-test" } as never, seedMap))).toBe(true);
  });

  it("G2: talepler okunamazken bağlantılı iş düzenlenir, bağlantıları değişmeden kalır", () => {
    const state = createSeedState();
    const before = item(state, "pbi-010"); // tlp-001, req-001 + req-002
    const links = { requestId: before.requestId ?? null, analysisId: before.analysisId ?? null, requirementIds: before.requirementIds };
    const next = updateWith(state, "pbi-010", { title: "Yeni başlık", ...links }, null);
    expect(item(next, "pbi-010")).toMatchObject({ title: "Yeni başlık", requestId: "tlp-001", requirementIds: ["req-001", "req-002"] });
  });

  it("G2: talepler okunamazken Hata işinin değişmeyen hata bağlantısı korunur", () => {
    const state = withSprintStatus(createSeedState(), "spr-003", "Planlandı");
    const before = item(state, "pbi-008");
    const links = { requestId: before.requestId ?? null, analysisId: before.analysisId ?? null, requirementIds: before.requirementIds };
    const next = updateWith(state, "pbi-008", { title: "Yeni başlık", type: "Hata", defectId: "bug-001", ...links }, null);
    expect(item(next, "pbi-008")).toMatchObject({ title: "Yeni başlık", defectId: "bug-001", requestId: "tlp-002" });
  });

  it("G2: talepler okunamazken talep bağlantısını değiştirmek veya gereksinim eklemek reddedilir", () => {
    const state = createSeedState();
    expect(updateWith(state, "pbi-012", { requestId: "tlp-002" }, null)).toBe(state);
    expect(updateWith(state, "pbi-010", { requestId: "tlp-001", requirementIds: ["req-001", "req-002", "req-003"] }, null)).toBe(state);
    expect(updateWith(state, "pbi-013", { requestId: "tlp-001" }, null)).toBe(state);
  });

  it("G1: sunucuda bulunmayan talebe bağlı iş düzenlenir; bağlantı korunur, yeni gereksinim eklenemez", () => {
    const state = createSeedState();
    const withoutTlp001 = Object.fromEntries(Object.entries(seedMap).filter(([id]) => id !== "tlp-001"));
    const next = updateWith(state, "pbi-010", { title: "Yeni başlık", requestId: "tlp-001", analysisId: null, requirementIds: ["req-001", "req-002"] }, withoutTlp001);
    expect(item(next, "pbi-010")).toMatchObject({ title: "Yeni başlık", requestId: "tlp-001", requirementIds: ["req-001", "req-002"] });
    expect(updateWith(state, "pbi-010", { requestId: "tlp-001", requirementIds: ["req-001", "req-002", "req-003"] }, withoutTlp001)).toBe(state);
    // Yetim talep yeni bağlantı olarak seçilemez.
    expect(updateWith(state, "pbi-013", { requestId: "tlp-001" }, withoutTlp001)).toBe(state);
  });

  it("G1: talep bağlantısı değişince eski bağlantılar da yeniden denetlenir", () => {
    const state = createSeedState();
    // pbi-010 tlp-001'den tlp-002'ye geçerken req-001/req-002 (tlp-001) kalamaz.
    expect(updateWith(state, "pbi-010", { requestId: "tlp-002", requirementIds: ["req-001"] }, seedMap)).toBe(state);
  });
});
