import { z } from 'zod';

export type ThemePreset =
  | 'alabaster'
  | 'warm-sand'
  | 'slate-pro'
  | 'sage-botanical'
  | 'lavender-studio'
  | 'midnight'
  | 'obsidian-gold'
  | 'ocean-dusk'
  | 'custom';

export type BackgroundStyle = 'ambient' | 'mesh' | 'grid' | 'dots' | 'solid';

export const BACKGROUND_STYLE_VALUES = ['ambient', 'mesh', 'grid', 'dots', 'solid'] as const;

export const THEME_PRESET_VALUES = [
  'alabaster',
  'warm-sand',
  'slate-pro',
  'sage-botanical',
  'lavender-studio',
  'midnight',
  'obsidian-gold',
  'ocean-dusk',
  'custom',
] as const;

export type VenezuelanPaymentMethod =
  | 'pago_movil'
  | 'transferencia_bs'
  | 'zelle'
  | 'binance'
  | 'efectivo';

export interface InstitutionSettings {
  institutionName: string;
  institutionTagline: string;
  logoUrl: string | null;
  certificatePrefix: string;
  directorName: string;
  directorTitle: string;
  institutionCode: string | null;
  cityLabel: string;
  themePreset: ThemePreset;
  backgroundStyle: BackgroundStyle;
  bgColor: string;
  surfaceColor: string;
  inkColor: string;
  accentColor: string;
  gradingScale: 20 | 100;
  minPassingGrade: number;
  acceptedPaymentMethods: string[];
  paymentInstructions: string;
}

export interface BackgroundStyleCatalogItem {
  id: BackgroundStyle;
  label: string;
  description: string;
}

export const BACKGROUND_STYLES: BackgroundStyleCatalogItem[] = [
  {
    id: 'ambient',
    label: 'Luz Ambiental',
    description: 'Halos nacarados suaves con iluminación superior sutil.',
  },
  {
    id: 'mesh',
    label: 'Malla Orgánica',
    description: 'Gradientes atmosféricos cruzados con profundidad editorial.',
  },
  {
    id: 'grid',
    label: 'Cuadrícula Técnica',
    description: 'Retícula arquitectónica fina de trazo limpio y minimalista.',
  },
  {
    id: 'dots',
    label: 'Puntos Sutiles',
    description: 'Trama punteada de estudio para máxima legibilidad.',
  },
  {
    id: 'solid',
    label: 'Plano Sólido',
    description: 'Fondo uniforme sin texturas ni ornamentos adicionales.',
  },
];

export interface ThemePresetConfig {
  id: Exclude<ThemePreset, 'custom'>;
  label: string;
  description: string;
  bgColor: string;
  surfaceColor: string;
  inkColor: string;
  accentColor: string;
}

export const THEME_PRESETS: Record<Exclude<ThemePreset, 'custom'>, ThemePresetConfig> = {
  alabaster: {
    id: 'alabaster',
    label: 'Alabastro Luminoso',
    description: 'Claridad editorial con tinta obsidiana y acento ámbar.',
    bgColor: '#F3F5F9',
    surfaceColor: '#FFFFFF',
    inkColor: '#090B0F',
    accentColor: '#D97706',
  },
  'warm-sand': {
    id: 'warm-sand',
    label: 'Arena Cálida',
    description: 'Tonos pergamino suaves para lectura prolongada.',
    bgColor: '#F7F4EE',
    surfaceColor: '#FFFDF9',
    inkColor: '#1C1917',
    accentColor: '#B45309',
  },
  'slate-pro': {
    id: 'slate-pro',
    label: 'Pizarra Institucional',
    description: 'Estética académica sobria con acento azul cobalto.',
    bgColor: '#EEF2F6',
    surfaceColor: '#FFFFFF',
    inkColor: '#0F172A',
    accentColor: '#2563EB',
  },
  'sage-botanical': {
    id: 'sage-botanical',
    label: 'Salvia Botánica',
    description: 'Frescura mineral equilibrada con acento esmeralda sereno.',
    bgColor: '#F1F6F3',
    surfaceColor: '#FFFFFF',
    inkColor: '#0B1F17',
    accentColor: '#059669',
  },
  'lavender-studio': {
    id: 'lavender-studio',
    label: 'Estudio Lavanda',
    description: 'Superficies suaves de taller creativo con acento violeta.',
    bgColor: '#F4F2F8',
    surfaceColor: '#FFFFFF',
    inkColor: '#1A1429',
    accentColor: '#7C3AED',
  },
  midnight: {
    id: 'midnight',
    label: 'Medianoche',
    description: 'Superficies oscuras de alto contraste con foco cálido.',
    bgColor: '#0F172A',
    surfaceColor: '#1E293B',
    inkColor: '#F8FAFC',
    accentColor: '#F59E0B',
  },
  'obsidian-gold': {
    id: 'obsidian-gold',
    label: 'Obsidiana y Oro',
    description: 'Modo nocturno profundo con detalles dorados de alta precisión.',
    bgColor: '#0B0D11',
    surfaceColor: '#151922',
    inkColor: '#F5F5F4',
    accentColor: '#EAB308',
  },
  'ocean-dusk': {
    id: 'ocean-dusk',
    label: 'Océano Profundo',
    description: 'Azules abisales de baja fatiga visual con acento cian.',
    bgColor: '#071521',
    surfaceColor: '#0E2439',
    inkColor: '#F0F9FF',
    accentColor: '#06B6D4',
  },
};

