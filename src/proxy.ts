import { NextResponse, type NextRequest } from "next/server";
import { fetchProject } from "@/lib/api/projects";

/**
 * Bilinmeyen proje kimliklerinde gerçek HTTP 404 döndürür.
 *
 * Partial Prefetching açıkken dinamik proje sayfası uygulama kabuğunu önceden gönderir;
 * sayfa içindeki notFound() çalıştığında durum kodu artık 200 olarak kalır (soft 404).
 * Proxy, sayfa çizilmeden önce çalıştığı için durum kodunu belirleyebilir.
 *
 * Bilinen-kimlik kararı API'deki veriye dayanır (spec 0003, AC-8). API'ye ulaşılamıyorsa veya
 * hata dönerse kimlik "bulunamadı" sayılmaz: istek geçer, hata durumunu sayfa gösterir (AC-9).
 */

/** Hiçbir rotayla eşleşmeyen iç adres: Next.js burada standart 404 sayfasını üretir. */
const NOT_FOUND_PATH = "/__flowpilot-bulunamadi";

/**
 * Bozuk yüzde kodlamasında (ör. "%E0%A4%A") hata fırlatmak yerine null döndürür (BUG-001).
 * Çözülemeyen bir kimlik hiçbir projeye karşılık gelemez; çağıran onu bilinmeyen kimlik sayar.
 */
function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch (error) {
    if (error instanceof URIError) return null;
    throw error;
  }
}

function notFoundResponse(request: NextRequest) {
  // Adres çubuğundaki URL değişmez; içerik 404 sayfası olur.
  return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url), { status: 404 });
}

export async function proxy(request: NextRequest) {
  const segments = request.nextUrl.pathname.split("/").filter(Boolean); // ["projeler", "<id>"]
  const projectId = safeDecode(segments[1] ?? "");

  // Çözülemeyen kimlik API'ye hiç gönderilmez.
  if (projectId === null) return notFoundResponse(request);

  const result = await fetchProject(projectId);
  return result.kind === "not-found" ? notFoundResponse(request) : NextResponse.next();
}

export const config = {
  // Yalnızca proje detay adresleri; diğer sayfalar, statik dosyalar ve varlıklar etkilenmez.
  matcher: "/projeler/:projeId",
};
