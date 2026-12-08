'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, RotateCcw } from 'lucide-react';

interface DashboardErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function DashboardError({ error, reset }: DashboardErrorProps) {
  useEffect(() => {
    console.error('[Nexus Dashboard Error]', error);
  }, [error]);

  return (
    <div className="flex min-h-[60dvh] w-full items-center justify-center bg-[var(--nexus-bg)] px-4 py-8 text-[var(--nexus-ink)] sm:px-6">
      <section className="w-full max-w-md space-y-6 rounded-3xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)] p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--nexus-accent)]/25 bg-[var(--nexus-accent)]/12 text-[var(--nexus-accent)]">
          <AlertTriangle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-[var(--nexus-ink)]">
            Algo salió mal al cargar esta vista
          </h1>
          <p className="mx-auto max-w-prose text-sm leading-relaxed text-[var(--nexus-ink)]/70">
            No pudimos cargar esta sección del panel académico en este momento. Intenta nuevamente o regresa a la pantalla principal.
          </p>
        </div>

        <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-obsidian inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nexus-accent)] focus-visible:ring-offset-2"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Reintentar</span>
          </button>

          <Link
            href="/"
            className="btn-glass inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nexus-ink)]/30 focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Volver al inicio</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
