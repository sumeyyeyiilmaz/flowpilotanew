/**
 * Projeler API istemcisi (spec 0003). Yalnızca sunucu tarafında (sayfalar ve `src/proxy.ts`)
 * çağrılır; tarayıcı API'ye doğrudan gitmez.
 *
 * Hiçbir zaman exception fırlatmaz: her sonuç `ok` / `not-found` / `error` olarak döner, böylece
 * çağıran hata durumunu kendisi gösterir (spec 0003, AC-5, AC-9).
 */
import { PROJECT_STATUSES, type Project } from "@/lib/domain/types";

/**
 * Varsayılan adres `localhost`, `127.0.0.1` değil: backend `AllowedHosts: "localhost"` ile
 * başka Host başlıklarını 400 ile reddeder (specs/backlog.md B-6). docs/conventions.md'deki
 * `127.0.0.1` tuzağı yalnızca PostgreSQL bağlantıları içindir.
 */
export const DEFAULT_API_URL = "http://localhost:5080";

/** Bu sürede yanıt gelmezse API'ye ulaşılamıyor sayılır (spec 0003, AC-5, AC-9). */
export const API_TIMEOUT_MS = 10_000;

export type ApiResult<T> = { kind: "ok"; data: T } | { kind: "error" };
export type ProjectResult = ApiResult<Project> | { kind: "not-found" };

function apiBaseUrl(): string {
  return (process.env.FLOWPILOT_API_URL || DEFAULT_API_URL).replace(/\/+$/, "");
}

const PROJECT_STRING_FIELDS = ["id", "code", "name", "description", "owner", "startDate", "targetDate"] as const;

/** API yanıtı güvenilmez girdidir: beklenen biçimde olmayan proje hata sayılır. */
function isProject(value: unknown): value is Project {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    PROJECT_STRING_FIELDS.every((field) => typeof record[field] === "string") &&
    (PROJECT_STATUSES as readonly unknown[]).includes(record.status)
  );
}

/** Yalnızca `Project` alanlarını taşır; API'nin ileride ekleyeceği alanlar arayüze sızmaz. */
function toProject(value: Project): Project {
  return {
    id: value.id,
    code: value.code,
    name: value.name,
    description: value.description,
    owner: value.owner,
    status: value.status,
    startDate: value.startDate,
    targetDate: value.targetDate,
  };
}

type RawResponse = { kind: "ok"; body: unknown } | { kind: "not-found" } | { kind: "error" };

/** GET isteği: zaman aşımı gövdenin okunmasını da kapsar; ağ ve ayrıştırma hataları `error` olur. */
async function getJson(path: string): Promise<RawResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(`${apiBaseUrl()}${path}`, {
      cache: "no-store", // her açılış güncel veri (spec 0003, AC-2)
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (response.status === 404) return { kind: "not-found" };
    if (!response.ok) return { kind: "error" };
    return { kind: "ok", body: await response.json() };
  } catch {
    return { kind: "error" };
  } finally {
    clearTimeout(timer);
  }
}

/** Tüm projeler, API'nin verdiği sırayla (koda göre artan). */
export async function fetchProjects(): Promise<ApiResult<Project[]>> {
  const result = await getJson("/api/projects");
  if (result.kind !== "ok") return { kind: "error" }; // liste uç noktasında 404 beklenmez
  if (!Array.isArray(result.body) || !result.body.every(isProject)) return { kind: "error" };
  return { kind: "ok", data: result.body.map(toProject) };
}

/** Tek proje; API'de yoksa `not-found`. */
export async function fetchProject(id: string): Promise<ProjectResult> {
  const result = await getJson(`/api/projects/${encodeURIComponent(id)}`);
  if (result.kind !== "ok") return result;
  if (!isProject(result.body)) return { kind: "error" };
  return { kind: "ok", data: toProject(result.body) };
}
