import crypto from 'node:crypto';
import type { Metadata } from 'next';
import React from 'react';
import {
  SharedPlanillaClient,
  type SharedLinkInvalidReason,
  type SharedLinkMetadata,
  type SharedLinkSnapshot,
  type SharedPlanillaPayload,
  type SharedSnapshotCohort,
  type SharedSnapshotEvaluationItem,
  type SharedSnapshotFeedbackItem,
  type SharedSnapshotRosterRow,
} from '@/shared/components/grid/SharedPlanillaClient';
import { getInstitutionSettings } from '@/shared/lib/settings/institution';
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from '@/shared/lib/supabase/server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Planilla Compartida — Nexus',
  description:
    'Consulta pública verificada de planilla académica de solo lectura en Nexus.',
};

interface SharedPageProps {
  params: Promise<{ token: string }>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toStringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function toNumberOrNull(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return null;
}

function parseInvalidReason(raw: unknown): SharedLinkInvalidReason {
  switch (raw) {
    case 'REVOKED':
    case 'EXPIRED':
    case 'MAX_VIEWS_REACHED':
    case 'NOT_FOUND':
    case 'PENDING_SQL':
    case 'UNAVAILABLE':
      return raw;
    default:
      return 'NOT_FOUND';
  }
}

function isPendingSqlRpcError(error: {
  code?: string;
  message?: string;
  details?: string;
}): boolean {
  const code = error.code ?? '';
  const text = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    code === '42P01' ||
    text.includes('could not find the function') ||
    text.includes('does not exist') ||
    text.includes('schema cache')
  );
}

function parseLinkMetadata(raw: unknown): SharedLinkMetadata | null {
  if (!isRecord(raw)) {
    return null;
  }
  const id = toStringOrNull(raw.id);
  const resourceType = toStringOrNull(raw.resource_type);
  const resourceId = toStringOrNull(raw.resource_id);
  const title = toStringOrNull(raw.title);
  if (!id || !resourceType || !resourceId || !title) {
    return null;
  }

  return {
    id,
    resource_type: resourceType,
    resource_id: resourceId,
    cohort_id: toStringOrNull(raw.cohort_id),
    title,
    scope: toStringOrNull(raw.scope) ?? 'read',
    expires_at: toStringOrNull(raw.expires_at),
    max_views: toNumberOrNull(raw.max_views),
    view_count: toNumberOrNull(raw.view_count) ?? 0,
  };
}

function parseCohort(raw: unknown): SharedSnapshotCohort | null {
  if (!isRecord(raw)) {
    return null;
  }
  const id = toStringOrNull(raw.id);
  const code = toStringOrNull(raw.code);
  const name = toStringOrNull(raw.name);
  if (!id || !code || !name) {
    return null;
  }

  return {
    id,
    code,
    name,
    status: toStringOrNull(raw.status) ?? 'active',
    schedule_label: toStringOrNull(raw.schedule_label),
    start_date: toStringOrNull(raw.start_date),
    end_date: toStringOrNull(raw.end_date),
    course_code: toStringOrNull(raw.course_code) ?? '',
    course_title: toStringOrNull(raw.course_title) ?? '',
    min_passing_grade: toNumberOrNull(raw.min_passing_grade) ?? 10,
    min_attendance_pct: toNumberOrNull(raw.min_attendance_pct) ?? 75,
  };
}

function parseEvaluationItems(raw: unknown): Array<SharedSnapshotEvaluationItem> {
  if (!Array.isArray(raw)) {
    return [];
  }
  const items: Array<SharedSnapshotEvaluationItem> = [];
  for (const entry of raw) {
    if (!isRecord(entry)) {
      continue;
    }
    const id = toStringOrNull(entry.id);
    const title = toStringOrNull(entry.title);
    if (!id || !title) {
      continue;
    }
    items.push({
      id,
      title,
      type: toStringOrNull(entry.type) ?? 'assignment',
      weight_pct: toNumberOrNull(entry.weight_pct) ?? 0,
      due_date: toStringOrNull(entry.due_date),
      sort_order: toNumberOrNull(entry.sort_order) ?? 0,
    });
  }
  return items;
}

