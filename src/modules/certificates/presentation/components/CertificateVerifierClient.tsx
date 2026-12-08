'use client';

import React, { useState, useTransition } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  Hash,
  CheckCircle2,
  XCircle,
  Printer,
  Copy,
  Check,
  Link2,
} from 'lucide-react';
import {
  BadgeMedallionSvg,
  CertificateGuillocheSeal,
  CertificateQrSvg,
  EmptyStateSvg,
} from '@/shared/components/visuals';
import type { AppRole } from '@/modules/iam';
import type {
  BadgeEntity,
  UserGamificationSummary,
} from '@/modules/gamification';
import type {
  CertificateSnapshotEntity,
  CertificateVerificationPayload,
} from '../../domain/entities';
import { verifyCertificateAction } from '../actions';

const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: 'Administrador',
  coordinator: 'Coordinación',
  instructor: 'Docente',
  guardian: 'Representante',
  student: 'Estudiante',
};

function sanitizeBadgeText(value: string): string {
  return value.replace(/\s*\(?\bDAG\b\)?/gi, '').trim();
}

interface CertificateVerifierClientProps {
  initialPayload: CertificateVerificationPayload | null;
  allCertificates: CertificateSnapshotEntity[];
  badges: BadgeEntity[];
  userRole?: AppRole | null;
  initialGamification?: UserGamificationSummary | null;
}

