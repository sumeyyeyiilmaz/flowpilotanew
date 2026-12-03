// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const { LoadError } = await import("./load-error");

// Spec 0003, AC-5 / AC-9 — hata durumu ve "Tekrar dene".
beforeEach(() => refresh.mockReset());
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

  it("backLink ile Projeler'e dönüş bağlantısı gösterir; varsayılan olarak göstermez", () => {
    const { rerender } = render(<LoadError message="Proje yüklenemedi" />);
    expect(screen.queryByRole("link", { name: "Projeler" })).toBeNull();
    rerender(<LoadError message="Proje yüklenemedi" backLink />);
    expect(screen.getByRole("link", { name: "Projeler" }).getAttribute("href")).toBe("/projeler");
  });
});
