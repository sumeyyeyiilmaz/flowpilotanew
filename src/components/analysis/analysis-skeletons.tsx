/** Talep API yanıtı beklenirken Analiz çalışma alanının yükleniyor iskeleti (spec 0006, AC-5). */
export function AnalysisSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-busy="true" aria-label="Analiz çalışma alanı yükleniyor">
      <div className="flex flex-col gap-2">
        <div className="h-4 w-24 rounded bg-muted" />
        <div className="h-4 w-64 max-w-full rounded bg-muted" />
        <div className="h-8 w-96 max-w-full rounded-lg bg-muted" />
      </div>
      <div className="h-64 rounded-xl bg-muted" />
    </div>
  );
}
