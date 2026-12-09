// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import { DEMO_STORAGE_KEY } from "@/lib/demo/storage";
import { demoActions } from "@/lib/demo/store";
import type { WorkItem, WorkRequest } from "@/lib/domain/types";
import { WorkItemDialog } from "./work-item-dialog";
import { seedRequests } from "@/test/seed-requests";

// Spec 0006 — iş formu: talep seçenekleri sunucudan (prop); talepler okunamazsa bağlantılar devre dışı.
const seed = createSeedState();
const req = (id: string) => seedRequests.find((r) => r.id === id)!;
const serverOnly: WorkRequest = { ...req("tlp-001"), id: "srv-001", code: "TLP-007", title: "Sunucuda oluşturulan talep" };
const onSaved = vi.fn();

beforeEach(() => {
  window.localStorage.clear();
  demoActions.resetDemoData();
  onSaved.mockReset();
});
afterEach(cleanup);

function renderForm(requests: WorkRequest[] | null, item: WorkItem | null = null) {
  render(<WorkItemDialog open onOpenChange={() => {}} projectId="prj-101" item={item} requests={requests} onSaved={onSaved} />);
  return within(screen.getByRole("dialog"));
}

const requestOptions = (form: ReturnType<typeof renderForm>) =>
  within(form.getByLabelText("Talep")).getAllByRole("option").map((o) => o.textContent);

const storedItems = (): WorkItem[] => JSON.parse(window.localStorage.getItem(DEMO_STORAGE_KEY) ?? "{}").workItems ?? [];
const seedItem = (id: string) => seed.workItems.find((w) => w.id === id)!;

describe("WorkItemDialog — sunucu talepleri (AC-9)", () => {
  it("talep seçenekleri seçili projenin sunucudaki talepleridir; başka proje ve yalnızca tarayıcıdaki talep yok", () => {
    // tlp-002 yalnızca tarayıcıda; tlp-003 başka projede (prj-104).
    const form = renderForm([req("tlp-001"), req("tlp-003"), serverOnly]);
    expect(requestOptions(form)).toEqual(["Talep yok", `${req("tlp-001").code} · ${req("tlp-001").title}`, "TLP-007 · Sunucuda oluşturulan talep"]);
  });

  it("gereksinim seçenekleri sunucudaki taleplere göre süzülür", () => {
    const form = renderForm([req("tlp-001")]); // tlp-002 (req-004, req-005) sunucuda yok
    const shown = within(form.getByLabelText("Gereksinimler")).getAllByRole("checkbox").map((c) => c.parentElement?.textContent ?? "");
    const codes = (ids: string[]) => ids.map((id) => seed.requirements.find((r) => r.id === id)!.code);
    for (const code of codes(["req-001", "req-002", "req-003"])) expect(shown.some((t) => t.includes(code))).toBe(true);
    for (const code of codes(["req-004", "req-005"])) expect(shown.some((t) => t.includes(code))).toBe(false);
  });

  it("sunucuda oluşturulmuş talebe bağlı iş kaydedilir", async () => {
    const form = renderForm([...seedRequests, serverOnly]);
    fireEvent.change(form.getByLabelText("Başlık"), { target: { value: "Sunucu talebinin işi" } });
    fireEvent.change(form.getByLabelText("Talep"), { target: { value: "srv-001" } });
    await act(async () => fireEvent.click(form.getByRole("button", { name: "Backlog'a ekle" })));

    expect(form.queryByRole("alert")).toBeNull();
    expect(onSaved).toHaveBeenCalledWith("İş Product Backlog'a eklendi.");
    expect(storedItems().find((w) => w.title === "Sunucu talebinin işi")).toMatchObject({ requestId: "srv-001", projectId: "prj-101" });
  });
});

