// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SprintStatusBadge, StoryPointBadge } from "./status-badges";

afterEach(cleanup);

describe("status-badges — bileşen testi katmanı", () => {
  it("SprintStatusBadge sprint durumunu kullanıcıya metin olarak gösterir", () => {
    render(<SprintStatusBadge status="Aktif" />);
    expect(screen.getByText("Aktif")).toBeTruthy();
  });

  it("StoryPointBadge tahmini olmayan işte '– SP' ve açıklayıcı başlık gösterir", () => {
    render(<StoryPointBadge points={null} />);
    expect(screen.getByTitle("Story Point tahmini yok").textContent).toBe("– SP");
  });

  it("StoryPointBadge tahmini olan işte puanı gösterir", () => {
    render(<StoryPointBadge points={8} />);
    expect(screen.getByText("8 SP")).toBeTruthy();
  });
});
