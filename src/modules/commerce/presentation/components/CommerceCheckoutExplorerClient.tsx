'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CreditCard,
  Landmark,
  Ticket,
  ShieldCheck,
  AlertTriangle,
  Users,
  Calendar,
  CheckCircle2,
  Lock,
  Sparkles,
  FileCheck2,
  Receipt,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  BadgeCheck,
  Clock,
} from 'lucide-react';
import type { AppRole } from '@/modules/iam';
import { EmptyStateSvg } from '@/shared/components/visuals';
import type {
  BcvExchangeRateEntity,
  CohortEligibilityResult,
  CohortOfferingEntity,
  CouponEntity,
  OrderStatus,
  PaymentMethod,
  TuitionInvoiceEntity,
} from '../../domain/entities';
import {
  calculateCohortOccupancyPct,
  calculateOrderPricing,
} from '../../domain/rules';
import type {
  CatalogSelectOptions,
  PendingTreasuryOrderSummary,
  StudentOrderSummary,
} from '../../infrastructure/queries';
import {
  approvePendingOrderAction,
  createCohortAction,
  createCouponAction,
  submitOrderAndEnrollAction,
  validateCouponCodeAction,
  verifyCohortEligibilityAction,
} from '../actions';
import {
  BcvHeaderStrip,
  TuitionBcvWorkspace,
  type BillingOptionsPayload,
} from './TuitionBcvSection';

type CommerceModeTab = 'mensualidades' | 'secciones';

interface CommerceCheckoutExplorerClientProps {
  cohorts: CohortOfferingEntity[];
  coupons: CouponEntity[];
  currentUserRole: AppRole | null;
  studentOrders: StudentOrderSummary[];
  pendingOrders: PendingTreasuryOrderSummary[];
  selectOptions: CatalogSelectOptions;
  latestBcvRate?: BcvExchangeRateEntity | null;
  tuitionInvoices?: TuitionInvoiceEntity[];
  billingOptions?: BillingOptionsPayload;
}

const ORDER_STATUS_STYLES: Record<
  OrderStatus,
  { label: string; className: string }
> = {
  paid: {
    label: 'Pagada',
    className: 'bg-emerald-500/15 text-[var(--nexus-ink)] border-emerald-500/35',
  },
  pending: {
    label: 'Pendiente',
    className: 'bg-amber-500/15 text-[var(--nexus-ink)] border-amber-500/35',
  },
  under_review: {
    label: 'En revisión',
    className: 'bg-amber-500/15 text-[var(--nexus-ink)] border-amber-500/35',
  },
  failed: {
    label: 'Fallida',
    className: 'bg-red-500/15 text-[var(--nexus-ink)] border-red-500/35',
  },
  refunded: {
    label: 'Reembolsada',
    className: 'bg-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]/80 border-[var(--nexus-ink)]/20',
  },
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  stripe: 'Tarjeta en línea',
  mercadopago: 'Pago en línea',
  bank_transfer: 'Transferencia / Pago Móvil',
  scholarship: 'Beca',
  pago_movil: 'Pago Móvil (Bs.)',
  transferencia_bs: 'Transferencia Bancaria (Bs.)',
  zelle: 'Zelle (USD)',
  binance: 'Binance Pay (USDT)',
  efectivo: 'Efectivo en Taquilla',
  free: 'Exonerado / Beca Total',
};

const ELIGIBILITY_BLOCKED_COPY: Record<
  Exclude<CohortEligibilityResult['reason'], 'OK'>,
  { title: string; detail: string }
> = {
  COHORT_NOT_FOUND: {
    title: 'Sección no disponible',
    detail: 'No se encontró la sección seleccionada.',
  },
  COHORT_CLOSED: {
    title: 'Inscripciones cerradas',
    detail: 'Esta sección ya cerró su período de inscripción.',
  },
  COHORT_FULL: {
    title: 'Sin cupos disponibles',
    detail: 'Esta sección alcanzó el límite de estudiantes.',
  },
  PREREQUISITES_MISSING: {
    title: 'Requisitos previos pendientes',
    detail: 'Para inscribirte en esta sección necesitas aprobar primero:',
  },
};

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Administrador',
  coordinator: 'Coordinación',
  instructor: 'Docente',
  student: 'Estudiante',
};

const EMPTY_BILLING_OPTIONS: BillingOptionsPayload = {
  terms: [],
  sections: [],
  students: [],
  linkedStudents: [],
};

