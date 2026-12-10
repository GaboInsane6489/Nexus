'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  FileSpreadsheet,
  Printer,
  RefreshCw,
} from 'lucide-react';
import {
  downloadXlsxWorkbook,
  type SpreadsheetCellValue,
} from '@/shared/lib/export/spreadsheetExport';
import type { InstitutionSettings } from '@/shared/lib/settings/config';
import type {
  AcademicLapsoOption,
  SectionBoletaConsolidatedBundle,
  SectionBoletaScopeOption,
} from '../../domain/entities';
import {
  buildSectionBoletaMatrix,
  formatVenezuelanGrade,
} from '../../domain/rules';
import { getSectionBoletaAction } from '../actions';

interface SectionBoletaConsolidatedViewProps {
  scopes: SectionBoletaScopeOption[];
  lapsos: AcademicLapsoOption[];
  institutionSettings: InstitutionSettings;
  defaultCohortId?: string;
}

export function SectionBoletaConsolidatedView({
  scopes,
  lapsos,
  institutionSettings,
  defaultCohortId,
}: SectionBoletaConsolidatedViewProps) {
  const initialScopeKey = useMemo(() => {
    const firstSection = scopes.find((s) => s.kind === 'section');
    if (firstSection) return firstSection.scopeKey;
    if (defaultCohortId) {
      const matchingCohort = scopes.find(
        (s) => s.cohortId === defaultCohortId
      );
      if (matchingCohort) return matchingCohort.scopeKey;
    }
    return scopes[0]?.scopeKey ?? '';
  }, [defaultCohortId, scopes]);

  const [selectedScopeKey, setSelectedScopeKey] =
    useState<string>(initialScopeKey);
  const [selectedLapsoId, setSelectedLapsoId] = useState<string>('');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [resultState, setResultState] = useState<{
    key: string;
    bundle: SectionBoletaConsolidatedBundle | null;
    error: string | null;
  }>({
    key: '',
    bundle: null,
    error: null,
  });

  const effectiveScope = useMemo(
    () =>
      scopes.find((s) => s.scopeKey === selectedScopeKey) ?? scopes[0] ?? null,
    [scopes, selectedScopeKey]
  );

  const filteredLapsos = useMemo(() => {
    if (!effectiveScope?.academicTermId) return lapsos;
    const byTerm = lapsos.filter(
      (l) => l.academicTermId === effectiveScope.academicTermId
    );
    return byTerm.length > 0 ? byTerm : lapsos;
  }, [effectiveScope, lapsos]);

  const activeLapsoId = useMemo(() => {
    if (!selectedLapsoId) return '';
    return filteredLapsos.some((l) => l.id === selectedLapsoId)
      ? selectedLapsoId
      : '';
  }, [filteredLapsos, selectedLapsoId]);

  const requestKey = effectiveScope
    ? `${effectiveScope.scopeKey}|${activeLapsoId}|${reloadNonce}`
    : '';
  const isLoading = Boolean(requestKey) && resultState.key !== requestKey;
  const boletaBundle =
    resultState.key === requestKey ? resultState.bundle : null;
  const errorMessage =
    resultState.key === requestKey ? resultState.error : null;

  useEffect(() => {
    if (!effectiveScope || !requestKey) {
      return;
    }

    let cancelled = false;
    void getSectionBoletaAction({
      sectionId: effectiveScope.sectionId,
      cohortId: effectiveScope.cohortId,
      lapsoId: activeLapsoId || null,
    })
      .then((res) => {
        if (cancelled) return;
        if (!res.success) {
          setResultState({
            key: requestKey,
            bundle: null,
            error: res.error.message,
          });
          return;
        }
        setResultState({
          key: requestKey,
          bundle: res.data,
          error: null,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setResultState({
          key: requestKey,
          bundle: null,
          error:
            err instanceof Error
              ? err.message
              : 'No se pudo cargar la boleta consolidada.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveScope, activeLapsoId, requestKey]);

  const matrix = useMemo(
    () => (boletaBundle ? buildSectionBoletaMatrix(boletaBundle) : null),
    [boletaBundle]
  );

  const instMeta = boletaBundle?.institution ?? {
    institutionName: institutionSettings.institutionName,
    institutionTagline: institutionSettings.institutionTagline,
    directorName: institutionSettings.directorName,
    directorTitle: institutionSettings.directorTitle,
    institutionCode: institutionSettings.institutionCode,
    cityLabel: institutionSettings.cityLabel,
    gradingScale: institutionSettings.gradingScale,
    minPassingGrade: institutionSettings.minPassingGrade,
  };

  const sectionTitle = useMemo(() => {
    if (!boletaBundle) return effectiveScope?.label ?? 'Sección / Cohorte';
    const sec = boletaBundle.section;
    if (sec.gradeLevelName && sec.sectionLetter) {
      return `${sec.gradeLevelName} · Sección ${sec.sectionLetter}`;
    }
    return sec.name || sec.gradeLevelName || sec.code;
  }, [boletaBundle, effectiveScope]);

  const termDisplay = useMemo(() => {
    if (boletaBundle?.section.termCode || boletaBundle?.section.termName) {
      return [boletaBundle.section.termCode, boletaBundle.section.termName]
        .filter(Boolean)
        .join(' — ');
    }
    return effectiveScope?.termLabel ?? 'Período activo';
  }, [boletaBundle, effectiveScope]);

  const lapsoDisplay = useMemo(() => {
    if (boletaBundle?.lapso) {
      return `${boletaBundle.lapso.name} (${boletaBundle.lapso.code})`;
    }
    if (activeLapsoId) {
      const lap = filteredLapsos.find((l) => l.id === activeLapsoId);
      if (lap) return `${lap.name} (${lap.code})`;
    }
    return 'Todos los lapsos';
  }, [boletaBundle, activeLapsoId, filteredLapsos]);

  const emissionDateLabel = useMemo(() => {
    const rawDate = boletaBundle?.generatedAt
      ? new Date(boletaBundle.generatedAt)
      : new Date();
    return new Intl.DateTimeFormat('es-VE', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(Number.isNaN(rawDate.getTime()) ? new Date() : rawDate);
  }, [boletaBundle]);

  function handleExportBoletaXlsx() {
    if (!boletaBundle || !matrix) return;

    const metadataRows: Array<Array<SpreadsheetCellValue>> = [
      [
        instMeta.institutionName,
        instMeta.institutionCode ? `Código: ${instMeta.institutionCode}` : '',
        instMeta.cityLabel,
      ],
      ['BOLETA CONSOLIDADA DE CALIFICACIONES Y ASISTENCIA'],
      ['Sección / Cohorte', sectionTitle, 'Período', termDisplay],
      [
        'Docente Guía',
        boletaBundle.section.homeroomTeacherName,
        'Lapso',
        lapsoDisplay,
      ],
      [
        'Escala Oficial',
        '01–20',
        'Mínima Aprobatoria',
        `${formatVenezuelanGrade(matrix.minPassingVe20)} / 20`,
      ],
      [
        'Matrícula',
        matrix.stats.totalStudents,
        'Aprobados',
        matrix.stats.approvedCount,
        'En riesgo',
        matrix.stats.atRiskCount,
        'Promedio General (01–20)',
        matrix.stats.generalAverageFormatted,
      ],
      ['Fecha de Emisión', emissionDateLabel],
      [],
    ];

    const headers: string[] = [
      '#',
      'Estudiante',
      'C.I. / Documento',
      ...boletaBundle.subjects.flatMap((subject) => [
        `${subject.courseCode} (VE 01-20)`,
        `${subject.courseCode} (Asist. %)`,
      ]),
      'Promedio VE',
      'Asistencia Prom. (%)',
      'Estado',
    ];

    const rows: Array<Array<SpreadsheetCellValue>> = matrix.rows.map(
      (row, idx) => [
        idx + 1,
        row.studentName,
        row.studentDocument,
        ...row.subjectCells.flatMap((cell): SpreadsheetCellValue[] => [
          cell.veScore !== null ? cell.veScore : '—',
          cell.attendancePct !== null ? `${cell.attendancePct}%` : '—',
        ]),
        row.averageVe !== null ? row.averageVe : '—',
        `${row.averageAttendancePct}%`,
        row.statusLabel,
      ]
    );

    const safeScopeCode = (
      boletaBundle.section.code ||
      effectiveScope?.code ||
      'boleta'
    )
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-');

    downloadXlsxWorkbook(
      `boleta-consolidada-${safeScopeCode}`,
      'Boleta Consolidada',
      headers,
      rows,
      metadataRows
    );
  }

  return (
    <div className="space-y-3">
      {/* Barra de filtros y acciones (oculta al imprimir) */}
      <div className="card-glass rounded-2xl p-3 sm:p-3.5 flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1">
          <div>
            <label
              htmlFor="boleta-scope-select"
              className="block text-[11px] font-semibold text-[var(--nexus-ink)]/75 mb-1"
            >
              Sección / Cohorte
            </label>
            <select
              id="boleta-scope-select"
              value={effectiveScope?.scopeKey ?? ''}
              onChange={(e) => setSelectedScopeKey(e.target.value)}
              disabled={scopes.length === 0 || isLoading}
              className="w-full min-h-10 sm:min-h-8 px-2.5 py-1.5 rounded-xl bg-[var(--nexus-surface)]/95 border border-[var(--nexus-ink)]/15 text-xs font-medium text-[var(--nexus-ink)] focus:outline-none focus:border-[var(--nexus-ink)]"
            >
              {scopes.length === 0 ? (
                <option value="">Sin secciones o cohortes disponibles</option>
              ) : (
                scopes.map((scope) => (
                  <option key={scope.scopeKey} value={scope.scopeKey}>
                    {scope.kind === 'section' ? 'Sección' : 'Cohorte'}:{' '}
                    {scope.label} ({scope.subLabel})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="boleta-lapso-select"
              className="block text-[11px] font-semibold text-[var(--nexus-ink)]/75 mb-1"
            >
              Lapso Académico
            </label>
            <select
              id="boleta-lapso-select"
              value={activeLapsoId}
              onChange={(e) => setSelectedLapsoId(e.target.value)}
              disabled={!effectiveScope || isLoading}
              className="w-full min-h-10 sm:min-h-8 px-2.5 py-1.5 rounded-xl bg-[var(--nexus-surface)]/95 border border-[var(--nexus-ink)]/15 text-xs font-medium text-[var(--nexus-ink)] focus:outline-none focus:border-[var(--nexus-ink)]"
            >
              <option value="">Todos los lapsos (Consolidado)</option>
              {filteredLapsos.map((lap) => (
                <option key={lap.id} value={lap.id}>
                  {lap.name} · {lap.code} ({lap.weightPct}%)
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!effectiveScope || isLoading}
            onClick={() => setReloadNonce((n) => n + 1)}
            aria-label="Actualizar boleta consolidada"
            className="btn-glass min-h-10 sm:min-h-8 px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
            />
            <span>Actualizar</span>
          </button>

          <button
            type="button"
            disabled={!boletaBundle || isLoading}
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.print();
              }
            }}
            className="btn-obsidian min-h-10 sm:min-h-8 px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Printer className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Imprimir / Guardar PDF</span>
          </button>

          <button
            type="button"
            disabled={!boletaBundle || !matrix || isLoading}
            onClick={handleExportBoletaXlsx}
            className="btn-glass min-h-10 sm:min-h-8 px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <FileSpreadsheet
              className="w-3.5 h-3.5 text-amber-600"
              strokeWidth={1.75}
            />
            <span>Exportar Excel .xlsx</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-[var(--nexus-ink)] flex items-start gap-2.5 print:hidden">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold text-amber-800">
              Consolidación no disponible
            </p>
            <p className="text-[var(--nexus-ink)]/80">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Hoja Oficial Imprimible (.print-sheet) */}
      <div className="card-glass print-sheet rounded-2xl p-3.5 sm:p-5 space-y-3.5 print:rounded-none print:p-4">
        {/* Membrete Oficial */}
        <div className="border-b border-[var(--nexus-ink)]/15 pb-3 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[var(--nexus-ink)]/65">
                República Bolivariana de Venezuela · Control de Estudios
              </p>
              <h2 className="font-serif text-base sm:text-lg font-bold text-[var(--nexus-ink)]">
                {instMeta.institutionName}
              </h2>
              <p className="text-xs text-[var(--nexus-ink)]/75">
                {instMeta.institutionTagline}
                {instMeta.institutionCode
                  ? ` · Código: ${instMeta.institutionCode}`
                  : ''}
                {instMeta.cityLabel ? ` · ${instMeta.cityLabel}` : ''}
              </p>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <span className="inline-block px-2.5 py-0.5 rounded-md bg-[var(--nexus-ink)] text-[var(--nexus-surface)] text-[10px] font-mono font-bold uppercase tracking-wide">
                Boleta Oficial · Escala 01–20
              </span>
              <p className="text-[11px] text-[var(--nexus-ink)]/65 mt-1">
                Emitida: {emissionDateLabel}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-[var(--nexus-bg)]/60 border border-[var(--nexus-ink)]/10 p-2.5 text-xs">
            <div>
              <span className="block text-[10px] font-semibold uppercase text-[var(--nexus-ink)]/60">
                Período
              </span>
              <span className="font-semibold text-[var(--nexus-ink)]">
                {termDisplay}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-semibold uppercase text-[var(--nexus-ink)]/60">
                Sección / Cohorte
              </span>
              <span className="font-semibold text-[var(--nexus-ink)]">
                {sectionTitle}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-semibold uppercase text-[var(--nexus-ink)]/60">
                Docente Guía
              </span>
              <span className="font-semibold text-[var(--nexus-ink)]">
                {boletaBundle?.section.homeroomTeacherName ?? 'Por asignar'}
              </span>
            </div>
            <div>
              <span className="block text-[10px] font-semibold uppercase text-[var(--nexus-ink)]/60">
                Lapso
              </span>
              <span className="font-semibold text-[var(--nexus-ink)]">
                {lapsoDisplay}
              </span>
            </div>
          </div>
        </div>

        {/* Franja de resumen compacto */}
        {matrix && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)]/90 px-3 py-2">
              <span className="block text-[10px] font-semibold uppercase text-[var(--nexus-ink)]/60">
                Matrícula
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-[var(--nexus-ink)]">
                {matrix.stats.totalStudents}
              </span>
            </div>
            <div className="rounded-xl border border-emerald-600/20 bg-emerald-500/8 px-3 py-2">
              <span className="block text-[10px] font-semibold uppercase text-emerald-800/80">
                Aprobados
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-emerald-700">
                {matrix.stats.approvedCount}
              </span>
            </div>
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2">
              <span className="block text-[10px] font-semibold uppercase text-amber-800/80">
                En riesgo
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-amber-700">
                {matrix.stats.atRiskCount}
              </span>
            </div>
            <div className="rounded-xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)]/90 px-3 py-2">
              <span className="block text-[10px] font-semibold uppercase text-[var(--nexus-ink)]/60">
                Promedio general (01–20)
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-[var(--nexus-ink)]">
                {matrix.stats.generalAverageFormatted}
                {matrix.stats.generalAverageVe !== null && (
                  <span className="text-[11px] font-normal text-[var(--nexus-ink)]/65">
                    {' '}
                    ({matrix.stats.generalAverageVe.toFixed(2)})
                  </span>
                )}
              </span>
            </div>
          </div>
        )}

        {/* Tabla consolidada */}
        {isLoading ? (
          <div className="py-10 text-center text-xs text-[var(--nexus-ink)]/70">
            Consolidando calificaciones y asistencias de la sección...
          </div>
        ) : !boletaBundle || !matrix ? (
          <div className="py-8 text-center text-xs text-[var(--nexus-ink)]/70">
            {errorMessage
              ? 'No se pudieron cargar los datos de la boleta en este momento.'
              : 'Selecciona una sección o cohorte para generar la boleta consolidada.'}
          </div>
        ) : matrix.rows.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--nexus-ink)]/70">
            Esta sección o cohorte aún no tiene estudiantes con matrícula activa o evaluada.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--nexus-ink)]/12">
            <table className="w-full border-collapse text-[11px] sm:text-xs tabular-nums">
              <thead>
                <tr className="bg-[var(--nexus-ink)] text-[var(--nexus-surface)] text-left">
                  <th className="px-2.5 py-2 font-semibold w-8 text-center">
                    #
                  </th>
                  <th className="px-2.5 py-2 font-semibold min-w-[160px]">
                    Estudiante
                  </th>
                  <th className="px-2.5 py-2 font-semibold min-w-[105px]">
                    C.I.
                  </th>
                  {boletaBundle.subjects.map((subject) => (
                    <th
                      key={subject.cohortId}
                      className="px-2.5 py-2 font-semibold text-center min-w-[108px]"
                      title={`${subject.courseTitle} · Docente: ${subject.instructorName}`}
                    >
                      <span className="block font-mono text-[10px] opacity-80">
                        {subject.courseCode}
                      </span>
                      <span className="block truncate max-w-[130px] mx-auto">
                        {subject.courseTitle}
                      </span>
                      <span className="block text-[9px] font-normal opacity-75">
                        VE 01–20 · Asist.
                      </span>
                    </th>
                  ))}
                  <th className="px-2.5 py-2 font-semibold text-center min-w-[84px]">
                    Prom. VE
                  </th>
                  <th className="px-2.5 py-2 font-semibold text-center min-w-[92px]">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)]">
                {matrix.rows.map((row, idx) => (
                  <tr
                    key={row.studentId}
                    className="hover:bg-[var(--nexus-bg)]/50 transition-colors"
                  >
                    <td className="px-2.5 py-1.5 text-center font-mono text-[var(--nexus-ink)]/65">
                      {idx + 1}
                    </td>
                    <td className="px-2.5 py-1.5 font-semibold text-[var(--nexus-ink)]">
                      {row.studentName}
                    </td>
                    <td className="px-2.5 py-1.5 font-mono text-[var(--nexus-ink)]/80">
                      {row.studentDocument}
                    </td>
                    {row.subjectCells.map((cell) => (
                      <td
                        key={cell.cohortId}
                        className="px-2.5 py-1.5 text-center"
                      >
                        {cell.veScore !== null ? (
                          <div className="inline-flex items-baseline gap-1.5">
                            <span
                              className={`font-mono font-bold ${
                                cell.passed === false
                                  ? 'text-red-700'
                                  : 'text-[var(--nexus-ink)]'
                              }`}
                            >
                              {cell.veFormatted}
                            </span>
                            <span className="text-[10px] text-[var(--nexus-ink)]/60 font-mono">
                              {cell.attendancePct ?? 0}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-[var(--nexus-ink)]/45">—</span>
                        )}
                      </td>
                    ))}
                    <td className="px-2.5 py-1.5 text-center font-mono font-bold text-[var(--nexus-ink)]">
                      {row.averageVeFormatted}
                    </td>
                    <td className="px-2.5 py-1.5 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          row.statusLabel === 'Aprobado'
                            ? 'bg-emerald-500/12 text-emerald-700 border border-emerald-600/20'
                            : row.statusLabel === 'En riesgo'
                              ? 'bg-amber-500/15 text-amber-800 border border-amber-500/30'
                              : row.statusLabel === 'Reprobado'
                                ? 'bg-red-500/12 text-red-700 border border-red-600/25'
                                : 'bg-[var(--nexus-ink)]/8 text-[var(--nexus-ink)]/65'
                        }`}
                      >
                        {row.statusLabel}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Bloque oficial de firmas y sello (solo visible al imprimir) */}
        <div className="hidden print:grid grid-cols-4 gap-5 pt-8 mt-4 border-t border-neutral-300 text-[10px] text-neutral-800">
          <div className="text-center pt-5">
            <div className="border-t border-neutral-500 pt-1">
              <p className="font-bold">{instMeta.directorName}</p>
              <p className="text-neutral-600">{instMeta.directorTitle}</p>
            </div>
          </div>
          <div className="text-center pt-5">
            <div className="border-t border-neutral-500 pt-1">
              <p className="font-bold">Coordinación Académica</p>
              <p className="text-neutral-600">Control de Estudios</p>
            </div>
          </div>
          <div className="text-center pt-5">
            <div className="border-t border-neutral-500 pt-1">
              <p className="font-bold">
                {boletaBundle?.section.homeroomTeacherName ?? 'Docente Guía'}
              </p>
              <p className="text-neutral-600">Docente Guía</p>
            </div>
          </div>
          <div className="border border-dashed border-neutral-400 rounded-lg p-2 flex flex-col items-center justify-center text-center min-h-[56px]">
            <span className="font-semibold uppercase tracking-wide text-[9px] text-neutral-600">
              Sello del Plantel
            </span>
            <span className="text-[9px] text-neutral-500 mt-1">
              {emissionDateLabel}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
