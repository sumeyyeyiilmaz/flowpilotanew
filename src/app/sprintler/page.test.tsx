// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSeedState } from "@/lib/demo/seed";
import type { WorkRequest } from "@/lib/domain/types";

// Spec 0006 — Sprint planlama sayfasının sunucu bölümü: talepler API'den; okunamazsa ekran yine açılır.
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));
vi.mock("@/components/agile/planning-workspace", () => ({
  PlanningWorkspace: ({ requests }: { requests: WorkRequest[] | null }) => (
    <div data-testid="planlama">{requests === null ? "talepler-yok" : requests.map((r) => r.id).join(",")}</div>
  ),
}));

const { PlanningSection } = await import("./page");

const seed = createSeedState();
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Sprint planlama sayfası", () => {
  it("sunucudaki talepleri planlama ekranına verir (AC-9)", async () => {
    const serverOnly = { ...seed.requests[0], id: "srv-001", code: "TLP-007" };
    fetchMock.mockImplementation(async () => new Response(JSON.stringify([seed.requests[0], serverOnly]), { status: 200 }));
    render(await PlanningSection());

    expect(screen.getByTestId("planlama").textContent).toBe(`${seed.requests[0].id},srv-001`);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/requests$/);
  });

  it.each([
    ["ulaşılamıyor", () => fetchMock.mockRejectedValue(new TypeError("fetch failed"))],
    ["5xx", () => fetchMock.mockImplementation(async () => new Response(JSON.stringify(seed.requests), { status: 500 }))],
    ["bozuk yanıt", () => fetchMock.mockImplementation(async () => new Response("{bozuk", { status: 200 }))],
  ])("talepler %s iken ekran yine açılır; talepler yok (null) olarak verilir (AC-10)", async (_label, arrange) => {
    arrange();
    render(await PlanningSection());

    expect(screen.getByTestId("planlama").textContent).toBe("talepler-yok");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
