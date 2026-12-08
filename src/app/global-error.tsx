'use client';

import type { CSSProperties } from 'react';
import { useEffect } from 'react';
import { AlertTriangle, ArrowLeft, RotateCcw } from 'lucide-react';
import './globals.css';

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

const FALLBACK_THEME_VARS = {
  '--nexus-bg': '#F3F5F9',
  '--nexus-surface': '#FFFFFF',
  '--nexus-ink': '#090B0F',
  '--nexus-accent': '#D97706',
} as CSSProperties;

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error('[Nexus Global Error]', error);
  }, [error]);

  return (
    <html lang="es" style={FALLBACK_THEME_VARS}>
      <body className="min-h-dvh bg-[var(--nexus-bg)] text-[var(--nexus-ink)] antialiased selection:bg-[var(--nexus-ink)] selection:text-[var(--nexus-surface)]">
        <main className="flex min-h-dvh w-full items-center justify-center px-4 py-8 sm:px-6">
          <section className="w-full max-w-md space-y-6 rounded-3xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)] p-6 text-center shadow-sm sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--nexus-accent)]/25 bg-[var(--nexus-accent)]/12 text-[var(--nexus-accent)]">
              <AlertTriangle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>

            <div className="space-y-2">
              <h1 className="font-serif text-2xl font-semibold tracking-tight text-[var(--nexus-ink)]">
                Algo salió mal al cargar esta vista
              </h1>
              <p className="mx-auto max-w-prose text-sm leading-relaxed text-[var(--nexus-ink)]/70">
                Se presentó un fallo inesperado al iniciar la plataforma. Puedes reintentar la carga o volver a la página principal.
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

              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/"
                className="btn-glass inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--nexus-ink)]/30 focus-visible:ring-offset-2"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Volver al inicio</span>
              </a>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
