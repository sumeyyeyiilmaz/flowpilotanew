/**
 * Demo verisi şema geçişleri (saf fonksiyonlar). Hassas alan: "Veri saklama ve şema geçişi".
 *
 * v1 → v2: Agile koleksiyonları (teamMembers, workItems, sprints, dailyScrums) eklenir.
 * v2 → v3: Talepler çıkarılır; talepler sunucudadır (spec 0007). Yalnızca tarayıcıda bulunan
 *   talepler aktarılmaz, geçiş öncesi yedekte kalır; onlara bağlı kayıtlar silinmez.
 * - Her adımda korunan koleksiyonların birebir (içerik ve sıra) korunduğu doğrulanır; ardından
 *   sonuç hedef şemanın kurallarıyla doğrulanır. Herhangi bir adım başarısız olursa geçiş
 *   reddedilir ve çağıran (tarayıcı depolaması) kurtarma moduna geçer; ham veri silinmez.
 * - v1 veri zincirle (v1 → v2 → v3) taşınır; geçiş öncesi yedek tek sefer, ham v1 ile alınır.
 * - Güncel (v3) veride talep alanı kalmışsa bellekte ayıklanır; depoya bir sonraki yazımda
 *   talepsiz yazılır (spec 0007, G1).
 * - Geçiş yalnızca bellekte yapılır; depolamaya ancak kullanıcının bir sonraki
 *   değişikliğinde yazılır. (Geçiş öncesi yedek storage.ts'te alınır.)
 *
 * Agile başlangıç verisi: Dört Agile koleksiyonunun TAMAMI boşsa sentetik Agile başlangıç
 * verisi eklenir. Herhangi biri doluysa hiçbirine otomatik veri eklenmez. Eklenen veri
 * mevcut kayıtlarla doğrulanamazsa eklenmez (koleksiyonlar boş kalır, geçiş başarısız sayılmaz).
 */
import { DEMO_SCHEMA_VERSION, type DemoState, type DemoStateV1, type DemoStateV2 } from "../domain/types";
import { createAgileSeed } from "./agile-seed";
import { findDemoStateProblem, findDemoStateV1Problem, findDemoStateV2Problem } from "./validation";

export type MigrationResult =
  | { ok: true; state: DemoState; migratedFrom: number | null; agileSeeded: boolean }
  | { ok: false; problem: string };

/** v1 → v2'de birebir korunan koleksiyonlar. */
export const V1_KEYS = ["projects", "requests", "analyses", "requirements", "testCases", "testRuns", "defects"] as const;
/** v2 → v3'te birebir korunan koleksiyonlar (talepler hariç her şey). */
export const V3_KEYS = [
  "projects",
  "analyses",
  "requirements",
  "testCases",
  "testRuns",
  "defects",
  "teamMembers",
  "workItems",
  "sprints",
  "dailyScrums",
] as const;

/** v1 verisini v2'ye yükseltir: v1 kayıtları aynen, Agile koleksiyonları boş. */
export function migrateV1ToV2(v1: DemoStateV1): DemoStateV2 {
  return { ...v1, schemaVersion: 2, teamMembers: [], workItems: [], sprints: [], dailyScrums: [] };
}

/** Talep alanı dışındaki alanları (sıralarıyla) taşıyan kopya. */
function omitRequests<T extends object>(value: T): Omit<T, "requests"> {
  return Object.fromEntries(Object.entries(value).filter(([key]) => key !== "requests")) as Omit<T, "requests">;
}

/** v2 verisini v3'e yükseltir: talepler çıkarılır, diğer her şey aynen. */
export function migrateV2ToV3(v2: DemoStateV2): DemoState {
  return { ...omitRequests(v2), schemaVersion: DEMO_SCHEMA_VERSION };
}

const agileIsEmpty = (s: DemoState) =>
  s.teamMembers.length === 0 && s.workItems.length === 0 && s.sprints.length === 0 && s.dailyScrums.length === 0;

/**
 * Dört Agile koleksiyonu da boşsa sentetik Agile başlangıç verisini ekler.
 * Sonuç geçerli değilse (ör. başlangıç verisinin işaret ettiği kayıt yoksa) state'i değiştirmez.
 */
export function seedAgileIfEmpty(state: DemoState): { state: DemoState; seeded: boolean } {
  if (!agileIsEmpty(state)) return { state, seeded: false };
  const candidate: DemoState = { ...state, ...createAgileSeed() };
  return findDemoStateProblem(candidate) === null ? { state: candidate, seeded: true } : { state, seeded: false };
}

/** Geçişin verilen koleksiyonları birebir (içerik ve sıra) koruduğunu doğrular. */
export function findLossProblem(before: object, after: object, keys: readonly string[]): string | null {
  for (const key of keys) {
    if (JSON.stringify((before as Record<string, unknown>)[key]) !== JSON.stringify((after as Record<string, unknown>)[key])) {
      return `Geçiş "${key}" kayıtlarını değiştirdi; geçiş iptal edildi.`;
    }
  }
  return null;
}