export interface PaymentMethodCatalogItem {
  id: VenezuelanPaymentMethod;
  label: string;
  hint: string;
}

export const VENEZUELAN_PAYMENT_METHODS: PaymentMethodCatalogItem[] = [
  {
    id: 'pago_movil',
    label: 'Pago Móvil',
    hint: 'Banco, teléfono, C.I. / RIF y referencia en Bs.',
  },
  {
    id: 'transferencia_bs',
    label: 'Transferencia en Bs.',
    hint: 'Cuenta bancaria nacional y comprobante de operación.',
  },
  {
    id: 'zelle',
    label: 'Zelle',
    hint: 'Correo o titular en USD con código de confirmación.',
  },
  {
    id: 'binance',
    label: 'Binance',
    hint: 'Binance Pay o USDT con identificador de orden.',
  },
  {
    id: 'efectivo',
    label: 'Efectivo',
    hint: 'Pago presencial en sede o taquilla administrativa.',
  },
];

export const DEFAULT_INSTITUTION_SETTINGS: InstitutionSettings = {
  institutionName: 'Academia Nexus',
  institutionTagline: 'Formación y Control Académico',
  logoUrl: null,
  certificatePrefix: 'NEX',
  directorName: 'Dirección Académica',
  directorTitle: 'Director(a) del Plantel',
  institutionCode: null,
  cityLabel: 'Caracas, Venezuela',
  themePreset: 'alabaster',
  backgroundStyle: 'ambient',
  bgColor: THEME_PRESETS.alabaster.bgColor,
  surfaceColor: THEME_PRESETS.alabaster.surfaceColor,
  inkColor: THEME_PRESETS.alabaster.inkColor,
  accentColor: THEME_PRESETS.alabaster.accentColor,
  gradingScale: 20,
  minPassingGrade: 10,
  acceptedPaymentMethods: ['pago_movil', 'transferencia_bs', 'zelle', 'binance', 'efectivo'],
  paymentInstructions: 'Envía el comprobante con tu número de referencia y Cédula de Identidad.',
};

export interface InstitutionSettingsRow {
  id: number;
  institution_name: string;
  institution_tagline: string;
  logo_url: string | null;
  certificate_prefix: string;
  director_name?: string | null;
  director_title?: string | null;
  institution_code?: string | null;
  city_label?: string | null;
  theme_preset: string;
  background_style?: string | null;
  bg_color: string;
  surface_color: string;
  ink_color: string;
  accent_color: string;
  grading_scale: number;
  min_passing_grade: number | string;
  accepted_payment_methods: unknown;
  payment_instructions: string | null;
}

export const INSTITUTION_SETTINGS_SELECT_COLUMNS =
  'id, institution_name, institution_tagline, logo_url, certificate_prefix, director_name, director_title, institution_code, city_label, theme_preset, background_style, bg_color, surface_color, ink_color, accent_color, grading_scale, min_passing_grade, accepted_payment_methods, payment_instructions';

