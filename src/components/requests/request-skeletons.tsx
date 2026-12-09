/** Talepler API yanıtı beklenirken gösterilen yükleniyor iskeleti (spec 0005, AC-6). */
export function RequestListSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-4 rounded-xl border p-4" aria-busy="true" aria-label="Talepler yükleniyor">
      <div className="flex flex-col gap-3 lg:flex-row lg:justify-between">
        <div className="h-9 w-64 max-w-full rounded-lg bg-muted" />
        <div className="h-8 w-96 max-w-full rounded-lg bg-muted" />
      </div>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="h-14 rounded-lg bg-muted" />
      ))}
    </div>
  );
}
