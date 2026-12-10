export type CertificateVerificationStatus = 'VALID' | 'REVOKED' | 'NOT_FOUND';

export type CertificateDocumentType =
  | 'course_completion'
  | 'constancia_estudio'
  | 'constancia_inscripcion'
  | 'constancia_solvencia'
  | 'constancia_calificaciones';

export type ConstanciaDocumentType = Exclude<
  CertificateDocumentType,
  'course_completion'
>;

export const CONSTANCIA_DOCUMENT_LABELS: Record<
  CertificateDocumentType,
  string
> = {
  course_completion: 'Certificado de Aprobación',
  constancia_estudio: 'Constancia de Estudios Regulares',
  constancia_inscripcion: 'Constancia de Inscripción Oficial',
  constancia_solvencia: 'Constancia de Solvencia Administrativa',
  constancia_calificaciones: 'Constancia Certificada de Calificaciones',
};

export const CONSTANCIA_SHORT_LABELS: Record<ConstanciaDocumentType, string> = {
  constancia_estudio: 'Estudios Regulares',
  constancia_inscripcion: 'Inscripción Oficial',
  constancia_solvencia: 'Solvencia Administrativa',
  constancia_calificaciones: 'Calificaciones',
};

export interface ConstanciaSubjectItem {
  courseCode: string;
  courseTitle: string;
  cohortCode: string;
  finalGrade: number;
  roundedVe: number;
  attendancePct: number;
  status: string;
}

export interface ConstanciaSolvencySnapshot {
  isSolvent: boolean;
  paidInvoicesCount: number;
  pendingInvoicesCount: number;
  pendingOrdersCount: number;
  paidUsd: number;
  pendingUsd: number;
}

export interface ConstanciaSnapshotPayload {
  documentType?: string;
  documentTitle?: string;
  academicTermId?: string | null;
  academicTermCode?: string | null;
  academicTermName?: string | null;
  sectionId?: string | null;
  sectionLabel?: string | null;
  enrollmentsCount?: number;
  subjects: ConstanciaSubjectItem[];
  solvency?: ConstanciaSolvencySnapshot | null;
}

export interface CertificateInstitutionSnapshot {
  institutionName: string;
  institutionTagline: string;
  directorName: string;
  directorTitle: string;
  institutionCode: string | null;
  cityLabel: string;
  gradingScale: number;
  minPassingGrade: number;
}

export interface ConstanciaStudentOption {
  id: string;
  fullName: string;
  documentId: string | null;
  email: string;
  relationshipLabel?: string;
}

export interface ConstanciaTermOption {
  id: string;
  code: string;
  name: string;
  status: string;
}

export interface ConstanciaSectionOption {
  id: string;
  code: string;
  name: string;
  sectionLetter: string;
  academicTermId: string;
  gradeLevelName: string | null;
}

export interface ConstanciaTargetOptions {
  students: ConstanciaStudentOption[];
  terms: ConstanciaTermOption[];
  sections: ConstanciaSectionOption[];
}

export interface CertificateSnapshotEntity {
  id: string;
  certificateId?: string;
  documentType: CertificateDocumentType;
  verificationCode: string;
  studentFullName: string;
  studentDocument: string;
  courseCode: string;
  courseTitle: string;
  academicCredits: number;
  finalGrade: number;
  attendancePct: number;
  signatureHash: string;
  isRevoked: boolean;
  revokedReason: string | null;
  issuedAt: string;
  academicTermCode?: string | null;
  academicTermName?: string | null;
  sectionLabel?: string | null;
  snapshotPayload?: ConstanciaSnapshotPayload | null;
  institution?: CertificateInstitutionSnapshot | null;
}

export interface CertificateVerificationPayload {
  found: boolean;
  status: CertificateVerificationStatus;
  verificationCode: string;
  certificate?: CertificateSnapshotEntity;
}
