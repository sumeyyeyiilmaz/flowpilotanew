/**
 * Projeler API istemcisi (spec 0003). Yalnızca sunucu tarafında (sayfalar ve `src/proxy.ts`)
 * çağrılır; tarayıcı API'ye doğrudan gitmez.
 *
 * Hiçbir zaman exception fırlatmaz: her sonuç `ok` / `not-found` / `error` olarak döner, böylece
 * çağıran hata durumunu kendisi gösterir (spec 0003, AC-5, AC-9).
 */
import { PROJECT_STATUSES, type Project } from "@/lib/domain/types";
import { getJson, type ApiResult } from "./http";

export { API_TIMEOUT_MS, DEFAULT_API_URL, type ApiResult } from "./http";

export type ProjectResult = ApiResult<Project> | { kind: "not-found" };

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