export function CertificateVerifierClient({
  initialPayload,
  allCertificates,
  badges,
  userRole = null,
  initialGamification = null,
}: CertificateVerifierClientProps) {
  const [codeInput, setCodeInput] = useState(
    initialPayload?.verificationCode ?? ''
  );
  const [verification, setVerification] =
    useState<CertificateVerificationPayload | null>(initialPayload);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleCopyPublicLink = async (verificationCode: string) => {
    const relativePath = `/verify/${verificationCode}`;
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${relativePath}`
        : relativePath;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedCode(verificationCode);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      setCopiedCode(null);
    }
  };

  const handleVerifyCode = (targetCode?: string) => {
    const code = (targetCode ?? codeInput).trim().toUpperCase();
    setCodeInput(code);
    startTransition(async () => {
      const res = await verifyCertificateAction(code);
      if (res.success) {
        setVerification(res.data);
      }
    });
  };

  return (
    <div className="space-y-7 animate-reveal">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 text-[11px] font-semibold text-[var(--nexus-ink)] mb-2 shadow-xs">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--nexus-accent)]" strokeWidth={1.75} />
            <span>Validación oficial</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-[var(--nexus-ink)] tracking-tight">
            Verificador de certificados
          </h1>
          <p className="text-xs text-[var(--nexus-ink)]/70 mt-0.5">
            Consulta al instante la autenticidad de un certificado emitido y revisa tu progreso
            e insignias obtenidas.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 @3xl/workspace:grid-cols-12 gap-5">
        <div className="@3xl/workspace:col-span-7 card-glass rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="space-y-3">
            <label className="text-xs font-bold text-[var(--nexus-ink)] flex items-center justify-between">
              <span>Código de verificación</span>
            </label>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-[var(--nexus-ink)]/50 absolute left-3.5 top-1/2 -translate-y-1/2"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="Ej. NEX-2026-9F4K2M8X"
                  className="w-full bg-[var(--nexus-surface)]/90 text-xs font-mono text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 pl-10 pr-4 py-2.5 rounded-full border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]"
                />
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleVerifyCode()}
                className="btn-obsidian px-6 py-2.5 rounded-full text-xs font-bold cursor-pointer shrink-0"
              >
                {isPending ? 'Verificando...' : 'Verificar certificado'}
              </button>
            </div>

            {allCertificates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                <span className="text-[var(--nexus-ink)]/70 mr-1">Certificados emitidos:</span>
                {allCertificates.map((c) => (
                  <button
                    key={c.verificationCode}
                    type="button"
                    onClick={() => handleVerifyCode(c.verificationCode)}
                    className={`px-2.5 py-1 rounded-full font-mono border transition cursor-pointer ${
                      verification?.verificationCode === c.verificationCode
                        ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-bold border-[var(--nexus-ink)]'
                        : c.isRevoked
                        ? 'bg-red-50/95 text-red-800 border-red-500/30 hover:border-red-500'
                        : 'bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] border-[var(--nexus-ink)]/15 hover:border-[var(--nexus-ink)]/35'
                    }`}
                  >
                    {c.verificationCode} {c.isRevoked ? '(Revocado)' : ''}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!verification && (
            <div className="rounded-2xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)]/70 border border-[var(--nexus-ink)]/10 p-6 text-center text-xs">
              <EmptyStateSvg variant="search" className="w-20 h-20 mx-auto mb-3" />
              <div className="max-w-md mx-auto space-y-1">
                <span className="font-bold text-[var(--nexus-ink)] block">
                  Consulta de certificado oficial
                </span>
                <span className="block">
                  Ingresa un código con formato{' '}
                  <code className="font-mono text-[var(--nexus-ink)] font-semibold">
                    NEX-AAAA-XXXXXXXX
                  </code>{' '}
                  para validar su autenticidad y sello digital.
                </span>
              </div>
            </div>
          )}

          {verification?.status === 'VALID' && verification.certificate && (
            <div className="rounded-2xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] border border-[var(--nexus-ink)]/15 p-5 space-y-4 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.12)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--nexus-ink)]/10 pb-3.5">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-50/95 border border-emerald-600/20 text-emerald-900 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2.2} />
                  <span>Certificado oficial válido y auténtico</span>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-mono text-xs font-bold">
                  {verification.certificate.verificationCode}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-[var(--nexus-ink)]/70 block text-[11px]">
                    Titular
                  </span>
                  <span className="text-sm font-bold text-[var(--nexus-ink)] block mt-0.5">
                    {verification.certificate.studentFullName}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--nexus-ink)]/75">
                    C.I. / Documento: {verification.certificate.studentDocument}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--nexus-ink)]/70 block text-[11px]">
                    Curso o programa aprobado
                  </span>
                  <span className="text-sm font-bold text-[var(--nexus-ink)] block mt-0.5">
                    {verification.certificate.courseCode} —{' '}
                    {verification.certificate.courseTitle}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--nexus-ink)]/75 font-semibold">
                    {verification.certificate.academicCredits} créditos académicos
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/10 text-xs">
                <div>
                  <span className="text-[var(--nexus-ink)]/70 block text-[10px]">
                    Nota final
                  </span>
                  <span className="font-mono font-bold text-[var(--nexus-ink)] text-sm">
                    {verification.certificate.finalGrade.toFixed(2)} / 100
                  </span>
                </div>
                <div>
                  <span className="text-[var(--nexus-ink)]/70 block text-[10px]">
                    Asistencia registrada
                  </span>
                  <span className="font-mono font-bold text-[var(--nexus-ink)] text-sm">
                    {verification.certificate.attendancePct.toFixed(1)}%
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-[var(--nexus-ink)]/70 block text-[10px]">
                    Requisitos cumplidos
                  </span>
                  <span className="font-semibold text-[var(--nexus-ink)] text-xs">
                    Nota, asistencia y pago verificado
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px]">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <CertificateGuillocheSeal
                    status="VALID"
                    className="w-20 h-20 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="text-[var(--nexus-ink)]/70 flex items-center gap-1">
                      <Hash className="w-3 h-3 shrink-0" /> Sello digital de autenticidad:
                    </span>
                    <p className="font-mono text-[var(--nexus-ink)] truncate mt-0.5 font-medium">
                      {verification.certificate.signatureHash}
                    </p>
                    <span className="text-[10px] text-[var(--nexus-ink)]/60 block mt-1">
                      Escanea el código QR para verificación pública instantánea.
                    </span>
                  </div>
                </div>
                <CertificateQrSvg
                  value={`https://nexus.local/verify/${verification.verificationCode}`}
                  className="w-20 h-20 rounded-xl border border-[var(--nexus-ink)]/15 shrink-0 self-end sm:self-center"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1 print:hidden">
                <div className="flex items-center gap-2 min-w-0 px-3 py-1.5 rounded-full bg-[var(--nexus-ink)]/[0.06] border border-[var(--nexus-ink)]/10 text-[11px] font-mono text-[var(--nexus-ink)]/80">
                  <Link2 className="w-3.5 h-3.5 text-[var(--nexus-ink)]/60 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">
                    /verify/{verification.verificationCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyPublicLink(verification.verificationCode)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--nexus-surface)] border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)] font-semibold hover:border-[var(--nexus-ink)]/35 transition cursor-pointer shrink-0"
                  >
                    {copiedCode === verification.verificationCode ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" strokeWidth={2} />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" strokeWidth={1.75} />
                        <span>Copiar enlace</span>
                      </>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-obsidian inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold cursor-pointer shrink-0"
                >
                  <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Imprimir o guardar PDF</span>
                </button>
              </div>
            </div>
          )}

          {verification?.status === 'REVOKED' && verification.certificate && (
            <div className="rounded-2xl bg-red-50/95 border border-red-500/35 p-5 space-y-3.5 text-xs text-red-950">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-red-800 font-bold text-sm">
                    <ShieldAlert className="w-5 h-5 shrink-0" strokeWidth={2} />
                    <span>
                      Certificado revocado ({verification.verificationCode})
                    </span>
                  </div>
                  <p className="text-red-900">
                    Titular:{' '}
                    <strong>{verification.certificate.studentFullName}</strong> · Curso:{' '}
                    <strong>{verification.certificate.courseCode}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <CertificateGuillocheSeal
                    status="REVOKED"
                    className="w-20 h-20 shrink-0"
                  />
                  <CertificateQrSvg
                    value={`https://nexus.local/verify/${verification.verificationCode}`}
                    className="w-20 h-20 rounded-xl border border-red-500/25 shrink-0"
                  />
                </div>
              </div>
              <p className="p-3 rounded-xl bg-white border border-red-500/25 text-red-800">
                Motivo de revocación:{' '}
                {verification.certificate.revokedReason}
              </p>
            </div>
          )}

          {verification?.status === 'NOT_FOUND' && (
            <div className="rounded-2xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)]/70 border border-[var(--nexus-ink)]/10 p-5 flex items-center gap-3 text-xs">
              <XCircle className="w-5 h-5 text-[var(--nexus-ink)]/50 shrink-0" />
              <div>
                <span className="font-bold text-[var(--nexus-ink)] block">
                  Código no encontrado ({verification.verificationCode})
                </span>
                <span>
                  No existe ningún certificado emitido con este código de verificación. Revisa los
                  caracteres e intenta de nuevo.
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="@3xl/workspace:col-span-5 space-y-5">
          <div className="card-glass rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--nexus-ink)]/10 pb-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--nexus-ink)]">
                  Nivel y puntos de experiencia
                </h3>
                <p className="text-[11px] text-[var(--nexus-ink)]/70">
                  Avance acumulado por tus clases y evaluaciones
                </p>
              </div>
              {initialGamification ? (
                <span className="px-3 py-1 rounded-full bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-mono font-bold text-xs whitespace-nowrap shrink-0">
                  Nivel {initialGamification.currentLevel}
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]/75 font-semibold text-xs whitespace-nowrap shrink-0">
                  Invitado
                </span>
              )}
            </div>

            {initialGamification ? (
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between text-[var(--nexus-ink)]/80 font-mono">
                  <span>Puntos acumulados: {initialGamification.totalXp} pts</span>
                  <span>
                    Siguiente nivel: {initialGamification.nextLevelRequiredXp} pts
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[var(--nexus-ink)]/15 overflow-hidden">
                  <div
                    className="h-full bg-[var(--nexus-ink)] transition-all duration-200"
                    style={{ width: `${initialGamification.levelProgressPct}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--nexus-ink)]/70 pt-1">
                  <span>
                    Racha actual:{' '}
                    <strong className="text-[var(--nexus-ink)]">
                      {initialGamification.currentStreakDays} días
                    </strong>
                  </span>
                  <span>
                    Bonificación por racha:{' '}
                    <strong className="text-[var(--nexus-ink)]">
                      {initialGamification.streakMultiplier}x
                    </strong>
                  </span>
                  {userRole && (
                    <span className="text-[10px] text-[var(--nexus-ink)]/70">
                      Rol: {ROLE_LABELS[userRole]}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 p-4 text-xs text-[var(--nexus-ink)]/70">
                Inicia sesión para consultar tu nivel y puntos acumulados
              </div>
            )}
          </div>

          <div className="card-glass rounded-3xl p-5 space-y-3.5">
            <h3 className="text-sm font-bold text-[var(--nexus-ink)] flex items-center justify-between">
              <span>Insignias ({badges.length})</span>
              <span className="text-[11px] text-[var(--nexus-ink)]/70">
                Reconocimientos
              </span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {badges.map((badge) => {
                const cleanName = sanitizeBadgeText(badge.name);
                const cleanDescription = sanitizeBadgeText(badge.description);
                return (
                  <div
                    key={badge.id}
                    title={cleanDescription}
                    className={`p-3 rounded-2xl border transition flex items-center gap-2.5 ${
                      badge.isUnlocked
                        ? 'bg-[var(--nexus-surface)]/90 border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)] shadow-xs'
                        : 'bg-[var(--nexus-surface)]/45 border-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]/65'
                    }`}
                  >
                    <BadgeMedallionSvg
                      iconKey={badge.iconKey}
                      unlocked={Boolean(badge.isUnlocked)}
                      className="w-12 h-12 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="font-bold text-xs leading-snug block line-clamp-2">
                        {cleanName}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--nexus-ink)]/75 font-semibold block">
                        +{badge.xpBonus} pts · {badge.isUnlocked ? 'Desbloqueada' : 'En progreso'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
