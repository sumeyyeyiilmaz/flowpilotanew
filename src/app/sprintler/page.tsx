import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { PlanningWorkspace } from "@/components/agile/planning-workspace";
import { fetchRequests } from "@/lib/api/requests";

export const metadata: Metadata = { title: "Sprint Planlama" };

// Proje seçimi adres sorgusundan okunur (?proje=…); Cache Components gereği Suspense içinde.
export default function Page() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" aria-busy="true" />}>
      <PlanningSection />
    </Suspense>
  );
}

/**
 * Talepler her açılışta sunucudan (spec 0006). Okunamazsa ekran yine çalışır; yalnızca iş formundaki
 * talebe bağlı bağlantı alanları devre dışı kalır (`null`).
 */
export async function PlanningSection() {
  await connection(); // önceden render (build) API'ye gitmez; veri istek anında çekilir
  const result = await fetchRequests();
  return <PlanningWorkspace requests={result.kind === "ok" ? result.data : null} />;
}
