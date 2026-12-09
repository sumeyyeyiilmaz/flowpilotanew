// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_CHANGE_DETAILS, EMPTY_NEW_WORK_DETAILS } from "@/lib/demo/reducer";
import { createSeedState } from "@/lib/demo/seed";
import type { Project, WorkRequest } from "@/lib/domain/types";
import { seedRequests } from "@/test/seed-requests";

// Spec 0005 — talep formu sunucu eylemleriyle kaydeder (AC-3, AC-7–AC-10).
const actions = { createRequestAction: vi.fn(), updateRequestAction: vi.fn() };

const { RequestFormDialog, SAVE_ERROR } = await import("./request-form-dialog");

const seed = createSeedState();
const serverProject: Project = { ...seed.projects[0], id: "prj-900", code: "PRJ-900", name: "Yalnızca sunucuda" };
const projects = [...seed.projects, serverProject];
const editing = seedRequests.find((r) => r.type === "new")!;

const onSaved = vi.fn();
const onOpenChange = vi.fn();

beforeEach(() => {
  window.localStorage.clear();
  actions.createRequestAction.mockReset();
  actions.updateRequestAction.mockReset();
  onSaved.mockReset();
  onOpenChange.mockReset();
});
afterEach(cleanup);

function renderDialog(request: WorkRequest | null = null) {
  return render(
    <RequestFormDialog
      open
      onOpenChange={onOpenChange}
      request={request}
      projects={projects}
      actions={{ create: actions.createRequestAction, update: actions.updateRequestAction }}
      onSaved={onSaved}
    />
  );
}

const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement | HTMLSelectElement;

function fillValidCreate(type: "new" | "change" = "new", projectId = serverProject.id) {
  fireEvent.change(field("Başlık"), { target: { value: "  Sunucuya kaydedilen talep  " } });
  fireEvent.change(field("Açıklama"), { target: { value: "Sunucuya kaydedilen talebin açıklaması" } });
  fireEvent.change(field("Proje"), { target: { value: projectId } });
  fireEvent.click(screen.getByRole("radio", { name: new RegExp(type === "new" ? "Yeni iş ihtiyacı" : "Mevcut Sistem Değişikliği") }));
}

function submit() {
  fireEvent.submit(screen.getByRole("dialog").querySelector("form")!);
}

/** Çözülmesi testin elinde olan söz (kayıt sürerken durumu sabitlemek için). */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe("Oluşturma (AC-3, AC-7)", () => {
  it("proje seçenekleri sunucu projeleridir; yalnızca sunucudaki proje de seçilebilir", () => {
    renderDialog();
    const options = Array.from((field("Proje") as HTMLSelectElement).options).map((o) => o.value);
    expect(options).toEqual(["", ...projects.map((p) => p.id)]);
  });

  it.each([
    ["new", EMPTY_NEW_WORK_DETAILS],
    ["change", EMPTY_CHANGE_DETAILS],
  ] as const)("geçerli %s talebi sunucu eylemiyle oluşturur ve sunucunun kodunu bildirir", async (type, details) => {
    actions.createRequestAction.mockResolvedValue({ kind: "ok", id: "srv-1", code: "TLP-007" });
    renderDialog();
    fillValidCreate(type);
    await act(async () => submit());

    expect(actions.createRequestAction).toHaveBeenCalledTimes(1);
    expect(actions.createRequestAction).toHaveBeenCalledWith({
      projectId: serverProject.id,
      type,
      title: "  Sunucuya kaydedilen talep  ",
      description: "Sunucuya kaydedilen talebin açıklaması",
      requester: "Demo Kullanıcı",
      priority: "Orta",
      status: "Taslak",
      details,
    });
    expect(onSaved).toHaveBeenCalledWith({ mode: "create", id: "srv-1", code: "TLP-007" });
  });

  it("istemci doğrulaması geçmezse sunucuya gitmez (bugünkü davranış)", async () => {
    renderDialog();
    await act(async () => submit());
    expect(actions.createRequestAction).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("alanı düzeltin");
  });
});

