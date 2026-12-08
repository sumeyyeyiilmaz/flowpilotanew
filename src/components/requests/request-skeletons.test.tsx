// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RequestListSkeleton } from "./request-skeletons";

// Spec 0005, AC-6 — yükleniyor iskeleti.
afterEach(cleanup);

describe("RequestListSkeleton", () => {
  it("aria-busy ve açıklayıcı etiket taşır; talep satırı veya hata göstermez", () => {
    render(<RequestListSkeleton />);
    const skeleton = screen.getByLabelText("Talepler yükleniyor");
    expect(skeleton.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
