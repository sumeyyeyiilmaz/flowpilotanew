import type { WorkRequest } from "@/lib/domain/types";
import backendRequests from "../../backend/src/FlowPilot.Api/Infrastructure/Seed/requests.json";

/**
 * Testlerde "sunucudaki talepler": backend'in başlangıç talepleri (tek gerçek kaynak — spec 0007).
 * Tarayıcı verisi talep içermez; ekran ve seçici testleri talepleri buradan alır.
 */
export const seedRequests: WorkRequest[] = backendRequests as unknown as WorkRequest[];
