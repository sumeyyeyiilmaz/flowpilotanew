/**
 * Demo verisinin tarayıcıda (localStorage) saklanması.
 *
 * - Yalnızca sentetik demo verisi içindir; gerçek veya hassas veri girilmemelidir.
 * - Tarayıcı depolaması kapalı veya dolu olabilir; tüm erişimler hata yakalanarak yapılır
 *   ve sonuç çağırana açıkça bildirilir (sessizce "kaydedildi" sayılmaz).
 * - Okunan veri iç içe yapısıyla birlikte doğrulanır ve gerekiyorsa güncel şemaya geçirilir
 *   (bkz. migrations.ts). Bozuk veri veya başarısız geçiş otomatik olarak silinmez ya da
 *   üzerine yazılmaz; ayrı bir anahtara yedeklenir ve kurtarma moduna geçilir.
 */
import type { DemoState } from "../domain/types";
import { migrateToCurrent } from "./migrations";
import { findDemoStateV1Problem, findDemoStateV2Problem } from "./validation";

export { findDemoStateProblem, isDemoState } from "./validation";

/**
 * Ana demo verisi anahtarı. Adındaki "v1" tarihsel anahtar adıdır ve mevcut kullanıcı
 * verisine erişimi korumak için değiştirilmez; içerikteki şema sürümü `schemaVersion` alanındadır.
 */
export const DEMO_STORAGE_KEY = "flowpilot.demo.v1";
/**
 * Okunamayan verinin dokunulmadan kopyalandığı yedeklerin anahtar öneki.
 * Yeni yedekler `<önek>.<ISO zaman>` anahtarına yazılır. Önceki sürümün tekil
 * `<önek>` anahtarı da mevcut bir yedek olarak sayılır (silinmez).
 */
export const DEMO_BACKUP_PREFIX = "flowpilot.demo.v1.yedek";
/** Saklanacak en fazla yedek sayısı. Sınır dolunca yedek otomatik silinmez; yeni yedek alınmaz. */
export const MAX_BACKUPS = 3;

/* ------------------------------------------------------------------ */
/* Okuma / yazma                                                       */
/* ------------------------------------------------------------------ */

/**
 * Yedekleme sonucu:
 * - created: yeni yedek yazıldı
 * - exists: aynı içerik zaten bir yedekte var
 * - limit: yedek sınırı dolu, yeni yedek alınmadı (mevcut yedekler korunur)
 * - failed: yedek yazılamadı (ör. depolama dolu)
 */
export type BackupOutcome = "created" | "exists" | "limit" | "failed";

export type StorageReadResult =
  | { kind: "empty" }
  /** `migratedFrom`: veri eski bir şemadan bellekte geçirildiyse kaynak sürüm, değilse null. */
  | { kind: "ok"; state: DemoState; migratedFrom: number | null }
  | { kind: "invalid"; raw: string; problem: string; backup: BackupOutcome }
  | { kind: "unavailable" };

export type BackupInfo = {
  key: string;
  /** Yedeğin alındığı zaman; önceki sürümün tekil yedeğinde bilinmez (null). */
  createdAt: string | null;
  size: number;
  /** Şema geçişinden önce alınan yedek mi? */
  preMigration: boolean;
  /** Geçiş öncesi yedeğin alındığı şema sürümü (1 veya 2); geçiş öncesi yedek değilse null. */
  preMigrationFrom: number | null;
};

/**
 * Şema geçişinden önce alınan yedeklerin anahtar eki: `-gecis-oncesi-v<kaynak sürüm>`.
 * v1 → v2 döneminin `-gecis-oncesi-v1` yedekleri aynı biçimdedir ve aynen tanınır.
 */
const preMigrationSuffix = (fromVersion: number) => `-gecis-oncesi-v${fromVersion}`;
const PRE_MIGRATION_PATTERN = /-gecis-oncesi-v(\d+)$/;

/** Geçerli (doğrulanmış) eski şemadaki veri: geçişten önce yedeği zorunludur. */
const VALID_OLD_VERSIONS: Record<number, (value: unknown) => string | null> = {
  1: findDemoStateV1Problem,
  2: findDemoStateV2Problem,
};

export type StorageWriteResult = { ok: true } | { ok: false; reason: "unavailable" | "write-failed" };

function getStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

const isBackupKey = (key: string) => key === DEMO_BACKUP_PREFIX || key.startsWith(`${DEMO_BACKUP_PREFIX}.`);

function backupKeys(storage: Storage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && isBackupKey(key)) keys.push(key);
  }
  return keys;
}

/**
 * Bozuk veriyi ana anahtara dokunmadan yeni bir yedek anahtarına kopyalar.
 * Mevcut hiçbir yedeğin üzerine yazmaz ve sınır dolunca yedek silmez.
 */