export const INSTITUTION_SETTINGS_LEGACY_SELECT_COLUMNS =
  'id, institution_name, institution_tagline, logo_url, certificate_prefix, theme_preset, background_style, bg_color, surface_color, ink_color, accent_color, grading_scale, min_passing_grade, accepted_payment_methods, payment_instructions';

export function isMissingBackgroundStyleColumnError(
  error: { code?: string | null; message?: string | null } | null | undefined
): boolean {
  if (!error) {
    return false;
  }
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    Boolean(error.message?.toLowerCase().includes('background_style')) ||
    Boolean(error.message?.toLowerCase().includes('director_name'))
  );
}

const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

function normalizeHexColor(value: string | null | undefined, fallback: string): string {
  if (!value) {
    return fallback;
  }
  const trimmed = value.trim();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

function normalizeThemePreset(value: string | null | undefined): ThemePreset {
  if (value && (THEME_PRESET_VALUES as readonly string[]).includes(value)) {
    return value as ThemePreset;
  }
  return 'alabaster';
}

function normalizeBackgroundStyle(value: string | null | undefined): BackgroundStyle {
  if (value && (BACKGROUND_STYLE_VALUES as readonly string[]).includes(value)) {
    return value as BackgroundStyle;
  }
  return 'ambient';
}

function normalizeGradingScale(value: number | null | undefined): 20 | 100 {
  return value === 100 ? 100 : 20;
}

function normalizePaymentMethods(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return DEFAULT_INSTITUTION_SETTINGS.acceptedPaymentMethods;
  }
  const methods = value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  return methods.length > 0 ? methods : DEFAULT_INSTITUTION_SETTINGS.acceptedPaymentMethods;
}

export function mapInstitutionSettingsRow(row: InstitutionSettingsRow): InstitutionSettings {
  const gradingScale = normalizeGradingScale(row.grading_scale);
  const rawMinPassing = Number(row.min_passing_grade);
  const minPassingGrade =
    Number.isFinite(rawMinPassing) && rawMinPassing > 0 && rawMinPassing <= gradingScale
      ? rawMinPassing
      : gradingScale === 100
        ? 50
        : 10;

  return {
    institutionName: row.institution_name?.trim() || DEFAULT_INSTITUTION_SETTINGS.institutionName,
    institutionTagline:
      row.institution_tagline?.trim() || DEFAULT_INSTITUTION_SETTINGS.institutionTagline,
    logoUrl: row.logo_url?.trim() || null,
    certificatePrefix:
      row.certificate_prefix?.trim().toUpperCase() || DEFAULT_INSTITUTION_SETTINGS.certificatePrefix,
    directorName:
      row.director_name?.trim() || DEFAULT_INSTITUTION_SETTINGS.directorName,
    directorTitle:
      row.director_title?.trim() || DEFAULT_INSTITUTION_SETTINGS.directorTitle,
    institutionCode: row.institution_code?.trim() || null,
    cityLabel: row.city_label?.trim() || DEFAULT_INSTITUTION_SETTINGS.cityLabel,
    themePreset: normalizeThemePreset(row.theme_preset),
    backgroundStyle: normalizeBackgroundStyle(row.background_style),
    bgColor: normalizeHexColor(row.bg_color, DEFAULT_INSTITUTION_SETTINGS.bgColor),
    surfaceColor: normalizeHexColor(row.surface_color, DEFAULT_INSTITUTION_SETTINGS.surfaceColor),
    inkColor: normalizeHexColor(row.ink_color, DEFAULT_INSTITUTION_SETTINGS.inkColor),
    accentColor: normalizeHexColor(row.accent_color, DEFAULT_INSTITUTION_SETTINGS.accentColor),
    gradingScale,
    minPassingGrade,
    acceptedPaymentMethods: normalizePaymentMethods(row.accepted_payment_methods),
    paymentInstructions:
      row.payment_instructions?.trim() || DEFAULT_INSTITUTION_SETTINGS.paymentInstructions,
  };
}

function parseHexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim();
  if (!HEX_COLOR_PATTERN.test(clean)) {
    return null;
  }
  const r = Number.parseInt(clean.slice(1, 3), 16);
  const g = Number.parseInt(clean.slice(3, 5), 16);
  const b = Number.parseInt(clean.slice(5, 7), 16);
  return [r, g, b];
}

