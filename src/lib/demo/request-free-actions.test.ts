// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REQUIREMENT_STATUSES, type DemoState } from "@/lib/domain/types";
import { agileReducer, isAgileAction, type AgileAction } from "./agile-reducer";
import { demoReducer, type ActionMeta, type DemoAction } from "./reducer";
import { createSeedState } from "./seed";
import { DEMO_STORAGE_KEY } from "./storage";

// Spec 0008, PB-2 — hiçbir veri değiştiren işlem tarayıcı verisine talep yazmaz. Denetim işlemin
// adından bağımsızdır: reducer'ların her işlem türü ve store'un her işlemi tabloda tek tek çalıştırılır.
// Tabloya eklenmemiş yeni bir işlem türü tsc'den (satisfies), yeni bir store işlemi ayrıca çalışma
// anındaki anahtar eşitliğinden geçemez.

type AnyAction = DemoAction | AgileAction;

function meta(): ActionMeta {
  let n = 0;
  return { now: "2026-12-09T10:00:00.000Z", newId: () => `yeni-${++n}` };
}

const REQUEST_PROJECTS = { "tlp-001": "prj-101" } as const;

const dirtySectionTitle = (s: DemoState): DemoState => ({
  ...s,
  analyses: s.analyses.map((a, i) =>
    i === 0 ? { ...a, sections: a.sections.map((sec, j) => (j === 0 ? { ...sec, title: "  Kirli başlık  " } : sec)) } : a
  ),
});

type ReducerRow = { prepare?: (s: DemoState) => DemoState; action: (s: DemoState) => AnyAction };

const REDUCER_ROWS = {
  "analysis/create": {
    action: () => ({ type: "analysis/create", meta: meta(), input: { requestId: "tlp-001", requestType: "new", title: "Yeni analiz", author: "Demo", usePresetSections: true } }),
  },
  "analysis/update": { action: () => ({ type: "analysis/update", meta: meta(), analysisId: "anl-001", changes: { title: "Değişen başlık" } }) },
  "section/add": { action: () => ({ type: "section/add", meta: meta(), analysisId: "anl-001", title: "Ek bölüm", kind: "text" }) },
  "section/update": {
    action: (s) => ({ type: "section/update", meta: meta(), analysisId: "anl-001", section: { ...s.analyses[0].sections[0], title: "Değişen bölüm" } }),
  },
  "section/remove": { action: () => ({ type: "section/remove", meta: meta(), analysisId: "anl-001", sectionId: "sec-001-1" }) },
  "section/move": { action: () => ({ type: "section/move", meta: meta(), analysisId: "anl-001", sectionId: "sec-001-2", direction: "up" }) },
  "requirement/create": {
    action: () => ({
      type: "requirement/create",
      meta: meta(),
      input: { requestId: "tlp-001", analysisId: "anl-001", title: "Yeni gereksinim", description: "Açıklama", type: "Fonksiyonel", priority: "Must" },
    }),
  },
  "requirement/setStatus": {
    action: (s) => ({
      type: "requirement/setStatus",
      meta: meta(),
      requirementId: "req-001",
      status: REQUIREMENT_STATUSES.find((st) => st !== s.requirements.find((r) => r.id === "req-001")!.status)!,
    }),
  },
  "requirement/update": { action: () => ({ type: "requirement/update", meta: meta(), requirementId: "req-001", changes: { title: "Değişen gereksinim" } }) },
  "analysis/normalize": {
    prepare: (s) => ({ ...s, analyses: s.analyses.map((a, i) => (i === 0 ? { ...a, title: "  Kirli analiz  " } : a)) }),
    action: () => ({ type: "analysis/normalize", meta: meta(), analysisId: "anl-001" }),
  },
  "section/normalize": {
    prepare: dirtySectionTitle,
    action: () => ({ type: "section/normalize", meta: meta(), analysisId: "anl-001", sectionId: "sec-001-1" }),
  },
  "workItem/create": {
    action: () => ({
      type: "workItem/create",
      meta: meta(),
      input: { projectId: "prj-101", type: "Görev", title: "Yeni iş", description: "", storyPoints: null, assigneeId: null, requestId: "tlp-001" },
      requestProjects: REQUEST_PROJECTS,
    }),
  },
  "workItem/update": {
    action: () => ({ type: "workItem/update", meta: meta(), workItemId: "pbi-013", changes: { title: "Değişen iş" }, requestProjects: REQUEST_PROJECTS }),
  },
  "workItem/rank": { action: () => ({ type: "workItem/rank", meta: meta(), workItemId: "pbi-013", direction: "up" }) },
  "workItem/addToSprint": { action: () => ({ type: "workItem/addToSprint", meta: meta(), workItemId: "pbi-013", sprintId: "spr-004" }) },
  "workItem/removeFromSprint": { action: () => ({ type: "workItem/removeFromSprint", meta: meta(), workItemId: "pbi-010" }) },
  "workItem/setStatus": { action: () => ({ type: "workItem/setStatus", meta: meta(), workItemId: "pbi-010", status: "Devam Ediyor" }) },
  "workItem/delete": { action: () => ({ type: "workItem/delete", meta: meta(), workItemId: "pbi-013" }) },
  "sprint/create": {
    action: () => ({ type: "sprint/create", meta: meta(), input: { projectId: "prj-104", name: "Yeni sprint", goal: "", startDate: "2026-12-14", endDate: "2026-12-25" } }),
  },
  "sprint/update": { action: () => ({ type: "sprint/update", meta: meta(), sprintId: "spr-004", changes: { name: "Değişen sprint" } }) },
  "sprint/start": { action: () => ({ type: "sprint/start", meta: meta(), sprintId: "spr-005" }) },
  "sprint/complete": { action: () => ({ type: "sprint/complete", meta: meta(), sprintId: "spr-003" }) },
  "daily/upsert": {
    action: () => ({
      type: "daily/upsert",
      meta: meta(),
      input: { sprintId: "spr-003", memberId: "tm-5", date: "2026-11-04", yesterday: "Dün", today: "Bugün", blockers: "" },
    }),
  },
} satisfies Record<AnyAction["type"], ReducerRow>;

