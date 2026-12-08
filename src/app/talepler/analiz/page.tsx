import { Suspense } from "react";
import type { Metadata } from "next";
import { AnalysisWorkspace, type AnalysisData } from "@/components/analysis/analysis-workspace";
import { AnalysisSkeleton } from "@/components/analysis/analysis-skeletons";
import { fetchProject } from "@/lib/api/projects";
import { fetchRequest } from "@/lib/api/requests";

export const metadata: Metadata = { title: "Analiz Çalışma Alanı" };

// Talep ve analiz kimlikleri adres sorgusundan okunur (?talep=…&analiz=…). Talep her açılışta
// sunucudan okunur (spec 0006); analizler tarayıcıdadır.
export default function Page({ searchParams }: PageProps<"/talepler/analiz">) {
  return (
    <Suspense fallback={<AnalysisSkeleton />}>
      <AnalysisSection searchParams={searchParams} />
    </Suspense>
  );
}

export async function AnalysisSection({ searchParams }: { searchParams: PageProps<"/talepler/analiz">["searchParams"] }) {
  const { talep } = await searchParams;
  return <AnalysisWorkspace data={await loadAnalysisData(typeof talep === "string" ? talep : "")} />;
}

/** Talep, ardından projesi; proje sunucuda yoksa ad gösterilmez, okunamazsa hata (plan 0006, R2). */
async function loadAnalysisData(requestId: string): Promise<AnalysisData> {
  if (!requestId) return { kind: "not-found" };
  const request = await fetchRequest(requestId);
  if (request.kind !== "ok") return { kind: request.kind };
  const project = await fetchProject(request.data.projectId);
  if (project.kind === "error") return { kind: "error" };
  return { kind: "ok", request: request.data, project: project.kind === "ok" ? project.data : null };
}