function linearizeChannel(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function getRelativeLuminance(hex: string): number {
  const rgb = parseHexToRgb(hex);
  if (!rgb) {
    return 0.5;
  }
  const [r, g, b] = rgb;
  return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b);
}

export function getContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = getRelativeLuminance(foregroundHex);
  const l2 = getRelativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function getAccessibleTextColor(backgroundHex: string): '#090B0F' | '#FFFFFF' {
  const darkContrast = getContrastRatio('#090B0F', backgroundHex);
  const lightContrast = getContrastRatio('#FFFFFF', backgroundHex);
  return lightContrast >= darkContrast ? '#FFFFFF' : '#090B0F';
}

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Usa un color hexadecimal válido de 6 dígitos (ej. #090B0F).')
  .transform((val) => val.toUpperCase());

const logoUrlSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    const trimmed = val?.trim() ?? '';
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine(
    (val) =>
      val === null ||
      val.startsWith('https://') ||
      val.startsWith('http://') ||
      val.startsWith('/'),
    'Ingresa un enlace válido que comience con https://, http:// o /.'
  );

const paymentMethodEnum = z.enum([
  'pago_movil',
  'transferencia_bs',
  'zelle',
  'binance',
  'efectivo',
]);

export const updateInstitutionSettingsSchema = z
  .object({
    institutionName: z
      .string()
      .trim()
      .min(2, 'Escribe el nombre de la institución (mínimo 2 caracteres).')
      .max(100, 'El nombre no puede superar los 100 caracteres.'),
    institutionTagline: z
      .string()
      .trim()
      .min(2, 'Escribe un lema o descripción corta (mínimo 2 caracteres).')
      .max(160, 'El lema no puede superar los 160 caracteres.'),
    logoUrl: logoUrlSchema,
    certificatePrefix: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        /^[A-Z0-9-]{2,10}$/,
        'Usa entre 2 y 10 letras o números para el prefijo (ej. NEX).'
      ),
    directorName: z
      .string()
      .trim()
      .min(2, 'Indica el nombre de la autoridad firmante.')
      .max(100, 'El nombre no puede superar 100 caracteres.')
      .optional(),
    directorTitle: z
      .string()
      .trim()
      .min(2, 'Indica el cargo de la autoridad firmante.')
      .max(100, 'El cargo no puede superar 100 caracteres.')
      .optional(),
    institutionCode: z
      .union([z.string(), z.null(), z.undefined()])
      .transform((val) => {
        const trimmed = val?.trim() ?? '';
        return trimmed.length > 0 ? trimmed.slice(0, 60) : null;
      })
      .optional(),
    cityLabel: z
      .string()
      .trim()
      .min(2, 'Indica la ciudad de emisión.')
      .max(80, 'La ciudad no puede superar 80 caracteres.')
      .optional(),
    themePreset: z.enum(THEME_PRESET_VALUES),
    backgroundStyle: z.enum(BACKGROUND_STYLE_VALUES).optional(),
    bgColor: hexColorSchema,
    surfaceColor: hexColorSchema,
    inkColor: hexColorSchema,
    accentColor: hexColorSchema,
    gradingScale: z.union([z.literal(20), z.literal(100)]),
    minPassingGrade: z.coerce
      .number({ invalid_type_error: 'Ingresa una nota aprobatoria numérica.' })
      .positive('La nota mínima aprobatoria debe ser mayor que cero.'),
    acceptedPaymentMethods: z
      .array(paymentMethodEnum)
      .min(1, 'Activa al menos un método de pago para las inscripciones.'),
    paymentInstructions: z
      .string()
      .trim()
      .max(500, 'Las instrucciones de pago no pueden superar los 500 caracteres.')
      .default(''),
  })
  .superRefine((data, ctx) => {
    if (data.minPassingGrade > data.gradingScale) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPassingGrade'],
        message: `La nota mínima aprobatoria no puede ser mayor que ${data.gradingScale}.`,
      });
    }
  });

export type UpdateInstitutionSettingsInput = z.input<typeof updateInstitutionSettingsSchema>;
