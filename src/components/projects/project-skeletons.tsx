/** API yanıtı beklenirken gösterilen yükleniyor iskeletleri (spec 0003, AC-6). */

export function ProjectListSkeleton() {
  return (
    <div
      className="grid animate-pulse gap-4 md:grid-cols-2 xl:grid-cols-3"
      aria-busy="true"
      aria-label="Projeler yükleniyor"
    >
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="h-60 rounded-xl bg-muted" />
      ))}
    </div>
  );
}

export function ProjectDetailSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-busy="true" aria-label="Proje yükleniyor">
      <div className="flex flex-col gap-3">
        <div className="h-4 w-20 rounded bg-muted" />
        <div className="h-7 w-64 max-w-full rounded bg-muted" />
        <div className="h-4 w-96 max-w-full rounded bg-muted" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-[74px] rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-64 rounded-xl bg-muted" />
    </div>
  );
}
