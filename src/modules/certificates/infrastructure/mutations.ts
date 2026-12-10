'use server';

import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from '@/shared/lib/supabase/server';
import type {
  CertificateDocumentType,
  ConstanciaDocumentType,
} from '../domain/entities';

export interface IssuedCertificateResult {
  certificateId: string;
  verificationCode: string;
  signatureHash: string;
}

export interface IssuedConstanciaResult {
  certificateId: string;
  verificationCode: string;
  documentType: CertificateDocumentType;
  signatureHash: string;
  issuedAt: string;
}

function isRpcMissingError(
  code?: string | null,
  message?: string | null
): boolean {
  const lower = (message ?? '').toLowerCase();
  return (
    code === 'PGRST202' ||
    lower.includes('could not find the function')
  );
}

export async function issueCertificateOnCompletionRpc(
  enrollmentId: string
): Promise<
  | { ok: true; data: IssuedCertificateResult }
  | { ok: false; error: string }
> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase no está configurado en el entorno.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc(
    'rpc_issue_certificate_on_completion',
    {
      p_enrollment_id: enrollmentId,
    }
  );

  if (error || !data || typeof data !== 'object' || Array.isArray(data)) {
    return {
      ok: false,
      error: error?.message ?? 'No se pudo emitir el certificado.',
    };
  }

  const payload = data as Record<string, unknown>;
  return {
    ok: true,
    data: {
      certificateId: String(payload.certificate_id ?? ''),
      verificationCode: String(payload.verification_code ?? ''),
      signatureHash: String(payload.signature_hash ?? ''),
    },
  };
}

export async function issueConstanciaRpc(params: {
  studentId: string;
  documentType: ConstanciaDocumentType;
  academicTermId?: string | null;
  sectionId?: string | null;
}): Promise<
  | { ok: true; data: IssuedConstanciaResult }
  | { ok: false; error: string; code?: string }
> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      code: 'SUPABASE_NOT_CONFIGURED',
      error: 'Supabase no está configurado en el entorno.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('rpc_issue_constancia', {
    p_student_id: params.studentId,
    p_document_type: params.documentType,
    p_academic_term_id: params.academicTermId ?? null,
    p_section_id: params.sectionId ?? null,
  });

  if (error) {
    if (isRpcMissingError(error.code, error.message)) {
      return {
        ok: false,
        code: 'PGRST202',
        error:
          'La función rpc_issue_constancia aún no está disponible en Supabase. Ejecuta la migración de Fase 19 primero.',
      };
    }
    return {
      ok: false,
      error: error.message || 'No se pudo emitir la constancia oficial.',
    };
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return {
      ok: false,
      error: 'Respuesta inválida al emitir la constancia.',
    };
  }

  const payload = data as Record<string, unknown>;
  return {
    ok: true,
    data: {
      certificateId: String(payload.certificate_id ?? ''),
      verificationCode: String(payload.verification_code ?? ''),
      documentType:
        (typeof payload.document_type === 'string'
          ? (payload.document_type as CertificateDocumentType)
          : params.documentType),
      signatureHash: String(payload.signature_hash ?? ''),
      issuedAt: String(payload.issued_at ?? new Date().toISOString()),
    },
  };
}

export async function revokeCertificateMutation(
  certificateId: string,
  reason: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase no está configurado en el entorno.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('rpc_revoke_certificate', {
    p_certificate_id: certificateId,
    p_reason: reason,
  });

  if (error) {
    if (isRpcMissingError(error.code, error.message)) {
      return {
        ok: false,
        error:
          'La función rpc_revoke_certificate aún no está disponible en Supabase. Ejecuta la migración de Fase 19.',
      };
    }
    return { ok: false, error: error.message };
  }

  if (!data || typeof data !== 'object') {
    return { ok: false, error: 'Documento no encontrado.' };
  }

  return { ok: true };
}
