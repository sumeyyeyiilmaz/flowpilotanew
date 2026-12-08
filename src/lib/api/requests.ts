/**
 * Talepler API istemcisi (spec 0005, spec 0006). Yalnızca sunucu tarafında (sayfalar ve sunucu
 * eylemleri) çağrılır; tarayıcı API'ye doğrudan gitmez.
 *
 * Hiçbir zaman exception fırlatmaz. Okuma `ok` / `error`, yazma `ok` / `invalid` (alan → Türkçe
 * mesaj, sunucunun ValidationProblem yanıtından) / `error` döner (spec 0005, AC-5, AC-9, AC-10).
 */
import {
  IMPACT_LEVELS,
  PRIORITIES,
  REQUEST_STATUSES,
  REQUEST_TYPES,
  type ChangeDetails,
  type NewWorkDetails,
  type Priority,
  type RequestStatus,
  type RequestType,
  type WorkRequest,
} from "@/lib/domain/types";
import { getJson, sendJson, type ApiResult } from "./http";

/** Oluşturmada gönderilen alanlar; kimlik, kod ve zamanları sunucu belirler. */
export type RequestCreateInput = {
  projectId: string;
  type: RequestType;
  title: string;
  description: string;
  requester: string;
  priority: Priority;
  status: RequestStatus;
  details: NewWorkDetails | ChangeDetails;
};

/** Düzenlemede yalnızca değişen alanlar gönderilir (plan 0005, R4). */
export type RequestChanges = Partial<
  Pick<RequestCreateInput, "projectId" | "type" | "title" | "description" | "priority" | "status">
>;

/**
 * Talepler ekranının kayıt eylemlerinin sonucu ve imzası (sunucu eylemleri `src/app/talepler/actions.ts`;
 * sayfa bunları bileşenlere prop olarak verir — bileşenler `app/`'i import etmez, review L-4).
 */
export type SaveRequestResult =
  | { kind: "ok"; id: string; code: string }
  | { kind: "invalid"; errors: Record<string, string> }
  | { kind: "error" };

export type RequestSaveActions = {
  create: (input: RequestCreateInput) => Promise<SaveRequestResult>;
  update: (id: string, changes: RequestChanges) => Promise<SaveRequestResult>;
};

export type RequestWriteResult =
  | { kind: "ok"; data: WorkRequest }
  | { kind: "invalid"; errors: Record<string, string> }
  | { kind: "error" };

const STRING_FIELDS = ["id", "code", "projectId", "title", "description", "requester", "createdAt", "updatedAt"] as const;
const NEW_WORK_FIELDS = ["businessGoal", "targetUsers", "expectedBenefit"] as const;
const CHANGE_TEXT_FIELDS = ["affectedSystem", "currentBehavior", "desiredBehavior", "changeReason"] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const oneOf = (values: readonly string[], value: unknown) => typeof value === "string" && values.includes(value);

function hasValidDetails(type: unknown, details: unknown): boolean {
  if (!isRecord(details)) return false;
  if (type === "new") return NEW_WORK_FIELDS.every((field) => typeof details[field] === "string");
  return (
    CHANGE_TEXT_FIELDS.every((field) => typeof details[field] === "string") &&
    oneOf(IMPACT_LEVELS, details.impactLevel)
  );
}

/** API yanıtı güvenilmez girdidir: beklenen biçimde veya değerde olmayan talep hata sayılır (R6). */
function isWorkRequest(value: unknown): value is WorkRequest {
  if (!isRecord(value)) return false;
  return (
    STRING_FIELDS.every((field) => typeof value[field] === "string") &&
    (value.dueDate === undefined || typeof value.dueDate === "string") &&
    oneOf(REQUEST_TYPES, value.type) &&
    oneOf(PRIORITIES, value.priority) &&
    oneOf(REQUEST_STATUSES, value.status) &&
    hasValidDetails(value.type, value.details)
  );
}

/** Yalnızca `WorkRequest` alanlarını taşır; API'nin ileride ekleyeceği alanlar arayüze sızmaz. */
function toWorkRequest(value: WorkRequest): WorkRequest {
  const base = {
    id: value.id,
    code: value.code,
    projectId: value.projectId,
    title: value.title,
    description: value.description,
    requester: value.requester,
    priority: value.priority,
    status: value.status,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    ...(value.dueDate !== undefined ? { dueDate: value.dueDate } : {}),
  };
  if (value.type === "new") {
    const { businessGoal, targetUsers, expectedBenefit } = value.details;
    return { ...base, type: "new", details: { businessGoal, targetUsers, expectedBenefit } };
  }
  const { affectedSystem, currentBehavior, desiredBehavior, changeReason, impactLevel } = value.details;
  return {
    ...base,
    type: "change",
    details: { affectedSystem, currentBehavior, desiredBehavior, changeReason, impactLevel },
  };
}

/** ValidationProblem `errors` nesnesi: alan → mesaj dizisi; her alanın ilk mesajı alınır. */
function toFieldErrors(body: unknown): Record<string, string> | null {
  if (!isRecord(body) || !isRecord(body.errors)) return null;
  const errors: Record<string, string> = {};
  for (const [field, messages] of Object.entries(body.errors)) {
    const first = Array.isArray(messages) ? messages[0] : messages;
    if (typeof first === "string" && first.trim()) errors[field] = first;
  }
  return Object.keys(errors).length > 0 ? errors : null;
}

async function write(method: "POST" | "PATCH", path: string, body: unknown): Promise<RequestWriteResult> {
  const result = await sendJson(method, path, body);
  if (result.kind === "invalid") {
    const errors = toFieldErrors(result.body);
    return errors ? { kind: "invalid", errors } : { kind: "error" };
  }
  if (result.kind !== "ok" || !isWorkRequest(result.body)) return { kind: "error" };
  return { kind: "ok", data: toWorkRequest(result.body) };
}

/** Tüm talepler, API'nin verdiği sırayla. */
export async function fetchRequests(): Promise<ApiResult<WorkRequest[]>> {
  const result = await getJson("/api/requests");
  if (result.kind !== "ok") return { kind: "error" }; // liste uç noktasında 404 beklenmez
  if (!Array.isArray(result.body) || !result.body.every(isWorkRequest)) return { kind: "error" };
  return { kind: "ok", data: result.body.map(toWorkRequest) };
}

export type RequestResult = ApiResult<WorkRequest> | { kind: "not-found" };

/** Tek talep; API'de yoksa `not-found` (spec 0006, AC-7). */
export async function fetchRequest(id: string): Promise<RequestResult> {
  const result = await getJson(`/api/requests/${encodeURIComponent(id)}`);
  if (result.kind !== "ok") return result;
  if (!isWorkRequest(result.body)) return { kind: "error" };
  return { kind: "ok", data: toWorkRequest(result.body) };
}

export function createRequest(input: RequestCreateInput): Promise<RequestWriteResult> {
  return write("POST", "/api/requests", input);
}

/** Bulunamayan talep (404) genel hata olarak döner (spec 0005, G4). */
export function updateRequest(id: string, changes: RequestChanges): Promise<RequestWriteResult> {
  return write("PATCH", `/api/requests/${encodeURIComponent(id)}`, changes);
}
