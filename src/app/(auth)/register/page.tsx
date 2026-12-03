'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Layers, User, Mail, FileBadge, Globe, Lock, ArrowRight } from 'lucide-react';
import { registerStudentAccountAction } from '@/modules/iam';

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
      <div className="w-full max-w-lg card-glass bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 rounded-3xl p-6 sm:p-8 space-y-6 animate-reveal">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[var(--nexus-ink)] flex items-center justify-center shadow-[0_10px_25px_rgba(9,11,15,0.24)]">
            <Layers className="w-5 h-5 text-[var(--nexus-surface)]" strokeWidth={2.2} />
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
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                className="w-full h-11 bg-white text-[#090B0F] pl-10 pr-4 rounded-xl border border-slate-900/15 focus:outline-none focus:border-[#090B0F]"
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
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  id="register-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="maria.rojas@correo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-11 bg-white text-[#090B0F] pl-10 pr-4 rounded-xl border border-slate-900/15 focus:outline-none focus:border-[#090B0F]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="register-document" className="text-[var(--nexus-ink)] font-semibold block">
                Cédula de Identidad (C.I.)
              </label>
              <div className="relative">
                <FileBadge
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  id="register-document"
                  type="text"
                  required
                  placeholder="V-24.518.920"
                  value={documentId}
                  onChange={(e) => setDocumentId(e.target.value)}
                  className="w-full h-11 bg-white text-[#090B0F] font-mono pl-10 pr-4 rounded-xl border border-slate-900/15 focus:outline-none focus:border-[#090B0F]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="register-timezone" className="text-[var(--nexus-ink)] font-semibold block">
                Zona horaria
              </label>
              <div className="relative">
                <Globe
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <select
                  id="register-timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full h-11 truncate bg-white text-[#090B0F] pl-10 pr-4 rounded-xl border border-slate-900/15 focus:outline-none focus:border-[#090B0F]"
                >
                  <option value="America/Caracas">Venezuela — Caracas (GMT-4)</option>
                  <option value="America/Bogota">Colombia — Bogotá (GMT-5)</option>
                  <option value="America/Mexico_City">México — Ciudad de México (GMT-6)</option>
                  <option value="Europe/Madrid">España — Madrid (CET)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="register-password" className="text-[var(--nexus-ink)] font-semibold block">
                Contraseña (mínimo 8 caracteres)
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                  className="w-full h-11 bg-white text-[#090B0F] pl-10 pr-4 rounded-xl border border-slate-900/15 focus:outline-none focus:border-[#090B0F]"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full h-11 btn-obsidian rounded-full text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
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
  );
}
