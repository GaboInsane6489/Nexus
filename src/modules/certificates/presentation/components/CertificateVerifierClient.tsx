'use client';

import React, { useMemo, useState, useSyncExternalStore, useTransition } from 'react';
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
  FileBadge2,
  FileCheck2,
  Ban,
} from 'lucide-react';
import {
  BadgeMedallionSvg,
  CertificateGuillocheSeal,
  CertificateQrSvg,
  EmptyStateSvg,
} from '@/shared/components/visuals';
import {
  DEFAULT_INSTITUTION_SETTINGS,
  type InstitutionSettings,
} from '@/shared/lib/settings/config';
import type { AppRole } from '@/modules/iam';
import type {
  BadgeEntity,
  UserGamificationSummary,
} from '@/modules/gamification';
import {
  CONSTANCIA_DOCUMENT_LABELS,
  CONSTANCIA_SHORT_LABELS,
  type CertificateDocumentType,
  type CertificateSnapshotEntity,
  type CertificateVerificationPayload,
  type ConstanciaDocumentType,
  type ConstanciaTargetOptions,
} from '../../domain/entities';
import {
  issueConstanciaAction,
  revokeCertificateAction,
  verifyCertificateAction,
} from '../actions';

const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: 'Administrador',
  coordinator: 'Coordinación',
  instructor: 'Docente',
  guardian: 'Representante',
  student: 'Estudiante',
};

const CONSTANCIA_TYPES: readonly ConstanciaDocumentType[] = [
  'constancia_estudio',
  'constancia_inscripcion',
  'constancia_solvencia',
  'constancia_calificaciones',
];

const ISSUER_ROLES: ReadonlySet<AppRole> = new Set([
  'super_admin',
  'coordinator',
  'student',
  'guardian',
]);

const EMPTY_OPTIONS: ConstanciaTargetOptions = {
  students: [],
  terms: [],
  sections: [],
};

function sanitizeBadgeText(value: string): string {
  return value.replace(/\s*\(?\bDAG\b\)?/gi, '').trim();
}

function formatIssuedDate(value: string): string {
  if (!value) return 'Fecha no disponible';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Caracas',
  }).format(parsed);
}

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function getSubjectStatusLabel(status: string): string {
  switch (status) {
    case 'completed':
      return 'Aprobada';
    case 'active':
      return 'Cursando';
    case 'failed_grade':
      return 'Reprobada';
    case 'failed_attendance':
      return 'Inasistencia';
    default:
      return 'Registrada';
  }
}

const subscribeOrigin = () => () => {};

interface CertificateVerifierClientProps {
  initialPayload: CertificateVerificationPayload | null;
  allCertificates: CertificateSnapshotEntity[];
  badges: BadgeEntity[];
  userRole?: AppRole | null;
  initialGamification?: UserGamificationSummary | null;
  issuanceOptions?: ConstanciaTargetOptions;
  institutionSettings?: InstitutionSettings;
  publicOrigin?: string;
}

