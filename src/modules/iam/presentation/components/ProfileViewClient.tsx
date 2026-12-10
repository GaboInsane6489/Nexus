'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  Pencil,
  Share2,
  Eye,
  ShieldCheck,
  Check,
  X,
  QrCode,
  ExternalLink,
  Award,
} from 'lucide-react';
import {
  type AppRole,
  type UserProfile,
  type UserCertificateSummary,
  getInitials,
  updateProfileAction,
} from '@/modules/iam';
import {
  CertificateGuillocheSeal,
  EmptyStateSvg,
} from '@/shared/components/visuals';

const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: 'Administrador',
  coordinator: 'Coordinación',
  instructor: 'Docente',
  guardian: 'Representante',
  student: 'Estudiante',
};

interface ProfileViewClientProps {
  initialProfile: UserProfile;
  certificates: UserCertificateSummary[];
}

export function ProfileViewClient({ initialProfile, certificates }: ProfileViewClientProps) {
  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [recruiterPreview, setRecruiterPreview] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [fullName, setFullName] = useState(profile.fullName);
  const [username, setUsername] = useState(profile.username);
  const [documentId, setDocumentId] = useState(profile.documentId ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [timezone, setTimezone] = useState(profile.timezone);

  const handleCopyShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setErrorMsg('No se pudo copiar el enlace al portapapeles.');
    }
  };

  const handleToggleRecruiterPreview = () => {
    setRecruiterPreview((prev) => {
      const next = !prev;
      if (next) {
        setIsEditing(false);
      }
      return next;
    });
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);

    startTransition(async () => {
      const result = await updateProfileAction({
        fullName,
        username,
        documentId,
        bio,
        timezone,
      });

      if (!result.success) {
        setErrorMsg(result.error.message);
        return;
      }

      setProfile((prev) => ({
        ...prev,
        fullName,
        username,
        documentId,
        bio,
        timezone,
      }));
      setFeedbackMsg(result.message ?? 'Perfil actualizado.');
      setIsEditing(false);
    });
  };

  return (
    <div className="space-y-3.5 animate-reveal">
      {/* Banner de Portada Editorial Cristal & Platino */}
      <div className="relative">
        <div className="h-24 sm:h-28 rounded-2xl bg-[var(--nexus-surface)] border border-[var(--nexus-ink)]/10 overflow-hidden relative flex items-center justify-end px-4 sm:px-6 shadow-sm">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -left-12 w-72 h-72 rounded-full opacity-20 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, var(--nexus-accent) 0%, transparent 70%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 right-10 w-64 h-64 rounded-full opacity-15 blur-3xl"
            style={{
              background:
                'radial-gradient(circle, var(--nexus-accent) 0%, transparent 70%)',
            }}
          />
          <svg
            aria-hidden="true"
            viewBox="0 0 960 220"
            preserveAspectRatio="xMaxYMid slice"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            {/* Subtle architectural coordinate grid */}
            <path
              d="M0 55H960M0 110H960M0 165H960M180 0V220M360 0V220M540 0V220M720 0V220M900 0V220"
              stroke="var(--nexus-ink)"
              strokeWidth="1"
              strokeOpacity="0.05"
            />
            {/* Diagonal drafting vectors */}
            <path
              d="M420 220L640 0M560 220L780 0M700 220L920 0"
              stroke="var(--nexus-ink)"
              strokeWidth="1"
              strokeDasharray="4 6"
              strokeOpacity="0.1"
            />
            {/* Concentric orbital geometry */}
            <circle
              cx="810"
              cy="110"
              r="92"
              stroke="var(--nexus-ink)"
              strokeWidth="1.25"
              strokeOpacity="0.12"
            />
            <circle
              cx="810"
              cy="110"
              r="62"
              stroke="var(--nexus-accent)"
              strokeWidth="1.25"
              strokeDasharray="3 4"
              strokeOpacity="0.35"
            />
            <circle
              cx="810"
              cy="110"
              r="30"
              fill="var(--nexus-accent)"
              fillOpacity="0.08"
              stroke="var(--nexus-accent)"
              strokeWidth="1.25"
              strokeOpacity="0.4"
            />
            {/* Isometric architectural prism & modular nodes */}
            <polygon
              points="690,46 734,72 734,124 690,150 646,124 646,72"
              stroke="var(--nexus-ink)"
              strokeWidth="1.25"
              strokeOpacity="0.14"
            />
            <polygon
              points="810,82 838,110 810,138 782,110"
              fill="var(--nexus-accent)"
              fillOpacity="0.14"
              stroke="var(--nexus-accent)"
              strokeWidth="1.25"
              strokeOpacity="0.45"
            />
            <rect
              x="548"
              y="62"
              width="34"
              height="34"
              rx="8"
              stroke="var(--nexus-ink)"
              strokeWidth="1.25"
              strokeOpacity="0.15"
            />
            <circle cx="565" cy="79" r="4" fill="var(--nexus-accent)" fillOpacity="0.45" />
            <circle cx="690" cy="46" r="3" fill="var(--nexus-ink)" fillOpacity="0.22" />
            <circle cx="902" cy="110" r="3.5" fill="var(--nexus-accent)" fillOpacity="0.4" />
          </svg>
        </div>

        <div className="px-3.5 sm:px-5 flex flex-col sm:flex-row items-start sm:items-end justify-between -mt-8 relative z-10 gap-3">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[var(--nexus-surface)] p-1 shadow-[0_12px_28px_rgba(15,23,42,0.16)] border border-[var(--nexus-ink)]/15">
            <div className="w-full h-full rounded-full bg-[var(--nexus-ink)] flex items-center justify-center text-base sm:text-lg font-black text-[var(--nexus-surface)]">
              {getInitials(profile.fullName)}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {!recruiterPreview && (
              <button
                onClick={() => setIsEditing((prev) => !prev)}
                className="flex-1 sm:flex-initial btn-glass px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{isEditing ? 'Cancelar edición' : 'Editar perfil'}</span>
              </button>
            )}
            <button
              onClick={handleCopyShare}
              className="flex-1 sm:flex-initial btn-obsidian px-4 py-1.5 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
              ) : (
                <Share2 className="w-3.5 h-3.5" strokeWidth={2} />
              )}
              <span>{copied ? 'Enlace verificable copiado' : 'Compartir perfil'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Datos Principales */}
      <div className="px-0.5 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-serif text-lg sm:text-xl text-[var(--nexus-ink)] tracking-tight">
            {profile.fullName}
          </h1>
          {recruiterPreview ? (
            <span className="px-2 py-0.5 rounded-full bg-emerald-50/95 border border-emerald-600/25 text-[11px] font-semibold text-emerald-900 inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" strokeWidth={2} />
              Vista pública verificable
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/15 text-[11px] font-mono text-[var(--nexus-ink)]">
              C.I.: {profile.documentId ?? 'Sin cédula'}
            </span>
          )}
        </div>
        <p className="text-xs text-[var(--nexus-ink)]/70">
          {ROLE_LABELS[profile.role] ?? 'Estudiante'} desde{' '}
          {profile.createdAt.slice(0, 4)} ·{' '}
          <span className="text-[var(--nexus-ink)] font-mono font-semibold">@{profile.username}</span> · Zona horaria:{' '}
          {profile.timezone}
        </p>
        {profile.bio && (
          <p className="text-xs text-[var(--nexus-ink)]/70 max-w-2xl leading-relaxed pt-0.5">{profile.bio}</p>
        )}

        <div className="pt-0.5 flex items-center gap-3">
          <button
            onClick={handleToggleRecruiterPreview}
            className="text-xs text-[var(--nexus-ink)]/70 hover:text-[var(--nexus-ink)] inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span className="underline underline-offset-4">
              {recruiterPreview
                ? 'Volver a vista privada'
                : 'Ver como visitante'}
            </span>
          </button>
          {feedbackMsg && (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50/95 border border-emerald-600/25 text-xs text-emerald-900 font-semibold">
              {feedbackMsg}
            </span>
          )}
        </div>
      </div>

      {!recruiterPreview && isEditing && (
        <form
          onSubmit={handleSaveProfile}
          className="card-glass rounded-2xl p-3.5 sm:p-4 space-y-3 animate-reveal"
        >
          <div className="flex items-center justify-between border-b border-[var(--nexus-ink)]/10 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--nexus-ink)]">
                Editar datos personales
              </h3>
              <p className="text-xs text-[var(--nexus-ink)]/70">
                Tu nombre completo y cédula de identidad aparecen en tus certificados verificables.
              </p>
            </div>
            <button
              type="button"
              aria-label="Cerrar formulario"
              onClick={() => setIsEditing(false)}
              className="text-[var(--nexus-ink)]/60 hover:text-[var(--nexus-ink)] p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50/95 border border-red-500/30 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-[var(--nexus-ink)] font-semibold block">Nombre completo</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] px-3.5 py-2.5 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[var(--nexus-ink)] font-semibold block">Nombre de usuario</label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] font-mono px-3.5 py-2.5 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[var(--nexus-ink)] font-semibold block">
                Cédula de Identidad (C.I.)
              </label>
              <input
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                placeholder="V-24.518.920"
                required
                className="w-full bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] font-mono px-3.5 py-2.5 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[var(--nexus-ink)] font-semibold block">Zona horaria</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] px-3.5 py-2.5 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]"
              >
                <option value="America/Caracas">America/Caracas (GMT-4)</option>
                <option value="America/Bogota">America/Bogota (GMT-5)</option>
                <option value="America/Mexico_City">America/Mexico_City (GMT-6)</option>
                <option value="Europe/Madrid">Europe/Madrid (CET)</option>
              </select>
            </div>
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-[var(--nexus-ink)] font-semibold block">Biografía profesional</label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] px-3.5 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="submit"
              disabled={isPending}
              className="btn-obsidian px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer"
            >
              {isPending ? 'Guardando cambios...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      )}

      {/* Fila de 5 Indicadores */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-2 border-t border-[var(--nexus-ink)]/10">
        <div className="p-2.5 sm:p-3 rounded-xl card-glass">
          <span className="text-lg sm:text-xl font-bold text-[var(--nexus-ink)] font-mono">
            {profile.verifiedCertificatesCount}
          </span>
          <span className="text-[11px] text-[var(--nexus-ink)]/70 block mt-0.5">Certificados verificables</span>
        </div>
        <div className="p-2.5 sm:p-3 rounded-xl card-glass">
          <span className="text-lg sm:text-xl font-bold text-[var(--nexus-ink)] font-mono">
            {profile.completedCoursesCount}
          </span>
          <span className="text-[11px] text-[var(--nexus-ink)]/70 block mt-0.5">Cursos aprobados</span>
        </div>
        <div className="p-2.5 sm:p-3 rounded-xl card-glass">
          <span className="text-lg sm:text-xl font-bold text-[var(--nexus-ink)] font-mono">{profile.weightedGpa}</span>
          <span className="text-[11px] text-[var(--nexus-ink)]/70 block mt-0.5">Récord académico</span>
        </div>
        <div className="p-2.5 sm:p-3 rounded-xl card-glass">
          <span className="text-lg sm:text-xl font-bold text-[var(--nexus-ink)] font-mono">{profile.streakDays}</span>
          <span className="text-[11px] text-[var(--nexus-ink)]/70 block mt-0.5">Días en racha activa</span>
        </div>
        <div className="p-2.5 sm:p-3 rounded-xl card-glass col-span-2 sm:col-span-1">
          <span className="text-lg sm:text-xl font-bold text-[var(--nexus-ink)] font-mono">
            {profile.xpTotal.toLocaleString('es-VE')}
          </span>
          <span className="text-[11px] text-[var(--nexus-ink)]/70 block mt-0.5">
            Puntos · Nivel {profile.currentLevel}
          </span>
        </div>
      </div>

      {/* Vitrina de Certificados */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-base sm:text-lg text-[var(--nexus-ink)] flex items-center gap-2">
            <Award className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
            <span>Certificados académicos verificables</span>
          </h2>
          <span className="text-xs text-[var(--nexus-ink)]/70 hidden sm:inline">
            Verificación pública para empresas e instituciones
          </span>
        </div>

        {certificates.length === 0 ? (
          <div className="card-glass rounded-2xl p-5 text-center space-y-1.5">
            <EmptyStateSvg variant="activity" className="w-16 h-16 mx-auto mb-2" />
            <p className="text-xs sm:text-sm font-semibold text-[var(--nexus-ink)]">
              Aún no tienes certificados verificables emitidos
            </p>
            <p className="text-xs text-[var(--nexus-ink)]/70 max-w-md mx-auto">
              Los certificados se emiten al aprobar la calificación mínima, asistir a las clases requeridas y completar el cierre del acta.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {certificates.map((cert) => (
              <div key={cert.id} className="card-glass rounded-2xl p-3.5 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="px-2 py-0.5 rounded-md bg-[var(--nexus-ink)]/10 text-[var(--nexus-ink)] font-semibold">
                      {cert.verificationCode}
                    </span>
                    {cert.isRevoked ? (
                      <span className="px-2 py-0.5 rounded-full bg-red-50/95 border border-red-500/25 text-red-800 font-semibold flex items-center gap-1">
                        <X className="w-3.5 h-3.5" strokeWidth={2} />
                        Revocado
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50/95 border border-emerald-600/25 text-emerald-900 font-semibold flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" strokeWidth={2} />
                        Válido
                      </span>
                    )}
                  </div>
                  <div className="flex items-start justify-between gap-3 pt-1">
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-sm font-bold text-[var(--nexus-ink)] leading-snug">{cert.courseTitle}</h3>
                      <p className="text-[11px] text-[var(--nexus-ink)]/70">Sello digital de autenticidad</p>
                    </div>
                    <CertificateGuillocheSeal
                      status={cert.isRevoked ? 'REVOKED' : 'VALID'}
                      className="w-10 h-10 shrink-0"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--nexus-ink)]/10 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[var(--nexus-ink)]/70 block text-[10px]">Resultado final</span>
                    <span className="text-[var(--nexus-ink)] font-mono font-bold">
                      {cert.finalGrade.toFixed(1)} / 100 · {cert.attendancePct.toFixed(1)}%
                    </span>
                  </div>
                  <Link
                    href={`/verify/${cert.verificationCode}`}
                    className="px-3 py-1.5 rounded-full bg-[var(--nexus-ink)] hover:opacity-90 text-[var(--nexus-surface)] font-semibold flex items-center gap-1.5 transition"
                  >
                    <QrCode className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Verificar</span>
                    <ExternalLink className="w-3 h-3 text-[var(--nexus-surface)]/80" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
