'use client';

import React, { useMemo, useOptimistic, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Landmark,
  PlusCircle,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import type { AppRole } from '@/modules/iam';
import {
  NexusDataGrid,
  type NexusGridColumn,
  type NexusGridRow,
  type NexusGridSummaryTone,
} from '@/shared/components/grid';
import { EmptyStateSvg } from '@/shared/components/visuals';
import type {
  BcvExchangeRateEntity,
  OrderStatus,
  PaymentMethod,
  TuitionConcept,
  TuitionInvoiceEntity,
} from '../../domain/entities';
import {
  TUITION_CONCEPT_LABELS,
  calculateBsFromUsd,
  computeFamilySolvencySummary,
} from '../../domain/rules';
import type {
  BillingSectionOption,
  BillingStudentOption,
  BillingTermOption,
  GuardianLinkedStudent,
} from '../../infrastructure/queries';
import {
  approveTuitionInvoiceAction,
  createTuitionInvoiceAction,
  reportTuitionPaymentAction,
  upsertBcvRateAction,
} from '../actions';

export interface BillingOptionsPayload {
  terms: BillingTermOption[];
  sections: BillingSectionOption[];
  students: BillingStudentOption[];
  linkedStudents: GuardianLinkedStudent[];
}

interface BcvHeaderStripProps {
  latestBcvRate: BcvExchangeRateEntity | null;
  isStaff: boolean;
}

interface TuitionBcvWorkspaceProps {
  latestBcvRate: BcvExchangeRateEntity | null;
  tuitionInvoices: TuitionInvoiceEntity[];
  billingOptions: BillingOptionsPayload;
  currentUserRole: AppRole | null;
}

const REPORTABLE_METHODS: Array<{
  value: PaymentMethod;
  label: string;
  hint: string;
}> = [
  {
    value: 'pago_movil',
    label: 'Pago Móvil (Bs.)',
    hint: 'Indica los últimos dígitos de referencia del banco emisor.',
  },
  {
    value: 'transferencia_bs',
    label: 'Transferencia en Bs.',
    hint: 'Ingresa el número de referencia bancaria de la transferencia.',
  },
  {
    value: 'zelle',
    label: 'Zelle (USD)',
    hint: 'Coloca el código de confirmación y nombre del titular.',
  },
  {
    value: 'binance',
    label: 'Binance Pay (USDT)',
    hint: 'Ingresa el ID de orden de Binance Pay.',
  },
  {
    value: 'efectivo',
    label: 'Efectivo en Taquilla',
    hint: 'Coloca el número de recibo entregado en caja.',
  },
];

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  stripe: 'Tarjeta en línea',
  mercadopago: 'Pago en línea',
  bank_transfer: 'Transferencia / Pago Móvil',
  scholarship: 'Beca',
  pago_movil: 'Pago Móvil (Bs.)',
  transferencia_bs: 'Transferencia en Bs.',
  zelle: 'Zelle (USD)',
  binance: 'Binance Pay (USDT)',
  efectivo: 'Efectivo en Taquilla',
  free: 'Exonerado / Beca',
};

const INVOICE_STATUS_META: Record<
  OrderStatus,
  { label: string; summaryLabel: string; tone: NexusGridSummaryTone; badgeClass: string }
> = {
  paid: {
    label: 'Pagada',
    summaryLabel: 'Solvente',
    tone: 'pass',
    badgeClass: 'bg-emerald-500/15 text-[var(--nexus-ink)] border-emerald-500/35',
  },
  under_review: {
    label: 'En revisión',
    summaryLabel: 'En revisión',
    tone: 'warn',
    badgeClass: 'bg-amber-500/15 text-[var(--nexus-ink)] border-amber-500/35',
  },
  pending: {
    label: 'Pendiente',
    summaryLabel: 'Pendiente',
    tone: 'warn',
    badgeClass: 'bg-amber-500/10 text-[var(--nexus-ink)] border-amber-500/30',
  },
  failed: {
    label: 'Rechazada',
    summaryLabel: 'Rechazado',
    tone: 'fail',
    badgeClass: 'bg-rose-500/15 text-[var(--nexus-ink)] border-rose-500/35',
  },
  refunded: {
    label: 'Reembolsada',
    summaryLabel: 'Reembolsado',
    tone: 'neutral',
    badgeClass: 'bg-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]/80 border-[var(--nexus-ink)]/20',
  },
};

const CONCEPT_OPTIONS: Array<{ value: TuitionConcept; label: string }> = [
  { value: 'mensualidad', label: 'Mensualidad' },
  { value: 'inscripcion', label: 'Inscripción' },
  { value: 'seguro_escolar', label: 'Seguro escolar' },
  { value: 'papeleria', label: 'Papelería' },
  { value: 'constancia', label: 'Constancia de estudios' },
];

const VE_SHORT_MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

const VE_LONG_MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

function formatVeDecimal(
  value: number,
  minDecimals: number,
  maxDecimals: number
): string {
  if (!Number.isFinite(value)) return '0,00';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const fixed = abs.toFixed(maxDecimals);
  const [rawInt, rawDec = ''] = fixed.split('.');
  let trimmedDec = rawDec.replace(/0+$/, '');
  while (trimmedDec.length < minDecimals) {
    trimmedDec += '0';
  }
  const intWithSep = (rawInt ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return trimmedDec.length > 0
    ? `${sign}${intWithSep},${trimmedDec}`
    : `${sign}${intWithSep}`;
}

function formatBs(value: number): string {
  return formatVeDecimal(value, 2, 2);
}

function formatUsd(value: number): string {
  return formatVeDecimal(value, 2, 2);
}

function formatRate(value: number): string {
  return formatVeDecimal(value, 2, 4);
}

function formatIsoDateVe(isoDate: string): string {
  const datePart = isoDate.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = match[3];
  const monthLabel = VE_SHORT_MONTHS[monthIdx];
  if (!monthLabel) return isoDate;
  return `${day} ${monthLabel} ${year}`;
}

function addDaysToIsoDate(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.slice(0, 10));
  if (!match) return isoDate;
  const utc = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]) + days
  );
  return new Date(utc).toISOString().slice(0, 10);
}

function monthLabelFromIsoDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.slice(0, 10));
  if (!match) return 'Mensualidad';
  const monthLabel = VE_LONG_MONTHS[Number(match[2]) - 1] ?? 'Mensualidad';
  return `${monthLabel} ${match[1]}`;
}

export function BcvHeaderStrip({ latestBcvRate, isStaff }: BcvHeaderStripProps) {
  const router = useRouter();
  const activeRate = latestBcvRate?.usdToBs ?? 0;

  const [usdInput, setUsdInput] = useState('50');
  const [bsInput, setBsInput] = useState(() =>
    activeRate > 0 ? String(calculateBsFromUsd(50, activeRate)) : ''
  );
  const [newRateInput, setNewRateInput] = useState(() =>
    activeRate > 0 ? String(activeRate) : ''
  );
  const [rateFeedback, setRateFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [isUpdatingRate, startRateTransition] = useTransition();

  const handleUsdChange = (raw: string) => {
    setUsdInput(raw);
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0 || activeRate <= 0) {
      setBsInput('');
      return;
    }
    setBsInput(String(calculateBsFromUsd(parsed, activeRate)));
  };

  const handleBsChange = (raw: string) => {
    setBsInput(raw);
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0 || activeRate <= 0) {
      setUsdInput('');
      return;
    }
    const usd = Number((parsed / activeRate).toFixed(2));
    setUsdInput(String(usd));
  };

  const handleUpdateRate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRateFeedback(null);
    const numericRate = Number(newRateInput);
    if (!Number.isFinite(numericRate) || numericRate <= 0) {
      setRateFeedback({
        type: 'err',
        text: 'Ingresa una tasa mayor a cero en Bs. por USD.',
      });
      return;
    }

    startRateTransition(async () => {
      const res = await upsertBcvRateAction({
        usdToBs: numericRate,
        source: 'BCV Oficial',
      });
      if (!res.success) {
        setRateFeedback({ type: 'err', text: res.error.message });
        return;
      }
      setRateFeedback({
        type: 'ok',
        text: res.message ?? `Tasa BCV actualizada a ${formatRate(res.data.usdToBs)} Bs./USD.`,
      });
      const currentUsd = Number(usdInput);
      if (Number.isFinite(currentUsd) && currentUsd >= 0) {
        setBsInput(String(calculateBsFromUsd(currentUsd, res.data.usdToBs)));
      }
      router.refresh();
    });
  };

  return (
    <section
      aria-label="Taquilla BCV del Día"
      className="card-glass rounded-2xl p-3 sm:p-3.5 space-y-2.5"
    >
      <div className="flex flex-col gap-3 @3xl/workspace:flex-row @3xl/workspace:items-center @3xl/workspace:justify-between">
        {/* Tasa oficial vigente */}
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--nexus-ink)] text-[var(--nexus-surface)]">
            <Landmark className="h-4 w-4" strokeWidth={1.65} />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--nexus-ink)]/75">
                Taquilla BCV del Día
              </span>
              {latestBcvRate ? (
                <span className="rounded-full border border-[var(--nexus-ink)]/12 bg-[var(--nexus-surface)]/80 px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--nexus-ink)]/80">
                  {latestBcvRate.source} · {formatIsoDateVe(latestBcvRate.rateDate)}
                </span>
              ) : null}
            </div>
            <p className="font-mono text-base sm:text-lg font-bold text-[var(--nexus-ink)] tabular-nums">
              {latestBcvRate
                ? `${formatRate(latestBcvRate.usdToBs)} Bs./USD`
                : 'Tasa BCV pendiente por registrar'}
            </p>
          </div>
        </div>

        {/* Conversor rápido USD <-> Bs. */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--nexus-ink)]/12 bg-[var(--nexus-surface)]/90 px-2.5 py-1 min-h-10 sm:min-h-9">
            <span className="font-mono text-[11px] font-semibold text-[var(--nexus-ink)]/70">
              USD
            </span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={usdInput}
              onChange={(e) => handleUsdChange(e.target.value)}
              disabled={activeRate <= 0}
              aria-label="Monto en dólares para convertir"
              placeholder="50.00"
              className="w-20 bg-transparent font-mono text-xs font-semibold text-[var(--nexus-ink)] tabular-nums focus:outline-none disabled:opacity-50"
            />
          </div>

          <ArrowLeftRight
            className="h-3.5 w-3.5 shrink-0 text-[var(--nexus-accent)]"
            strokeWidth={1.75}
            aria-hidden="true"
          />

          <div className="flex items-center gap-1.5 rounded-xl border border-[var(--nexus-ink)]/12 bg-[var(--nexus-surface)]/90 px-2.5 py-1 min-h-10 sm:min-h-9">
            <span className="font-mono text-[11px] font-semibold text-[var(--nexus-ink)]/70">
              Bs.
            </span>
            <input
              type="number"
              min={0}
              step="0.01"
              value={bsInput}
              onChange={(e) => handleBsChange(e.target.value)}
              disabled={activeRate <= 0}
              aria-label="Monto en bolívares para convertir"
              placeholder="0.00"
              className="w-24 bg-transparent font-mono text-xs font-semibold text-[var(--nexus-ink)] tabular-nums focus:outline-none disabled:opacity-50"
            />
          </div>
        </div>

        {/* Formulario en 1 línea para staff */}
        {isStaff ? (
          <form
            onSubmit={handleUpdateRate}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="number"
              required
              min={0.01}
              step="0.0001"
              value={newRateInput}
              onChange={(e) => setNewRateInput(e.target.value)}
              aria-label="Nueva tasa oficial BCV en bolívares por dólar"
              placeholder="Ej. 58.50"
              className="min-h-10 sm:min-h-9 w-28 rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] px-2.5 font-mono text-xs font-semibold text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 focus:border-[var(--nexus-ink)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isUpdatingRate}
              className="btn-obsidian inline-flex min-h-10 sm:min-h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isUpdatingRate ? 'animate-spin' : ''}`}
                strokeWidth={1.75}
              />
              <span>{isUpdatingRate ? 'Actualizando...' : 'Actualizar tasa'}</span>
            </button>
          </form>
        ) : null}
      </div>

      {rateFeedback ? (
        <p
          role="status"
          className={`rounded-xl border px-3 py-2 text-xs font-medium text-[var(--nexus-ink)] ${
            rateFeedback.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/15'
              : 'border-rose-500/30 bg-rose-500/15'
          }`}
        >
          {rateFeedback.text}
        </p>
      ) : null}
    </section>
  );
}