/**
 * Doğrulanmış v1'i v2'ye geçirir; kayıpsızlığı ve sonucu doğrular. `migrate` yalnızca testlerde
 * değiştirilir (denetimlerin hatalı bir geçişi yakaladığını kanıtlamak için; spec 0008 PB-3).
 */
export function stepV1ToV2(
  v1: DemoStateV1,
  migrate: (v1: DemoStateV1) => DemoStateV2 = migrateV1ToV2
): { ok: true; state: DemoStateV2 } | { ok: false; problem: string } {
  let v2: DemoStateV2;
  try {
    v2 = migrate(v1);
  } catch {
    return { ok: false, problem: "Şema v1 → v2 geçişi sırasında beklenmeyen hata oluştu." };
  }
  const loss = findLossProblem(v1, v2, V1_KEYS);
  if (loss) return { ok: false, problem: loss };
  const v2Problem = findDemoStateV2Problem(v2);
  if (v2Problem) return { ok: false, problem: `Şema v1 → v2 geçişi doğrulanamadı: ${v2Problem}` };
  return { ok: true, state: v2 };
}

/**
 * Doğrulanmış v2'yi v3'e geçirir; kayıpsızlığı ve sonucu doğrular. `migrate` yalnızca testlerde
 * değiştirilir (denetimlerin hatalı bir geçişi yakaladığını kanıtlamak için).
 */
export function stepV2ToV3(
  v2: DemoStateV2,
  migrate: (v2: DemoStateV2) => DemoState = migrateV2ToV3
): { ok: true; state: DemoState } | { ok: false; problem: string } {
  let migrated: DemoState;
  try {
    migrated = migrate(v2);
  } catch {
    return { ok: false, problem: "Şema v2 → v3 geçişi sırasında beklenmeyen hata oluştu." };
  }
  if ("requests" in migrated) return { ok: false, problem: "Şema v2 → v3 geçişi talepleri çıkarmadı; geçiş iptal edildi." };
  const loss = findLossProblem(v2, migrated, V3_KEYS);
  if (loss) return { ok: false, problem: loss };
  const problem = findDemoStateProblem(migrated);
  if (problem) return { ok: false, problem: `Şema v2 → v3 geçişi doğrulanamadı: ${problem}` };
  return { ok: true, state: migrated };
}

/** Güncel veride kalmış talep alanını bellekte ayıklar (G1). */
function withoutRequests(value: DemoState): DemoState {
  return "requests" in value ? (omitRequests(value) as DemoState) : value;
}

/**
 * Okunan veriyi güncel şemaya getirir.
 * - Güncel şemadaysa doğrular (`migratedFrom: null`); talep alanı varsa ayıklar.
 * - v2 ise doğrular, v3'e geçirir (`migratedFrom: 2`).
 * - v1 ise doğrular, v1 → v2 → v3 zinciriyle geçirir (`migratedFrom: 1`).
 * - Her durumda Agile koleksiyonları tamamen boşsa başlangıç verisi eklenir (`agileSeeded`).
 * - Diğer her durumda okunabilir bir sorun açıklaması döndürür.
 */
export function migrateToCurrent(value: unknown): MigrationResult {
  const version = typeof value === "object" && value !== null ? (value as { schemaVersion?: unknown }).schemaVersion : undefined;

  if (version === DEMO_SCHEMA_VERSION) {
    const problem = findDemoStateProblem(value);
    if (problem) return { ok: false, problem };
    const seeded = seedAgileIfEmpty(withoutRequests(value as DemoState));
    return { ok: true, state: seeded.state, migratedFrom: null, agileSeeded: seeded.seeded };
  }

  if (version === 2) {
    const v2Problem = findDemoStateV2Problem(value);
    if (v2Problem) return { ok: false, problem: `Şema v2 verisi okunamadı: ${v2Problem}` };
    const step = stepV2ToV3(value as DemoStateV2);
    if (!step.ok) return step;
    const seeded = seedAgileIfEmpty(step.state);
    return { ok: true, state: seeded.state, migratedFrom: 2, agileSeeded: seeded.seeded };
  }

  if (version === 1) {
    const v1Problem = findDemoStateV1Problem(value);
    if (v1Problem) return { ok: false, problem: `Şema v1 verisi okunamadı: ${v1Problem}` };
    const toV2 = stepV1ToV2(value as DemoStateV1);
    if (!toV2.ok) return toV2;
    const step = stepV2ToV3(toV2.state);
    if (!step.ok) return step;
    const seeded = seedAgileIfEmpty(step.state);
    return { ok: true, state: seeded.state, migratedFrom: 1, agileSeeded: seeded.seeded };
  }

  if (typeof value !== "object" || value === null || Array.isArray(value)) return { ok: false, problem: "Veri bir nesne değil." };
  return { ok: false, problem: `Desteklenmeyen şema sürümü (${String(version)}).` };
}
