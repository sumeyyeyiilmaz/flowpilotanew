import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { PageHeader } from "@/components/layout/page-header";
import { LoadError } from "@/components/projects/load-error";
import { ProjectList } from "@/components/projects/project-list";
import { ProjectListSkeleton } from "@/components/projects/project-skeletons";
import { fetchProjects } from "@/lib/api/projects";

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

/** Proje kayıtları her istekte API'den (spec 0003); API'ye ulaşılamazsa hata durumu. */
export async function ProjectsSection() {
  await connection(); // önceden render (build) API'ye gitmez; veri istek anında çekilir
  const result = await fetchProjects();
  if (result.kind !== "ok") return <LoadError message="Projeler yüklenemedi" />;
  return <ProjectList projects={result.data} />;
}
