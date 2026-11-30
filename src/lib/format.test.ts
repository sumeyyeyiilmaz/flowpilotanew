import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatShortDate } from "./format";

describe("format — Europe/Istanbul ve tr-TR", () => {
  // 2026-11-27T21:30:00Z, İstanbul'da (UTC+3) 28 Kasım 00:30'dur; UTC'de ise hâlâ 27 Kasım.
  const istanbulNextDay = "2026-11-27T21:30:00.000Z";

  it("gün sınırını İstanbul saatine göre belirler", () => {
    expect(formatDate(istanbulNextDay)).toBe("28 Kasım 2026");
    expect(formatShortDate(istanbulNextDay)).toBe("28 Kas");
  });

  it("saati İstanbul saatine göre gösterir", () => {
    expect(formatDateTime(istanbulNextDay)).toContain("00:30");
  });

  it("çalışma ortamının saat dilimi test kurulumunda İstanbul'a sabitlenir", () => {
    expect(process.env.TZ).toBe("Europe/Istanbul");
    expect(new Date(istanbulNextDay).getDate()).toBe(28);
  });
});
