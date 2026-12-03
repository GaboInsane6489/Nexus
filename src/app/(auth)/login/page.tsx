'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Layers, Lock, Mail, ArrowRight, ShieldCheck } from 'lucide-react';
import { signInWithPasswordAction } from '@/modules/iam';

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
      <div className="w-full max-w-md card-glass bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 rounded-3xl p-6 sm:p-8 space-y-6 animate-reveal">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[var(--nexus-ink)] flex items-center justify-center shadow-[0_10px_25px_rgba(9,11,15,0.24)]">
            <Layers className="w-5 h-5 text-[var(--nexus-surface)]" strokeWidth={2.2} />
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
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                className="w-full h-11 bg-white text-[#090B0F] pl-10 pr-4 rounded-xl border border-slate-900/15 focus:outline-none focus:border-[#090B0F]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="text-[var(--nexus-ink)] font-semibold block">
              Contraseña
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                className="w-full h-11 bg-white text-[#090B0F] pl-10 pr-4 rounded-xl border border-slate-900/15 focus:outline-none focus:border-[#090B0F]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full h-11 btn-obsidian rounded-full text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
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
  );
}
