// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

// Testte router.refresh anında biter; "bekliyor" durumunu sabitlemek için useTransition'ın
// pending değeri dışarıdan zorlanabilir (diğer testlerde gerçek davranış).
const transition = vi.hoisted(() => ({ forcePending: false }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useTransition: () => {
      const [pending, start] = actual.useTransition();
      return [transition.forcePending || pending, start] as const;
    },
  };
});

const { LoadError } = await import("./load-error");

// Spec 0003, AC-5 / AC-9 — hata durumu ve "Tekrar dene".
beforeEach(() => {
  refresh.mockReset();
  transition.forcePending = false;
});
afterEach(cleanup);

describe("LoadError", () => {
  it("mesajı ekran okuyucuya duyurulan uyarı olarak gösterir", () => {
    render(<LoadError message="Projeler yüklenemedi" />);
    expect(screen.getByRole("alert").textContent).toContain("Projeler yüklenemedi");
  });

  it("Tekrar dene fareyle tıklanınca sayfayı yenilemeden sunucu verisini yeniden ister", () => {
    render(<LoadError message="Projeler yüklenemedi" />);
    fireEvent.click(screen.getByRole("button", { name: "Tekrar dene" }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("Tekrar dene klavyeyle odaklanır ve bir düğmedir (Enter/Space yerel düğme davranışı)", () => {
    render(<LoadError message="Projeler yüklenemedi" />);
    const button = screen.getByRole("button", { name: "Tekrar dene" });
    expect(button.tagName).toBe("BUTTON");
    button.focus();
    expect(document.activeElement).toBe(button);
    fireEvent.click(button); // Enter/Space yerel <button>'da click olayı üretir
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("beklerken odak düğmede kalır, durum duyurulur ve yeni tıklama yok sayılır (review I-1)", () => {
    transition.forcePending = true;
    render(<LoadError message="Projeler yüklenemedi" />);
    const button = screen.getByRole("button", { name: "Deneniyor…" });
    expect(button.hasAttribute("disabled")).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    button.focus();
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(refresh).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button);
  });

  it("backLink ile Projeler'e dönüş bağlantısı gösterir; varsayılan olarak göstermez", () => {
    const { rerender } = render(<LoadError message="Proje yüklenemedi" />);
    expect(screen.queryByRole("link", { name: "Projeler" })).toBeNull();
    rerender(<LoadError message="Proje yüklenemedi" backLink />);
    expect(screen.getByRole("link", { name: "Projeler" }).getAttribute("href")).toBe("/projeler");
  });
});