export function CommerceCheckoutExplorerClient({
  cohorts,
  coupons,
  currentUserRole,
  studentOrders,
  pendingOrders,
  selectOptions,
  latestBcvRate = null,
  tuitionInvoices = [],
  billingOptions = EMPTY_BILLING_OPTIONS,
}: CommerceCheckoutExplorerClientProps) {
  const router = useRouter();
  const activeCoupons = coupons.filter((c) => c.isActive);
  const isStaff =
    currentUserRole === 'coordinator' || currentUserRole === 'super_admin';

  const [activeModeTab, setActiveModeTab] =
    useState<CommerceModeTab>('mensualidades');

  const [selectedCohortId, setSelectedCohortId] = useState<string | null>(
    () => cohorts[0]?.id ?? null
  );
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponEntity | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('stripe');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [eligibilityState, setEligibilityState] = useState<{
    cohortId: string;
    refreshKey: number;
    result: CohortEligibilityResult | null;
    error: string | null;
  } | null>(null);
  const [eligibilityRefreshKey, setEligibilityRefreshKey] = useState(0);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [isStaffPending, setIsStaffPending] = useState(false);
  const [orderResult, setOrderResult] = useState<{
    orderId: string;
    enrollmentId: string | null;
    status: string;
    totalAmount: number;
  } | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);

  // Staff management collapsible state
  const [staffOpen, setStaffOpen] = useState(false);
  const [staffFeedback, setStaffFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Create Cohort form state
  const [cohortCourseId, setCohortCourseId] = useState(
    selectOptions.courses[0]?.id ?? ''
  );
  const [cohortTermId, setCohortTermId] = useState(
    selectOptions.terms[0]?.id ?? ''
  );
  const [cohortInstructorId, setCohortInstructorId] = useState('');
  const [cohortCode, setCohortCode] = useState('');
  const [cohortName, setCohortName] = useState('');
  const [cohortSchedule, setCohortSchedule] = useState('');
  const [cohortCapacity, setCohortCapacity] = useState('30');

  // Create Coupon form state
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percentage' | 'fixed'>(
    'percentage'
  );
  const [newCouponValue, setNewCouponValue] = useState('20');
  const [newCouponMaxUses, setNewCouponMaxUses] = useState('100');
  const [newCouponValidUntil, setNewCouponValidUntil] = useState('');

  const effectiveSelectedCohortId = useMemo(() => {
    if (selectedCohortId && cohorts.some((c) => c.id === selectedCohortId)) {
      return selectedCohortId;
    }
    return cohorts[0]?.id ?? null;
  }, [cohorts, selectedCohortId]);

  const selectedCohort = useMemo(
    () => cohorts.find((c) => c.id === effectiveSelectedCohortId),
    [cohorts, effectiveSelectedCohortId]
  );

  const pricing = calculateOrderPricing(
    selectedCohort?.coursePrice ?? 0,
    appliedCoupon?.discountPct ?? 0
  );

  const activeEligibilityEntry =
    effectiveSelectedCohortId &&
    eligibilityState?.cohortId === effectiveSelectedCohortId &&
    eligibilityState.refreshKey === eligibilityRefreshKey
      ? eligibilityState
      : null;

  const isCheckingEligibility =
    Boolean(effectiveSelectedCohortId) && activeEligibilityEntry === null;
  const rpcEligibility = activeEligibilityEntry?.result ?? null;
  const eligibilityError = activeEligibilityEntry?.error ?? null;

  useEffect(() => {
    if (!effectiveSelectedCohortId) return;

    let cancelled = false;
    const targetCohortId = effectiveSelectedCohortId;
    const targetRefreshKey = eligibilityRefreshKey;

    verifyCohortEligibilityAction({ cohortId: targetCohortId })
      .then((res) => {
        if (cancelled) return;
        if (res.success) {
          setEligibilityState({
            cohortId: targetCohortId,
            refreshKey: targetRefreshKey,
            result: res.data,
            error: null,
          });
        } else {
          setEligibilityState({
            cohortId: targetCohortId,
            refreshKey: targetRefreshKey,
            result: null,
            error: res.error.message,
          });
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setEligibilityState({
          cohortId: targetCohortId,
          refreshKey: targetRefreshKey,
          result: null,
          error:
            err instanceof Error
              ? err.message
              : 'No se pudo verificar la elegibilidad para esta sección.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveSelectedCohortId, eligibilityRefreshKey]);

  const handleSelectCohort = (cohort: CohortOfferingEntity) => {
    setOrderResult(null);
    setOrderError(null);
    setSelectedCohortId(cohort.id);
    if (cohort.id === effectiveSelectedCohortId) {
      setEligibilityRefreshKey((prev) => prev + 1);
    }
  };

  const handleApplyCoupon = async (codeToApply?: string) => {
    const code = (codeToApply ?? couponInput).trim().toUpperCase();
    setCouponFeedback(null);

    if (!code) {
      setAppliedCoupon(null);
      setCouponFeedback({
        type: 'err',
        text: 'Ingresa un código de cupón o beca válido.',
      });
      return;
    }

    setIsApplyingCoupon(true);
    try {
      const res = await validateCouponCodeAction({ code });
      if (!res.success) {
        setAppliedCoupon(null);
        setCouponFeedback({ type: 'err', text: res.error.message });
        return;
      }
      setAppliedCoupon(res.data.coupon);
      setCouponInput(res.data.coupon.code);
      setCouponFeedback({
        type: 'ok',
        text: `Código ${res.data.coupon.code} aplicado: ${res.data.coupon.discountPct}% de descuento.`,
      });
    } catch (err) {
      setAppliedCoupon(null);
      setCouponFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo validar el código de descuento.',
      });
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const handleSubmitOrder = async () => {
    if (!selectedCohort) return;
    setOrderError(null);
    setOrderResult(null);
    setIsSubmittingOrder(true);
    try {
      const res = await submitOrderAndEnrollAction({
        cohortId: selectedCohort.id,
        paymentMethod: selectedMethod,
        couponCode: appliedCoupon?.code,
        receiptUrl:
          selectedMethod === 'bank_transfer' && receiptUrl.trim().length > 0
            ? receiptUrl.trim()
            : undefined,
      });

      if (!res.success) {
        setOrderError(res.error.message);
        return;
      }

      setOrderResult(res.data);
      setReceiptUrl('');
      setEligibilityRefreshKey((prev) => prev + 1);
      router.refresh();
    } catch (err) {
      setOrderError(
        err instanceof Error ? err.message : 'No se pudo procesar la inscripción.'
      );
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleApproveOrder = async (orderId: string) => {
    setStaffFeedback(null);
    setIsStaffPending(true);
    try {
      const res = await approvePendingOrderAction({ orderId });
      if (!res.success) {
        setStaffFeedback({ type: 'err', text: res.error.message });
        return;
      }
      setStaffFeedback({
        type: 'ok',
        text: 'Pago aprobado e inscripción activada.',
      });
      router.refresh();
    } catch (err) {
      setStaffFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo aprobar el pago.',
      });
    } finally {
      setIsStaffPending(false);
    }
  };

  const handleCreateCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffFeedback(null);
    setIsStaffPending(true);
    try {
      const res = await createCohortAction({
        courseId: cohortCourseId,
        termId: cohortTermId,
        instructorId: cohortInstructorId || undefined,
        code: cohortCode,
        name: cohortName,
        scheduleLabel: cohortSchedule,
        maxCapacity: Number(cohortCapacity),
      });

      if (!res.success) {
        setStaffFeedback({ type: 'err', text: res.error.message });
        return;
      }

      setStaffFeedback({
        type: 'ok',
        text: res.message ?? `Sección ${cohortCode.toUpperCase()} creada.`,
      });
      setSelectedCohortId(res.data.id);
      setCohortCode('');
      setCohortName('');
      setCohortSchedule('');
      router.refresh();
    } catch (err) {
      setStaffFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo crear la sección.',
      });
    } finally {
      setIsStaffPending(false);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffFeedback(null);
    setIsStaffPending(true);
    try {
      const res = await createCouponAction({
        code: newCouponCode,
        discountType: newCouponType,
        discountValue: Number(newCouponValue),
        maxUses: Number(newCouponMaxUses),
        validUntil: newCouponValidUntil || undefined,
      });

      if (!res.success) {
        setStaffFeedback({ type: 'err', text: res.error.message });
        return;
      }

      setStaffFeedback({
        type: 'ok',
        text:
          res.message ??
          `Código ${newCouponCode.toUpperCase()} creado.`,
      });
      setNewCouponCode('');
      setNewCouponValidUntil('');
      router.refresh();
    } catch (err) {
      setStaffFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo crear el código.',
      });
    } finally {
      setIsStaffPending(false);
    }
  };

  const pendingTuitionBadgeCount = useMemo(
    () =>
      tuitionInvoices.filter((inv) =>
        isStaff
          ? inv.status === 'under_review'
          : inv.status === 'pending' || inv.status === 'failed'
      ).length,
    [isStaff, tuitionInvoices]
  );

  return (
    <div className="pt-2 sm:pt-3 space-y-6 animate-reveal">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-[var(--nexus-ink)] tracking-tight">
            {activeModeTab === 'mensualidades'
              ? 'Mensualidades, solvencia y taquilla BCV'
              : 'Inscripción a secciones disponibles'}
          </h1>
          <p className="text-xs text-[var(--nexus-ink)]/70 mt-1 max-w-prose">
            {activeModeTab === 'mensualidades'
              ? 'Consulta la tasa oficial del día, revisa tu solvencia o reporta tu pago en bolívares y divisas sin intermediarios.'
              : 'Elige una sección para confirmar tus requisitos previos, cupos disponibles y completar tu inscripción.'}
          </p>
        </div>

        {/* Selector de modo */}
        <div
          role="tablist"
          aria-label="Secciones de tesorería y pagos"
          className="inline-flex rounded-xl border border-[var(--nexus-ink)]/12 bg-[var(--nexus-surface)]/80 p-1 self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeModeTab === 'mensualidades'}
            onClick={() => setActiveModeTab('mensualidades')}
            className={`inline-flex min-h-11 sm:min-h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition cursor-pointer ${
              activeModeTab === 'mensualidades'
                ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-xs'
                : 'text-[var(--nexus-ink)]/75 hover:text-[var(--nexus-ink)]'
            }`}
          >
            <Landmark className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span>Mensualidades y Caja BCV</span>
            {pendingTuitionBadgeCount > 0 ? (
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                  activeModeTab === 'mensualidades'
                    ? 'bg-[var(--nexus-surface)]/20 text-[var(--nexus-surface)]'
                    : 'bg-amber-500/20 text-[var(--nexus-ink)]'
                }`}
              >
                {pendingTuitionBadgeCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeModeTab === 'secciones'}
            onClick={() => setActiveModeTab('secciones')}
            className={`inline-flex min-h-11 sm:min-h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition cursor-pointer ${
              activeModeTab === 'secciones'
                ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-xs'
                : 'text-[var(--nexus-ink)]/75 hover:text-[var(--nexus-ink)]'
            }`}
          >
            <CreditCard className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span>Secciones y Cupos</span>
          </button>
        </div>
      </div>

      {/* Taquilla BCV del Día (siempre visible arriba) */}
      <BcvHeaderStrip latestBcvRate={latestBcvRate} isStaff={isStaff} />

      {activeModeTab === 'mensualidades' ? (
        <TuitionBcvWorkspace
          latestBcvRate={latestBcvRate}
          tuitionInvoices={tuitionInvoices}
          billingOptions={billingOptions}
          currentUserRole={currentUserRole}
        />
      ) : (
        <div className="space-y-7">
          <div className="grid grid-cols-1 @3xl/workspace:grid-cols-12 gap-5">
        <div className="@3xl/workspace:col-span-7 space-y-3.5">
          <h2 className="text-sm sm:text-base font-bold text-[var(--nexus-ink)]">
            1. Secciones disponibles
          </h2>

          {cohorts.length === 0 ? (
            <div className="card-glass rounded-2xl p-6 sm:p-8 text-center text-xs text-[var(--nexus-ink)]/70">
              <EmptyStateSvg variant="sections" className="w-20 h-20 mx-auto mb-3" />
              <p>
                No hay secciones abiertas en este momento. Vuelve pronto o
                consulta con coordinación.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {cohorts.map((cohort) => {
                const isSelected = selectedCohort?.id === cohort.id;
                const occupancyPct = calculateCohortOccupancyPct(
                  cohort.enrolledCount,
                  cohort.maxStudents
                );
                const hasPrereqs = cohort.requiredPrerequisites.length > 0;

                return (
                  <button
                    key={cohort.id}
                    type="button"
                    onClick={() => handleSelectCohort(cohort)}
                    className={`w-full text-left rounded-2xl p-4 sm:p-5 transition cursor-pointer border ${
                      isSelected
                        ? 'bg-[var(--nexus-surface)] text-[var(--nexus-ink)] border-[var(--nexus-ink)] shadow-[0_14px_34px_-10px_rgba(9,11,15,0.16)]'
                        : 'card-glass'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-[var(--nexus-ink)] text-[11px] font-mono font-bold text-[var(--nexus-surface)]">
                            {cohort.code}
                          </span>
                          <span className="text-[11px] font-mono text-[var(--nexus-accent)] font-semibold">
                            Período {cohort.academicTermCode}
                          </span>
                          <span className="text-[11px] text-[var(--nexus-ink)]/70 flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {cohort.scheduleLabel}
                          </span>
                        </div>

                        <h3 className="text-sm font-bold text-[var(--nexus-ink)] leading-snug">
                          {cohort.name}
                        </h3>

                        {hasPrereqs ? (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] text-[var(--nexus-ink)]/80">
                            <Lock className="w-3 h-3 shrink-0 text-[var(--nexus-accent)]" />
                            <span>Requisitos previos:</span>
                            {cohort.requiredPrerequisites.map((req) => (
                              <span
                                key={req.requiredCourseId}
                                className="px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-[var(--nexus-ink)] font-mono font-semibold"
                              >
                                {req.code} (≥{req.minGradeRequired} pts)
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 pt-1 text-[11px] text-[var(--nexus-ink)]/80 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                            <span>
                              Sin requisitos previos · Ingreso directo
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--nexus-ink)]/10 shrink-0">
                        <span className="text-lg font-bold text-[var(--nexus-ink)] font-mono">
                          ${cohort.coursePrice.toFixed(2)}
                        </span>
                        <span className="text-[11px] font-mono text-[var(--nexus-ink)]/70 flex items-center gap-1">
                          <Users className="w-3 h-3 text-[var(--nexus-ink)]/50" />
                          {cohort.availableSeats} cupos libres ({occupancyPct}% ocupado)
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="@3xl/workspace:col-span-5 space-y-5">
          <div className="card-glass rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--nexus-ink)]/10 pb-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--nexus-ink)]">
                <Sparkles className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
                <span>Verificación de requisitos</span>
              </div>
              <span className="text-[10px] font-mono text-[var(--nexus-ink)]/70">
                {selectedCohort?.code ?? '—'}
              </span>
            </div>

            {!selectedCohort ? (
              <div className="p-3.5 rounded-xl bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/10 flex items-start gap-2.5 text-xs text-[var(--nexus-ink)]/75">
                <Sparkles
                  className="w-4 h-4 shrink-0 mt-0.5 text-[var(--nexus-ink)]/60"
                  strokeWidth={1.75}
                />
                <span>
                  Selecciona una sección para revisar los cupos disponibles y
                  tus requisitos previos.
                </span>
              </div>
            ) : isCheckingEligibility ? (
              <div className="p-3.5 rounded-xl bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/10 flex items-start gap-2.5 text-xs text-[var(--nexus-ink)]/75">
                <Sparkles
                  className="w-4 h-4 shrink-0 mt-0.5 text-[var(--nexus-accent)] animate-pulse"
                  strokeWidth={1.75}
                />
                <span>
                  Verificando cupos disponibles y requisitos previos para{' '}
                  <strong className="font-mono text-[var(--nexus-ink)]">
                    {selectedCohort.code}
                  </strong>
                  ...
                </span>
              </div>
            ) : eligibilityError ? (
              <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-start gap-2.5 text-xs text-[var(--nexus-ink)]">
                <AlertTriangle
                  className="w-4 h-4 shrink-0 mt-0.5 text-[var(--nexus-accent)]"
                  strokeWidth={2}
                />
                <div className="space-y-1">
                  <span className="font-bold block">
                    No se pudo verificar la elegibilidad
                  </span>
                  <p>{eligibilityError}</p>
                </div>
              </div>
            ) : rpcEligibility === null ? (
              <div className="p-3.5 rounded-xl bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/10 flex items-start gap-2.5 text-xs text-[var(--nexus-ink)]/75">
                <Sparkles
                  className="w-4 h-4 shrink-0 mt-0.5 text-[var(--nexus-ink)]/60"
                  strokeWidth={1.75}
                />
                <span>
                  Selecciona una sección para revisar los cupos disponibles y
                  tus requisitos previos.
                </span>
              </div>
            ) : rpcEligibility.eligible ? (
              <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-start gap-2.5 text-xs text-[var(--nexus-ink)]">
                <ShieldCheck
                  className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500"
                  strokeWidth={2}
                />
                <div>
                  <span className="font-bold block">Requisitos al día</span>
                  <span>
                    Tienes todo al día para inscribirte. Hay{' '}
                    <strong>{rpcEligibility.availableSeats} cupos disponibles</strong>.
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-start gap-2.5 text-xs text-[var(--nexus-ink)]">
                <AlertTriangle
                  className="w-4 h-4 shrink-0 mt-0.5 text-[var(--nexus-accent)]"
                  strokeWidth={2}
                />
                <div className="space-y-1">
                  <span className="font-bold block">
                    {rpcEligibility.reason !== 'OK'
                      ? ELIGIBILITY_BLOCKED_COPY[rpcEligibility.reason].title
                      : 'Inscripción no disponible'}
                  </span>
                  <p>
                    {rpcEligibility.reason !== 'OK'
                      ? ELIGIBILITY_BLOCKED_COPY[rpcEligibility.reason].detail
                      : 'No puedes inscribirte en esta sección en este momento.'}
                  </p>
                  {rpcEligibility.missingPrerequisites &&
                    rpcEligibility.missingPrerequisites.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {rpcEligibility.missingPrerequisites.map((m) => (
                          <span
                            key={m.code}
                            className="px-2 py-0.5 rounded-md bg-[var(--nexus-surface)]/90 border border-amber-500/35 font-mono text-[var(--nexus-ink)] font-semibold"
                          >
                            {m.code}: {m.title} (Mín. {m.minGrade} pts)
                          </span>
                        ))}
                      </div>
                    )}
                </div>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <label className="text-xs font-semibold text-[var(--nexus-ink)]/80 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5 text-[var(--nexus-ink)]" />
                  <span>Código de descuento o beca</span>
                </span>
                <span className="text-[10px] font-mono text-[var(--nexus-ink)]/70">
                  {activeCoupons.length > 0
                    ? activeCoupons.map((c) => c.code).join(' · ')
                    : 'Sin códigos activos'}
                </span>
              </label>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleApplyCoupon();
                    }
                  }}
                  placeholder={
                    activeCoupons[0]
                      ? `Ej. ${activeCoupons[0].code}`
                      : 'Ingresa tu código'
                  }
                  className="flex-1 bg-[var(--nexus-surface)]/90 text-xs font-mono text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3.5 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]"
                />
                <button
                  type="button"
                  disabled={isApplyingCoupon}
                  onClick={() => void handleApplyCoupon()}
                  className="px-4 py-2 rounded-xl bg-[var(--nexus-ink)]/[0.08] hover:bg-[var(--nexus-ink)]/[0.14] border border-[var(--nexus-ink)]/10 text-xs font-semibold text-[var(--nexus-ink)] transition cursor-pointer disabled:opacity-50"
                >
                  {isApplyingCoupon ? 'Validando...' : 'Aplicar código'}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {coupons.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={isApplyingCoupon}
                    onClick={() => void handleApplyCoupon(c.code)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-mono border transition cursor-pointer disabled:opacity-50 ${
                      appliedCoupon?.code === c.code
                        ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-bold border-[var(--nexus-ink)]'
                        : 'bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)]/80 border-[var(--nexus-ink)]/15 hover:border-[var(--nexus-ink)]/30'
                    }`}
                  >
                    {c.code} (-{c.discountPct}%)
                  </button>
                ))}
              </div>

              {couponFeedback && (
                <p
                  className={`text-[11px] font-medium px-2.5 py-1.5 rounded-lg border text-[var(--nexus-ink)] ${
                    couponFeedback.type === 'ok'
                      ? 'bg-emerald-500/15 border-emerald-500/30'
                      : 'bg-red-500/15 border-red-500/30'
                  }`}
                >
                  {couponFeedback.text}
                </p>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-[var(--nexus-ink)]/10">
              <span className="text-xs font-semibold text-[var(--nexus-ink)]/80 block">
                Método de pago
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedMethod('stripe')}
                  className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition cursor-pointer ${
                    selectedMethod === 'stripe'
                      ? 'bg-[var(--nexus-ink)] border-[var(--nexus-ink)] text-[var(--nexus-surface)] font-semibold'
                      : 'bg-[var(--nexus-surface)]/90 border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]/80 hover:border-[var(--nexus-ink)]/30'
                  }`}
                >
                  <CreditCard className="w-4 h-4 shrink-0" />
                  <span>Tarjeta en línea</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMethod('bank_transfer')}
                  className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition cursor-pointer ${
                    selectedMethod === 'bank_transfer'
                      ? 'bg-[var(--nexus-ink)] border-[var(--nexus-ink)] text-[var(--nexus-surface)] font-semibold'
                      : 'bg-[var(--nexus-surface)]/90 border-[var(--nexus-ink)]/15 text-[var(--nexus-ink)]/80 hover:border-[var(--nexus-ink)]/30'
                  }`}
                >
                  <Landmark className="w-4 h-4 shrink-0" />
                  <span>Transferencia / Pago Móvil</span>
                </button>
              </div>

              {selectedMethod === 'bank_transfer' && (
                <input
                  type="text"
                  value={receiptUrl}
                  onChange={(e) => setReceiptUrl(e.target.value)}
                  placeholder="Número de referencia o enlace del comprobante (opcional)"
                  className="w-full bg-[var(--nexus-surface)]/90 text-xs text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 px-3.5 py-2 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)]"
                />
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[var(--nexus-ink)]/[0.04] border border-[var(--nexus-ink)]/[0.08] space-y-2 text-xs">
              {selectedCohort && (
                <div className="pb-2 border-b border-[var(--nexus-ink)]/10 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono font-semibold text-[var(--nexus-accent)] block">
                      {selectedCohort.code}
                    </span>
                    <span className="font-semibold text-[var(--nexus-ink)] block truncate">
                      {selectedCohort.courseTitle || selectedCohort.name}
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-[var(--nexus-ink)] shrink-0">
                    ${selectedCohort.coursePrice.toFixed(2)} USD
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[var(--nexus-ink)]/70">
                <span>
                  Subtotal (
                  {selectedCohort?.courseCode || selectedCohort?.code || '—'})
                </span>
                <span className="font-mono text-[var(--nexus-ink)] font-semibold">
                  ${pricing.subtotalAmount.toFixed(2)} USD
                </span>
              </div>
              <div className="flex justify-between text-[var(--nexus-ink)]/70">
                <span>
                  Descuento (
                  {appliedCoupon
                    ? `${appliedCoupon.code} · -${appliedCoupon.discountPct}%`
                    : 'Ninguno'}
                  )
                </span>
                <span className="font-mono text-emerald-500 font-semibold">
                  -${pricing.discountAmount.toFixed(2)} USD
                </span>
              </div>
              <div className="pt-2 border-t border-[var(--nexus-ink)]/10 flex justify-between items-baseline">
                <span className="font-bold text-[var(--nexus-ink)]">Total a pagar</span>
                <span className="text-xl font-bold text-[var(--nexus-ink)] font-mono">
                  ${pricing.totalAmount.toFixed(2)} USD
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={
                !selectedCohort ||
                isCheckingEligibility ||
                !rpcEligibility?.eligible ||
                isSubmittingOrder
              }
              onClick={() => void handleSubmitOrder()}
              className={`w-full py-3 rounded-full text-xs font-bold flex items-center justify-center gap-2 transition ${
                selectedCohort &&
                !isCheckingEligibility &&
                rpcEligibility?.eligible &&
                !isSubmittingOrder
                  ? 'btn-obsidian cursor-pointer'
                  : 'bg-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]/45 cursor-not-allowed'
              }`}
            >
              {isCheckingEligibility ? (
                <span>Verificando requisitos y cupos...</span>
              ) : rpcEligibility?.eligible ? (
                <>
                  <FileCheck2 className="w-4 h-4" strokeWidth={2} />
                  <span>
                    {isSubmittingOrder
                      ? 'Procesando inscripción...'
                      : selectedMethod === 'bank_transfer'
                      ? 'Enviar comprobante para revisión'
                      : 'Confirmar inscripción'}
                  </span>
                </>
              ) : !selectedCohort ? (
                <span>Selecciona una sección para continuar</span>
              ) : eligibilityError ? (
                <span>No se pudo validar tu elegibilidad</span>
              ) : rpcEligibility === null ? (
                <span>Selecciona una sección para continuar</span>
              ) : (
                <span>Completa los requisitos previos para inscribirte</span>
              )}
            </button>

            {orderError && (
              <div className="p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-xs text-[var(--nexus-ink)]">
                {orderError}
              </div>
            )}

            {orderResult && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-[var(--nexus-ink)] space-y-1">
                <span className="font-bold block">
                  Inscripción registrada
                </span>
                <p>
                  Estado:{' '}
                  <span className="font-semibold">
                    {orderResult.status in ORDER_STATUS_STYLES
                      ? ORDER_STATUS_STYLES[orderResult.status as OrderStatus].label
                      : orderResult.status}
                  </span>{' '}
                  · Total:{' '}
                  <strong>${orderResult.totalAmount.toFixed(2)} USD</strong>
                  {orderResult.enrollmentId ? ' · Inscripción activada' : null}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mis inscripciones */}
      <section className="card-glass rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--nexus-ink)]/10 pb-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[var(--nexus-ink)]" strokeWidth={1.75} />
            <h2 className="text-sm sm:text-base font-bold text-[var(--nexus-ink)]">
              Mis inscripciones
            </h2>
          </div>
          <span className="text-[11px] font-mono text-[var(--nexus-ink)]/70">
            {studentOrders.length} registradas
          </span>
        </div>

        {studentOrders.length === 0 ? (
          <div className="py-4 text-center text-xs text-[var(--nexus-ink)]/70">
            <EmptyStateSvg variant="orders" className="w-20 h-20 mx-auto mb-3" />
            <p>
              Aún no tienes inscripciones registradas. Elige una sección arriba para comenzar.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {studentOrders.map((order) => {
              const statusMeta = ORDER_STATUS_STYLES[order.paymentStatus];
              return (
                <div
                  key={order.id}
                  className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] border border-[var(--nexus-ink)]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--nexus-ink)]">
                        {order.invoiceNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                      <span className="text-[11px] text-[var(--nexus-ink)]/70">
                        {PAYMENT_METHOD_LABELS[order.method]}
                      </span>
                    </div>
                    <div className="text-xs text-[var(--nexus-ink)]/85">
                      {order.items.length > 0
                        ? order.items
                            .map((item) =>
                              item.cohortCode
                                ? `${item.cohortCode} · ${item.courseTitle}`
                                : item.courseTitle
                            )
                            .join(', ')
                        : 'Inscripción'}
                    </div>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                    <span className="font-mono text-sm font-bold text-[var(--nexus-ink)]">
                      ${order.totalAmount.toFixed(2)} {order.currency}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--nexus-ink)]/70">
                      {order.createdAt.slice(0, 10).split('-').reverse().join('/')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Gestión de secciones, descuentos y pagos */}
      {isStaff && (
        <section className="card-glass rounded-3xl p-5 sm:p-6 space-y-4">
          <button
            type="button"
            onClick={() => setStaffOpen((prev) => !prev)}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
              <h2 className="text-sm sm:text-base font-bold text-[var(--nexus-ink)]">
                Gestión de secciones, descuentos y pagos
              </h2>
              {pendingOrders.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-[10px] font-mono font-bold text-[var(--nexus-ink)]">
                  {pendingOrders.length} por verificar
                </span>
              )}
            </div>
            {staffOpen ? (
              <ChevronUp className="w-4 h-4 text-[var(--nexus-ink)]/70" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[var(--nexus-ink)]/70" />
            )}
          </button>

          {staffOpen && (
            <div className="space-y-6 pt-3 border-t border-[var(--nexus-ink)]/10">
              {staffFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-medium border text-[var(--nexus-ink)] ${
                    staffFeedback.type === 'ok'
                      ? 'bg-emerald-500/15 border-emerald-500/30'
                      : 'bg-red-500/15 border-red-500/30'
                  }`}
                >
                  {staffFeedback.text}
                </div>
              )}

              {/* Pagos pendientes */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--nexus-ink)]">
                  <Clock className="w-3.5 h-3.5 text-[var(--nexus-accent)]" />
                  <span>Pagos pendientes por verificar</span>
                </div>

                {pendingOrders.length === 0 ? (
                  <p className="text-xs text-[var(--nexus-ink)]/70">
                    No hay pagos pendientes por verificar.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {pendingOrders.map((order) => (
                      <div
                        key={order.id}
                        className="p-3.5 rounded-2xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] border border-[var(--nexus-ink)]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[var(--nexus-ink)]">
                              {order.invoiceNumber}
                            </span>
                            <span className="font-semibold text-[var(--nexus-ink)]/90">
                              {order.studentName || order.studentEmail}
                            </span>
                            <span className="text-[var(--nexus-ink)]/70">
                              ({PAYMENT_METHOD_LABELS[order.method]})
                            </span>
                          </div>
                          <div className="text-[var(--nexus-ink)]/75">
                            ${order.totalAmount.toFixed(2)} {order.currency} ·{' '}
                            {order.items
                              .map((i) => i.cohortCode || i.courseTitle)
                              .join(', ')}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isStaffPending}
                          onClick={() => void handleApproveOrder(order.id)}
                          className="btn-obsidian px-4 py-2 rounded-full text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          Aprobar inscripción
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 @3xl/workspace:grid-cols-2 gap-5">
                {/* Crear nueva sección */}
                <form
                  onSubmit={handleCreateCohort}
                  className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] border border-[var(--nexus-ink)]/10 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--nexus-ink)]">
                    <PlusCircle className="w-3.5 h-3.5 text-[var(--nexus-accent)]" />
                    <span>Crear nueva sección</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <select
                      required
                      value={cohortCourseId}
                      onChange={(e) => setCohortCourseId(e.target.value)}
                      className="bg-white px-3 py-2 rounded-xl border border-slate-900/15 text-[#090B0F]"
                    >
                      <option value="">Selecciona un curso</option>
                      {selectOptions.courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} · {c.title}
                        </option>
                      ))}
                    </select>

                    <select
                      required
                      value={cohortTermId}
                      onChange={(e) => setCohortTermId(e.target.value)}
                      className="bg-white px-3 py-2 rounded-xl border border-slate-900/15 text-[#090B0F]"
                    >
                      <option value="">Selecciona un período</option>
                      {selectOptions.terms.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.code} · {t.name}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      required
                      value={cohortCode}
                      onChange={(e) => setCohortCode(e.target.value.toUpperCase())}
                      placeholder="Código (ej. SEC-2027-02)"
                      className="bg-white px-3 py-2 rounded-xl border border-slate-900/15 font-mono text-[#090B0F]"
                    />

                    <input
                      type="text"
                      required
                      value={cohortName}
                      onChange={(e) => setCohortName(e.target.value)}
                      placeholder="Nombre de la sección"
                      className="bg-white px-3 py-2 rounded-xl border border-slate-900/15 text-[#090B0F]"
                    />

                    <input
                      type="text"
                      required
                      value={cohortSchedule}
                      onChange={(e) => setCohortSchedule(e.target.value)}
                      placeholder="Horario (ej. Mar/Jue 19:00)"
                      className="bg-white px-3 py-2 rounded-xl border border-slate-900/15 text-[#090B0F]"
                    />

                    <input
                      type="number"
                      required
                      min={1}
                      max={500}
                      value={cohortCapacity}
                      onChange={(e) => setCohortCapacity(e.target.value)}
                      placeholder="Cupos máximos"
                      className="bg-white px-3 py-2 rounded-xl border border-slate-900/15 font-mono text-[#090B0F]"
                    />

                    <select
                      value={cohortInstructorId}
                      onChange={(e) => setCohortInstructorId(e.target.value)}
                      className="sm:col-span-2 bg-white px-3 py-2 rounded-xl border border-slate-900/15 text-[#090B0F]"
                    >
                      <option value="">Docente asignado (opcional)</option>
                      {selectOptions.instructors.map((inst) => (
                        <option key={inst.id} value={inst.id}>
                          {inst.fullName} ({ROLE_LABELS[inst.role] ?? inst.role})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={isStaffPending}
                    className="btn-obsidian px-4 py-2 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Crear sección
                  </button>
                </form>

                {/* Crear código de descuento o beca */}
                <form
                  onSubmit={handleCreateCoupon}
                  className="p-4 rounded-2xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] border border-[var(--nexus-ink)]/10 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--nexus-ink)]">
                    <Ticket className="w-3.5 h-3.5 text-[var(--nexus-accent)]" />
                    <span>Crear código de descuento o beca</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <input
                      type="text"
                      required
                      value={newCouponCode}
                      onChange={(e) =>
                        setNewCouponCode(e.target.value.toUpperCase())
                      }
                      placeholder="Código (ej. BECA50)"
                      className="bg-white px-3 py-2 rounded-xl border border-slate-900/15 font-mono text-[#090B0F]"
                    />

                    <select
                      value={newCouponType}
                      onChange={(e) =>
                        setNewCouponType(
                          e.target.value === 'fixed' ? 'fixed' : 'percentage'
                        )
                      }
                      className="bg-white px-3 py-2 rounded-xl border border-slate-900/15 text-[#090B0F]"
                    >
                      <option value="percentage">Porcentaje (%)</option>
                      <option value="fixed">Monto fijo</option>
                    </select>

                    <input
                      type="number"
                      required
                      min={1}
                      step="0.01"
                      value={newCouponValue}
                      onChange={(e) => setNewCouponValue(e.target.value)}
                      placeholder="Valor del descuento"
                      className="bg-white px-3 py-2 rounded-xl border border-slate-900/15 font-mono text-[#090B0F]"
                    />

                    <input
                      type="number"
                      min={1}
                      value={newCouponMaxUses}
                      onChange={(e) => setNewCouponMaxUses(e.target.value)}
                      placeholder="Usos máximos"
                      className="bg-white px-3 py-2 rounded-xl border border-slate-900/15 font-mono text-[#090B0F]"
                    />

                    <input
                      type="date"
                      value={newCouponValidUntil}
                      onChange={(e) => setNewCouponValidUntil(e.target.value)}
                      className="sm:col-span-2 bg-white px-3 py-2 rounded-xl border border-slate-900/15 font-mono text-[#090B0F]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isStaffPending}
                    className="btn-obsidian px-4 py-2 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Crear código
                  </button>
                </form>
              </div>
            </div>
          )}
        </section>
      )}
        </div>
      )}
    </div>
  );
}
