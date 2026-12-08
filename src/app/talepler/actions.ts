"use server";

import { refresh } from "next/cache";
import {
  createRequest,
  updateRequest,
  type RequestChanges,
  type RequestCreateInput,
  type RequestWriteResult,
  type SaveRequestResult,
} from "@/lib/api/requests";

/**
 * Talepler ekranının sunucu eylemleri (spec 0005, plan R1): tarayıcı API'ye doğrudan gitmez,
 * kayıt bu eylemler üzerinden sunucuda yapılır. Başarıda ekran sunucudan yenilenir (R2).
 * Exception fırlatmaz; sonuç serileştirilebilir bir nesnedir. Sayfa bunları `RequestsWorkspace`'e
 * prop olarak verir (review L-4).
 */

function settle(result: RequestWriteResult): SaveRequestResult {
  if (result.kind !== "ok") return result;
  refresh();
  return { kind: "ok", id: result.data.id, code: result.data.code };
}

export async function createRequestAction(input: RequestCreateInput): Promise<SaveRequestResult> {
  return settle(await createRequest(input));
}

export async function updateRequestAction(id: string, changes: RequestChanges): Promise<SaveRequestResult> {
  return settle(await updateRequest(id, changes));
}
