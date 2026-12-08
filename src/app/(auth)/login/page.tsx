'use client';

import React, { useState, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Mail, ArrowRight, ShieldCheck } from 'lucide-react';
import { signInWithPasswordAction } from '@/modules/iam';
import { NexusBrandMark } from '@/shared/components/visuals';

export default function LoginPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      try {
        const res = await signInWithPasswordAction({ email, password });
        if (!res.success) {
          setErrorMsg(res.error.message);
          return;
        }
        router.refresh();
        router.push(res.data.redirectTo);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.'
        );
      }
    });
  };

  return (
    <div className="min-h-dvh w-full flex flex-col justify-center items-center p-4 ambient-alabaster text-[var(--nexus-ink)]">
      <div className="max-w-4xl w-full card-glass bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 rounded-3xl grid grid-cols-1 lg:grid-cols-2 overflow-hidden animate-reveal">
        <div className="hidden lg:flex lg:flex-col lg:justify-between relative min-h-[500px] overflow-hidden">
          <Image
            src="/images/auth-atelier.jpg"
            alt="Atelier académico Nexus"
            fill
            sizes="(min-width: 1024px) 448px, 100vw"
            priority
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090B0F]/85 via-[#090B0F]/45 to-[#090B0F]/25" />

          <div className="relative z-10 flex flex-col justify-between h-full p-8 text-white">
            <div className="inline-flex items-center gap-2.5 self-start px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20">
              <NexusBrandMark className="w-5 h-5 text-white" />
              <span className="text-[11px] font-mono font-semibold tracking-widest uppercase">
                Nexus Campus
              </span>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] font-mono uppercase tracking-widest text-amber-300">
                Formación &amp; Control Académico
              </p>
              <h2 className="font-serif text-3xl leading-tight tracking-tight text-white">
                Rigor universitario en un estudio digital sereno.
              </h2>
              <p className="text-xs text-white/75 leading-relaxed max-w-sm">
                Rutas seriadas, seguimiento continuo de evaluaciones y certificados con verificación criptográfica.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 lg:p-10 space-y-6 flex flex-col justify-center">
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[var(--nexus-ink)] text-[var(--nexus-surface)] flex items-center justify-center shadow-[0_10px_25px_rgba(9,11,15,0.24)]">
              <NexusBrandMark className="w-5 h-5" />
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl text-[var(--nexus-ink)] tracking-tight pt-1">
              Ingresar a Nexus
            </h1>
            <p className="text-xs text-[var(--nexus-ink)]/70 max-w-xs leading-relaxed">
              Accede a tus cursos, rutas de estudio y control académico.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500 font-medium">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="text-[var(--nexus-ink)] font-semibold block">
                Correo electrónico
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-[var(--nexus-ink)]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="maria.perez@correo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-11 bg-[var(--nexus-surface)] text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 pl-10 pr-4 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)] transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="text-[var(--nexus-ink)] font-semibold block">
                Contraseña
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[var(--nexus-ink)]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-11 bg-[var(--nexus-surface)] text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 pl-10 pr-4 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)] transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-11 btn-obsidian rounded-full text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isPending ? 'Iniciando sesión...' : 'Entrar a la plataforma'}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>
          </form>

          <div className="pt-4 border-t border-[var(--nexus-ink)]/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--nexus-ink)]/70">
            <span>¿Nuevo estudiante?</span>
            <Link
              href="/register"
              className="min-h-11 inline-flex items-center text-[var(--nexus-ink)] font-bold hover:underline"
            >
              Crea tu perfil de estudiante
            </Link>
          </div>

          <div className="p-3 rounded-xl bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/10 flex items-center gap-2.5 text-[11px] text-[var(--nexus-ink)]/70">
            <ShieldCheck className="w-4 h-4 text-[var(--nexus-ink)] shrink-0" strokeWidth={1.75} />
            <span>
              Tu sesión, tus calificaciones y tus datos personales están resguardados de forma privada.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