export function TuitionBcvWorkspace({
  latestBcvRate,
  tuitionInvoices,
  billingOptions,
  currentUserRole,
}: TuitionBcvWorkspaceProps) {
  const router = useRouter();
  const isStaff =
    currentUserRole === 'coordinator' || currentUserRole === 'super_admin';
  const canReportPayments =
    currentUserRole === 'guardian' ||
    currentUserRole === 'student' ||
    isStaff;

  const activeBcvRate = latestBcvRate?.usdToBs ?? 0;

  const [optimisticInvoices, applyOptimisticUpdate] = useOptimistic(
    tuitionInvoices,
    (
      current: TuitionInvoiceEntity[],
      action:
        | {
            type: 'mark_under_review';
            invoiceId: string;
            method: PaymentMethod;
            reference: string;
            rateApplied: number | null;
            amountBs: number | null;
          }
        | { type: 'mark_paid'; invoiceId: string }
    ) =>
      current.map((inv) => {
        if (inv.id !== action.invoiceId) return inv;
        if (action.type === 'mark_under_review') {
          return {
            ...inv,
            status: 'under_review',
            paymentMethod: action.method,
            paymentReference: action.reference,
            bcvRateApplied: action.rateApplied,
            amountBs: action.amountBs,
          };
        }
        return {
          ...inv,
          status: 'paid',
          paidAt: new Date().toISOString(),
        };
      })
  );

  // Filter for guardian with multiple students
  const [selectedGuardianStudentId, setSelectedGuardianStudentId] =
    useState<string>('all');

  const visibleInvoices = useMemo(() => {
    if (
      !isStaff &&
      selectedGuardianStudentId !== 'all' &&
      billingOptions.linkedStudents.length > 0
    ) {
      return optimisticInvoices.filter(
        (inv) => inv.studentId === selectedGuardianStudentId
      );
    }
    return optimisticInvoices;
  }, [
    billingOptions.linkedStudents.length,
    isStaff,
    optimisticInvoices,
    selectedGuardianStudentId,
  ]);

  const solvency = useMemo(
    () => computeFamilySolvencySummary(visibleInvoices),
    [visibleInvoices]
  );

  const underReviewInvoices = useMemo(
    () => visibleInvoices.filter((inv) => inv.status === 'under_review'),
    [visibleInvoices]
  );

  const reportableInvoices = useMemo(
    () =>
      visibleInvoices.filter(
        (inv) => inv.status === 'pending' || inv.status === 'failed'
      ),
    [visibleInvoices]
  );

  // Staff: Emit invoice form state
  const [showEmitForm, setShowEmitForm] = useState(false);
  const [emitStudentId, setEmitStudentId] = useState(
    billingOptions.students[0]?.id ?? ''
  );
  const [emitTermId, setEmitTermId] = useState(
    billingOptions.terms[0]?.id ?? ''
  );
  const [emitSectionId, setEmitSectionId] = useState('');
  const [emitConcept, setEmitConcept] = useState<TuitionConcept>('mensualidad');
  const seedAnchorDate = latestBcvRate?.rateDate?.slice(0, 10) ?? '2026-12-10';
  const [emitBillingMonth, setEmitBillingMonth] = useState(() =>
    monthLabelFromIsoDate(seedAnchorDate)
  );
  const [emitAmountUsd, setEmitAmountUsd] = useState('45.00');
  const [emitDueDate, setEmitDueDate] = useState(() =>
    addDaysToIsoDate(seedAnchorDate, 5)
  );
  const [emitNotes, setEmitNotes] = useState('');
  const [staffFeedback, setStaffFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [isStaffActionPending, startStaffTransition] = useTransition();

  // Family / Guardian: Report payment form state
  const [selectedReportInvoiceId, setSelectedReportInvoiceId] = useState<string>(
    () => reportableInvoices[0]?.id ?? ''
  );
  const [reportMethod, setReportMethod] = useState<PaymentMethod>('pago_movil');
  const [reportReference, setReportReference] = useState('');
  const [reportReceiptUrl, setReportReceiptUrl] = useState('');
  const [reportFeedback, setReportFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [isReportPending, startReportTransition] = useTransition();

  const effectiveReportInvoiceId = useMemo(() => {
    if (
      selectedReportInvoiceId &&
      reportableInvoices.some((inv) => inv.id === selectedReportInvoiceId)
    ) {
      return selectedReportInvoiceId;
    }
    return reportableInvoices[0]?.id ?? '';
  }, [reportableInvoices, selectedReportInvoiceId]);

  const activeReportInvoice = useMemo(
    () =>
      reportableInvoices.find((inv) => inv.id === effectiveReportInvoiceId) ??
      null,
    [effectiveReportInvoiceId, reportableInvoices]
  );

  const filteredSectionsForTerm = useMemo(() => {
    if (!emitTermId) return billingOptions.sections;
    return billingOptions.sections.filter(
      (sec) => sec.academicTermId === emitTermId
    );
  }, [billingOptions.sections, emitTermId]);

  const selectedEmitStudent = useMemo(
    () => billingOptions.students.find((s) => s.id === emitStudentId) ?? null,
    [billingOptions.students, emitStudentId]
  );

  const emitEquivalentBs = useMemo(() => {
    const usd = Number(emitAmountUsd);
    if (!Number.isFinite(usd) || usd < 0 || activeBcvRate <= 0) return 0;
    return calculateBsFromUsd(usd, activeBcvRate);
  }, [activeBcvRate, emitAmountUsd]);

  const handleEmitInvoice = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStaffFeedback(null);

    startStaffTransition(async () => {
      const res = await createTuitionInvoiceAction({
        academicTermId: emitTermId,
        sectionId: emitSectionId || undefined,
        studentId: emitStudentId,
        guardianId: selectedEmitStudent?.primaryGuardianId ?? undefined,
        concept: emitConcept,
        billingMonth: emitBillingMonth,
        amountUsd: Number(emitAmountUsd),
        dueDate: emitDueDate,
        notes: emitNotes || undefined,
      });

      if (!res.success) {
        setStaffFeedback({ type: 'err', text: res.error.message });
        return;
      }

      setStaffFeedback({
        type: 'ok',
        text: res.message ?? `Recibo ${res.data.invoiceNumber} emitido.`,
      });
      setEmitNotes('');
      setShowEmitForm(false);
      router.refresh();
    });
  };

  const handleApproveInvoice = (invoiceId: string) => {
    setStaffFeedback(null);
    startStaffTransition(async () => {
      applyOptimisticUpdate({ type: 'mark_paid', invoiceId });
      const res = await approveTuitionInvoiceAction({ invoiceId });
      if (!res.success) {
        setStaffFeedback({ type: 'err', text: res.error.message });
        return;
      }
      setStaffFeedback({
        type: 'ok',
        text:
          res.message ??
          `Pago de ${res.data.invoiceNumber} aprobado correctamente.`,
      });
      router.refresh();
    });
  };

  const handleReportPayment = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeReportInvoice) return;
    setReportFeedback(null);

    const estimatedBs =
      activeBcvRate > 0
        ? calculateBsFromUsd(activeReportInvoice.amountUsd, activeBcvRate)
        : activeReportInvoice.amountBs;

    startReportTransition(async () => {
      applyOptimisticUpdate({
        type: 'mark_under_review',
        invoiceId: activeReportInvoice.id,
        method: reportMethod,
        reference: reportReference.trim(),
        rateApplied: activeBcvRate > 0 ? activeBcvRate : activeReportInvoice.bcvRateApplied,
        amountBs: estimatedBs,
      });

      const res = await reportTuitionPaymentAction({
        invoiceId: activeReportInvoice.id,
        paymentMethod: reportMethod,
        reference: reportReference,
        receiptUrl: reportReceiptUrl || undefined,
      });

      if (!res.success) {
        setReportFeedback({ type: 'err', text: res.error.message });
        return;
      }

      setReportFeedback({
        type: 'ok',
        text:
          res.message ??
          `Pago reportado para ${res.data.invoiceNumber}. Quedó en revisión.`,
      });
      setReportReference('');
      setReportReceiptUrl('');
      router.refresh();
    });
  };

  // Columns and rows for NexusDataGrid (Planilla de Solvencia y Mensualidades BCV)
  const gridColumns = useMemo<NexusGridColumn[]>(
    () => [
      {
        key: 'concept',
        label: 'Concepto',
        kind: 'text',
        widthClass: 'min-w-[125px]',
      },
      {
        key: 'billingMonth',
        label: 'Mes / Cuota',
        kind: 'text',
        widthClass: 'min-w-[125px]',
      },
      {
        key: 'amountUsd',
        label: 'Monto USD',
        subLabel: 'Divisa',
        kind: 'number',
        widthClass: 'min-w-[96px]',
      },
      {
        key: 'bcvRate',
        label: 'Tasa BCV',
        subLabel: 'Bs./USD',
        kind: 'number',
        widthClass: 'min-w-[96px]',
      },
      {
        key: 'amountBs',
        label: 'Monto Bs.',
        subLabel: 'Calculado BCV',
        kind: 'number',
        widthClass: 'min-w-[118px]',
      },
      {
        key: 'dueDate',
        label: 'Vencimiento',
        kind: 'text',
        widthClass: 'min-w-[104px]',
      },
      {
        key: 'method',
        label: 'Medio de pago',
        kind: 'text',
        widthClass: 'min-w-[138px]',
      },
      {
        key: 'reference',
        label: 'Referencia',
        kind: 'text',
        widthClass: 'min-w-[116px]',
      },
    ],
    []
  );

  const gridRows = useMemo<NexusGridRow[]>(
    () =>
      visibleInvoices.map((inv) => {
        const appliedRate =
          inv.bcvRateApplied ?? (activeBcvRate > 0 ? activeBcvRate : null);
        const resolvedBs =
          inv.amountBs ??
          (appliedRate !== null
            ? calculateBsFromUsd(inv.amountUsd, appliedRate)
            : null);
        const statusMeta = INVOICE_STATUS_META[inv.status];

        return {
          id: inv.id,
          primaryLabel: inv.studentName,
          secondaryLabel: inv.studentDocumentId
            ? `${inv.invoiceNumber} · ${inv.studentDocumentId}`
            : inv.invoiceNumber,
          cells: {
            concept: TUITION_CONCEPT_LABELS[inv.concept],
            billingMonth: inv.billingMonth,
            amountUsd: Number(inv.amountUsd.toFixed(2)),
            bcvRate: appliedRate !== null ? Number(appliedRate.toFixed(4)) : null,
            amountBs: resolvedBs !== null ? Number(resolvedBs.toFixed(2)) : null,
            dueDate: inv.dueDate,
            method: inv.paymentMethod
              ? PAYMENT_METHOD_LABELS[inv.paymentMethod]
              : 'Sin reportar',
            reference: inv.paymentReference ?? '—',
          },
          computedSummary: {
            label: statusMeta.summaryLabel,
            tone: statusMeta.tone,
          },
        };
      }),
    [activeBcvRate, visibleInvoices]
  );

  const activeMethodMeta = useMemo(
    () =>
      REPORTABLE_METHODS.find((m) => m.value === reportMethod) ??
      REPORTABLE_METHODS[0],
    [reportMethod]
  );

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Filtro de estudiante para representante con varios representados */}
      {!isStaff && billingOptions.linkedStudents.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[var(--nexus-ink)]/70">
            Estudiante:
          </span>
          <button
            type="button"
            onClick={() => setSelectedGuardianStudentId('all')}
            className={`min-h-10 sm:min-h-8 rounded-full border px-3 text-xs font-medium transition cursor-pointer ${
              selectedGuardianStudentId === 'all'
                ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] border-[var(--nexus-ink)]'
                : 'bg-[var(--nexus-surface)]/85 text-[var(--nexus-ink)] border-[var(--nexus-ink)]/15 hover:border-[var(--nexus-ink)]/30'
            }`}
          >
            Todos ({billingOptions.linkedStudents.length})
          </button>
          {billingOptions.linkedStudents.map((st) => (
            <button
              key={st.studentId}
              type="button"
              onClick={() => setSelectedGuardianStudentId(st.studentId)}
              className={`min-h-10 sm:min-h-8 rounded-full border px-3 text-xs font-medium transition cursor-pointer ${
                selectedGuardianStudentId === st.studentId
                  ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] border-[var(--nexus-ink)]'
                  : 'bg-[var(--nexus-surface)]/85 text-[var(--nexus-ink)] border-[var(--nexus-ink)]/15 hover:border-[var(--nexus-ink)]/30'
              }`}
            >
              {st.fullName}
            </button>
          ))}
        </div>
      ) : null}

      {/* Resumen de solvencia (limpio, sin saturación visual) */}
      <div className="grid grid-cols-2 @2xl/workspace:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="card-glass rounded-2xl p-2.5 sm:p-3 space-y-0.5">
          <span className="text-[11px] font-medium text-[var(--nexus-ink)]/65 block">
            Recibos solventes
          </span>
          <p className="font-mono text-lg sm:text-xl font-bold text-[var(--nexus-ink)] tabular-nums">
            {solvency.paidCount}
          </p>
          <span className="font-mono text-[11px] text-[var(--nexus-ink)]/70 tabular-nums block">
            ${formatUsd(solvency.totalUsdPaid)} USD
          </span>
        </div>

        <div className="card-glass rounded-2xl p-2.5 sm:p-3 space-y-0.5">
          <span className="text-[11px] font-medium text-[var(--nexus-ink)]/65 block">
            Por pagar
          </span>
          <p className="font-mono text-lg sm:text-xl font-bold text-[var(--nexus-ink)] tabular-nums">
            {solvency.pendingCount + solvency.failedCount}
          </p>
          <span className="font-mono text-[11px] text-[var(--nexus-ink)]/70 tabular-nums block">
            ${formatUsd(solvency.totalUsdPending)} USD
            {activeBcvRate > 0
              ? ` · ${formatBs(calculateBsFromUsd(solvency.totalUsdPending, activeBcvRate))} Bs.`
              : ''}
          </span>
        </div>

        <div className="card-glass rounded-2xl p-2.5 sm:p-3 space-y-0.5">
          <span className="text-[11px] font-medium text-[var(--nexus-ink)]/65 block">
            En revisión
          </span>
          <p className="font-mono text-lg sm:text-xl font-bold text-[var(--nexus-ink)] tabular-nums">
            {solvency.underReviewCount}
          </p>
          <span className="font-mono text-[11px] text-[var(--nexus-ink)]/70 tabular-nums block">
            ${formatUsd(solvency.totalUsdUnderReview)} USD
          </span>
        </div>

        <div className="card-glass rounded-2xl p-2.5 sm:p-3 space-y-0.5">
          <span className="text-[11px] font-medium text-[var(--nexus-ink)]/65 block">
            Estado de solvencia
          </span>
          <div className="flex items-center gap-1.5 pt-0.5">
            {visibleInvoices.length === 0 ? (
              <span className="text-sm font-semibold text-[var(--nexus-ink)]/75">
                Sin recibos emitidos
              </span>
            ) : solvency.isSolvent ? (
              <>
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-emerald-600"
                  strokeWidth={1.75}
                />
                <span className="text-sm sm:text-base font-bold text-[var(--nexus-ink)]">
                  Al día
                </span>
              </>
            ) : (
              <>
                <Clock
                  className="h-4 w-4 shrink-0 text-[var(--nexus-accent)]"
                  strokeWidth={1.75}
                />
                <span className="text-sm sm:text-base font-bold text-[var(--nexus-ink)]">
                  {solvency.pendingCount + solvency.failedCount > 0
                    ? 'Con saldo pendiente'
                    : 'En verificación'}
                </span>
              </>
            )}
          </div>
          <span className="font-mono text-[11px] text-[var(--nexus-ink)]/65 tabular-nums block">
            {solvency.totalInvoices} recibos totales
          </span>
        </div>
      </div>

      {/* Feedback global de staff */}
      {isStaff && staffFeedback ? (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-xs font-medium text-[var(--nexus-ink)] ${
            staffFeedback.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/15'
              : 'border-rose-500/30 bg-rose-500/15'
          }`}
        >
          {staffFeedback.text}
        </div>
      ) : null}

      {/* STAFF: Emisión de mensualidad/inscripción + Bandeja de Revisión */}
      {isStaff ? (
        <div className="grid grid-cols-1 @3xl/workspace:grid-cols-12 gap-3.5 sm:gap-4">
          {/* Bandeja de Revisión (under_review) */}
          <section className="@3xl/workspace:col-span-7 card-glass rounded-2xl p-3 sm:p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--nexus-ink)]/10 pb-2.5">
              <div className="flex items-center gap-2">
                <BadgeCheck
                  className="h-4 w-4 text-[var(--nexus-accent)]"
                  strokeWidth={1.75}
                />
                <h2 className="text-sm font-bold text-[var(--nexus-ink)]">
                  Bandeja de revisión de pagos
                </h2>
              </div>
              <span className="font-mono text-[11px] font-semibold text-[var(--nexus-ink)]/75 tabular-nums">
                {underReviewInvoices.length} por aprobar
              </span>
            </div>

            {underReviewInvoices.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <CheckCircle2
                  className="h-7 w-7 mx-auto text-emerald-600/80"
                  strokeWidth={1.5}
                />
                <p className="text-xs text-[var(--nexus-ink)]/75">
                  No hay reportes de pago esperando aprobación en este momento.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {underReviewInvoices.map((inv) => {
                  const appliedRate = inv.bcvRateApplied ?? activeBcvRate;
                  const amountBs =
                    inv.amountBs ??
                    (appliedRate > 0
                      ? calculateBsFromUsd(inv.amountUsd, appliedRate)
                      : null);

                  return (
                    <div
                      key={inv.id}
                      className="rounded-xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)]/90 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[var(--nexus-ink)]">
                            {inv.invoiceNumber}
                          </span>
                          <span className="font-semibold text-[var(--nexus-ink)]">
                            {inv.studentName}
                          </span>
                          <span className="rounded-full border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--nexus-ink)]">
                            {TUITION_CONCEPT_LABELS[inv.concept]} · {inv.billingMonth}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--nexus-ink)]/75">
                          <span className="font-mono font-semibold text-[var(--nexus-ink)] tabular-nums">
                            ${formatUsd(inv.amountUsd)} USD
                            {amountBs !== null ? ` · ${formatBs(amountBs)} Bs.` : ''}
                          </span>
                          {inv.paymentMethod ? (
                            <span>{PAYMENT_METHOD_LABELS[inv.paymentMethod]}</span>
                          ) : null}
                          {inv.paymentReference ? (
                            <span className="font-mono">
                              Ref. {inv.paymentReference}
                            </span>
                          ) : null}
                          {inv.receiptFileUrl ? (
                            <span className="truncate max-w-[220px] text-[var(--nexus-accent)]">
                              Comprobante: {inv.receiptFileUrl}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isStaffActionPending}
                        onClick={() => handleApproveInvoice(inv.id)}
                        className="btn-obsidian min-h-11 sm:min-h-9 shrink-0 rounded-xl px-4 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Aprobar pago
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Emitir recibo de mensualidad / inscripción */}
          <section className="@3xl/workspace:col-span-5 card-glass rounded-2xl p-3 sm:p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--nexus-ink)]/10 pb-2.5">
              <div className="flex items-center gap-2">
                <PlusCircle
                  className="h-4 w-4 text-[var(--nexus-accent)]"
                  strokeWidth={1.75}
                />
                <h2 className="text-sm font-bold text-[var(--nexus-ink)]">
                  Emitir recibo de cobro
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowEmitForm((prev) => !prev)}
                className="btn-glass min-h-11 sm:min-h-8 rounded-lg px-3 text-xs font-medium cursor-pointer"
              >
                {showEmitForm ? 'Ocultar' : 'Nuevo recibo'}
              </button>
            </div>

            {!showEmitForm ? (
              <div className="space-y-3 text-xs text-[var(--nexus-ink)]/75">
                <p>
                  Genera recibos de mensualidad, inscripción o constancias en USD con cálculo automático al BCV del día para el representante.
                </p>
                <button
                  type="button"
                  onClick={() => setShowEmitForm(true)}
                  className="btn-obsidian min-h-11 w-full rounded-xl px-4 text-xs font-semibold cursor-pointer"
                >
                  Emitir mensualidad o inscripción
                </button>
              </div>
            ) : billingOptions.students.length === 0 ||
              billingOptions.terms.length === 0 ? (
              <p className="text-xs text-[var(--nexus-ink)]/75">
                Necesitas al menos un período académico activo y un estudiante registrado para emitir recibos.
              </p>
            ) : (
              <form onSubmit={handleEmitInvoice} className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label
                    htmlFor="emit-student"
                    className="font-semibold text-[var(--nexus-ink)]/80 block"
                  >
                    Estudiante
                  </label>
                  <select
                    id="emit-student"
                    required
                    value={emitStudentId}
                    onChange={(e) => setEmitStudentId(e.target.value)}
                    className="min-h-11 sm:min-h-9 w-full rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] px-3 text-[var(--nexus-ink)]"
                  >
                    {billingOptions.students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.fullName}
                        {st.documentId ? ` (${st.documentId})` : ''}
                      </option>
                    ))}
                  </select>
                  {selectedEmitStudent?.primaryGuardianName ? (
                    <span className="text-[11px] text-[var(--nexus-ink)]/65 block">
                      Representante vinculado: {selectedEmitStudent.primaryGuardianName}
                    </span>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="emit-term"
                      className="font-semibold text-[var(--nexus-ink)]/80 block"
                    >
                      Período
                    </label>
                    <select
                      id="emit-term"
                      required
                      value={emitTermId}
                      onChange={(e) => {
                        setEmitTermId(e.target.value);
                        setEmitSectionId('');
                      }}
                      className="min-h-11 sm:min-h-9 w-full rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] px-3 text-[var(--nexus-ink)]"
                    >
                      {billingOptions.terms.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.code} · {t.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="emit-section"
                      className="font-semibold text-[var(--nexus-ink)]/80 block"
                    >
                      Sección (opcional)
                    </label>
                    <select
                      id="emit-section"
                      value={emitSectionId}
                      onChange={(e) => setEmitSectionId(e.target.value)}
                      className="min-h-11 sm:min-h-9 w-full rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] px-3 text-[var(--nexus-ink)]"
                    >
                      <option value="">Sin sección específica</option>
                      {filteredSectionsForTerm.map((sec) => (
                        <option key={sec.id} value={sec.id}>
                          {sec.code} · {sec.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="emit-concept"
                      className="font-semibold text-[var(--nexus-ink)]/80 block"
                    >
                      Concepto
                    </label>
                    <select
                      id="emit-concept"
                      required
                      value={emitConcept}
                      onChange={(e) =>
                        setEmitConcept(e.target.value as TuitionConcept)
                      }
                      className="min-h-11 sm:min-h-9 w-full rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] px-3 text-[var(--nexus-ink)]"
                    >
                      {CONCEPT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="emit-month"
                      className="font-semibold text-[var(--nexus-ink)]/80 block"
                    >
                      Mes o cuota
                    </label>
                    <input
                      id="emit-month"
                      type="text"
                      required
                      value={emitBillingMonth}
                      onChange={(e) => setEmitBillingMonth(e.target.value)}
                      placeholder="Octubre 2026"
                      className="min-h-11 sm:min-h-9 w-full rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] px-3 text-[var(--nexus-ink)]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="emit-amount"
                      className="font-semibold text-[var(--nexus-ink)]/80 block"
                    >
                      Monto (USD)
                    </label>
                    <input
                      id="emit-amount"
                      type="number"
                      required
                      min={0}
                      step="0.01"
                      value={emitAmountUsd}
                      onChange={(e) => setEmitAmountUsd(e.target.value)}
                      placeholder="45.00"
                      className="min-h-11 sm:min-h-9 w-full rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] px-3 font-mono text-[var(--nexus-ink)]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="emit-due-date"
                      className="font-semibold text-[var(--nexus-ink)]/80 block"
                    >
                      Vencimiento
                    </label>
                    <input
                      id="emit-due-date"
                      type="date"
                      required
                      value={emitDueDate}
                      onChange={(e) => setEmitDueDate(e.target.value)}
                      className="min-h-11 sm:min-h-9 w-full rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] px-3 font-mono text-[var(--nexus-ink)]"
                    />
                  </div>
                </div>

                {activeBcvRate > 0 ? (
                  <p className="rounded-xl bg-[var(--nexus-ink)]/[0.04] px-3 py-2 font-mono text-[11px] text-[var(--nexus-ink)]/80 tabular-nums">
                    Equivalente referencial hoy: {formatBs(emitEquivalentBs)} Bs. (Tasa {formatRate(activeBcvRate)})
                  </p>
                ) : null}

                <input
                  type="text"
                  value={emitNotes}
                  onChange={(e) => setEmitNotes(e.target.value)}
                  placeholder="Observación opcional (ej. Pronto pago antes del día 5)"
                  aria-label="Observación opcional del recibo"
                  className="min-h-11 sm:min-h-9 w-full rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] px-3 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45"
                />

                <button
                  type="submit"
                  disabled={isStaffActionPending}
                  className="btn-obsidian min-h-11 w-full rounded-xl px-4 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isStaffActionPending ? 'Emitiendo recibo...' : 'Emitir recibo'}
                </button>
              </form>
            )}
          </section>
        </div>
      ) : null}

      {/* FAMILIA / REPRESENTANTE / ESTUDIANTE: Reporte directo en 1 paso + Lista de recibos */}
      {!isStaff ? (
        <div className="grid grid-cols-1 @3xl/workspace:grid-cols-12 gap-3.5 sm:gap-4">
          {/* Lista de recibos con CTA directo */}
          <section className="@3xl/workspace:col-span-7 card-glass rounded-2xl p-3 sm:p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--nexus-ink)]/10 pb-2.5">
              <div className="flex items-center gap-2">
                <Receipt
                  className="h-4 w-4 text-[var(--nexus-accent)]"
                  strokeWidth={1.75}
                />
                <h2 className="text-sm font-bold text-[var(--nexus-ink)]">
                  Recibos de mensualidad y solvencia
                </h2>
              </div>
              <span className="font-mono text-[11px] text-[var(--nexus-ink)]/70 tabular-nums">
                {visibleInvoices.length} recibos
              </span>
            </div>

            {visibleInvoices.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <EmptyStateSvg variant="orders" className="w-20 h-20 mx-auto" />
                <p className="text-xs text-[var(--nexus-ink)]/75">
                  Aún no tienes recibos de mensualidad emitidos para este período.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleInvoices.map((inv) => {
                  const statusMeta = INVOICE_STATUS_META[inv.status];
                  const rateUsed =
                    inv.bcvRateApplied ?? (activeBcvRate > 0 ? activeBcvRate : null);
                  const bsAmount =
                    inv.amountBs ??
                    (rateUsed !== null
                      ? calculateBsFromUsd(inv.amountUsd, rateUsed)
                      : null);
                  const isReportable =
                    inv.status === 'pending' || inv.status === 'failed';
                  const isSelectedForReport =
                    activeReportInvoice?.id === inv.id;

                  return (
                    <div
                      key={inv.id}
                      className={`rounded-xl border p-3.5 transition ${
                        isSelectedForReport
                          ? 'border-[var(--nexus-ink)] bg-[var(--nexus-surface)] shadow-sm'
                          : 'border-[var(--nexus-ink)]/10 bg-[var(--nexus-surface)]/85'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[var(--nexus-ink)]">
                              {inv.invoiceNumber}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                            <span className="font-medium text-[var(--nexus-ink)]/85">
                              {inv.studentName}
                            </span>
                          </div>
                          <p className="text-[var(--nexus-ink)]/85">
                            {TUITION_CONCEPT_LABELS[inv.concept]} · {inv.billingMonth} · Vence{' '}
                            <span className="font-mono">{formatIsoDateVe(inv.dueDate)}</span>
                          </p>
                          {inv.paymentReference ? (
                            <p className="font-mono text-[11px] text-[var(--nexus-ink)]/65">
                              {inv.paymentMethod
                                ? `${PAYMENT_METHOD_LABELS[inv.paymentMethod]} · `
                                : ''}
                              Ref. {inv.paymentReference}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                          <div className="text-left sm:text-right">
                            <span className="font-mono text-sm font-bold text-[var(--nexus-ink)] tabular-nums block">
                              ${formatUsd(inv.amountUsd)} USD
                            </span>
                            {bsAmount !== null ? (
                              <span className="font-mono text-[11px] text-[var(--nexus-ink)]/70 tabular-nums block">
                                {formatBs(bsAmount)} Bs.
                              </span>
                            ) : null}
                          </div>

                          {isReportable && canReportPayments ? (
                            <button
                              type="button"
                              onClick={() => setSelectedReportInvoiceId(inv.id)}
                              className={`min-h-11 sm:min-h-8 rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                                isSelectedForReport
                                  ? 'btn-obsidian'
                                  : 'btn-glass'
                              }`}
                            >
                              {isSelectedForReport
                                ? 'Seleccionado'
                                : 'Reportar pago'}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Portal de reporte en 1 paso (sin WhatsApp) */}
          <section className="@3xl/workspace:col-span-5 card-glass rounded-2xl p-3 sm:p-3.5 space-y-3">
            <div className="flex items-center gap-2 border-b border-[var(--nexus-ink)]/10 pb-2.5">
              <Smartphone
                className="h-4 w-4 text-[var(--nexus-accent)]"
                strokeWidth={1.75}
              />
              <h2 className="text-sm font-bold text-[var(--nexus-ink)]">
                Reportar pago directo
              </h2>
            </div>

            {reportFeedback ? (
              <div
                role="status"
                className={`rounded-xl border px-3 py-2.5 text-xs font-medium text-[var(--nexus-ink)] ${
                  reportFeedback.type === 'ok'
                    ? 'border-emerald-500/30 bg-emerald-500/15'
                    : 'border-rose-500/30 bg-rose-500/15'
                }`}
              >
                {reportFeedback.text}
              </div>
            ) : null}

            {!canReportPayments ? (
              <p className="text-xs text-[var(--nexus-ink)]/75">
                Tu perfil actual es de consulta. Los pagos se reportan desde la cuenta del representante o estudiante.
              </p>
            ) : reportableInvoices.length === 0 || !activeReportInvoice ? (
              <div className="py-6 text-center space-y-2">
                <Wallet
                  className="h-7 w-7 mx-auto text-emerald-600/80"
                  strokeWidth={1.5}
                />
                <p className="text-xs font-medium text-[var(--nexus-ink)]">
                  No tienes recibos pendientes por reportar.
                </p>
                <p className="text-[11px] text-[var(--nexus-ink)]/70">
                  Cuando coordinación emita una nueva mensualidad aparecerá aquí para reportar tu referencia en un paso.
                </p>
              </div>
            ) : (
              <form onSubmit={handleReportPayment} className="space-y-3.5 text-xs">
                <div className="space-y-1">
                  <label
                    htmlFor="report-invoice-select"
                    className="font-semibold text-[var(--nexus-ink)]/80 block"
                  >
                    Recibo a pagar
                  </label>
                  <select
                    id="report-invoice-select"
                    value={activeReportInvoice.id}
                    onChange={(e) => setSelectedReportInvoiceId(e.target.value)}
                    className="min-h-11 sm:min-h-9 w-full rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] px-3 text-[var(--nexus-ink)]"
                  >
                    {reportableInvoices.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} · {TUITION_CONCEPT_LABELS[inv.concept]} ({inv.billingMonth}) — ${formatUsd(inv.amountUsd)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Monto exacto en Bs. al BCV */}
                <div className="rounded-xl border border-[var(--nexus-ink)]/10 bg-[var(--nexus-ink)]/[0.04] p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--nexus-ink)]/70">
                      Monto en divisas
                    </span>
                    <span className="font-mono font-bold text-[var(--nexus-ink)] tabular-nums">
                      ${formatUsd(activeReportInvoice.amountUsd)} USD
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--nexus-ink)]/70">
                      Total en bolívares (BCV)
                    </span>
                    <span className="font-mono font-bold text-[var(--nexus-ink)] tabular-nums">
                      {activeBcvRate > 0
                        ? `${formatBs(calculateBsFromUsd(activeReportInvoice.amountUsd, activeBcvRate))} Bs.`
                        : 'Sin tasa BCV'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="font-semibold text-[var(--nexus-ink)]/80 block">
                    Medio de pago
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {REPORTABLE_METHODS.map((method) => {
                      const active = reportMethod === method.value;
                      return (
                        <button
                          key={method.value}
                          type="button"
                          onClick={() => setReportMethod(method.value)}
                          className={`min-h-11 sm:min-h-9 rounded-xl border px-3 py-2 text-left text-xs transition cursor-pointer ${
                            active
                              ? 'border-[var(--nexus-ink)] bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-semibold'
                              : 'border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] text-[var(--nexus-ink)]/85 hover:border-[var(--nexus-ink)]/30'
                          }`}
                        >
                          {method.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-[var(--nexus-ink)]/65">
                    {activeMethodMeta.hint}
                  </p>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="report-reference"
                    className="font-semibold text-[var(--nexus-ink)]/80 block"
                  >
                    Número de referencia o confirmación
                  </label>
                  <input
                    id="report-reference"
                    type="text"
                    required
                    minLength={3}
                    value={reportReference}
                    onChange={(e) => setReportReference(e.target.value)}
                    placeholder="Ej. 00481927"
                    className="min-h-11 sm:min-h-9 w-full rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] px-3 font-mono text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 focus:border-[var(--nexus-ink)] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="report-receipt-url"
                    className="font-semibold text-[var(--nexus-ink)]/80 block"
                  >
                    Enlace al comprobante (opcional)
                  </label>
                  <input
                    id="report-receipt-url"
                    type="text"
                    value={reportReceiptUrl}
                    onChange={(e) => setReportReceiptUrl(e.target.value)}
                    placeholder="https://..."
                    className="min-h-11 sm:min-h-9 w-full rounded-xl border border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)] px-3 text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 focus:border-[var(--nexus-ink)] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isReportPending || activeBcvRate <= 0}
                  className="btn-obsidian min-h-11 w-full rounded-full px-4 text-xs font-bold cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isReportPending
                    ? 'Enviando reporte...'
                    : 'Enviar reporte de pago'}
                </button>
              </form>
            )}
          </section>
        </div>
      ) : null}

      {/* Planilla de Solvencia y Mensualidades BCV (11px compacto + .xlsx/.csv/PDF) */}
      <NexusDataGrid
        title="Planilla de Solvencia y Mensualidades BCV"
        subtitle={
          latestBcvRate
            ? `Referencia oficial: ${formatRate(latestBcvRate.usdToBs)} Bs./USD (${formatIsoDateVe(latestBcvRate.rateDate)})`
            : 'Registra la tasa oficial BCV del día para calcular los montos en bolívares'
        }
        primaryColumnLabel="Estudiante / Recibo"
        summaryColumnLabel="Solvencia"
        columns={gridColumns}
        rows={gridRows}
        initialDensity="compact"
        readOnly={true}
        searchPlaceholder="Buscar por estudiante o número de recibo"
        emptyTitle="Aún no hay recibos de mensualidad registrados"
        emptyDescription={
          isStaff
            ? 'Emite el primer recibo de inscripción o mensualidad arriba para llevar la planilla de solvencia.'
            : 'Cuando coordinación emita tus recibos de mensualidad aparecerán aquí con su equivalente en bolívares.'
        }
        exportFilename="planilla-solvencia-mensualidades-bcv"
        exportSheetName="Solvencia BCV"
      />
    </div>
  );
}
