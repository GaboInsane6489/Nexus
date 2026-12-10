// API Pública del Módulo Certificates (Nivel 4) — Gobernado por nexus-architecture-guard
export type {
  CertificateVerificationStatus,
  CertificateDocumentType,
  ConstanciaDocumentType,
  ConstanciaSubjectItem,
  ConstanciaSolvencySnapshot,
  ConstanciaSnapshotPayload,
  CertificateInstitutionSnapshot,
  ConstanciaStudentOption,
  ConstanciaTermOption,
  ConstanciaSectionOption,
  ConstanciaTargetOptions,
  CertificateSnapshotEntity,
  CertificateVerificationPayload,
} from './domain/entities';
export {
  CONSTANCIA_DOCUMENT_LABELS,
  CONSTANCIA_SHORT_LABELS,
} from './domain/entities';
export { isEligibleForCertificateIssuance } from './domain/rules';
export {
  CONSTANCIA_DOCUMENT_TYPES,
  verifyCodeSchema,
  issueConstanciaSchema,
  revokeCertificateSchema,
  type VerifyCodeInput,
  type IssueConstanciaInput,
  type RevokeCertificateInput,
} from './application/schemas';
export {
  listIssuedCertificates,
  verifyCertificateByCodeRpc,
  listConstanciaIssuanceOptions,
} from './infrastructure/queries';
export type {
  IssuedCertificateResult,
  IssuedConstanciaResult,
} from './infrastructure/mutations';
export {
  verifyCertificateAction,
  issueCertificateAction,
  issueConstanciaAction,
  revokeCertificateAction,
  type IssueConstanciaActionPayload,
} from './presentation/actions';
export { CertificateVerifierClient } from './presentation/components/CertificateVerifierClient';