describe("WorkItemDialog — talepler okunamadı (AC-10, G2)", () => {
  it("dört bağlantı alanı devre dışıdır ve 'Talepler yüklenemedi' açıklamasına bağlıdır; bağlantısız iş kaydedilir", async () => {
    const form = renderForm(null);
    const note = form.getByText(/Talepler yüklenemedi/);
    const controls = [form.getByLabelText("Talep"), form.getByLabelText("Analiz")];
    fireEvent.change(form.getByLabelText("İş türü"), { target: { value: "Hata" } });
    controls.push(form.getByLabelText("Hata kaydı"));
    for (const control of controls) {
      expect((control as HTMLSelectElement).disabled).toBe(true);
      expect(control.getAttribute("aria-describedby")).toBe(note.id);
    }
    fireEvent.change(form.getByLabelText("İş türü"), { target: { value: "Story" } });
    expect(form.getByText("Gereksinimler talepler yüklenemediği için gösterilemiyor.")).toBeTruthy();

    fireEvent.change(form.getByLabelText("Başlık"), { target: { value: "Bağlantısız iş" } });
    await act(async () => fireEvent.click(form.getByRole("button", { name: "Backlog'a ekle" })));
    expect(onSaved).toHaveBeenCalledWith("İş Product Backlog'a eklendi.");
    expect(storedItems().find((w) => w.title === "Bağlantısız iş")).toMatchObject({ requirementIds: [] });
    expect(storedItems().find((w) => w.title === "Bağlantısız iş")?.requestId).toBeUndefined();
  });

  it("bağlantılı iş düzenlenip kaydedilince bağlantıları değişmeden kalır (G2)", async () => {
    const before = seedItem("pbi-010"); // tlp-001, req-001 + req-002
    const form = renderForm(null, before);
    expect((form.getByLabelText("Talep") as HTMLSelectElement).value).toBe("tlp-001");
    const checkboxes = within(form.getByLabelText("Gereksinimler")).getAllByRole("checkbox") as HTMLInputElement[];
    expect(checkboxes.filter((c) => c.checked)).toHaveLength(2);
    for (const box of checkboxes) expect(box.disabled).toBe(true);

    fireEvent.change(form.getByLabelText("Başlık"), { target: { value: "Yeni başlık" } });
    await act(async () => fireEvent.click(form.getByRole("button", { name: "Değişiklikleri kaydet" })));

    expect(form.queryByRole("alert")).toBeNull();
    expect(storedItems().find((w) => w.id === "pbi-010")).toMatchObject({
      title: "Yeni başlık", requestId: before.requestId, requirementIds: before.requirementIds,
    });
  });
});

describe("WorkItemDialog — talepler okunamazken hata bağlantılı iş (review L-2)", () => {
  // pbi-008: "Hata" türü, bug-001'e bağlı, spr-003'te (Aktif → kilitli değil).
  const createDefectItem = (): WorkItem => seedItem("pbi-008");

  it("İş türü devre dışıdır ve nota bağlıdır; kayıtta tür ve hata bağlantısı korunur", async () => {
    const before = createDefectItem();
    expect(before).toMatchObject({ type: "Hata" });
    expect(before.defectId).toBeTruthy();
    const form = renderForm(null, before);
    const typeSelect = form.getByLabelText("İş türü") as HTMLSelectElement;
    expect(typeSelect.disabled).toBe(true);
    expect(typeSelect.getAttribute("aria-describedby")).toBe(form.getByText(/Talepler yüklenemedi/).id);

    fireEvent.change(form.getByLabelText("Başlık"), { target: { value: "Hata işi yeni başlık" } });
    await act(async () => fireEvent.click(form.getByRole("button", { name: "Değişiklikleri kaydet" })));
    expect(storedItems().find((w) => w.id === before.id)).toMatchObject({
      title: "Hata işi yeni başlık", type: "Hata", defectId: before.defectId,
    });
  });

  it("talepler okunabiliyorsa ya da işin hata bağlantısı yoksa İş türü değiştirilebilir", () => {
    const withDefect = createDefectItem();
    expect((renderForm(seedRequests, withDefect).getByLabelText("İş türü") as HTMLSelectElement).disabled).toBe(false);
    cleanup();
    const plain = renderForm(null, seedItem("pbi-013")).getByLabelText("İş türü") as HTMLSelectElement;
    expect(plain.disabled).toBe(false);
    expect(plain.getAttribute("aria-describedby")).toBeNull();
  });
});