const reduce = (state: DemoState, action: AnyAction) => (isAgileAction(action) ? agileReducer(state, action) : demoReducer(state, action));

describe("reducer işlemleri tarayıcı verisine talep yazmaz (spec 0008 PB-2)", () => {
  it.each(Object.entries(REDUCER_ROWS) as [string, ReducerRow][])("%s", (type, row) => {
    const prepare = row.prepare ?? ((s: DemoState) => s);
    const state = prepare(createSeedState());
    const action = row.action(state);
    expect(action.type).toBe(type);
    const next = reduce(state, action);
    expect(next, "işlem state'i değiştirmeli (reddedilen işlem sahte yeşil verir)").not.toBe(state);
    expect(next).not.toHaveProperty("requests");
  });
});

/* ------------------------------------------------------------------ */
/* Store işlemleri                                                     */
/* ------------------------------------------------------------------ */

type Actions = typeof import("./store").demoActions;
type StoreRow = { prepare?: (a: Actions) => void; call: (a: Actions) => unknown; writes: boolean };

const STORE_ROWS = {
  createAnalysis: {
    writes: true,
    call: (a) => a.createAnalysis({ requestId: "tlp-001", requestType: "new", title: "Yeni analiz", author: "Demo", usePresetSections: false }),
  },
  updateAnalysis: { writes: true, call: (a) => a.updateAnalysis("anl-001", { title: "Değişen başlık" }) },
  addSection: { writes: true, call: (a) => a.addSection("anl-001", "Ek bölüm", "text") },
  updateSection: { writes: true, call: (a) => a.updateSection("anl-001", { ...createSeedState().analyses[0].sections[0], title: "Değişen bölüm" }) },
  removeSection: { writes: true, call: (a) => a.removeSection("anl-001", "sec-001-1") },
  moveSection: { writes: true, call: (a) => a.moveSection("anl-001", "sec-001-2", "up") },
  createRequirement: {
    writes: true,
    call: (a) => a.createRequirement({ requestId: "tlp-001", analysisId: "anl-001", title: "Yeni gereksinim", description: "Açıklama", type: "Fonksiyonel", priority: "Must" }),
  },
  updateRequirement: { writes: true, call: (a) => a.updateRequirement("req-001", { title: "Değişen gereksinim" }) },
  createWorkItem: {
    writes: true,
    call: (a) =>
      a.createWorkItem({ projectId: "prj-101", type: "Görev", title: "Yeni iş", description: "", storyPoints: null, assigneeId: null, requestId: "tlp-001" }, REQUEST_PROJECTS),
  },
  updateWorkItem: { writes: true, call: (a) => a.updateWorkItem("pbi-013", { title: "Değişen iş" }, REQUEST_PROJECTS) },
  rankWorkItem: { writes: true, call: (a) => a.rankWorkItem("pbi-013", "up") },
  addWorkItemToSprint: { writes: true, call: (a) => a.addWorkItemToSprint("pbi-013", "spr-004") },
  removeWorkItemFromSprint: { writes: true, call: (a) => a.removeWorkItemFromSprint("pbi-010") },
  deleteWorkItem: { writes: true, call: (a) => a.deleteWorkItem("pbi-013") },
  setWorkItemStatus: { writes: true, call: (a) => a.setWorkItemStatus("pbi-010", "Devam Ediyor") },
  createSprint: { writes: true, call: (a) => a.createSprint({ projectId: "prj-104", name: "Yeni sprint", goal: "", startDate: "2026-12-14", endDate: "2026-12-25" }) },
  updateSprint: { writes: true, call: (a) => a.updateSprint("spr-004", { name: "Değişen sprint" }) },
  startSprint: { writes: true, call: (a) => a.startSprint("spr-005") },
  completeSprint: { writes: true, call: (a) => a.completeSprint("spr-003") },
  upsertDailyScrum: {
    writes: true,
    call: (a) => a.upsertDailyScrum({ sprintId: "spr-003", memberId: "tm-5", date: "2026-11-04", yesterday: "Dün", today: "Bugün", blockers: "" }),
  },
  normalizeAnalysis: {
    writes: true,
    prepare: (a) => a.updateAnalysis("anl-001", { title: "  Kirli analiz  " }),
    call: (a) => a.normalizeAnalysis("anl-001"),
  },
  normalizeSection: {
    writes: true,
    prepare: (a) => a.updateSection("anl-001", { ...createSeedState().analyses[0].sections[0], title: "  Kirli başlık  " }),
    call: (a) => a.normalizeSection("anl-001", "sec-001-1"),
  },
  resetDemoData: { writes: false, call: (a) => a.resetDemoData() },
  retryLoad: { writes: false, call: (a) => a.retryLoad() },
  retrySave: { writes: true, call: (a) => a.retrySave() },
  getCurrentRawData: { writes: false, call: (a) => a.getCurrentRawData() },
  listBackups: { writes: false, call: (a) => a.listBackups() },
  readBackup: { writes: false, call: (a) => a.readBackup("flowpilot.demo.v1.yedek.2026-01-01T00:00:00.000Z") },
  deleteBackup: { writes: false, call: (a) => a.deleteBackup("flowpilot.demo.v1.yedek.2026-01-01T00:00:00.000Z") },
} satisfies Record<keyof Actions, StoreRow>;

async function freshStore(): Promise<Actions> {
  vi.resetModules();
  return (await import("./store")).demoActions;
}

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("store işlemleri tarayıcı verisine talep yazmaz (spec 0008 PB-2)", () => {
  it("tablo store'un tüm işlemlerini kapsar (yeni işlem tabloya eklenmeden geçemez)", async () => {
    const actions = await freshStore();
    expect(Object.keys(STORE_ROWS).sort()).toEqual(Object.keys(actions).sort());
  });

  it.each(Object.entries(STORE_ROWS) as [string, StoreRow][])("%s", async (_name, row) => {
    const actions = await freshStore();
    row.prepare?.(actions);
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    row.call(actions);
    const writes = setItem.mock.calls.filter(([key]) => key === DEMO_STORAGE_KEY).map(([, value]) => JSON.parse(value));
    if (row.writes) expect(writes.length, "işlem depoya yazmalı (reddedilen işlem sahte yeşil verir)").toBeGreaterThan(0);
    else expect(writes).toEqual([]);
    for (const written of writes) expect(written).not.toHaveProperty("requests");
  });
});
