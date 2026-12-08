import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { EmptyStateSvg, NexusBrandMark } from '@/shared/components/visuals';

export default function NotFound() {
  return (
    <div className="min-h-dvh w-full flex flex-col items-center justify-center p-6 ambient-alabaster text-[var(--nexus-ink)] text-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-[var(--nexus-ink)] text-[var(--nexus-surface)] flex items-center justify-center shadow-[0_10px_25px_rgba(9,11,15,0.24)]">
        <NexusBrandMark className="w-5 h-5" />
      </div>
      <EmptyStateSvg variant="not-found" className="w-28 h-28 mx-auto mb-4" />
      <h1 className="font-serif text-3xl text-[var(--nexus-ink)] tracking-tight">
        Ruta Académica No Encontrada (404)
      </h1>
      <p className="text-xs text-[var(--nexus-ink)]/65 max-w-md leading-relaxed">
        El recurso o expediente solicitado no existe o requiere permisos de rol adicionales.
      </p>
      <Link
        href="/"
        className="btn-obsidian min-h-11 px-6 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-2"
      >
        <ArrowLeft className="w-4 h-4" strokeWidth={2} />
        <span>Volver al Inicio de NEXUS</span>
      </Link>
    </div>
  );
}