export function CertificateVerifierClient({
  initialPayload,
  allCertificates,
  badges,
  userRole = null,
  initialGamification = null,
  issuanceOptions = EMPTY_OPTIONS,
  institutionSettings = DEFAULT_INSTITUTION_SETTINGS,
  publicOrigin = '',
}: CertificateVerifierClientProps) {
  const normalizedInitialOrigin = publicOrigin.trim().replace(/\/+$/, '');
  const clientOrigin = useSyncExternalStore(
    subscribeOrigin,
    () => window.location.origin.replace(/\/+$/, ''),
    () => normalizedInitialOrigin
  );
  const [recentCertificates, setRecentCertificates] =
    useState<CertificateSnapshotEntity[]>(allCertificates);
  const [codeInput, setCodeInput] = useState(
    initialPayload?.verificationCode ?? ''
  );
  const [verification, setVerification] =
    useState<CertificateVerificationPayload | null>(initialPayload);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Estado para emisión de constancias con QR
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    issuanceOptions.students[0]?.id ?? ''
  );
  const [selectedDocType, setSelectedDocType] =
    useState<ConstanciaDocumentType>('constancia_estudio');
  const [selectedTermId, setSelectedTermId] = useState<string>('');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [issueFeedback, setIssueFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isIssuing, startIssueTransition] = useTransition();

  // Estado para revocación por Coordinación / Super Admin
  const [showRevokeForm, setShowRevokeForm] = useState(false);
  const [revokeReason, setRevokeReason] = useState('');
  const [revokeFeedback, setRevokeFeedback] = useState<string | null>(null);
  const [isRevoking, startRevokeTransition] = useTransition();

  const canIssueConstancia =
    userRole !== null &&
    ISSUER_ROLES.has(userRole) &&
    issuanceOptions.students.length > 0;

  const canRevoke =
    userRole === 'coordinator' || userRole === 'super_admin';

  const filteredSections = useMemo(() => {
    if (!selectedTermId) return issuanceOptions.sections;
    return issuanceOptions.sections.filter(
      (section) => section.academicTermId === selectedTermId
    );
  }, [issuanceOptions.sections, selectedTermId]);

  const buildQrValue = (verificationCode: string): string => {
    const relativePath = `/verify/${verificationCode}`;
    if (!clientOrigin) return relativePath;
    const candidate = `${clientOrigin}${relativePath}`;
    return getUtf8ByteLength(candidate) <= 106 ? candidate : relativePath;
  };

  const handleCopyPublicLink = async (verificationCode: string) => {
    const relativePath = `/verify/${verificationCode}`;
    const fullUrl = clientOrigin
      ? `${clientOrigin}${relativePath}`
      : typeof window !== 'undefined'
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
    setVerifyError(null);
    setShowRevokeForm(false);
    setRevokeFeedback(null);
    startTransition(async () => {
      const res = await verifyCertificateAction(code);
      if (res.success) {
        setVerification(res.data);
      } else {
        setVerifyError(res.error.message);
      }
    });
  };

  const handleIssueConstancia = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIssueFeedback(null);
    setVerifyError(null);
    setShowRevokeForm(false);

    startIssueTransition(async () => {
      const res = await issueConstanciaAction({
        studentId: selectedStudentId,
        documentType: selectedDocType,
        academicTermId: selectedTermId || null,
        sectionId: selectedSectionId || null,
      });

      if (!res.success) {
        setIssueFeedback({
          type: 'error',
          message: res.error.message,
        });
        return;
      }

      const issuedVerification = res.data.verification;
      setVerification(issuedVerification);
      setCodeInput(res.data.issued.verificationCode);
      setIssueFeedback({
        type: 'success',
        message: `${CONSTANCIA_SHORT_LABELS[selectedDocType]} generada (${res.data.issued.verificationCode}).`,
      });

      if (issuedVerification.certificate) {
        const newCert = issuedVerification.certificate;
        setRecentCertificates((prev) => {
          const withoutDup = prev.filter(
            (item) => item.verificationCode !== newCert.verificationCode
          );
          return [newCert, ...withoutDup].slice(0, 10);
        });
      }
    });
  };

  const handleRevokeCertificate = () => {
    const cert = verification?.certificate;
    const targetId = cert?.certificateId ?? cert?.id;
    if (!cert || !targetId) return;

    setRevokeFeedback(null);
    startRevokeTransition(async () => {
      const res = await revokeCertificateAction(targetId, revokeReason);
      if (!res.success) {
        setRevokeFeedback(res.error.message);
        return;
      }

      const trimmedReason = revokeReason.trim();
      setVerification((prev) =>
        prev && prev.certificate
          ? {
              ...prev,
              status: 'REVOKED',
              certificate: {
                ...prev.certificate,
                isRevoked: true,
                revokedReason: trimmedReason,
              },
            }
          : prev
      );
      setRecentCertificates((prev) =>
        prev.map((item) =>
          item.verificationCode === cert.verificationCode
            ? { ...item, isRevoked: true, revokedReason: trimmedReason }
            : item
        )
      );
      setShowRevokeForm(false);
      setRevokeReason('');
    });
  };

  const activeCert = verification?.certificate;
  const activeDocType: CertificateDocumentType =
    activeCert?.documentType ?? 'course_completion';
  const resolvedInstitution = activeCert?.institution ?? {
    institutionName: institutionSettings.institutionName,
    institutionTagline: institutionSettings.institutionTagline,
    directorName: institutionSettings.directorName,
    directorTitle: institutionSettings.directorTitle,
    institutionCode: institutionSettings.institutionCode,
    cityLabel: institutionSettings.cityLabel,
    gradingScale: institutionSettings.gradingScale,
    minPassingGrade: institutionSettings.minPassingGrade,
  };

  return (
    <div className="space-y-4 animate-reveal">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 print:hidden">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 text-[11px] font-semibold text-[var(--nexus-ink)] mb-1.5 shadow-xs">
            <ShieldCheck
              className="w-3.5 h-3.5 text-[var(--nexus-accent)]"
              strokeWidth={1.75}
            />
            <span>Validación oficial y constancias QR</span>
          </div>
          <h1 className="font-serif text-lg sm:text-xl text-[var(--nexus-ink)] tracking-tight">
            Verificador de certificados y constancias
          </h1>
          <p className="text-xs text-[var(--nexus-ink)]/70 mt-0.5">
            Valida autenticidad por código o QR, emite constancias oficiales y
            consulta tus insignias.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 @3xl/workspace:grid-cols-12 gap-4">
        <div className="@3xl/workspace:col-span-7 space-y-4 print:col-span-12">
          {canIssueConstancia && (
            <form
              onSubmit={handleIssueConstancia}
              className="card-glass rounded-2xl p-3.5 sm:p-4 space-y-3 print:hidden"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[var(--nexus-ink)]/10 pb-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[var(--nexus-ink)] text-[var(--nexus-surface)] flex items-center justify-center shrink-0">
                    <FileBadge2 className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-xs sm:text-sm font-bold text-[var(--nexus-ink)] leading-tight">
                      Emitir Constancia Oficial con QR
                    </h2>
                    <p className="text-[11px] text-[var(--nexus-ink)]/65 truncate">
                      Documento firmado con sello digital SHA-256 e imprimible
                      en PDF
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="space-y-1 sm:col-span-2">
                  <label
                    htmlFor="constancia-student"
                    className="text-[11px] font-semibold text-[var(--nexus-ink)]/80 block"
                  >
                    Estudiante titular
                  </label>
                  <select
                    id="constancia-student"
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full bg-[var(--nexus-surface)]/95 text-xs text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]"
                  >
                    {issuanceOptions.students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.fullName}
                        {student.documentId ? ` · ${student.documentId}` : ''}
                        {student.relationshipLabel
                          ? ` (${student.relationshipLabel})`
                          : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-semibold text-[var(--nexus-ink)]/80 block">
                    Tipo de documento oficial
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {CONSTANCIA_TYPES.map((docType) => {
                      const active = selectedDocType === docType;
                      return (
                        <button
                          key={docType}
                          type="button"
                          onClick={() => setSelectedDocType(docType)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer text-left ${
                            active
                              ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] border-[var(--nexus-ink)]'
                              : 'bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] border-[var(--nexus-ink)]/15 hover:border-[var(--nexus-ink)]/35'
                          }`}
                        >
                          {CONSTANCIA_SHORT_LABELS[docType]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="constancia-term"
                    className="text-[11px] font-semibold text-[var(--nexus-ink)]/80 block"
                  >
                    Período académico
                  </label>
                  <select
                    id="constancia-term"
                    value={selectedTermId}
                    onChange={(e) => {
                      setSelectedTermId(e.target.value);
                      setSelectedSectionId('');
                    }}
                    className="w-full bg-[var(--nexus-surface)]/95 text-xs text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]"
                  >
                    <option value="">Período activo (automático)</option>
                    {issuanceOptions.terms.map((term) => (
                      <option key={term.id} value={term.id}>
                        {term.code} — {term.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="constancia-section"
                    className="text-[11px] font-semibold text-[var(--nexus-ink)]/80 block"
                  >
                    Grado y sección
                  </label>
                  <select
                    id="constancia-section"
                    value={selectedSectionId}
                    onChange={(e) => setSelectedSectionId(e.target.value)}
                    className="w-full bg-[var(--nexus-surface)]/95 text-xs text-[var(--nexus-ink)] px-3 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]"
                  >
                    <option value="">Sección asignada (automática)</option>
                    {filteredSections.map((section) => (
                      <option key={section.id} value={section.id}>
                        {section.gradeLevelName
                          ? `${section.gradeLevelName} · Sección ${section.sectionLetter}`
                          : `${section.code} — ${section.name}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {issueFeedback && (
                <div
                  className={`px-3 py-2 rounded-xl text-[11px] font-medium border ${
                    issueFeedback.type === 'error'
                      ? 'bg-red-50/95 border-red-500/30 text-red-900'
                      : 'bg-emerald-50/95 border-emerald-600/25 text-emerald-900'
                  }`}
                >
                  {issueFeedback.message}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-[var(--nexus-ink)]/65">
                  Valida matrículas y solvencia en tiempo real antes de firmar.
                </span>
                <button
                  type="submit"
                  disabled={isIssuing || !selectedStudentId}
                  className="btn-obsidian inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <FileCheck2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>
                    {isIssuing
                      ? 'Generando firma...'
                      : 'Generar Constancia QR'}
                  </span>
                </button>
              </div>
            </form>
          )}

          <div className="card-glass rounded-2xl p-3.5 sm:p-4 space-y-4 print:border-0 print:bg-transparent print:p-0 print:shadow-none">
            <div className="space-y-2.5 print:hidden">
              <label className="text-xs font-bold text-[var(--nexus-ink)] flex items-center justify-between">
                <span>Código de verificación</span>
              </label>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-[var(--nexus-ink)]/50 absolute left-3.5 top-1/2 -translate-y-1/2"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleVerifyCode();
                      }
                    }}
                    placeholder="Ej. NEX-2026-9F4K2M8X"
                    className="w-full bg-[var(--nexus-surface)]/90 text-xs font-mono text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 pl-10 pr-4 py-2 rounded-full border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]"
                  />
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleVerifyCode()}
                  className="btn-obsidian px-5 py-2 rounded-full text-xs font-bold cursor-pointer shrink-0"
                >
                  {isPending ? 'Verificando...' : 'Verificar documento'}
                </button>
              </div>

              {verifyError && (
                <p className="text-[11px] text-red-700 font-medium px-1">
                  {verifyError}
                </p>
              )}

              {recentCertificates.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                  <span className="text-[var(--nexus-ink)]/70 mr-1">
                    Documentos recientes:
                  </span>
                  {recentCertificates.map((c) => (
                    <button
                      key={c.verificationCode}
                      type="button"
                      onClick={() => handleVerifyCode(c.verificationCode)}
                      className={`px-2.5 py-0.5 rounded-full font-mono border transition cursor-pointer ${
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
              <div className="rounded-2xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)]/70 border border-[var(--nexus-ink)]/10 p-5 text-center text-xs print:hidden">
                <EmptyStateSvg
                  variant="search"
                  className="w-16 h-16 mx-auto mb-2.5"
                />
                <div className="max-w-md mx-auto space-y-1">
                  <span className="font-bold text-[var(--nexus-ink)] block">
                    Consulta de certificado o constancia oficial
                  </span>
                  <span className="block">
                    Ingresa un código con formato{' '}
                    <code className="font-mono text-[var(--nexus-ink)] font-semibold">
                      NEX-AAAA-XXXXXXXX
                    </code>{' '}
                    o{' '}
                    <code className="font-mono text-[var(--nexus-ink)] font-semibold">
                      NEX-C-AAAA-XXXXXXXX
                    </code>{' '}
                    para validar su autenticidad y sello digital.
                  </span>
                </div>
              </div>
            )}

            {verification?.status === 'VALID' && activeCert && (
              <div className="print-sheet rounded-2xl bg-[var(--nexus-surface)]/95 text-[var(--nexus-ink)] border border-[var(--nexus-ink)]/15 p-4 sm:p-5 space-y-4 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.12)]">
                {/* Membrete institucional oficial */}
                <div className="flex flex-wrap items-start justify-between gap-2.5 border-b border-[var(--nexus-ink)]/10 pb-3">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--nexus-ink)]/60 block">
                      {resolvedInstitution.institutionName}
                      {resolvedInstitution.institutionCode
                        ? ` · Código ${resolvedInstitution.institutionCode}`
                        : ''}
                    </span>
                    <h2 className="font-serif text-base sm:text-lg font-bold text-[var(--nexus-ink)] leading-snug">
                      {CONSTANCIA_DOCUMENT_LABELS[activeDocType]}
                    </h2>
                    <p className="text-[11px] text-[var(--nexus-ink)]/65">
                      {resolvedInstitution.institutionTagline} · Emitido el{' '}
                      {formatIssuedDate(activeCert.issuedAt)}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50/95 border border-emerald-600/20 text-emerald-900 text-[11px] font-bold">
                      <CheckCircle2
                        className="w-3.5 h-3.5 shrink-0"
                        strokeWidth={2.2}
                      />
                      <span>Documento válido y auténtico</span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-md bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-mono text-[11px] font-bold">
                      {activeCert.verificationCode}
                    </span>
                  </div>
                </div>

                {/* Cuerpo adaptado según tipo de documento */}
                {activeDocType === 'course_completion' ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                      <div>
                        <span className="text-[var(--nexus-ink)]/70 block text-[11px]">
                          Titular
                        </span>
                        <span className="text-sm font-bold text-[var(--nexus-ink)] block mt-0.5">
                          {activeCert.studentFullName}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--nexus-ink)]/75">
                          C.I. / Documento: {activeCert.studentDocument}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--nexus-ink)]/70 block text-[11px]">
                          Curso o programa aprobado
                        </span>
                        <span className="text-sm font-bold text-[var(--nexus-ink)] block mt-0.5">
                          {activeCert.courseCode} — {activeCert.courseTitle}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--nexus-ink)]/75 font-semibold">
                          {activeCert.academicCredits} créditos académicos
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/10 text-xs">
                      <div>
                        <span className="text-[var(--nexus-ink)]/70 block text-[10px]">
                          Nota final
                        </span>
                        <span className="font-mono font-bold text-[var(--nexus-ink)] text-sm">
                          {activeCert.finalGrade.toFixed(2)} / 100
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--nexus-ink)]/70 block text-[10px]">
                          Asistencia registrada
                        </span>
                        <span className="font-mono font-bold text-[var(--nexus-ink)] text-sm">
                          {activeCert.attendancePct.toFixed(1)}%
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
                  </>
                ) : (
                  <div className="space-y-3 text-xs">
                    <div className="p-3 rounded-xl bg-[var(--nexus-ink)]/[0.03] border border-[var(--nexus-ink)]/10 leading-relaxed text-[var(--nexus-ink)]/90">
                      Quien suscribe,{' '}
                      <strong className="text-[var(--nexus-ink)]">
                        {resolvedInstitution.directorName}
                      </strong>{' '}
                      ({resolvedInstitution.directorTitle}) de{' '}
                      <strong className="text-[var(--nexus-ink)]">
                        {resolvedInstitution.institutionName}
                      </strong>
                      , hace constar por medio de la presente que el(la)
                      estudiante{' '}
                      <strong className="text-[var(--nexus-ink)]">
                        {activeCert.studentFullName}
                      </strong>
                      , identificado(a) con C.I. / Documento{' '}
                      <span className="font-mono font-semibold text-[var(--nexus-ink)]">
                        {activeCert.studentDocument}
                      </span>
                      ,{' '}
                      {activeDocType === 'constancia_estudio' &&
                        'cursa estudios regulares activos en esta institución'}
                      {activeDocType === 'constancia_inscripcion' &&
                        'se encuentra formalmente inscrito(a) en nuestros registros académicos'}
                      {activeDocType === 'constancia_solvencia' &&
                        'se encuentra solvente en sus compromisos administrativos y de matrícula'}
                      {activeDocType === 'constancia_calificaciones' &&
                        'registra el siguiente rendimiento académico certificado'}
                      {activeCert.academicTermName
                        ? ` para el período ${activeCert.academicTermName}`
                        : ''}
                      {activeCert.academicTermCode
                        ? ` (${activeCert.academicTermCode})`
                        : ''}
                      {activeCert.sectionLabel
                        ? `, adscrito(a) a ${activeCert.sectionLabel}`
                        : ''}
                      .
                    </div>

                    <div className="flex flex-wrap gap-2 text-[11px]">
                      {activeCert.academicTermName && (
                        <span className="px-2.5 py-1 rounded-lg bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/10 font-medium">
                          Período:{' '}
                          <strong>
                            {activeCert.academicTermCode ??
                              activeCert.academicTermName}
                          </strong>
                        </span>
                      )}
                      {activeCert.sectionLabel && (
                        <span className="px-2.5 py-1 rounded-lg bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/10 font-medium">
                          Sección: <strong>{activeCert.sectionLabel}</strong>
                        </span>
                      )}
                      <span className="px-2.5 py-1 rounded-lg bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/10 font-medium">
                        Asignaturas:{' '}
                        <strong>
                          {activeCert.snapshotPayload?.subjects.length ??
                            activeCert.academicCredits}
                        </strong>
                      </span>
                    </div>

                    {activeDocType === 'constancia_solvencia' &&
                      activeCert.snapshotPayload?.solvency && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-emerald-50/70 border border-emerald-600/20 text-xs">
                          <div>
                            <span className="text-[10px] text-emerald-900/75 block">
                              Estado administrativo
                            </span>
                            <span className="font-bold text-emerald-900">
                              {activeCert.snapshotPayload.solvency.isSolvent
                                ? 'Solvente'
                                : 'Saldo pendiente'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-emerald-900/75 block">
                              Recibos pagados
                            </span>
                            <span className="font-mono font-bold text-emerald-950">
                              {
                                activeCert.snapshotPayload.solvency
                                  .paidInvoicesCount
                              }
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-emerald-900/75 block">
                              Total abonado
                            </span>
                            <span className="font-mono font-bold text-emerald-950">
                              USD{' '}
                              {activeCert.snapshotPayload.solvency.paidUsd.toFixed(
                                2
                              )}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-emerald-900/75 block">
                              Saldo pendiente
                            </span>
                            <span className="font-mono font-bold text-emerald-950">
                              USD{' '}
                              {activeCert.snapshotPayload.solvency.pendingUsd.toFixed(
                                2
                              )}
                            </span>
                          </div>
                        </div>
                      )}

                    {activeCert.snapshotPayload &&
                      activeCert.snapshotPayload.subjects.length > 0 &&
                      activeDocType !== 'constancia_solvencia' && (
                        <div className="overflow-x-auto rounded-xl border border-[var(--nexus-ink)]/10">
                          <table className="w-full text-left border-collapse text-[11px]">
                            <thead>
                              <tr className="bg-[var(--nexus-ink)]/[0.04] text-[var(--nexus-ink)]/75 border-b border-[var(--nexus-ink)]/10">
                                <th className="py-1.5 px-2.5 font-semibold">
                                  Código
                                </th>
                                <th className="py-1.5 px-2.5 font-semibold">
                                  Asignatura
                                </th>
                                {activeDocType ===
                                  'constancia_calificaciones' && (
                                  <>
                                    <th className="py-1.5 px-2.5 font-semibold text-right">
                                      Nota VE
                                    </th>
                                    <th className="py-1.5 px-2.5 font-semibold text-right">
                                      Asistencia
                                    </th>
                                  </>
                                )}
                                <th className="py-1.5 px-2.5 font-semibold text-right">
                                  Estado
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--nexus-ink)]/10">
                              {activeCert.snapshotPayload.subjects.map(
                                (subj, idx) => (
                                  <tr
                                    key={`${subj.courseCode}-${subj.cohortCode}-${idx}`}
                                  >
                                    <td className="py-1.5 px-2.5 font-mono font-semibold text-[var(--nexus-ink)]">
                                      {subj.courseCode}
                                    </td>
                                    <td className="py-1.5 px-2.5 text-[var(--nexus-ink)]">
                                      {subj.courseTitle}
                                    </td>
                                    {activeDocType ===
                                      'constancia_calificaciones' && (
                                      <>
                                        <td className="py-1.5 px-2.5 font-mono font-bold text-right text-[var(--nexus-ink)]">
                                          {subj.roundedVe} /{' '}
                                          {resolvedInstitution.gradingScale}
                                        </td>
                                        <td className="py-1.5 px-2.5 font-mono text-right text-[var(--nexus-ink)]/80">
                                          {subj.attendancePct.toFixed(0)}%
                                        </td>
                                      </>
                                    )}
                                    <td className="py-1.5 px-2.5 text-right text-[var(--nexus-ink)]/75">
                                      {getSubjectStatusLabel(subj.status)}
                                    </td>
                                  </tr>
                                )
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                    {activeDocType === 'constancia_calificaciones' && (
                      <div className="grid grid-cols-2 gap-2.5 p-2.5 rounded-xl bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/10 text-xs">
                        <div>
                          <span className="text-[10px] text-[var(--nexus-ink)]/70 block">
                            Promedio general
                          </span>
                          <span className="font-mono font-bold text-[var(--nexus-ink)]">
                            {activeCert.finalGrade.toFixed(2)} pts
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[var(--nexus-ink)]/70 block">
                            Asistencia promedio
                          </span>
                          <span className="font-mono font-bold text-[var(--nexus-ink)]">
                            {activeCert.attendancePct.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Línea de firma de autoridad + Sello Guilloche + QR + SHA-256 */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-[var(--nexus-ink)]/10 items-center">
                  <div className="sm:col-span-5 pt-4 sm:pt-6 text-center sm:text-left">
                    <div className="border-t border-[var(--nexus-ink)]/40 pt-1.5 max-w-[210px] mx-auto sm:mx-0">
                      <p className="text-xs font-bold text-[var(--nexus-ink)] leading-tight">
                        {resolvedInstitution.directorName}
                      </p>
                      <p className="text-[10px] text-[var(--nexus-ink)]/70">
                        {resolvedInstitution.directorTitle}
                      </p>
                      <p className="text-[10px] text-[var(--nexus-ink)]/55 mt-0.5">
                        {resolvedInstitution.cityLabel}
                      </p>
                    </div>
                  </div>

                  <div className="sm:col-span-7 p-3 rounded-xl bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/10 flex items-center justify-between gap-2.5 text-[11px]">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <CertificateGuillocheSeal
                        status="VALID"
                        className="w-16 h-16 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="text-[var(--nexus-ink)]/70 flex items-center gap-1 text-[10px]">
                          <Hash className="w-3 h-3 shrink-0" /> Sello digital
                          SHA-256:
                        </span>
                        <p className="font-mono text-[10px] text-[var(--nexus-ink)] truncate mt-0.5 font-medium">
                          {activeCert.signatureHash}
                        </p>
                        <span className="text-[10px] text-[var(--nexus-ink)]/60 block mt-0.5">
                          Escanea el QR para verificación pública.
                        </span>
                      </div>
                    </div>
                    <CertificateQrSvg
                      value={buildQrValue(verification.verificationCode)}
                      className="w-16 h-16 rounded-lg border border-[var(--nexus-ink)]/15 shrink-0"
                    />
                  </div>
                </div>

                {/* Acciones de enlace, impresión y revocación staff */}
                <div className="space-y-2 pt-1 print:hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 px-3 py-1 rounded-full bg-[var(--nexus-ink)]/[0.06] border border-[var(--nexus-ink)]/10 text-[11px] font-mono text-[var(--nexus-ink)]/80">
                      <Link2
                        className="w-3.5 h-3.5 text-[var(--nexus-ink)]/60 shrink-0"
                        strokeWidth={1.75}
                      />
                      <span className="truncate">
                        /verify/{verification.verificationCode}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyPublicLink(verification.verificationCode)
                        }
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--nexus-surface)] border border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)] font-semibold hover:border-[var(--nexus-ink)]/35 transition cursor-pointer shrink-0"
                      >
                        {copiedCode === verification.verificationCode ? (
                          <>
                            <Check
                              className="w-3 h-3 text-emerald-600"
                              strokeWidth={2}
                            />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" strokeWidth={1.75} />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      {canRevoke && (activeCert.certificateId || activeCert.id) && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowRevokeForm((prev) => !prev);
                            setRevokeFeedback(null);
                          }}
                          className="btn-glass inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold text-red-700 border-red-500/25 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Revocar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="btn-obsidian inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer shrink-0"
                      >
                        <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Imprimir / Guardar PDF</span>
                      </button>
                    </div>
                  </div>

                  {showRevokeForm && canRevoke && (
                    <div className="p-3 rounded-xl bg-red-50/80 border border-red-500/25 space-y-2 text-xs">
                      <label
                        htmlFor="revoke-reason-input"
                        className="text-[11px] font-semibold text-red-900 block"
                      >
                        Motivo oficial de revocación (mínimo 5 caracteres)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          id="revoke-reason-input"
                          type="text"
                          value={revokeReason}
                          onChange={(e) => setRevokeReason(e.target.value)}
                          placeholder="Ej. Error en datos de identidad o rectificación de acta"
                          className="flex-1 bg-white text-xs text-red-950 px-3 py-1.5 rounded-lg border border-red-500/30 focus:outline-none focus:border-red-600"
                        />
                        <button
                          type="button"
                          disabled={isRevoking || revokeReason.trim().length < 5}
                          onClick={handleRevokeCertificate}
                          className="px-3.5 py-1.5 rounded-lg bg-red-700 text-white text-xs font-bold hover:bg-red-800 disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          {isRevoking ? 'Revocando...' : 'Confirmar revocación'}
                        </button>
                      </div>
                      {revokeFeedback && (
                        <p className="text-[11px] text-red-800 font-medium">
                          {revokeFeedback}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {verification?.status === 'REVOKED' && activeCert && (
              <div className="print-sheet rounded-2xl bg-red-50/95 border border-red-500/35 p-4 space-y-3 text-xs text-red-950">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-red-800 font-bold text-sm">
                      <ShieldAlert
                        className="w-5 h-5 shrink-0"
                        strokeWidth={2}
                      />
                      <span>
                        Documento revocado ({verification.verificationCode})
                      </span>
                    </div>
                    <p className="text-red-900">
                      Tipo:{' '}
                      <strong>
                        {CONSTANCIA_DOCUMENT_LABELS[activeDocType]}
                      </strong>
                    </p>
                    <p className="text-red-900">
                      Titular: <strong>{activeCert.studentFullName}</strong> ·
                      Ref: <strong>{activeCert.courseCode}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <CertificateGuillocheSeal
                      status="REVOKED"
                      className="w-16 h-16 shrink-0"
                    />
                    <CertificateQrSvg
                      value={buildQrValue(verification.verificationCode)}
                      className="w-16 h-16 rounded-lg border border-red-500/25 shrink-0"
                    />
                  </div>
                </div>
                <p className="p-2.5 rounded-xl bg-white border border-red-500/25 text-red-800">
                  Motivo de revocación: {activeCert.revokedReason}
                </p>
              </div>
            )}

            {verification?.status === 'NOT_FOUND' && (
              <div className="rounded-2xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)]/70 border border-[var(--nexus-ink)]/10 p-4 flex items-center gap-3 text-xs">
                <XCircle className="w-5 h-5 text-[var(--nexus-ink)]/50 shrink-0" />
                <div>
                  <span className="font-bold text-[var(--nexus-ink)] block">
                    Código no encontrado ({verification.verificationCode})
                  </span>
                  <span>
                    No existe ningún certificado o constancia emitida con este
                    código de verificación. Revisa los caracteres e intenta de
                    nuevo.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="@3xl/workspace:col-span-5 space-y-4 print:hidden">
          <div className="card-glass rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--nexus-ink)]/10 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-[var(--nexus-ink)]">
                  Nivel y puntos de experiencia
                </h3>
                <p className="text-[11px] text-[var(--nexus-ink)]/70">
                  Avance acumulado por tus clases y evaluaciones
                </p>
              </div>
              {initialGamification ? (
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-mono font-bold text-xs whitespace-nowrap shrink-0">
                  Nivel {initialGamification.currentLevel}
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]/75 font-semibold text-xs whitespace-nowrap shrink-0">
                  Invitado
                </span>
              )}
            </div>

            {initialGamification ? (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-[var(--nexus-ink)]/80 font-mono text-[11px]">
                  <span>Puntos: {initialGamification.totalXp} pts</span>
                  <span>
                    Siguiente: {initialGamification.nextLevelRequiredXp} pts
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[var(--nexus-ink)]/15 overflow-hidden">
                  <div
                    className="h-full bg-[var(--nexus-ink)] transition-all duration-200"
                    style={{ width: `${initialGamification.levelProgressPct}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--nexus-ink)]/70 pt-0.5">
                  <span>
                    Racha:{' '}
                    <strong className="text-[var(--nexus-ink)]">
                      {initialGamification.currentStreakDays} días
                    </strong>
                  </span>
                  <span>
                    Bonificación:{' '}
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
              <div className="rounded-xl bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 p-3 text-xs text-[var(--nexus-ink)]/70">
                Inicia sesión para consultar tu nivel y puntos acumulados
              </div>
            )}
          </div>

          <div className="card-glass rounded-2xl p-3.5 space-y-2.5">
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
                    className={`p-2.5 rounded-xl border transition flex items-center gap-2.5 ${
                      badge.isUnlocked
                        ? 'bg-[var(--nexus-surface)]/90 border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)] shadow-xs'
                        : 'bg-[var(--nexus-surface)]/45 border-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]/65'
                    }`}
                  >
                    <BadgeMedallionSvg
                      iconKey={badge.iconKey}
                      unlocked={Boolean(badge.isUnlocked)}
                      className="w-10 h-10 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="font-bold text-xs leading-snug block line-clamp-2">
                        {cleanName}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--nexus-ink)]/75 font-semibold block">
                        +{badge.xpBonus} pts ·{' '}
                        {badge.isUnlocked ? 'Desbloqueada' : 'En progreso'}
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
