'use client';

import React, { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Award,
  Building2,
  Check,
  CreditCard,
  Eye,
  GraduationCap,
  Layers,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sun,
} from 'lucide-react';
import { updateInstitutionSettingsAction } from '@/shared/lib/settings/actions';
import {
  BACKGROUND_STYLES,
  DEFAULT_INSTITUTION_SETTINGS,
  THEME_PRESETS,
  VENEZUELAN_PAYMENT_METHODS,
  getAccessibleTextColor,
  getRelativeLuminance,
  type BackgroundStyle,
  type InstitutionSettings,
  type ThemePreset,
} from '@/shared/lib/settings/config';

interface InstitutionSettingsClientProps {
  initialSettings: InstitutionSettings;
}

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function getMonogram(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'NX';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ''}${words[1][0] ?? ''}`.toUpperCase();
}

function formatGradeExample(value: number, scale: 20 | 100): string {
  const formatted = new Intl.NumberFormat('es-VE', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${formatted} / ${scale}`;
}

export function InstitutionSettingsClient({
  initialSettings,
}: InstitutionSettingsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [institutionName, setInstitutionName] = useState(initialSettings.institutionName);
  const [institutionTagline, setInstitutionTagline] = useState(initialSettings.institutionTagline);
  const [logoUrl, setLogoUrl] = useState(initialSettings.logoUrl ?? '');
  const [logoLoadError, setLogoLoadError] = useState(false);
  const [certificatePrefix, setCertificatePrefix] = useState(initialSettings.certificatePrefix);
  const [directorName, setDirectorName] = useState(initialSettings.directorName);
  const [directorTitle, setDirectorTitle] = useState(initialSettings.directorTitle);
  const [institutionCode, setInstitutionCode] = useState(initialSettings.institutionCode ?? '');
  const [cityLabel, setCityLabel] = useState(initialSettings.cityLabel);

  const [themePreset, setThemePreset] = useState<ThemePreset>(initialSettings.themePreset);
  const [backgroundStyle, setBackgroundStyle] = useState<BackgroundStyle>(
    initialSettings.backgroundStyle
  );
  const [bgColor, setBgColor] = useState(initialSettings.bgColor);
  const [surfaceColor, setSurfaceColor] = useState(initialSettings.surfaceColor);
  const [inkColor, setInkColor] = useState(initialSettings.inkColor);
  const [accentColor, setAccentColor] = useState(initialSettings.accentColor);

  const [gradingScale, setGradingScale] = useState<20 | 100>(initialSettings.gradingScale);
  const [minPassingGrade, setMinPassingGrade] = useState<string>(
    String(initialSettings.minPassingGrade)
  );

  const [acceptedPaymentMethods, setAcceptedPaymentMethods] = useState<string[]>(
    initialSettings.acceptedPaymentMethods
  );
  const [paymentInstructions, setPaymentInstructions] = useState(
    initialSettings.paymentInstructions
  );

  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const parsedMinPassing = Number(minPassingGrade);
  const safeBg = HEX_COLOR_RE.test(bgColor) ? bgColor : DEFAULT_INSTITUTION_SETTINGS.bgColor;
  const safeSurface = HEX_COLOR_RE.test(surfaceColor)
    ? surfaceColor
    : DEFAULT_INSTITUTION_SETTINGS.surfaceColor;
  const safeInk = HEX_COLOR_RE.test(inkColor) ? inkColor : DEFAULT_INSTITUTION_SETTINGS.inkColor;
  const safeAccent = HEX_COLOR_RE.test(accentColor)
    ? accentColor
    : DEFAULT_INSTITUTION_SETTINGS.accentColor;

  const accentButtonText = useMemo(() => getAccessibleTextColor(safeAccent), [safeAccent]);
  const primaryButtonText = useMemo(() => getAccessibleTextColor(safeInk), [safeInk]);
  const previewThemeVars = useMemo(
    () =>
      ({
        '--nexus-bg': safeBg,
        '--nexus-surface': safeSurface,
        '--nexus-ink': safeInk,
        '--nexus-accent': safeAccent,
      }) as React.CSSProperties,
    [safeBg, safeSurface, safeInk, safeAccent]
  );

  const activeBackgroundLabel =
    BACKGROUND_STYLES.find((style) => style.id === backgroundStyle)?.label ?? 'Luz Ambiental';

  const handleSelectPreset = (presetId: Exclude<ThemePreset, 'custom'>) => {
    const preset = THEME_PRESETS[presetId];
    setThemePreset(presetId);
    setBgColor(preset.bgColor);
    setSurfaceColor(preset.surfaceColor);
    setInkColor(preset.inkColor);
    setAccentColor(preset.accentColor);
    setSavedMessage(null);
    setErrorMessage(null);
  };

  const handleSelectBackgroundStyle = (styleId: BackgroundStyle) => {
    setBackgroundStyle(styleId);
    setSavedMessage(null);
    setErrorMessage(null);
  };

  const handleScaleChange = (nextScale: 20 | 100) => {
    if (nextScale === gradingScale) return;
    setGradingScale(nextScale);
    setSavedMessage(null);

    if (Number.isFinite(parsedMinPassing) && parsedMinPassing > 0) {
      if (nextScale === 100 && parsedMinPassing <= 20) {
        setMinPassingGrade(String(Math.round(parsedMinPassing * 5)));
      } else if (nextScale === 20 && parsedMinPassing > 20) {
        setMinPassingGrade(String(Number((parsedMinPassing / 5).toFixed(2))));
      }
    } else {
      setMinPassingGrade(nextScale === 100 ? '50' : '10');
    }
  };

  const handleTogglePaymentMethod = (methodId: string) => {
    setSavedMessage(null);
    setErrorMessage(null);
    setAcceptedPaymentMethods((prev) => {
      if (prev.includes(methodId)) {
        if (prev.length === 1) {
          setErrorMessage('Debes mantener al menos un método de pago activo.');
          return prev;
        }
        return prev.filter((item) => item !== methodId);
      }
      return [...prev, methodId];
    });
  };

  const handleResetDefaults = () => {
    setInstitutionName(DEFAULT_INSTITUTION_SETTINGS.institutionName);
    setInstitutionTagline(DEFAULT_INSTITUTION_SETTINGS.institutionTagline);
    setLogoUrl('');
    setLogoLoadError(false);
    setCertificatePrefix(DEFAULT_INSTITUTION_SETTINGS.certificatePrefix);
    setDirectorName(DEFAULT_INSTITUTION_SETTINGS.directorName);
    setDirectorTitle(DEFAULT_INSTITUTION_SETTINGS.directorTitle);
    setInstitutionCode('');
    setCityLabel(DEFAULT_INSTITUTION_SETTINGS.cityLabel);
    setThemePreset(DEFAULT_INSTITUTION_SETTINGS.themePreset);
    setBackgroundStyle(DEFAULT_INSTITUTION_SETTINGS.backgroundStyle);
    setBgColor(DEFAULT_INSTITUTION_SETTINGS.bgColor);
    setSurfaceColor(DEFAULT_INSTITUTION_SETTINGS.surfaceColor);
    setInkColor(DEFAULT_INSTITUTION_SETTINGS.inkColor);
    setAccentColor(DEFAULT_INSTITUTION_SETTINGS.accentColor);
    setGradingScale(DEFAULT_INSTITUTION_SETTINGS.gradingScale);
    setMinPassingGrade(String(DEFAULT_INSTITUTION_SETTINGS.minPassingGrade));
    setAcceptedPaymentMethods(DEFAULT_INSTITUTION_SETTINGS.acceptedPaymentMethods);
    setPaymentInstructions(DEFAULT_INSTITUTION_SETTINGS.paymentInstructions);
    setFieldErrors({});
    setErrorMessage(null);
    setSavedMessage(null);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setSavedMessage(null);
    setErrorMessage(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await updateInstitutionSettingsAction({
        institutionName,
        institutionTagline,
        logoUrl: logoUrl.trim() || null,
        certificatePrefix,
        directorName,
        directorTitle,
        institutionCode: institutionCode.trim() || null,
        cityLabel,
        themePreset,
        backgroundStyle,
        bgColor,
        surfaceColor,
        inkColor,
        accentColor,
        gradingScale,
        minPassingGrade: Number.isFinite(parsedMinPassing) ? parsedMinPassing : 0,
        acceptedPaymentMethods: acceptedPaymentMethods as (
          | 'pago_movil'
          | 'transferencia_bs'
          | 'zelle'
          | 'binance'
          | 'efectivo'
        )[],
        paymentInstructions,
      });

      if (!result.success) {
        setErrorMessage(result.error.message);
        if (result.error.fieldErrors) {
          setFieldErrors(result.error.fieldErrors);
        }
        return;
      }

      setInstitutionName(result.data.institutionName);
      setInstitutionTagline(result.data.institutionTagline);
      setLogoUrl(result.data.logoUrl ?? '');
      setCertificatePrefix(result.data.certificatePrefix);
      setDirectorName(result.data.directorName);
      setDirectorTitle(result.data.directorTitle);
      setInstitutionCode(result.data.institutionCode ?? '');
      setCityLabel(result.data.cityLabel);
      setThemePreset(result.data.themePreset);
      setBackgroundStyle(result.data.backgroundStyle);
      setBgColor(result.data.bgColor);
      setSurfaceColor(result.data.surfaceColor);
      setInkColor(result.data.inkColor);
      setAccentColor(result.data.accentColor);
      setGradingScale(result.data.gradingScale);
      setMinPassingGrade(String(result.data.minPassingGrade));
      setAcceptedPaymentMethods(result.data.acceptedPaymentMethods);
      setPaymentInstructions(result.data.paymentInstructions);
      setSavedMessage(result.message ?? 'Configuración institucional guardada.');
      router.refresh();
    });
  };

  const normalizedPrefix = certificatePrefix.trim().toUpperCase() || 'NEX';
  const showLogoImage = Boolean(logoUrl.trim()) && !logoLoadError;
  const activePresetLabel =
    themePreset !== 'custom' ? THEME_PRESETS[themePreset].label : 'Personalizado';

  return (
    <form onSubmit={handleSubmit} className="@container space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--nexus-ink)]/10 pb-3.5">
        <div className="space-y-0.5 max-w-2xl">
          <h1 className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[var(--nexus-ink)]">
            Identidad y Apariencia
          </h1>
          <p className="text-xs text-[var(--nexus-ink)]/70 leading-relaxed">
            Configura el nombre de tu institución, autoridades firmantes, paleta visual, escala de
            evaluación y métodos de pago.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={isPending}
            className="min-h-10 sm:min-h-9 px-3.5 py-1.5 rounded-xl btn-glass text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Restablecer</span>
          </button>

          <button
            type="submit"
            disabled={isPending}
            className="min-h-10 sm:min-h-9 px-4 py-1.5 rounded-xl btn-obsidian text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{isPending ? 'Guardando...' : 'Guardar configuración'}</span>
          </button>
        </div>
      </header>

      {(savedMessage || errorMessage) && (
        <div
          role={errorMessage ? 'alert' : 'status'}
          className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2.5 ${
            errorMessage
              ? 'border-rose-500/35 bg-rose-500/10 text-[var(--nexus-ink)]'
              : 'border-emerald-500/35 bg-emerald-500/10 text-[var(--nexus-ink)]'
          }`}
        >
          {errorMessage ? (
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-500" strokeWidth={1.75} />
          ) : (
            <Check className="w-4 h-4 mt-0.5 shrink-0 text-emerald-500" strokeWidth={1.75} />
          )}
          <span>{errorMessage ?? savedMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 @4xl:grid-cols-[minmax(0,1.45fr)_minmax(280px,1fr)] gap-4 items-start">
        <div className="space-y-4">
          {/* 1. Identidad institucional */}
          <section className="rounded-2xl bg-[var(--nexus-surface)]/85 border border-[var(--nexus-ink)]/10 p-3.5 sm:p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold text-[var(--nexus-ink)]">
                Datos de la institución y autoridades
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <label
                  htmlFor="institutionName"
                  className="block text-xs font-medium text-[var(--nexus-ink)]"
                >
                  Nombre de la institución
                </label>
                <input
                  id="institutionName"
                  type="text"
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  placeholder="Academia Nexus"
                  maxLength={100}
                  className="w-full min-h-10 px-3 py-2 rounded-xl bg-[var(--nexus-bg)]/70 border border-[var(--nexus-ink)]/15 text-xs text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--nexus-accent)]"
                />
                {fieldErrors.institutionName?.[0] && (
                  <p className="text-xs text-rose-500">{fieldErrors.institutionName[0]}</p>
                )}
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label
                  htmlFor="institutionTagline"
                  className="block text-xs font-medium text-[var(--nexus-ink)]"
                >
                  Lema o descripción corta
                </label>
                <input
                  id="institutionTagline"
                  type="text"
                  value={institutionTagline}
                  onChange={(e) => setInstitutionTagline(e.target.value)}
                  placeholder="Formación y Control Académico"
                  maxLength={160}
                  className="w-full min-h-10 px-3 py-2 rounded-xl bg-[var(--nexus-bg)]/70 border border-[var(--nexus-ink)]/15 text-xs text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--nexus-accent)]"
                />
                {fieldErrors.institutionTagline?.[0] && (
                  <p className="text-xs text-rose-500">{fieldErrors.institutionTagline[0]}</p>
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="logoUrl"
                  className="block text-xs font-medium text-[var(--nexus-ink)]"
                >
                  Enlace del logotipo
                </label>
                <input
                  id="logoUrl"
                  type="text"
                  value={logoUrl}
                  onChange={(e) => {
                    setLogoUrl(e.target.value);
                    setLogoLoadError(false);
                  }}
                  placeholder="https://mi-academia.edu.ve/logo.png"
                  className="w-full min-h-10 px-3 py-2 rounded-xl bg-[var(--nexus-bg)]/70 border border-[var(--nexus-ink)]/15 text-xs text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--nexus-accent)]"
                />
                <p className="text-[11px] text-[var(--nexus-ink)]/60">
                  Opcional. Si lo dejas vacío se mostrará el monograma institucional.
                </p>
                {fieldErrors.logoUrl?.[0] && (
                  <p className="text-xs text-rose-500">{fieldErrors.logoUrl[0]}</p>
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="certificatePrefix"
                  className="block text-xs font-medium text-[var(--nexus-ink)]"
                >
                  Prefijo de certificados
                </label>
                <input
                  id="certificatePrefix"
                  type="text"
                  value={certificatePrefix}
                  onChange={(e) => setCertificatePrefix(e.target.value.toUpperCase())}
                  placeholder="NEX"
                  maxLength={10}
                  className="w-full min-h-10 px-3 py-2 rounded-xl bg-[var(--nexus-bg)]/70 border border-[var(--nexus-ink)]/15 text-xs font-mono uppercase text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--nexus-accent)]"
                />
                <p className="text-[11px] text-[var(--nexus-ink)]/60">
                  Ejemplo: {normalizedPrefix}-2026-0041
                </p>
                {fieldErrors.certificatePrefix?.[0] && (
                  <p className="text-xs text-rose-500">{fieldErrors.certificatePrefix[0]}</p>
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="directorName"
                  className="block text-xs font-medium text-[var(--nexus-ink)]"
                >
                  Autoridad firmante
                </label>
                <input
                  id="directorName"
                  type="text"
                  value={directorName}
                  onChange={(e) => setDirectorName(e.target.value)}
                  placeholder="Dirección Académica"
                  maxLength={100}
                  className="w-full min-h-10 px-3 py-2 rounded-xl bg-[var(--nexus-bg)]/70 border border-[var(--nexus-ink)]/15 text-xs text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--nexus-accent)]"
                />
                {fieldErrors.directorName?.[0] && (
                  <p className="text-xs text-rose-500">{fieldErrors.directorName[0]}</p>
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="directorTitle"
                  className="block text-xs font-medium text-[var(--nexus-ink)]"
                >
                  Cargo de la autoridad
                </label>
                <input
                  id="directorTitle"
                  type="text"
                  value={directorTitle}
                  onChange={(e) => setDirectorTitle(e.target.value)}
                  placeholder="Director(a) del Plantel"
                  maxLength={100}
                  className="w-full min-h-10 px-3 py-2 rounded-xl bg-[var(--nexus-bg)]/70 border border-[var(--nexus-ink)]/15 text-xs text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--nexus-accent)]"
                />
                {fieldErrors.directorTitle?.[0] && (
                  <p className="text-xs text-rose-500">{fieldErrors.directorTitle[0]}</p>
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="institutionCode"
                  className="block text-xs font-medium text-[var(--nexus-ink)]"
                >
                  Código DEA / MPPE (opcional)
                </label>
                <input
                  id="institutionCode"
                  type="text"
                  value={institutionCode}
                  onChange={(e) => setInstitutionCode(e.target.value)}
                  placeholder="Ej. PD01231014"
                  maxLength={60}
                  className="w-full min-h-10 px-3 py-2 rounded-xl bg-[var(--nexus-bg)]/70 border border-[var(--nexus-ink)]/15 text-xs font-mono text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--nexus-accent)]"
                />
                {fieldErrors.institutionCode?.[0] && (
                  <p className="text-xs text-rose-500">{fieldErrors.institutionCode[0]}</p>
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cityLabel"
                  className="block text-xs font-medium text-[var(--nexus-ink)]"
                >
                  Ciudad de emisión
                </label>
                <input
                  id="cityLabel"
                  type="text"
                  value={cityLabel}
                  onChange={(e) => setCityLabel(e.target.value)}
                  placeholder="Caracas, Venezuela"
                  maxLength={80}
                  className="w-full min-h-10 px-3 py-2 rounded-xl bg-[var(--nexus-bg)]/70 border border-[var(--nexus-ink)]/15 text-xs text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--nexus-accent)]"
                />
                {fieldErrors.cityLabel?.[0] && (
                  <p className="text-xs text-rose-500">{fieldErrors.cityLabel[0]}</p>
                )}
              </div>
            </div>
          </section>

          {/* 2. Galería de Temas (8 Paletas Modernas) */}
          <section className="rounded-2xl bg-[var(--nexus-surface)]/85 border border-[var(--nexus-ink)]/10 p-3.5 sm:p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
                <div>
                  <h2 className="text-sm font-semibold text-[var(--nexus-ink)]">
                    Galería de Temas (8 Paletas Modernas)
                  </h2>
                  <p className="text-[11px] text-[var(--nexus-ink)]/65">
                    Elige una paleta equilibrada en modo claro u oscuro para toda la plataforma.
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--nexus-ink)]/[0.06] text-[var(--nexus-ink)]">
                {activePresetLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.values(THEME_PRESETS).map((preset) => {
                const isSelected = themePreset === preset.id;
                const isDark = getRelativeLuminance(preset.bgColor) < 0.3;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`min-h-10 p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between gap-2 ${
                      isSelected
                        ? 'border-[var(--nexus-accent)] bg-[var(--nexus-accent)]/10 shadow-xs'
                        : 'border-[var(--nexus-ink)]/10 bg-[var(--nexus-bg)]/45 hover:border-[var(--nexus-ink)]/25'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-semibold text-[var(--nexus-ink)]">
                            {preset.label}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[var(--nexus-ink)]/[0.07] text-[var(--nexus-ink)]/75">
                            {isDark ? (
                              <Moon className="w-2.5 h-2.5" strokeWidth={1.75} />
                            ) : (
                              <Sun className="w-2.5 h-2.5" strokeWidth={1.75} />
                            )}
                            <span>{isDark ? 'Oscuro' : 'Claro'}</span>
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--nexus-ink)]/65 leading-snug">
                          {preset.description}
                        </p>
                      </div>

                      {isSelected && (
                        <span className="w-4 h-4 rounded-full bg-[var(--nexus-accent)] text-white flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5" strokeWidth={2.4} />
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 pt-0.5" aria-hidden="true">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shadow-2xs"
                        style={{ backgroundColor: preset.bgColor }}
                        title="Fondo"
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shadow-2xs"
                        style={{ backgroundColor: preset.surfaceColor }}
                        title="Superficie"
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shadow-2xs"
                        style={{ backgroundColor: preset.inkColor }}
                        title="Tinta"
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shadow-2xs"
                        style={{ backgroundColor: preset.accentColor }}
                        title="Acento"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Estilo de Fondo */}
          <section className="rounded-2xl bg-[var(--nexus-surface)]/85 border border-[var(--nexus-ink)]/10 p-3.5 sm:p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
              <div>
                <h2 className="text-sm font-semibold text-[var(--nexus-ink)]">
                  Estilo de Fondo
                </h2>
                <p className="text-[11px] text-[var(--nexus-ink)]/65">
                  Personaliza la textura ambiental de fondo usando los colores de la paleta elegida.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {BACKGROUND_STYLES.map((item) => {
                const isSelected = backgroundStyle === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectBackgroundStyle(item.id)}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer flex flex-col gap-2 ${
                      isSelected
                        ? 'border-[var(--nexus-accent)] bg-[var(--nexus-accent)]/10 shadow-xs'
                        : 'border-[var(--nexus-ink)]/10 bg-[var(--nexus-bg)]/45 hover:border-[var(--nexus-ink)]/25'
                    }`}
                  >
                    <div
                      style={previewThemeVars}
                      className={`h-12 w-full rounded-lg border border-black/10 p-2 flex flex-col justify-between overflow-hidden bg-style-${item.id}`}
                      aria-hidden="true"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="h-1.5 w-7 rounded-full"
                          style={{ backgroundColor: safeAccent }}
                        />
                        {isSelected && (
                          <span
                            className="w-3.5 h-3.5 rounded-full flex items-center justify-center"
                            style={{ backgroundColor: safeAccent, color: accentButtonText }}
                          >
                            <Check className="w-2.5 h-2.5" strokeWidth={2.5} />
                          </span>
                        )}
                      </div>
                      <div
                        className="rounded p-1 border border-black/10 space-y-0.5"
                        style={{ backgroundColor: safeSurface }}
                      >
                        <div
                          className="h-1 w-3/4 rounded-full opacity-80"
                          style={{ backgroundColor: safeInk }}
                        />
                      </div>
                    </div>

                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-semibold text-[var(--nexus-ink)]">{item.label}</p>
                      <p className="text-[11px] text-[var(--nexus-ink)]/65 leading-snug">
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Escala de calificación */}
          <section className="rounded-2xl bg-[var(--nexus-surface)]/85 border border-[var(--nexus-ink)]/10 p-3.5 sm:p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold text-[var(--nexus-ink)]">
                Escala de calificación
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[var(--nexus-ink)]">
                  Rango oficial de notas
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {([20, 100] as const).map((scale) => {
                    const active = gradingScale === scale;
                    return (
                      <button
                        key={scale}
                        type="button"
                        onClick={() => handleScaleChange(scale)}
                        className={`min-h-10 px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${
                          active
                            ? 'nav-active-obsidian border-transparent'
                            : 'bg-[var(--nexus-bg)]/60 border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]/80 hover:border-[var(--nexus-ink)]/30'
                        }`}
                      >
                        0 a {scale} pts
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="minPassingGrade"
                  className="block text-xs font-medium text-[var(--nexus-ink)]"
                >
                  Nota mínima aprobatoria
                </label>
                <input
                  id="minPassingGrade"
                  type="number"
                  step="0.5"
                  min="1"
                  max={gradingScale}
                  value={minPassingGrade}
                  onChange={(e) => setMinPassingGrade(e.target.value)}
                  className="w-full min-h-10 px-3 py-2 rounded-xl bg-[var(--nexus-bg)]/70 border border-[var(--nexus-ink)]/15 text-xs font-mono text-[var(--nexus-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--nexus-accent)]"
                />
                <p className="text-[11px] text-[var(--nexus-ink)]/60">
                  Mínimo actual para aprobar: {formatGradeExample(Number.isFinite(parsedMinPassing) ? parsedMinPassing : 0, gradingScale)}.
                </p>
                {fieldErrors.minPassingGrade?.[0] && (
                  <p className="text-xs text-rose-500">{fieldErrors.minPassingGrade[0]}</p>
                )}
              </div>
            </div>
          </section>

          {/* 5. Medios de pago Venezuela */}
          <section className="rounded-2xl bg-[var(--nexus-surface)]/85 border border-[var(--nexus-ink)]/10 p-3.5 sm:p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold text-[var(--nexus-ink)]">
                Medios de pago aceptados
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {VENEZUELAN_PAYMENT_METHODS.map((method) => {
                const enabled = acceptedPaymentMethods.includes(method.id);
                return (
                  <button
                    key={method.id}
                    type="button"
                    aria-pressed={enabled}
                    onClick={() => handleTogglePaymentMethod(method.id)}
                    className={`min-h-10 p-2.5 rounded-xl border text-left transition cursor-pointer flex items-start justify-between gap-2.5 ${
                      enabled
                        ? 'border-[var(--nexus-ink)] bg-[var(--nexus-ink)]/[0.06]'
                        : 'border-[var(--nexus-ink)]/10 bg-[var(--nexus-bg)]/45 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-semibold text-[var(--nexus-ink)]">
                        {method.label}
                      </p>
                      <p className="text-[11px] text-[var(--nexus-ink)]/65 leading-snug">
                        {method.hint}
                      </p>
                    </div>
                    <span
                      className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                        enabled
                          ? 'bg-[var(--nexus-ink)] border-[var(--nexus-ink)] text-[var(--nexus-surface)]'
                          : 'border-[var(--nexus-ink)]/25 bg-[var(--nexus-surface)]'
                      }`}
                    >
                      {enabled && <Check className="w-3 h-3" strokeWidth={2.2} />}
                    </span>
                  </button>
                );
              })}
            </div>
            {fieldErrors.acceptedPaymentMethods?.[0] && (
              <p className="text-xs text-rose-500">{fieldErrors.acceptedPaymentMethods[0]}</p>
            )}

            <div className="space-y-1">
              <label
                htmlFor="paymentInstructions"
                className="block text-xs font-medium text-[var(--nexus-ink)]"
              >
                Instrucciones al reportar un pago
              </label>
              <textarea
                id="paymentInstructions"
                rows={2}
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
                maxLength={500}
                placeholder="Envía el comprobante con tu número de referencia y Cédula de Identidad."
                className="w-full px-3 py-2 rounded-xl bg-[var(--nexus-bg)]/70 border border-[var(--nexus-ink)]/15 text-xs text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--nexus-accent)]"
              />
              {fieldErrors.paymentInstructions?.[0] && (
                <p className="text-xs text-rose-500">{fieldErrors.paymentInstructions[0]}</p>
              )}
            </div>
          </section>
        </div>

        {/* Vista previa en vivo */}
        <aside className="@4xl:sticky @4xl:top-4 space-y-3">
          <div className="rounded-2xl bg-[var(--nexus-surface)]/85 border border-[var(--nexus-ink)]/10 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
                <h2 className="text-xs font-semibold text-[var(--nexus-ink)]">
                  Vista previa en vivo
                </h2>
              </div>
              <span className="text-[11px] font-medium text-[var(--nexus-ink)]/65">
                {activeBackgroundLabel}
              </span>
            </div>

            <div
              className={`rounded-xl p-3 space-y-3 border border-[var(--nexus-ink)]/15 transition-colors bg-style-${backgroundStyle}`}
              style={{ ...previewThemeVars, color: safeInk }}
            >
              {/* Encabezado simulado */}
              <div
                className="rounded-lg p-2.5 flex items-center gap-2.5 border border-black/10"
                style={{ backgroundColor: safeSurface }}
              >
                {showLogoImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl.trim()}
                    alt={institutionName || 'Logotipo institucional'}
                    onError={() => setLogoLoadError(true)}
                    className="w-9 h-9 rounded-lg object-cover border border-black/10 shrink-0"
                  />
                ) : (
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0"
                    style={{ backgroundColor: safeInk, color: primaryButtonText }}
                  >
                    {getMonogram(institutionName)}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">
                    {institutionName.trim() || 'Academia Nexus'}
                  </p>
                  <p className="text-[11px] opacity-75 truncate">
                    {institutionTagline.trim() || 'Formación y Control Académico'}
                  </p>
                </div>
              </div>

              {/* Tarjeta académica simulada */}
              <div
                className="rounded-lg p-3 space-y-2.5 border border-black/10"
                style={{ backgroundColor: safeSurface }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium opacity-75">Boletín de Notas</span>
                  <span
                    className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: safeAccent, color: accentButtonText }}
                  >
                    Aprobado
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-semibold font-mono">
                    {formatGradeExample(gradingScale === 100 ? 88 : 17.5, gradingScale)}
                  </span>
                  <span className="text-[11px] opacity-70">
                    Mínimo:{' '}
                    {formatGradeExample(
                      Number.isFinite(parsedMinPassing) ? parsedMinPassing : 10,
                      gradingScale
                    )}
                  </span>
                </div>

                <div className="pt-2 border-t border-black/10 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 opacity-80">
                      <Award className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>{normalizedPrefix}-2026-0041</span>
                    </span>
                    <span
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium"
                      style={{ backgroundColor: safeInk, color: primaryButtonText }}
                    >
                      Inscribirse
                    </span>
                  </div>
                  <p className="text-[10px] opacity-70 truncate">
                    {(directorName.trim() || 'Dirección Académica')} · {(cityLabel.trim() || 'Caracas, Venezuela')}
                    {institutionCode.trim() ? ` · ${institutionCode.trim()}` : ''}
                  </p>
                </div>
              </div>

              {/* Métodos de pago activos */}
              <div className="flex flex-wrap gap-1.5">
                {VENEZUELAN_PAYMENT_METHODS.filter((m) =>
                  acceptedPaymentMethods.includes(m.id)
                ).map((method) => (
                  <span
                    key={method.id}
                    className="text-[10.5px] px-2 py-0.5 rounded-full border border-black/10"
                    style={{ backgroundColor: safeSurface }}
                  >
                    {method.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </form>
  );
}
