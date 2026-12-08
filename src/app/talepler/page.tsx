import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { PageHeader } from "@/components/layout/page-header";
import { RequestListSkeleton } from "@/components/requests/request-skeletons";
import { RequestsWorkspace, type RequestsData } from "@/components/requests/requests-workspace";
import { fetchProjects } from "@/lib/api/projects";
import { fetchRequests } from "@/lib/api/requests";
import { createRequestAction, updateRequestAction } from "./actions";

export const metadata: Metadata = { title: "Talepler" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Talepler" description="Yeni iş taleplerini ve mevcut sistem değişikliklerini yönetin." />
          <RequestListSkeleton />
        </>
      }
    >
      <RequestsSection />
    </Suspense>
  );
}

/**
 * Talepler ve proje seçenekleri her istekte API'den (spec 0005, AC-1–AC-5). Biri bile okunamazsa
 * hata durumu; tarayıcı verisine geri dönülmez. Veri prop birleşimi olarak verilir: kayıttan sonraki
 * yenilemede liste okunamazsa ekran yerinde kalır, bildirim korunur (plan 0005, R2 / G6).
 */
export async function RequestsSection() {
  await connection(); // önceden render (build) API'ye gitmez; veri istek anında çekilir
  const [requests, projects] = await Promise.all([fetchRequests(), fetchProjects()]);
  const data: RequestsData =
    requests.kind === "ok" && projects.kind === "ok"
      ? { kind: "ok", requests: requests.data, projects: projects.data }
      : { kind: "error" };
  return <RequestsWorkspace data={data} actions={{ create: createRequestAction, update: updateRequestAction }} />;
}