describe("WorkItemDialog — sunucuda bulunmayan talep bağlantısı (G1)", () => {
  it("'Talep bulunamadı' olarak görünür, değiştirilmezse korunur ve kayıt reddedilmez", async () => {
    const before = seedItem("pbi-010");
    const form = renderForm(seedRequests.filter((r) => r.id !== "tlp-001"), before);
    const select = form.getByLabelText("Talep") as HTMLSelectElement;
    expect(select.value).toBe("tlp-001");
    expect(select.selectedOptions[0].textContent).toBe("Talep bulunamadı");

    fireEvent.change(form.getByLabelText("Başlık"), { target: { value: "Yetim bağlantılı iş" } });
    await act(async () => fireEvent.click(form.getByRole("button", { name: "Değişiklikleri kaydet" })));

    expect(form.queryByRole("alert")).toBeNull();
    expect(storedItems().find((w) => w.id === "pbi-010")).toMatchObject({
      title: "Yetim bağlantılı iş", requestId: "tlp-001", requirementIds: before.requirementIds,
    });
  });

  it("talep değiştirilince işin eski (sunucuda talebi olmayan) gereksinimleri seçenek olarak kalmaz (review L-1)", () => {
    const before = seedItem("pbi-010"); // tlp-001 → req-001, req-002
    const form = renderForm(seedRequests.filter((r) => r.id !== "tlp-001"), before);
    const codes = before.requirementIds.map((id) => seed.requirements.find((r) => r.id === id)!.code);
    const shown = () =>
      within(form.getByLabelText("Gereksinimler")).queryAllByRole("checkbox").map((c) => c.parentElement?.textContent ?? "");
    for (const code of codes) expect(shown().some((t) => t.includes(code))).toBe(true);

    fireEvent.change(form.getByLabelText("Talep"), { target: { value: "tlp-002" } });
    for (const code of codes) expect(shown().some((t) => t.includes(code))).toBe(false);

    fireEvent.change(form.getByLabelText("Talep"), { target: { value: "tlp-001" } });
    for (const code of codes) expect(shown().some((t) => t.includes(code))).toBe(true);
  });

  it("talep 'Talep yok' yapılınca eski gereksinimler seçimden de çıkar; kayıt başarılı, bağlantılar boş (review L-3)", async () => {
    const before = seedItem("pbi-010"); // tlp-001 → req-001, req-002; tlp-001 sunucuda yok
    const form = renderForm(seedRequests.filter((r) => r.id !== "tlp-001"), before);
    fireEvent.change(form.getByLabelText("Talep"), { target: { value: "" } });
    const shown = within(form.getByLabelText("Gereksinimler")).queryAllByRole("checkbox").map((c) => c.parentElement?.textContent ?? "");
    for (const id of before.requirementIds) {
      expect(shown.some((t) => t.includes(seed.requirements.find((r) => r.id === id)!.code))).toBe(false);
    }

    await act(async () => fireEvent.click(form.getByRole("button", { name: "Değişiklikleri kaydet" })));
    expect(form.queryByRole("alert")).toBeNull();
    const stored = storedItems().find((w) => w.id === "pbi-010");
    expect(stored?.requestId ?? null).toBeNull();
    expect(stored?.requirementIds).toEqual([]);
  });

  it("sunucuda bulunmayan talep yeni bağlantı olarak seçilemez", () => {
    const form = renderForm(seedRequests.filter((r) => r.id !== "tlp-001"), seedItem("pbi-013")); // bağlantısız iş
    expect(requestOptions(form).some((t) => t?.includes(req("tlp-001").code) || t === "Talep bulunamadı")).toBe(false);
  });
});