function parseRoster(raw: unknown): Array<SharedSnapshotRosterRow> {
  if (!Array.isArray(raw)) {
    return [];
  }
  const rows: Array<SharedSnapshotRosterRow> = [];
  for (const entry of raw) {
    if (!isRecord(entry)) {
      continue;
    }
    const enrollmentId = toStringOrNull(entry.enrollment_id);
    const studentName = toStringOrNull(entry.student_name);
    if (!enrollmentId || !studentName) {
      continue;
    }

    const scores: Record<string, number | null> = {};
    if (isRecord(entry.scores)) {
      for (const [key, val] of Object.entries(entry.scores)) {
        scores[key] = toNumberOrNull(val);
      }
    }

    rows.push({
      enrollment_id: enrollmentId,
      student_name: studentName,
      student_initials: toStringOrNull(entry.student_initials) ?? '',
      status: toStringOrNull(entry.status) ?? 'active',
      final_grade: toNumberOrNull(entry.final_grade),
      attendance_pct: toNumberOrNull(entry.attendance_pct),
      scores,
    });
  }
  return rows;
}

function parseFeedback(raw: unknown): Array<SharedSnapshotFeedbackItem> {
  if (!Array.isArray(raw)) {
    return [];
  }
  const items: Array<SharedSnapshotFeedbackItem> = [];
  for (const entry of raw) {
    if (!isRecord(entry)) {
      continue;
    }
    const id = toStringOrNull(entry.id);
    const enrollmentId = toStringOrNull(entry.enrollment_id);
    const colKey = toStringOrNull(entry.col_key);
    const body = toStringOrNull(entry.body);
    if (!id || !enrollmentId || !colKey || !body) {
      continue;
    }
    items.push({
      id,
      enrollment_id: enrollmentId,
      row_key: toStringOrNull(entry.row_key) ?? enrollmentId,
      col_key: colKey,
      body,
      is_resolved: Boolean(entry.is_resolved),
      created_at: toStringOrNull(entry.created_at) ?? '',
    });
  }
  return items;
}

function parseSnapshot(raw: unknown): SharedLinkSnapshot {
  if (!isRecord(raw)) {
    return {
      cohort: null,
      evaluation_items: [],
      roster: [],
      feedback: [],
    };
  }
  return {
    cohort: parseCohort(raw.cohort),
    evaluation_items: parseEvaluationItems(raw.evaluation_items),
    roster: parseRoster(raw.roster),
    feedback: parseFeedback(raw.feedback),
  };
}

function parseRpcPayload(raw: unknown): SharedPlanillaPayload {
  if (!isRecord(raw)) {
    return { valid: false, reason: 'NOT_FOUND' };
  }

  if (raw.valid !== true) {
    return {
      valid: false,
      reason: parseInvalidReason(raw.reason),
    };
  }

  const link = parseLinkMetadata(raw.link);
  if (!link) {
    return { valid: false, reason: 'NOT_FOUND' };
  }

  return {
    valid: true,
    link,
    snapshot: parseSnapshot(raw.snapshot),
  };
}

export default async function SharedPlanillaPage({ params }: SharedPageProps) {
  const { token } = await params;
  const settings = await getInstitutionSettings();

  let payload: SharedPlanillaPayload;

  if (!token || !token.trim()) {
    payload = { valid: false, reason: 'NOT_FOUND' };
  } else if (!isSupabaseConfigured()) {
    payload = {
      valid: false,
      reason: 'PENDING_SQL',
      detail:
        'La conexión con Supabase aún no está configurada en este entorno.',
    };
  } else {
    try {
      const tokenHash = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');

      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.rpc('rpc_resolve_shared_link', {
        p_token_hash: tokenHash,
      });

      if (error) {
        payload = isPendingSqlRpcError(error)
          ? { valid: false, reason: 'PENDING_SQL' }
          : { valid: false, reason: 'UNAVAILABLE' };
      } else {
        payload = parseRpcPayload(data);
      }
    } catch {
      payload = { valid: false, reason: 'UNAVAILABLE' };
    }
  }

  return (
    <SharedPlanillaClient
      payload={payload}
      institutionName={settings.institutionName}
    />
  );
}
