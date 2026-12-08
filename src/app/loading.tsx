import { Layers } from 'lucide-react';

export default function RootLoading() {
  return (
    <div
      role="status"
      aria-label="Cargando aplicación"
      className="min-h-dvh w-full bg-[var(--nexus-bg)] text-[var(--nexus-ink)] px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <span className="sr-only">Cargando aplicación...</span>

      <div className="mx-auto w-full max-w-5xl space-y-6">
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-bg)] text-[var(--nexus-ink)]">
              <Layers className="h-4 w-4 opacity-70" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="h-4 w-28 animate-pulse motion-reduce:animate-none rounded-md bg-[var(--nexus-ink)]/10" />
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden h-8 w-24 animate-pulse motion-reduce:animate-none rounded-full bg-[var(--nexus-ink)]/10 sm:block" />
            <div className="h-8 w-8 animate-pulse motion-reduce:animate-none rounded-full bg-[var(--nexus-ink)]/10" />
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <div className="h-7 w-56 max-w-full animate-pulse motion-reduce:animate-none rounded-lg bg-[var(--nexus-ink)]/12" />
          <div className="h-4 w-80 max-w-full animate-pulse motion-reduce:animate-none rounded-md bg-[var(--nexus-ink)]/8" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="space-y-4 rounded-2xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)] p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="h-4 w-24 animate-pulse motion-reduce:animate-none rounded-md bg-[var(--nexus-ink)]/10" />
                <div className="h-6 w-6 animate-pulse motion-reduce:animate-none rounded-lg bg-[var(--nexus-ink)]/8" />
              </div>
              <div className="h-7 w-2/3 animate-pulse motion-reduce:animate-none rounded-lg bg-[var(--nexus-ink)]/12" />
              <div className="space-y-2 pt-1">
                <div className="h-3 w-full animate-pulse motion-reduce:animate-none rounded bg-[var(--nexus-ink)]/8" />
                <div className="h-3 w-4/5 animate-pulse motion-reduce:animate-none rounded bg-[var(--nexus-ink)]/8" />
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-4 rounded-2xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)] p-5 sm:p-6">
          <div className="h-5 w-44 animate-pulse motion-reduce:animate-none rounded-md bg-[var(--nexus-ink)]/10" />
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="flex items-center justify-between gap-4 border-t border-[var(--nexus-ink)]/10 pt-3 first:border-t-0 first:pt-0"
              >
                <div className="h-4 w-1/2 animate-pulse motion-reduce:animate-none rounded bg-[var(--nexus-ink)]/10" />
                <div className="h-4 w-20 animate-pulse motion-reduce:animate-none rounded bg-[var(--nexus-ink)]/8" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
