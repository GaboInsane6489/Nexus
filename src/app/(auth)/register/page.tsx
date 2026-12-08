'use client';

import React, { useState, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User, Mail, FileBadge, Globe, Lock, ArrowRight } from 'lucide-react';
import { registerStudentAccountAction } from '@/modules/iam';
import { NexusBrandMark } from '@/shared/components/visuals';

export default function RegisterPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [timezone, setTimezone] = useState('America/Caracas');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      try {
        const res = await registerStudentAccountAction({
          fullName,
          email,
          documentId,
          timezone,
          password,
        });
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
            : 'No se pudo completar el registro. Revisa tu conexión e intenta de nuevo.'
        );
      }
    });
  };

  return (
    <div className="min-h-dvh w-full flex flex-col justify-center items-center p-4 ambient-alabaster text-[var(--nexus-ink)]">
      <div className="max-w-4xl w-full card-glass bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 rounded-3xl grid grid-cols-1 lg:grid-cols-2 overflow-hidden animate-reveal">
        <div className="hidden lg:flex lg:flex-col lg:justify-between relative min-h-[560px] overflow-hidden">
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
                Expediente Estudiantil
              </p>
              <h2 className="font-serif text-3xl leading-tight tracking-tight text-white">
                Tu historial académico, diseñado para perdurar.
              </h2>
              <p className="text-xs text-white/75 leading-relaxed max-w-sm">
                Registra tus datos oficiales una sola vez para tus actas de calificaciones, asistencia y diplomas verificables.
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
              Crea tu perfil de estudiante
            </h1>
            <p className="text-xs text-[var(--nexus-ink)]/70 max-w-sm leading-relaxed">
              Usa tus datos reales. Con ellos se emitirán tus actas de notas y certificados verificables.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500 font-medium">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label htmlFor="register-fullname" className="text-[var(--nexus-ink)] font-semibold block">
                Nombre completo
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-[var(--nexus-ink)]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  id="register-fullname"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="María Fernanda Rojas"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-11 bg-[var(--nexus-surface)] text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 pl-10 pr-4 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)] transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="register-email" className="text-[var(--nexus-ink)] font-semibold block">
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[var(--nexus-ink)]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    id="register-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="maria@correo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-11 bg-[var(--nexus-surface)] text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 pl-10 pr-4 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)] transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="register-document" className="text-[var(--nexus-ink)] font-semibold block">
                  Cédula (C.I.)
                </label>
                <div className="relative">
                  <FileBadge
                    className="w-4 h-4 text-[var(--nexus-ink)]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    id="register-document"
                    type="text"
                    required
                    placeholder="V-24.518.920"
                    value={documentId}
                    onChange={(e) => setDocumentId(e.target.value)}
                    className="w-full h-11 bg-[var(--nexus-surface)] text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 font-mono pl-10 pr-4 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)] transition-colors"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div className="space-y-1.5">
                <label htmlFor="register-timezone" className="text-[var(--nexus-ink)] font-semibold block">
                  Zona horaria
                </label>
                <div className="relative">
                  <Globe
                    className="w-4 h-4 text-[var(--nexus-ink)]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <select
                    id="register-timezone"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full h-11 py-2 leading-normal bg-[var(--nexus-surface)] text-[var(--nexus-ink)] pl-10 pr-3 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)] transition-colors"
                  >
                    <option value="America/Caracas">Caracas (GMT-4)</option>
                    <option value="America/Bogota">Bogotá (GMT-5)</option>
                    <option value="America/Mexico_City">México (GMT-6)</option>
                    <option value="Europe/Madrid">Madrid (CET)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="register-password" className="text-[var(--nexus-ink)] font-semibold block">
                  Contraseña (mín. 8)
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-[var(--nexus-ink)]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    id="register-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-11 bg-[var(--nexus-surface)] text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 pl-10 pr-4 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)] transition-colors"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-11 btn-obsidian rounded-full text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isPending ? 'Registrando tu cuenta...' : 'Crear perfil y entrar'}</span>
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>
          </form>

          <div className="pt-4 border-t border-[var(--nexus-ink)]/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--nexus-ink)]/70">
            <span>¿Ya tienes cuenta?</span>
            <Link
              href="/login"
              className="min-h-11 inline-flex items-center text-[var(--nexus-ink)] font-bold hover:underline"
            >
              Iniciar sesión
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