function backupRaw(storage: Storage, raw: string, suffix = ""): BackupOutcome {
  try {
    const keys = backupKeys(storage);
    if (keys.some((key) => storage.getItem(key) === raw)) return "exists";
    if (keys.length >= MAX_BACKUPS) return "limit";
    let key = `${DEMO_BACKUP_PREFIX}.${new Date().toISOString()}${suffix}`;
    for (let n = 2; storage.getItem(key) !== null; n++) key = `${DEMO_BACKUP_PREFIX}.${new Date().toISOString()}-${n}${suffix}`;
    storage.setItem(key, raw);
    return "created";
  } catch {
    return "failed";
  }
}

/** Mevcut yedekler, en yeniden eskiye (zamanı bilinmeyen önceki sürüm yedeği en sonda). */
export function listBackups(): BackupInfo[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    return backupKeys(storage)
      .map((key) => {
        const from = PRE_MIGRATION_PATTERN.exec(key);
        return {
          key,
          createdAt: key === DEMO_BACKUP_PREFIX ? null : key.slice(DEMO_BACKUP_PREFIX.length + 1, DEMO_BACKUP_PREFIX.length + 25),
          size: storage.getItem(key)?.length ?? 0,
          preMigration: from !== null,
          preMigrationFrom: from ? Number(from[1]) : null,
        };
      })
      .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  } catch {
    return [];
  }
}

/** Yalnızca yedek anahtarlarını okur (yanlış kaynağı okumayı önler). */
export function readBackup(key: string): string | null {
  if (!isBackupKey(key)) return null;
  try {
    return getStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Yalnızca yedek anahtarlarını siler; çağıran kullanıcı onayını almış olmalıdır. */
export function deleteBackup(key: string): boolean {
  if (!isBackupKey(key)) return false;
  try {
    getStorage()?.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function readDemoStorage(): StorageReadResult {
  const storage = getStorage();
  if (!storage) return { kind: "unavailable" };
  let raw: string | null;
  try {
    raw = storage.getItem(DEMO_STORAGE_KEY);
  } catch {
    return { kind: "unavailable" };
  }
  if (!raw) return { kind: "empty" };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { kind: "invalid", raw, problem: "Veri geçerli JSON değil.", backup: backupRaw(storage, raw) };
  }
  // Geçerli eski şema (v1, v2) verisi: geçişten önce tek seferlik yedek zorunlu (ham metin, aynen).
  // Yedek alınamazsa geçiş yapılmaz; veri korunur ve kurtarma bildirimiyle kullanıcıya bildirilir
  // (3 yedek sınırı aşılmaz). Aynı içerik zaten yedekteyse ("exists") yeni yedek alınmaz.
  const version = (parsed as { schemaVersion?: unknown } | null)?.schemaVersion;
  const findOldProblem = typeof version === "number" ? VALID_OLD_VERSIONS[version] : undefined;
  if (findOldProblem && findOldProblem(parsed) === null) {
    const backup = backupRaw(storage, raw, preMigrationSuffix(version as number));
    if (backup === "limit" || backup === "failed") {
      return {
        kind: "invalid",
        raw,
        backup,
        problem: `Veriniz eski şemada (v${String(version)}). Güncel sürüme geçirilmeden önce yedeklenmesi gerekiyor, ancak yedek alınamadı; geçiş yapılmadı ve veriniz olduğu gibi korunuyor.`,
      };
    }
  }

  // Doğrula ve gerekiyorsa güncel şemaya geçir. Başarısız geçişte ham veri korunur ve yedeklenir.
  const migration = migrateToCurrent(parsed);
  if (!migration.ok) return { kind: "invalid", raw, problem: migration.problem, backup: backupRaw(storage, raw) };
  return { kind: "ok", state: migration.state, migratedFrom: migration.migratedFrom };
}

export function writeDemoStorage(state: DemoState): StorageWriteResult {
  const storage = getStorage();
  if (!storage) return { ok: false, reason: "unavailable" };
  try {
    storage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch {
    return { ok: false, reason: "write-failed" };
  }
}

/** Ana demo verisini siler (yalnızca kullanıcının açık sıfırlama eylemiyle çağrılır). Yedek korunur. */
export function clearDemoStorage(): StorageWriteResult {
  const storage = getStorage();
  if (!storage) return { ok: false, reason: "unavailable" };
  try {
    storage.removeItem(DEMO_STORAGE_KEY);
    return { ok: true };
  } catch {
    return { ok: false, reason: "write-failed" };
  }
}

/** Ana anahtardaki mevcut kayıtlı ham veri (geçerli veya bozuk). Yedeklere bakmaz. */
export function readCurrentRaw(): string | null {
  try {
    return getStorage()?.getItem(DEMO_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}
