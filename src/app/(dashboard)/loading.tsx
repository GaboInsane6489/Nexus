export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-label="Cargando panel académico"
      className="mx-auto w-full max-w-6xl space-y-6 bg-[var(--nexus-bg)] text-[var(--nexus-ink)] px-4 py-6 sm:px-6 lg:px-8"
    >
      <span className="sr-only">Cargando contenido del panel...</span>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2.5">
          <div className="h-7 w-60 max-w-full animate-pulse motion-reduce:animate-none rounded-lg bg-[var(--nexus-ink)]/12" />
          <div className="h-4 w-72 max-w-full animate-pulse motion-reduce:animate-none rounded-md bg-[var(--nexus-ink)]/8" />
        </div>
        <div className="h-11 w-36 animate-pulse motion-reduce:animate-none rounded-full border border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)]" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="space-y-3 rounded-2xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)] p-5"
          >
            <div className="h-3.5 w-28 animate-pulse motion-reduce:animate-none rounded bg-[var(--nexus-ink)]/10" />
            <div className="h-8 w-24 animate-pulse motion-reduce:animate-none rounded-lg bg-[var(--nexus-ink)]/12" />
            <div className="h-3 w-3/4 animate-pulse motion-reduce:animate-none rounded bg-[var(--nexus-ink)]/8" />
          </div>
        ))}
      </div>

      <div className="space-y-4 rounded-2xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="h-5 w-48 animate-pulse motion-reduce:animate-none rounded-md bg-[var(--nexus-ink)]/10" />
          <div className="h-8 w-28 animate-pulse motion-reduce:animate-none rounded-full bg-[var(--nexus-ink)]/8" />
        </div>
        <div className="space-y-3 pt-1">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="flex flex-col gap-2 border-t border-[var(--nexus-ink)]/10 pt-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-2 sm:w-2/3">
                <div className="h-4 w-3/5 animate-pulse motion-reduce:animate-none rounded bg-[var(--nexus-ink)]/10" />
                <div className="h-3 w-2/5 animate-pulse motion-reduce:animate-none rounded bg-[var(--nexus-ink)]/8" />
              </div>
              <div className="h-6 w-24 animate-pulse motion-reduce:animate-none rounded-full bg-[var(--nexus-ink)]/8" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
