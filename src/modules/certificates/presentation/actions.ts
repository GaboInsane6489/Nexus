'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentUserProfile } from '@/modules/iam';
import type { ActionResult } from '@/shared/types/action-result';
import {
  issueConstanciaSchema,
  revokeCertificateSchema,
  verifyCodeSchema,
  type IssueConstanciaInput,
} from '../application/schemas';
import type { CertificateVerificationPayload } from '../domain/entities';
import { verifyCertificateByCodeRpc } from '../infrastructure/queries';
import {
  issueCertificateOnCompletionRpc,
  issueConstanciaRpc,
  revokeCertificateMutation,
  type IssuedCertificateResult,
  type IssuedConstanciaResult,
} from '../infrastructure/mutations';

const CONSTANCIA_ISSUER_ROLES = new Set([
  'super_admin',
  'coordinator',
  'student',
  'guardian',
]);

export interface IssueConstanciaActionPayload {
  issued: IssuedConstanciaResult;
  verification: CertificateVerificationPayload;
}

export async function verifyCertificateAction(
  code: string
): Promise<ActionResult<CertificateVerificationPayload>> {
  const parsed = verifyCodeSchema.safeParse({ code });
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      success: false,
      error: {
        code: 'INVALID_CODE',
        message:
          firstIssue?.message ??
          'Ingresa un código de verificación válido (ej. NEX-2026-9F4K2M8X).',
      },
    };
  }

  const payload = await verifyCertificateByCodeRpc(parsed.data.code);
  return {
    success: true,
    data: payload,
  };
}

export async function issueCertificateAction(
  enrollmentId: string
): Promise<ActionResult<IssuedCertificateResult>> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    return {
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Debes iniciar sesión para emitir un certificado.',
      },
    };
  }

  const cleanEnrollmentId = enrollmentId.trim();
  if (!cleanEnrollmentId) {
    return {
      success: false,
      error: {
        code: 'INVALID_ENROLLMENT',
        message: 'El identificador de matrícula es obligatorio.',
      },
    };
  }

  const result = await issueCertificateOnCompletionRpc(cleanEnrollmentId);
  if (!result.ok) {
    return {
      success: false,
      error: {
        code: 'ISSUE_CERTIFICATE_FAILED',
        message: result.error,
      },
    };
  }

  revalidatePath('/verify');
  revalidatePath('/profile');

  return {
    success: true,
    data: result.data,
    message: 'Certificado emitido y firmado correctamente.',
  };
}

export async function issueConstanciaAction(
  input: IssueConstanciaInput
): Promise<ActionResult<IssueConstanciaActionPayload>> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    return {
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Debes iniciar sesión para emitir una constancia oficial.',
      },
    };
  }

  if (!CONSTANCIA_ISSUER_ROLES.has(profile.role)) {
    return {
      success: false,
      error: {
        code: 'FORBIDDEN',
        message:
          'Solo estudiantes, representantes, coordinación o administración pueden emitir constancias.',
      },
    };
  }

  const parsed = issueConstanciaSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key].push(issue.message);
    }
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message:
          parsed.error.issues[0]?.message ??
          'Revisa los campos seleccionados para emitir la constancia.',
        fieldErrors,
      },
    };
  }

  const result = await issueConstanciaRpc({
    studentId: parsed.data.studentId,
    documentType: parsed.data.documentType,
    academicTermId: parsed.data.academicTermId ?? null,
    sectionId: parsed.data.sectionId ?? null,
  });

  if (!result.ok) {
    return {
      success: false,
      error: {
        code: result.code ?? 'ISSUE_CONSTANCIA_FAILED',
        message: result.error,
      },
    };
  }

  const verification = await verifyCertificateByCodeRpc(
    result.data.verificationCode
  );

  revalidatePath('/verify');
  revalidatePath('/progress');
  revalidatePath('/profile');

  return {
    success: true,
    data: {
      issued: result.data,
      verification,
    },
    message: 'Constancia oficial emitida y firmada con código QR.',
  };
}

export async function revokeCertificateAction(
  certificateId: string,
  reason: string
): Promise<ActionResult<{ certificateId: string }>> {
  const profile = await getCurrentUserProfile();
  if (!profile) {
    return {
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Debes iniciar sesión para revocar un documento.',
      },
    };
  }

  if (profile.role !== 'coordinator' && profile.role !== 'super_admin') {
    return {
      success: false,
      error: {
        code: 'FORBIDDEN',
        message:
          'Solo coordinadores o super administradores pueden revocar documentos oficiales.',
      },
    };
  }

  const parsed = revokeCertificateSchema.safeParse({ certificateId, reason });
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'INVALID_REVOCATION_INPUT',
        message:
          parsed.error.issues[0]?.message ??
          'Verifica el identificador y el motivo de revocación.',
      },
    };
  }

  const result = await revokeCertificateMutation(
    parsed.data.certificateId,
    parsed.data.reason
  );
  if (!result.ok) {
    return {
      success: false,
      error: {
        code: 'REVOKE_CERTIFICATE_FAILED',
        message: result.error,
      },
    };
  }

  revalidatePath('/verify');
  revalidatePath('/profile');

  return {
    success: true,
    data: { certificateId: parsed.data.certificateId },
    message: 'Documento revocado correctamente.',
  };
}
