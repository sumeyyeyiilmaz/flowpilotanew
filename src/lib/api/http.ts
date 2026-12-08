/**
 * API'ye giden ortak HTTP katmanı (spec 0003, spec 0005). Yalnızca sunucu tarafında (sayfalar,
 * sunucu eylemleri ve `src/proxy.ts`) çağrılır; tarayıcı API'ye doğrudan gitmez.
 *
 * Hiçbir zaman exception fırlatmaz: ağ hatası, zaman aşımı ve ayrıştırma hatası `error` olur.
 */

/**
 * Varsayılan adres `localhost`, `127.0.0.1` değil: backend `AllowedHosts: "localhost"` ile
 * başka Host başlıklarını 400 ile reddeder (specs/backlog.md B-6). docs/conventions.md'deki
 * `127.0.0.1` tuzağı yalnızca PostgreSQL bağlantıları içindir.
 */
export const DEFAULT_API_URL = "http://localhost:5080";

/** Bu sürede yanıt gelmezse API'ye ulaşılamıyor sayılır (spec 0003 AC-5/AC-9, spec 0005 AC-5/AC-10). */
export const API_TIMEOUT_MS = 10_000;

export type ApiResult<T> = { kind: "ok"; data: T } | { kind: "error" };

export type RawResponse = { kind: "ok"; body: unknown } | { kind: "not-found" } | { kind: "error" };

/** Yazma yanıtı: 400 gövdesi `invalid` olarak, çağıranın alan hatalarını okuması için taşınır. */
export type RawWriteResponse =
  | { kind: "ok"; body: unknown }
  | { kind: "invalid"; body: unknown }
  | { kind: "error" };

function apiBaseUrl(): string {
  return (process.env.FLOWPILOT_API_URL || DEFAULT_API_URL).replace(/\/+$/, "");
}

/** Zaman aşımı gövdenin okunmasını da kapsar. */
async function request<T>(
  path: string,
  init: RequestInit,
  read: (response: Response) => Promise<T>
): Promise<T | { kind: "error" }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(`${apiBaseUrl()}${path}`, {
      ...init,
      cache: "no-store", // her açılış ve her yazma güncel veriyle (spec 0003 AC-2, spec 0005 AC-2)
      signal: controller.signal,
    });
    return await read(response);
  } catch {
    return { kind: "error" };
  } finally {
    clearTimeout(timer);
  }
}

/** GET isteği; 404 `not-found`, diğer 2xx dışı yanıtlar `error`. */
export function getJson(path: string): Promise<RawResponse> {
  return request<RawResponse>(path, { headers: { Accept: "application/json" } }, async (response) => {
    if (response.status === 404) return { kind: "not-found" };
    if (!response.ok) return { kind: "error" };
    return { kind: "ok", body: await response.json() };
  });
}

/** POST/PATCH isteği; 400 `invalid` (gövdesiyle), diğer 2xx dışı yanıtlar `error`. */
export function sendJson(method: "POST" | "PATCH", path: string, body: unknown): Promise<RawWriteResponse> {
  return request<RawWriteResponse>(
    path,
    {
      method,
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    async (response) => {
      if (response.status === 400) return { kind: "invalid", body: await response.json() };
      if (!response.ok) return { kind: "error" };
      return { kind: "ok", body: await response.json() };
    }
  );
}
