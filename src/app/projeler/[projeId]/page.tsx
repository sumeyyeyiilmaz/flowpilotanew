import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LoadError } from "@/components/projects/load-error";
import { ProjectDetail } from "@/components/projects/project-detail";
import { ProjectDetailSkeleton } from "@/components/projects/project-skeletons";
import { fetchProject } from "@/lib/api/projects";

// Proje kaydı her istekte API'den gelir (spec 0003). Bilinmeyen kimlikler için gerçek HTTP 404,
// sayfa çizilmeden önce src/proxy.ts tarafından (yine API'ye sorularak) döndürülür.

export async function generateMetadata({ params }: PageProps<"/projeler/[projeId]">): Promise<Metadata> {
  const { projeId } = await params;
  const result = await fetchProject(projeId);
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
  const result = await fetchProject(projeId);
  // Proxy atlanırsa (ör. istemci tarafı gezinme) ikinci güvenlik ağı.
  if (result.kind === "not-found") notFound();
  if (result.kind === "error") return <LoadError message="Proje yüklenemedi" backLink />;
  return <ProjectDetail project={result.data} />;
}
