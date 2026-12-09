// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AnalysisSkeleton } from "./analysis-skeletons";

// Spec 0006, AC-5 — Analiz çalışma alanının yükleniyor iskeleti.
afterEach(cleanup);

describe("AnalysisSkeleton", () => {
  it("aria-busy ve açıklayıcı etiket taşır; başlık veya hata göstermez", () => {
    render(<AnalysisSkeleton />);
    const skeleton = screen.getByLabelText("Analiz çalışma alanı yükleniyor");
    expect(skeleton.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
