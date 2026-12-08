import { cache, Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LoadError } from "@/components/common/load-error";
import { ProjectDetail } from "@/components/projects/project-detail";
import { ProjectDetailSkeleton } from "@/components/projects/project-skeletons";
import { fetchProject } from "@/lib/api/projects";
import { fetchRequests } from "@/lib/api/requests";

// Proje kaydı her istekte API'den gelir (spec 0003). Bilinmeyen kimlikler için gerçek HTTP 404,
// sayfa çizilmeden önce src/proxy.ts tarafından (yine API'ye sorularak) döndürülür.

// fetchProject zaman aşımı için `signal` verir; bu Next'in istek birleştirmesini kapatır. cache()
// başlık (generateMetadata) ile içeriğin aynı render'da tek isteği paylaşmasını sağlar — ikisi
// birbiriyle çelişemez (plan 0003, review L-1).
const getProject = cache(fetchProject);

export async function generateMetadata({ params }: PageProps<"/projeler/[projeId]">): Promise<Metadata> {
  const { projeId } = await params;
  const result = await getProject(projeId);
  if (result.kind === "ok") return { title: result.data.name };
  return { title: result.kind === "not-found" ? "Proje bulunamadı" : "Proje" };
}

export default function Page({ params }: PageProps<"/projeler/[projeId]">) {
  return (
    <Suspense fallback={<ProjectDetailSkeleton />}>
      <ProjectDetailForParams params={params} />
    </Suspense>
  );
}

export async function ProjectDetailForParams({ params }: { params: PageProps<"/projeler/[projeId]">["params"] }) {
  const { projeId } = await params;
  // Talepler (spec 0006) projeyle paralel okunur; biri okunamazsa hata durumu (G4).
  const [result, requests] = await Promise.all([getProject(projeId), fetchRequests()]);
  // Proxy atlanırsa (ör. istemci tarafı gezinme) ikinci güvenlik ağı.
  if (result.kind === "not-found") notFound();
  if (result.kind === "error" || requests.kind !== "ok") return <LoadError message="Proje yüklenemedi" backLink />;
  return <ProjectDetail project={result.data} requests={requests.data} />;
}
