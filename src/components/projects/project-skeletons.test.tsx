// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ProjectDetailSkeleton, ProjectListSkeleton } from "./project-skeletons";

// Spec 0003, AC-6 — yükleniyor durumu.
afterEach(cleanup);

describe("proje iskeletleri", () => {
  it.each([
    ["liste", ProjectListSkeleton, "Projeler yükleniyor"],
    ["detay", ProjectDetailSkeleton, "Proje yükleniyor"],
  ])("%s iskeleti aria-busy ve açıklayıcı etiket taşır", (_label, Skeleton, name) => {
    render(<Skeleton />);
    const region = screen.getByLabelText(name);
    expect(region.getAttribute("aria-busy")).toBe("true");
  });
});
