'use client';

import React from 'react';
import Link from 'next/link';
import {
  Activity,
  DollarSign,
  Users,
  GitBranch,
  ShieldCheck,
  BookOpen,
  Award,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';
import type { ExecutiveAnalyticsSnapshot } from '../../domain/entities';

interface ExecutiveAnalyticsDashboardClientProps {
  snapshot: ExecutiveAnalyticsSnapshot;
}

function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural;
}

export function ExecutiveAnalyticsDashboardClient({
  snapshot,
}: ExecutiveAnalyticsDashboardClientProps) {
  const formattedTuition = snapshot.commercialAndCohorts.estimatedCohortTuitionUsd.toLocaleString(
    'en-US',
  );
  const revokedLabel = pluralize(
    snapshot.gamificationAndCerts.revokedCertificates,
    'revocado',
    'revocados',
  );
  const hasActiveCohorts = snapshot.commercialAndCohorts.openCohorts > 0;
  const operationalStatusLabel = hasActiveCohorts
    ? 'Con secciones activas'
    : 'En configuración inicial';

  return (
    <div className="space-y-7 animate-reveal">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 text-[11px] font-semibold text-[var(--nexus-ink)] mb-2 shadow-xs">
            <Activity className="w-3.5 h-3.5 text-[var(--nexus-accent)]" strokeWidth={1.75} />
            <span>Analítica institucional</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl text-[var(--nexus-ink)] tracking-tight">
            Panel ejecutivo institucional
          </h1>
          <p className="text-xs text-[var(--nexus-ink)]/70 mt-0.5">
            Resumen de ingresos, ocupación de secciones y avance académico
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50/95 border border-emerald-600/25 text-emerald-900 text-xs font-semibold self-start">
          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Datos en tiempo real</span>
        </div>
      </div>

      <div className="grid grid-cols-1 @sm/workspace:grid-cols-2 @2xl/workspace:grid-cols-4 gap-4">
        <div className="card-glass bg-[var(--nexus-surface)]/90 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--nexus-ink)]/70">
            <span>Ingresos estimados de secciones</span>
            <DollarSign className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[var(--nexus-ink)] font-mono">
            ${formattedTuition}{' '}
            <span className="text-xs font-normal text-[var(--nexus-ink)]/70">USD</span>
          </div>
          <p className="text-[11px] text-[var(--nexus-ink)]/70 font-medium">
            {snapshot.commercialAndCohorts.openCohorts}{' '}
            {pluralize(
              snapshot.commercialAndCohorts.openCohorts,
              'sección activa',
              'secciones activas',
            )}{' '}
            en el período vigente
          </p>
        </div>

        <div className="card-glass bg-[var(--nexus-surface)]/90 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--nexus-ink)]/70">
            <span>Ocupación global de cupos</span>
            <Users className="w-4 h-4 text-[var(--nexus-ink)]" strokeWidth={1.75} />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[var(--nexus-ink)] font-mono">
            {snapshot.commercialAndCohorts.globalOccupancyPct}%
          </div>
          <p className="text-[11px] text-[var(--nexus-ink)]/70">
            {snapshot.commercialAndCohorts.totalSeatsEnrolled} de{' '}
            {snapshot.commercialAndCohorts.totalSeatsCapacity}{' '}
            {pluralize(
              snapshot.commercialAndCohorts.totalSeatsCapacity,
              'cupo ocupado',
              'cupos ocupados',
            )}
          </p>
        </div>

        <div className="card-glass bg-[var(--nexus-surface)]/90 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--nexus-ink)]/70">
            <span>Plan de estudios y rutas</span>
            <GitBranch className="w-4 h-4 text-[var(--nexus-ink)]" strokeWidth={1.75} />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[var(--nexus-ink)] font-mono">
            {snapshot.curricular.publishedPaths}{' '}
            {pluralize(snapshot.curricular.publishedPaths, 'Ruta', 'Rutas')} ·{' '}
            {snapshot.curricular.publishedCourses}{' '}
            {pluralize(snapshot.curricular.publishedCourses, 'Curso', 'Cursos')}
          </div>
          <p className="text-[11px] text-[var(--nexus-ink)]/70 font-medium">
            {snapshot.curricular.dagPrerequisiteEdges}{' '}
            {pluralize(
              snapshot.curricular.dagPrerequisiteEdges,
              'materia previa configurada',
              'materias previas configuradas',
            )}{' '}
            · {snapshot.curricular.activeLessons}{' '}
            {pluralize(snapshot.curricular.activeLessons, 'lección activa', 'lecciones activas')}
          </p>
        </div>

        <div className="card-glass bg-[var(--nexus-surface)]/90 rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--nexus-ink)]/70">
            <span>Certificados e insignias</span>
            <ShieldCheck className="w-4 h-4 text-[var(--nexus-ink)]" strokeWidth={1.75} />
          </div>
          <div className="text-2xl sm:text-3xl font-bold text-[var(--nexus-ink)] font-mono">
            {snapshot.gamificationAndCerts.validCertificatesSha256}{' '}
            {pluralize(snapshot.gamificationAndCerts.validCertificatesSha256, 'Vigente', 'Vigentes')}
          </div>
          <p className="text-[11px] text-[var(--nexus-ink)]/70">
            {snapshot.gamificationAndCerts.revokedCertificates} {revokedLabel} ·{' '}
            {snapshot.gamificationAndCerts.catalogBadges}{' '}
            {pluralize(snapshot.gamificationAndCerts.catalogBadges, 'insignia', 'insignias')} en
            catálogo
          </p>
        </div>
      </div>

      <div className="card-glass bg-[var(--nexus-surface)]/90 rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--nexus-ink)]/10 pb-3.5">
          <div>
            <h2 className="font-serif text-xl text-[var(--nexus-ink)]">
              Estado operativo de la plataforma
            </h2>
            <p className="text-xs text-[var(--nexus-ink)]/70">
              Accesos directos a la gestión académica, inscripciones, evaluaciones y verificación
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full font-semibold text-xs self-start sm:self-auto ${
              hasActiveCohorts
                ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)]'
                : 'bg-[var(--nexus-ink)]/10 text-[var(--nexus-ink)] border border-[var(--nexus-ink)]/15'
            }`}
          >
            {operationalStatusLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
          <Link
            href="/admin/users"
            className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 hover:bg-[var(--nexus-surface)] border border-[var(--nexus-ink)]/10 hover:border-[var(--nexus-ink)]/25 transition space-y-1.5 group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[var(--nexus-ink)]/70 font-semibold uppercase tracking-wide">
                Usuarios y roles
              </span>
              <ArrowUpRight
                className="w-3.5 h-3.5 text-[var(--nexus-ink)]/60 group-hover:text-[var(--nexus-ink)]"
                strokeWidth={1.75}
              />
            </div>
            <h3 className="text-sm font-bold text-[var(--nexus-ink)]">
              Directorio institucional y permisos
            </h3>
            <p className="text-[var(--nexus-ink)]/70">
              Administra cuentas de estudiantes, docentes, coordinación y administración.
            </p>
          </Link>

          <Link
            href="/paths"
            className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 hover:bg-[var(--nexus-surface)] border border-[var(--nexus-ink)]/10 hover:border-[var(--nexus-ink)]/25 transition space-y-1.5 group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[var(--nexus-accent)] font-semibold uppercase tracking-wide">
                Catálogo y programas
              </span>
              <ArrowUpRight
                className="w-3.5 h-3.5 text-[var(--nexus-ink)]/60 group-hover:text-[var(--nexus-ink)]"
                strokeWidth={1.75}
              />
            </div>
            <h3 className="text-sm font-bold text-[var(--nexus-ink)]">
              Plan de estudios y requisitos previos
            </h3>
            <p className="text-[var(--nexus-ink)]/70">
              Organiza rutas de aprendizaje, cursos publicados y orden de materias.
            </p>
          </Link>

          <Link
            href="/commerce"
            className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 hover:bg-[var(--nexus-surface)] border border-[var(--nexus-ink)]/10 hover:border-[var(--nexus-ink)]/25 transition space-y-1.5 group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[var(--nexus-ink)]/70 font-semibold uppercase tracking-wide">
                Inscripciones y pagos
              </span>
              <ArrowUpRight
                className="w-3.5 h-3.5 text-[var(--nexus-ink)]/60 group-hover:text-[var(--nexus-ink)]"
                strokeWidth={1.75}
              />
            </div>
            <h3 className="text-sm font-bold text-[var(--nexus-ink)]">
              Secciones abiertas y recaudación
            </h3>
            <p className="text-[var(--nexus-ink)]/70">
              Gestiona matrículas, cupones de descuento y disponibilidad de cupos.
            </p>
          </Link>

          <Link
            href="/erp"
            className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 hover:bg-[var(--nexus-surface)] border border-[var(--nexus-ink)]/10 hover:border-[var(--nexus-ink)]/25 transition space-y-1.5 group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[var(--nexus-ink)] font-semibold uppercase tracking-wide">
                Gestión académica
              </span>
              <BookOpen
                className="w-3.5 h-3.5 text-[var(--nexus-ink)]/60 group-hover:text-[var(--nexus-ink)]"
                strokeWidth={1.75}
              />
            </div>
            <h3 className="text-sm font-bold text-[var(--nexus-ink)]">
              {snapshot.academicErp.scheduledSessions}{' '}
              {pluralize(snapshot.academicErp.scheduledSessions, 'sesión', 'sesiones')} y{' '}
              {snapshot.academicErp.weightedEvaluationItems}{' '}
              {pluralize(
                snapshot.academicErp.weightedEvaluationItems,
                'evaluación',
                'evaluaciones',
              )}
            </h3>
            <p className="text-[var(--nexus-ink)]/70">
              Control de asistencia, ponderación al 100% y cierre oficial de actas.
            </p>
          </Link>

          <Link
            href="/verify"
            className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 hover:bg-[var(--nexus-surface)] border border-[var(--nexus-ink)]/10 hover:border-[var(--nexus-ink)]/25 transition space-y-1.5 group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[var(--nexus-ink)] font-semibold uppercase tracking-wide">
                Reconocimientos
              </span>
              <Award
                className="w-3.5 h-3.5 text-[var(--nexus-ink)]/60 group-hover:text-[var(--nexus-ink)]"
                strokeWidth={1.75}
              />
            </div>
            <h3 className="text-sm font-bold text-[var(--nexus-ink)]">
              Puntos de avance y certificados
            </h3>
            <p className="text-[var(--nexus-ink)]/70">
              Emisión de insignias y validación pública de certificados institucionales.
            </p>
          </Link>

          <Link
            href="/settings"
            className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 hover:bg-[var(--nexus-surface)] border border-[var(--nexus-ink)]/15 hover:border-[var(--nexus-ink)]/30 transition space-y-1.5 group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[var(--nexus-accent)] font-semibold uppercase tracking-wide">
                Respaldo y control
              </span>
              <CheckCircle2
                className="w-3.5 h-3.5 text-[var(--nexus-accent)]"
                strokeWidth={1.75}
              />
            </div>
            <h3 className="text-sm font-bold text-[var(--nexus-ink)]">
              Identidad, escala de notas y pagos
            </h3>
            <p className="text-[var(--nexus-ink)]/70">
              Configura la marca institucional, métodos de pago aceptados y reglas de aprobación.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}
