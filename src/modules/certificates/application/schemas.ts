import { z } from 'zod';

export const CONSTANCIA_DOCUMENT_TYPES = [
  'constancia_estudio',
  'constancia_inscripcion',
  'constancia_solvencia',
  'constancia_calificaciones',
] as const;

export const verifyCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(4, 'Ingresa un código de verificación de al menos 4 caracteres.')
    .max(64, 'El código de verificación no puede superar los 64 caracteres.')
    .transform((value) => value.toUpperCase()),
});

export const issueConstanciaSchema = z.object({
  studentId: z
    .string()
    .trim()
    .uuid('Selecciona un estudiante válido para emitir la constancia.'),
  documentType: z.enum(CONSTANCIA_DOCUMENT_TYPES, {
    message: 'Selecciona un tipo de constancia oficial válido.',
  }),
  academicTermId: z
    .union([z.string().trim().uuid('Período académico inválido.'), z.literal(''), z.null(), z.undefined()])
    .transform((value) => (value && value.length > 0 ? value : null))
    .optional(),
  sectionId: z
    .union([z.string().trim().uuid('Sección académica inválida.'), z.literal(''), z.null(), z.undefined()])
    .transform((value) => (value && value.length > 0 ? value : null))
    .optional(),
});

export const revokeCertificateSchema = z.object({
  certificateId: z
    .string()
    .trim()
    .uuid('El identificador del documento no es válido.'),
  reason: z
    .string()
    .trim()
    .min(5, 'Debes indicar un motivo de revocación de al menos 5 caracteres.')
    .max(400, 'El motivo de revocación no puede superar los 400 caracteres.'),
});

export type VerifyCodeInput = z.infer<typeof verifyCodeSchema>;
export type IssueConstanciaInput = z.input<typeof issueConstanciaSchema>;
export type RevokeCertificateInput = z.infer<typeof revokeCertificateSchema>;
