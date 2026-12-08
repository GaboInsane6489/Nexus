import type {
  AttendanceCalculationResult,
  AttendanceStatus,
  EvaluationItemEntity,
  LiceoAnnualDefinitiveResult,
  LiceoLapsoGradeInput,
} from './entities';

export const ATTENDANCE_WEIGHT_MAP: Record<AttendanceStatus, number> = {
  present: 1.0,
  excused: 1.0,
  late: 0.5,
  absent: 0.0,
};

/**
 * Calcula la nota final ponderada de una matrícula según los rubros evaluativos de la cohorte:
 * G_final = ROUND(SUM(score_i * weight_pct_i / 100), 2)
 */
export function calculateWeightedGrade(
  items: readonly EvaluationItemEntity[],
  scoresByItemId: Readonly<Record<string, number>>
): {
  finalGrade: number;
  totalConfiguredWeightPct: number;
  isWeightInvariantValid: boolean;
} {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const item of items) {
    totalWeight += item.weightPct;
    const rawScore = scoresByItemId[item.id] ?? 0;
    const clampedScore = Math.min(100, Math.max(0, rawScore));
    weightedSum += (clampedScore * item.weightPct) / 100;
  }

  const roundedTotalWeight = Number(totalWeight.toFixed(2));
  return {
    finalGrade: Number(weightedSum.toFixed(2)),
    totalConfiguredWeightPct: roundedTotalWeight,
    isWeightInvariantValid: Math.abs(roundedTotalWeight - 100.0) < 0.01,
  };
}

/**
 * Calcula el porcentaje actual de asistencia, el porcentaje máximo alcanzable en las sesiones
 * restantes y el nivel de Alerta Temprana de Deserción (Early Warning System).
 */
export function evaluateStudentAttendanceAndRisk(
  sessionStatuses: readonly AttendanceStatus[],
  totalScheduledSessions: number,
  minAttendancePctRequired: number
): AttendanceCalculationResult {
  const dictatedCount = sessionStatuses.length;
  const totalCount = Math.max(dictatedCount, totalScheduledSessions, 1);
  const remainingSessions = Math.max(0, totalCount - dictatedCount);

  let effectiveUnits = 0;
  for (const st of sessionStatuses) {
    effectiveUnits += ATTENDANCE_WEIGHT_MAP[st] ?? 0;
  }

  const currentAttendancePct =
    dictatedCount > 0
      ? Number(((effectiveUnits / dictatedCount) * 100).toFixed(2))
      : 100.0;

  const maxPossibleAttendancePct = Number(
    (((effectiveUnits + remainingSessions) / totalCount) * 100).toFixed(2)
  );

  let riskLevel: AttendanceCalculationResult['riskLevel'] = 'normal';
  if (maxPossibleAttendancePct < minAttendancePctRequired) {
    riskLevel = 'critical_dropout_risk';
  } else if (maxPossibleAttendancePct < minAttendancePctRequired + 5.0) {
    riskLevel = 'warning';
  }

  return {
    currentAttendancePct,
    maxPossibleAttendancePct,
    riskLevel,
    effectivePresentUnits: effectiveUnits,
    dictatedSessionsCount: dictatedCount,
    totalSessionsCount: totalCount,
  };
}

/**
 * Determina el dictamen definitivo al cerrar el acta de la cohorte (Regla Inquebrantable #5).
 */
export function determineFinalEnrollmentVerdict(
  finalGrade: number,
  attendancePct: number,
  minPassingGrade: number,
  minAttendancePct: number
): 'completed' | 'failed_grade' | 'failed_attendance' {
  if (attendancePct < minAttendancePct) {
    return 'failed_attendance';
  }
  if (finalGrade < minPassingGrade) {
    return 'failed_grade';
  }
  return 'completed';
}

/**
 * Redondea una calificación en escala venezolana 0–20 usando aproximación estándar half-up
 * (`Math.floor(score + 0.5)`, p. ej. `9.5 -> 10`), acotada al rango cerrado [0, 20].
 */
export function roundVenezuelanGrade(rawScore: number): number {
  if (!Number.isFinite(rawScore)) {
    return 0;
  }
  const clamped = Math.min(20, Math.max(0, rawScore));
  return Math.min(20, Math.max(0, Math.floor(clamped + 0.5)));
}

/**
 * Formatea una calificación en escala oficial venezolana de dos dígitos (`01`–`20`, o `00` si es 0).
 * Retorna `—` cuando el valor es nulo, indefinido o no finito.
 */
export function formatVenezuelanGrade(score: number | null | undefined): string {
  if (score === null || score === undefined || !Number.isFinite(score)) {
    return '—';
  }
  const rounded = roundVenezuelanGrade(score);
  return String(rounded).padStart(2, '0');
}

/**
 * Normaliza una nota de base 100 [0, 100] hacia la escala venezolana 0–20 con 2 decimales.
 */
export function normalizeBase100ToVe20(scoreBase100: number): number {
  if (!Number.isFinite(scoreBase100)) {
    return 0;
  }
  const clamped = Math.min(100, Math.max(0, scoreBase100));
  return Number(((clamped * 20) / 100).toFixed(2));
}

/**
 * Normaliza una nota en escala venezolana 0–20 [0, 20] hacia base 100 con 2 decimales.
 */
export function normalizeVe20ToBase100(scoreVe20: number): number {
  if (!Number.isFinite(scoreVe20)) {
    return 0;
  }
  const clamped = Math.min(20, Math.max(0, scoreVe20));
  return Number((clamped * 5).toFixed(2));
}

/**
 * Calcula la definitiva anual de Liceo venezolano sobre los lapsos registrados (0–20),
 * aplicando redondeo oficial (>= 0.5) y evaluación de prueba de revisión si no supera la mínima.
 */
export function computeAnnualLiceoDefinitive(
  input: LiceoLapsoGradeInput,
  minPassingGrade = 10
): LiceoAnnualDefinitiveResult {
  const effectiveMinPassing = Number.isFinite(minPassingGrade)
    ? Math.min(20, Math.max(0, minPassingGrade))
    : 10;

  const validLapsos = [input.lapso1, input.lapso2, input.lapso3]
    .filter((grade): grade is number => typeof grade === 'number' && Number.isFinite(grade))
    .map((grade) => Math.min(20, Math.max(0, grade)));

  const rawAverage =
    validLapsos.length > 0
      ? validLapsos.reduce((sum, grade) => sum + grade, 0) / validLapsos.length
      : 0;

  const averageRaw = Number(rawAverage.toFixed(2));
  const baseRounded = roundVenezuelanGrade(rawAverage);

  const revisionScore =
    typeof input.revision === 'number' && Number.isFinite(input.revision)
      ? input.revision
      : null;

  let roundedDefinitive = baseRounded;
  let usedRevision = false;

  if (baseRounded < effectiveMinPassing && revisionScore !== null) {
    roundedDefinitive = roundVenezuelanGrade(revisionScore);
    usedRevision = true;
  }

  return {
    averageRaw,
    roundedDefinitive,
    usedRevision,
    passed: roundedDefinitive >= effectiveMinPassing,
  };
}
