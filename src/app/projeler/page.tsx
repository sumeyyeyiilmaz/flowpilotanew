import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { PageHeader } from "@/components/layout/page-header";
import { LoadError } from "@/components/common/load-error";
import { ProjectList } from "@/components/projects/project-list";
import { ProjectListSkeleton } from "@/components/projects/project-skeletons";
import { fetchProjects } from "@/lib/api/projects";
import { fetchRequests } from "@/lib/api/requests";

export const metadata: Metadata = { title: "Projeler" };

export default function Page() {
  return (
    <>
      <PageHeader title="Projeler" description="Projeleri, talep yoğunluğunu ve teslimat durumunu izleyin." />
      <Suspense fallback={<ProjectListSkeleton />}>
        <ProjectsSection />
      </Suspense>
    </>
  );
}

/**
 * Proje kayıtları (spec 0003) ve talepler (spec 0006) her istekte API'den, paralel. Biri okunamazsa
 * hata durumu: yarım sayılar gösterilmez (spec 0006, G4).
 */
export async function ProjectsSection() {
  await connection(); // önceden render (build) API'ye gitmez; veri istek anında çekilir
  const [projects, requests] = await Promise.all([fetchProjects(), fetchRequests()]);
  if (projects.kind !== "ok" || requests.kind !== "ok") return <LoadError message="Projeler yüklenemedi" />;
  return <ProjectList projects={projects.data} requests={requests.data} />;
}
