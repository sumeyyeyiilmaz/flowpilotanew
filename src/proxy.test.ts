import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

/** Proxy'yi bir proje detay adresiyle çağırır. */
function callProxy(path: string) {
  return proxy(new NextRequest(`http://localhost${path}`));
}

describe("proxy — /projeler/:projeId durum kodu", () => {
  it("var olan proje kimliğinde isteği geçirir (404 değil)", () => {
    expect(callProxy("/projeler/prj-101").status).not.toBe(404);
  });

  it("bilinmeyen proje kimliğinde 404 döndürür", () => {
    expect(callProxy("/projeler/bilinmeyen").status).toBe(404);
  });

  // BUG-001: bozuk yüzde kodlaması decodeURIComponent'te URIError fırlatıyor → HTTP 500.
  it("bozuk yüzde kodlamasında (%E0%A4%A) hata fırlatmadan 404 döndürür", () => {
    expect(callProxy("/projeler/%E0%A4%A").status).toBe(404);
  });
});
