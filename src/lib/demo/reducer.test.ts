import { describe, expect, it } from "vitest";
import type { RequestType } from "../domain/types";
import { demoReducer, type ActionMeta, type NewAnalysisInput } from "./reducer";
import { DEFAULT_SECTIONS_BY_REQUEST_TYPE } from "./section-presets";
import { createSeedState } from "./seed";

// Spec 0006 AC-6 — analiz sunucudaki talep için oluşturulur; talep tarayıcı kopyasında aranmaz.
let counter = 0;
const meta: ActionMeta = { now: "2026-12-08T09:00:00.000Z", newId: () => `id-${++counter}` };

const input = (overrides: Partial<NewAnalysisInput> = {}): NewAnalysisInput => ({
  requestId: "srv-001", // yalnızca sunucuda bulunan talep
  requestType: "change",
  title: "Sunucu talebinin analizi",
  author: "Demo Analist",
  usePresetSections: true,
  ...overrides,
});

const create = (overrides: Partial<NewAnalysisInput> = {}) => {
  const state = createSeedState();
  return { state, next: demoReducer(state, { type: "analysis/create", meta, input: input(overrides) }) };
};

describe("analysis/create (AC-6)", () => {
  it("tarayıcı verisinde olmayan sunucu talebi için analiz oluşturur", () => {
    const { state, next } = create();
    expect(state).not.toHaveProperty("requests"); // talepler tarayıcıda yok (spec 0007)
    expect(next.analyses).toHaveLength(state.analyses.length + 1);
    expect(next.analyses.at(-1)).toMatchObject({ requestId: "srv-001", title: "Sunucu talebinin analizi", status: "Taslak" });
    expect(next).not.toHaveProperty("requests"); // analiz talep kopyası eklemez
  });

  it.each<RequestType>(["new", "change"])("önerilen bölümler verilen talep türüne (%s) göre gelir", (requestType) => {
    const { next } = create({ requestType });
    const sections = next.analyses.at(-1)?.sections ?? [];
    expect(sections.map((s) => [s.title, s.kind])).toEqual(
      DEFAULT_SECTIONS_BY_REQUEST_TYPE[requestType].map((p) => [p.title, p.kind])
    );
  });

  it("önerilen bölümler istenmezse analiz boş başlar", () => {
    const { next } = create({ usePresetSections: false });
    expect(next.analyses.at(-1)?.sections).toEqual([]);
  });

  it("tanımsız talep türü veya boş talep kimliği reddedilir", () => {
    const bad = create({ requestType: "bug" as RequestType });
    expect(bad.next).toBe(bad.state);
    const empty = create({ requestId: "" });
    expect(empty.next).toBe(empty.state);
  });
});