describe("Düzenleme (AC-8)", () => {
  it("açıklama metni sunucuya kaydedildiğini söyler (G1)", () => {
    renderDialog(editing);
    expect(screen.getByText("Talep bilgilerini güncelleyin. Değişiklikler sunucuya kaydedilir.")).toBeTruthy();
    expect(screen.queryByText(/tarayıcıdaki demo verisine/)).toBeNull();
  });

  it("yalnızca değişen alanları gönderir ve sonucu bildirir", async () => {
    actions.updateRequestAction.mockResolvedValue({ kind: "ok", id: editing.id, code: editing.code });
    renderDialog(editing);
    fireEvent.change(field("Başlık"), { target: { value: "Güncellenen başlık" } });
    fireEvent.change(field("Durum"), { target: { value: "Testte" } });
    await act(async () => submit());

    expect(actions.updateRequestAction).toHaveBeenCalledWith(editing.id, { title: "Güncellenen başlık", status: "Testte" });
    expect(onSaved).toHaveBeenCalledWith({ mode: "edit", id: editing.id, code: editing.code });
  });

  it("hiçbir alan değişmeden kaydedilirse sunucuya gitmez, form bildirimsiz kapanır, hata yok (G2)", async () => {
    renderDialog(editing);
    await act(async () => submit());

    expect(actions.updateRequestAction).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Düzenleme — yalnızca boşluk değişikliği (G2, review L-2)", () => {
  it("başlık ve açıklamaya yalnızca kenar boşluğu eklenirse sunucuya gitmez, form bildirimsiz kapanır", async () => {
    renderDialog(editing);
    fireEvent.change(field("Başlık"), { target: { value: `  ${editing.title} ` } });
    fireEvent.change(field("Açıklama"), { target: { value: `${editing.description}   ` } });
    await act(async () => submit());

    expect(actions.updateRequestAction).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("gerçek bir değişiklikle birlikte gönderilen metin olduğu gibi gider (kırpma sunucuda)", async () => {
    actions.updateRequestAction.mockResolvedValue({ kind: "ok", id: editing.id, code: editing.code });
    renderDialog(editing);
    fireEvent.change(field("Başlık"), { target: { value: " Yeni başlık metni " } });
    await act(async () => submit());
    expect(actions.updateRequestAction).toHaveBeenCalledWith(editing.id, { title: " Yeni başlık metni " });
  });
});

describe("Sunucu alan hataları (AC-9)", () => {
  it("hata ilgili alanın altında, aria ile ilişkili gösterilir; odak ilk hatalı alana gider; değerler korunur", async () => {
    actions.createRequestAction.mockResolvedValue({
      kind: "invalid",
      errors: { status: "Geçersiz durum.", projectId: "Seçilen proje bulunamadı." },
    });
    renderDialog();
    fillValidCreate();
    await act(async () => submit());

    const project = field("Proje");
    expect(project.getAttribute("aria-invalid")).toBe("true");
    const describedBy = project.getAttribute("aria-describedby")!;
    expect(document.getElementById(describedBy)?.textContent).toBe("Seçilen proje bulunamadı.");
    const status = field("Durum");
    expect(document.getElementById(status.getAttribute("aria-describedby")!)?.textContent).toBe("Geçersiz durum.");
    expect(document.activeElement).toBe(project);
    expect(field("Başlık").value).toBe("  Sunucuya kaydedilen talep  ");
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});

describe("Kayıt hatası ve bekleme (AC-10)", () => {
  it.each([
    ["genel hata (404/409/5xx/zaman aşımı)", () => actions.createRequestAction.mockResolvedValue({ kind: "error" })],
    [
      "formda olmayan alan hatası",
      () => actions.createRequestAction.mockResolvedValue({ kind: "invalid", errors: { requester: "Talep sahibi en fazla 120 karakter olabilir." } }),
    ],
    ["Next sunucusuna ulaşılamıyor", () => actions.createRequestAction.mockRejectedValue(new TypeError("Failed to fetch"))],
  ])("%s → form açık, değerler korunur, genel uyarı gösterilir", async (_label, arrange) => {
    arrange();
    renderDialog();
    fillValidCreate();
    await act(async () => submit());

    expect(screen.getByRole("alert").textContent).toBe(SAVE_ERROR);
    expect(SAVE_ERROR).toBe("Talep kaydedilemedi. Lütfen tekrar deneyin.");
    expect(field("Başlık").value).toBe("  Sunucuya kaydedilen talep  ");
    expect(field("Proje").value).toBe(serverProject.id);
    expect(onSaved).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("düzenlenen talep sunucuda yoksa da genel uyarı gösterilir (G4)", async () => {
    actions.updateRequestAction.mockResolvedValue({ kind: "error" });
    renderDialog(editing);
    fireEvent.change(field("Başlık"), { target: { value: "Güncellenen başlık" } });
    await act(async () => submit());
    expect(screen.getByRole("alert").textContent).toBe(SAVE_ERROR);
  });

  it("kayıt sürerken Kaydet devre dışı ve Kaydediliyor… yazar; Vazgeç, Esc ve kapatma formu kapatmaz; art arda gönderim tek çağrı", async () => {
    const pending = deferred<unknown>();
    actions.createRequestAction.mockReturnValue(pending.promise);
    renderDialog();
    fillValidCreate();
    await act(async () => {
      submit();
      submit();
    });

    // Devre dışı: aria-disabled (odak düğmede kalır — review L-3); tıklamalar etkisizdir.
    const saveButton = screen.getByRole("button", { name: "Kaydediliyor…" });
    expect(saveButton.getAttribute("aria-disabled")).toBe("true");
    const cancelButton = screen.getByRole("button", { name: "Vazgeç" });
    expect(cancelButton.getAttribute("aria-disabled")).toBe("true");
    saveButton.focus();
    expect(document.activeElement).toBe(saveButton);
    await act(async () => fireEvent.click(saveButton));
    fireEvent.click(cancelButton);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    await act(async () => submit());
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(actions.createRequestAction).toHaveBeenCalledTimes(1);

    await act(async () => pending.resolve({ kind: "ok", id: "srv-1", code: "TLP-007" }));
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it("kayıt sürerken Analizleri aç bağlantısı formu kapatmaz ve sayfadan ayrılmaz (review L-1)", async () => {
    const pending = deferred<unknown>();
    actions.updateRequestAction.mockReturnValue(pending.promise);
    renderDialog(editing);
    fireEvent.change(field("Başlık"), { target: { value: "Güncellenen başlık" } });
    await act(async () => submit());

    const link = screen.getByRole("link", { name: "Analizleri aç" });
    expect(link.getAttribute("aria-disabled")).toBe("true");
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();

    await act(async () => pending.resolve({ kind: "error" }));
    expect(screen.getByRole("alert").textContent).toBe(SAVE_ERROR);
    expect(link.getAttribute("aria-disabled")).toBeNull();
  });

  it("kayıt bitince kapatma yeniden çalışır", async () => {
    actions.createRequestAction.mockResolvedValue({ kind: "error" });
    renderDialog();
    fillValidCreate();
    await act(async () => submit());
    fireEvent.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
