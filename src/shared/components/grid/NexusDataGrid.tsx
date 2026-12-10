'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Lock,
  MessageSquare,
  Printer,
  RotateCcw,
  Save,
  Search,
  Share2,
  X,
} from 'lucide-react';
import {
  downloadCsvWithBom,
  downloadXlsxWorkbook,
  type SpreadsheetCellValue,
} from '@/shared/lib/export/spreadsheetExport';

export type NexusGridColumnKind = 'text' | 'number' | 'select' | 'computed';

export interface NexusGridSelectOption {
  value: string;
  label: string;
  shortLabel?: string;
}

export interface NexusGridColumn {
  key: string;
  label: string;
  subLabel?: string;
  kind: NexusGridColumnKind;
  widthClass?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: Array<NexusGridSelectOption>;
  editable?: boolean;
  sticky?: boolean;
}

export type NexusGridCellValue = string | number | null;
export type NexusGridSummaryTone = 'pass' | 'warn' | 'fail' | 'neutral';

export interface NexusGridRow {
  id: string;
  primaryLabel: string;
  secondaryLabel?: string;
  cells: Record<string, NexusGridCellValue>;
  computedSummary?: {
    label: string;
    tone?: NexusGridSummaryTone;
  };
}

export type NexusGridFeedbackVisibility = 'internal' | 'family';

export interface NexusGridCellFeedback {
  id: string;
  authorName: string;
  body: string;
  visibility: NexusGridFeedbackVisibility;
  createdAt: string;
  isResolved?: boolean;
}

export type NexusGridFeedbackMap = Record<string, Array<NexusGridCellFeedback>>;

export interface NexusGridChange {
  rowId: string;
  colKey: string;
  value: NexusGridCellValue;
}

export interface NexusGridActionResponse {
  success: boolean;
  message?: string;
}

export interface NexusGridFeedbackPayload {
  rowId: string;
  colKey: string;
  body: string;
  visibility: NexusGridFeedbackVisibility;
}

export type NexusGridDensity = 'compact' | 'comfortable';

export interface NexusDataGridProps {
  title?: string;
  subtitle?: string;
  primaryColumnLabel?: string;
  summaryColumnLabel?: string;
  columns: Array<NexusGridColumn>;
  rows: Array<NexusGridRow>;
  feedbackMap?: NexusGridFeedbackMap;
  initialDensity?: NexusGridDensity;
  readOnly?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  searchPlaceholder?: string;
  exportFilename?: string;
  exportSheetName?: string;
  onSaveBatch?: (changes: Array<NexusGridChange>) => Promise<NexusGridActionResponse>;
  onAddFeedback?: (payload: NexusGridFeedbackPayload) => Promise<NexusGridActionResponse>;
  onShare?: () => void;
  onPrintPdf?: () => void;
}

interface ActivePopoverState {
  rowId: string;
  rowLabel: string;
  colKey: string;
  colLabel: string;
  top: number;
  left: number;
}

function makeCellKey(rowId: string, colKey: string): string {
  return `${rowId}:${colKey}`;
}

function formatFeedbackDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Caracas',
  }).format(parsed);
}

function getSummaryToneClasses(tone: NexusGridSummaryTone | undefined): string {
  switch (tone) {
    case 'pass':
      return 'border-emerald-700/20 bg-emerald-50 text-emerald-900';
    case 'warn':
      return 'border-amber-700/25 bg-amber-50 text-amber-950';
    case 'fail':
      return 'border-rose-700/25 bg-rose-50 text-rose-900';
    case 'neutral':
    default:
      return 'border-[color-mix(in_srgb,var(--nexus-ink)_14%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_75%,var(--nexus-surface))] text-[var(--nexus-ink)]';
  }
}

function isOutOfRange(col: NexusGridColumn, value: NexusGridCellValue): boolean {
  if (col.kind !== 'number' || typeof value !== 'number') {
    return false;
  }
  if (col.min !== undefined && value < col.min) {
    return true;
  }
  if (col.max !== undefined && value > col.max) {
    return true;
  }
  return false;
}

export function NexusDataGrid({
  title,
  subtitle,
  primaryColumnLabel = 'Estudiante',
  summaryColumnLabel = 'Promedio',
  columns,
  rows,
  feedbackMap,
  initialDensity = 'compact',
  readOnly = false,
  emptyTitle = 'Aún no hay registros en esta hoja',
  emptyDescription = 'Cuando existan estudiantes o evaluaciones registradas aparecerán aquí para editar o consultar.',
  searchPlaceholder = 'Buscar estudiante (ej. María Pérez)',
  exportFilename = 'nexus-registro',
  exportSheetName = 'Registro',
  onSaveBatch,
  onAddFeedback,
  onShare,
  onPrintPdf,
}: NexusDataGridProps) {
  const [density, setDensity] = useState<NexusGridDensity>(initialDensity);
  const [searchQuery, setSearchQuery] = useState('');
  const [draftValues, setDraftValues] = useState<Record<string, NexusGridCellValue>>({});
  const [focusedCellKey, setFocusedCellKey] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isDownloadOpen, setIsDownloadOpen] = useState(false);
  const [popover, setPopover] = useState<ActivePopoverState | null>(null);
  const [feedbackBody, setFeedbackBody] = useState('');
  const [feedbackVisibility, setFeedbackVisibility] =
    useState<NexusGridFeedbackVisibility>('family');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [localFeedback, setLocalFeedback] = useState<NexusGridFeedbackMap>({});

  const [isSaving, startSaveTransition] = useTransition();
  const [isSubmittingFeedback, startFeedbackTransition] = useTransition();

  const cellInputRefs = useRef<Map<string, HTMLInputElement | HTMLSelectElement>>(new Map());
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const registerCellRef = useCallback(
    (key: string) => (node: HTMLInputElement | HTMLSelectElement | null) => {
      if (node) {
        cellInputRefs.current.set(key, node);
      } else {
        cellInputRefs.current.delete(key);
      }
    },
    [],
  );

  const rowLookup = useMemo(() => {
    const map = new Map<string, NexusGridRow>();
    for (const row of rows) {
      map.set(row.id, row);
    }
    return map;
  }, [rows]);

  const hasSummaryColumn = useMemo(
    () => rows.some((row) => row.computedSummary !== undefined),
    [rows],
  );

  const filteredRows = useMemo(() => {
    const needle = searchQuery.trim().toLocaleLowerCase('es-VE');
    if (!needle) {
      return rows;
    }
    return rows.filter((row) => {
      const primaryMatch = row.primaryLabel.toLocaleLowerCase('es-VE').includes(needle);
      const secondaryMatch = row.secondaryLabel
        ? row.secondaryLabel.toLocaleLowerCase('es-VE').includes(needle)
        : false;
      return primaryMatch || secondaryMatch;
    });
  }, [rows, searchQuery]);

  const editableColumns = useMemo(
    () =>
      columns.filter(
        (col) => !readOnly && col.kind !== 'computed' && col.editable !== false,
      ),
    [columns, readOnly],
  );

  const editableColIndexByKey = useMemo(() => {
    const map = new Map<string, number>();
    editableColumns.forEach((col, index) => {
      map.set(col.key, index);
    });
    return map;
  }, [editableColumns]);

  const getCellValue = useCallback(
    (row: NexusGridRow, colKey: string): NexusGridCellValue => {
      const cellKey = makeCellKey(row.id, colKey);
      if (Object.prototype.hasOwnProperty.call(draftValues, cellKey)) {
        return draftValues[cellKey] ?? null;
      }
      return row.cells[colKey] ?? null;
    },
    [draftValues],
  );

  const isCellDirty = useCallback(
    (rowId: string, colKey: string): boolean => {
      return Object.prototype.hasOwnProperty.call(draftValues, makeCellKey(rowId, colKey));
    },
    [draftValues],
  );

  const pendingChanges = useMemo<Array<NexusGridChange>>(() => {
    const list: Array<NexusGridChange> = [];
    for (const [key, value] of Object.entries(draftValues)) {
      const separatorIdx = key.indexOf(':');
      if (separatorIdx <= 0) {
        continue;
      }
      const rowId = key.slice(0, separatorIdx);
      const colKey = key.slice(separatorIdx + 1);
      list.push({ rowId, colKey, value });
    }
    return list;
  }, [draftValues]);

  const hasInvalidDrafts = useMemo(() => {
    for (const change of pendingChanges) {
      const col = columns.find((item) => item.key === change.colKey);
      if (col && isOutOfRange(col, change.value)) {
        return true;
      }
    }
    return false;
  }, [columns, pendingChanges]);

  const updateDraftCell = useCallback(
    (rowId: string, colKey: string, nextValue: NexusGridCellValue) => {
      const cellKey = makeCellKey(rowId, colKey);
      const baseValue = rowLookup.get(rowId)?.cells[colKey] ?? null;
      setStatusMessage(null);

      setDraftValues((prev) => {
        const next = { ...prev };
        if (Object.is(nextValue, baseValue) || nextValue === baseValue) {
          delete next[cellKey];
        } else {
          next[cellKey] = nextValue;
        }
        return next;
      });
    },
    [rowLookup],
  );

  const focusEditableCell = useCallback(
    (targetRowIdx: number, targetEditableColIdx: number): boolean => {
      if (
        targetRowIdx < 0 ||
        targetRowIdx >= filteredRows.length ||
        targetEditableColIdx < 0 ||
        targetEditableColIdx >= editableColumns.length
      ) {
        return false;
      }
      const targetRow = filteredRows[targetRowIdx];
      const targetCol = editableColumns[targetEditableColIdx];
      if (!targetRow || !targetCol) {
        return false;
      }
      const key = makeCellKey(targetRow.id, targetCol.key);
      const element = cellInputRefs.current.get(key);
      if (!element) {
        return false;
      }
      element.focus();
      if (element instanceof HTMLInputElement && element.type === 'text') {
        element.select();
      }
      return true;
    },
    [editableColumns, filteredRows],
  );

  const handleCellKeyDown = useCallback(
    (
      event: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
      rowIdx: number,
      colKey: string,
    ) => {
      const editableColIdx = editableColIndexByKey.get(colKey);
      if (editableColIdx === undefined) {
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        event.currentTarget.blur();
        setFocusedCellKey(null);
        return;
      }

      if (event.key === 'Enter') {
        event.preventDefault();
        const nextRowIdx = event.shiftKey ? rowIdx - 1 : rowIdx + 1;
        focusEditableCell(nextRowIdx, editableColIdx);
        return;
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        focusEditableCell(rowIdx + 1, editableColIdx);
        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        focusEditableCell(rowIdx - 1, editableColIdx);
        return;
      }

      if (event.key === 'Tab') {
        if (event.shiftKey) {
          if (editableColIdx > 0) {
            event.preventDefault();
            focusEditableCell(rowIdx, editableColIdx - 1);
          } else if (rowIdx > 0) {
            event.preventDefault();
            focusEditableCell(rowIdx - 1, editableColumns.length - 1);
          }
        } else {
          if (editableColIdx + 1 < editableColumns.length) {
            event.preventDefault();
            focusEditableCell(rowIdx, editableColIdx + 1);
          } else if (rowIdx + 1 < filteredRows.length) {
            event.preventDefault();
            focusEditableCell(rowIdx + 1, 0);
          }
        }
        return;
      }

      if (event.currentTarget instanceof HTMLSelectElement) {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          focusEditableCell(rowIdx, editableColIdx - 1);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          focusEditableCell(rowIdx, editableColIdx + 1);
        }
      } else if (
        event.currentTarget instanceof HTMLInputElement &&
        event.currentTarget.type === 'text'
      ) {
        const { selectionStart, selectionEnd, value } = event.currentTarget;
        if (event.key === 'ArrowLeft' && selectionStart === 0 && selectionEnd === 0) {
          event.preventDefault();
          focusEditableCell(rowIdx, editableColIdx - 1);
        } else if (
          event.key === 'ArrowRight' &&
          selectionStart === value.length &&
          selectionEnd === value.length
        ) {
          event.preventDefault();
          focusEditableCell(rowIdx, editableColIdx + 1);
        }
      }
    },
    [editableColIndexByKey, editableColumns.length, filteredRows.length, focusEditableCell],
  );

  const handleSaveBatch = useCallback(() => {
    if (!onSaveBatch || pendingChanges.length === 0) {
      return;
    }
    if (hasInvalidDrafts) {
      setStatusMessage({
        kind: 'error',
        text: 'Corrige los valores fuera de rango antes de guardar.',
      });
      return;
    }
    startSaveTransition(async () => {
      try {
        const result = await onSaveBatch(pendingChanges);
        if (result.success) {
          setDraftValues({});
          setStatusMessage({
            kind: 'success',
            text: result.message ?? 'Cambios guardados.',
          });
        } else {
          setStatusMessage({
            kind: 'error',
            text:
              result.message ??
              'No se pudieron guardar los cambios. Revisa tu conexión e intenta de nuevo.',
          });
        }
      } catch {
        setStatusMessage({
          kind: 'error',
          text: 'No se pudieron guardar los cambios. Revisa tu conexión e intenta de nuevo.',
        });
      }
    });
  }, [hasInvalidDrafts, onSaveBatch, pendingChanges]);

  const handleDiscard = useCallback(() => {
    setDraftValues({});
    setStatusMessage(null);
  }, []);

  const getMergedFeedback = useCallback(
    (rowId: string, colKey: string): Array<NexusGridCellFeedback> => {
      const key = makeCellKey(rowId, colKey);
      const serverItems = feedbackMap?.[key] ?? [];
      const localItems = localFeedback[key] ?? [];
      if (localItems.length === 0) {
        return serverItems;
      }
      const existingSignatures = new Set(
        serverItems.map((item) => `${item.visibility}:${item.body.trim()}`),
      );
      const pendingLocal = localItems.filter(
        (item) => !existingSignatures.has(`${item.visibility}:${item.body.trim()}`),
      );
      return [...serverItems, ...pendingLocal];
    },
    [feedbackMap, localFeedback],
  );

  const openFeedbackPopover = useCallback(
    (
      triggerEl: HTMLElement,
      row: NexusGridRow,
      col: NexusGridColumn,
    ) => {
      const rect = triggerEl.getBoundingClientRect();
      const popoverWidth = 320;
      const popoverEstimatedHeight = 320;
      const margin = 12;

      const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800;

      let left = rect.right - popoverWidth;
      if (left < margin) {
        left = Math.min(rect.left, viewportW - popoverWidth - margin);
      }
      left = Math.max(margin, Math.min(left, viewportW - popoverWidth - margin));

      let top = rect.bottom + 6;
      if (top + popoverEstimatedHeight > viewportH - margin) {
        top = Math.max(margin, rect.top - popoverEstimatedHeight - 6);
      }

      setFeedbackBody('');
      setFeedbackError(null);
      setPopover({
        rowId: row.id,
        rowLabel: row.primaryLabel,
        colKey: col.key,
        colLabel: col.label,
        top,
        left,
      });
    },
    [],
  );

  const handleSubmitFeedback = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!popover || !onAddFeedback) {
        return;
      }
      const trimmed = feedbackBody.trim();
      if (!trimmed) {
        setFeedbackError('Escribe una observación antes de guardar.');
        return;
      }

      const targetRowId = popover.rowId;
      const targetColKey = popover.colKey;
      const targetVisibility = feedbackVisibility;

      setFeedbackError(null);
      startFeedbackTransition(async () => {
        try {
          const response = await onAddFeedback({
            rowId: targetRowId,
            colKey: targetColKey,
            body: trimmed,
            visibility: targetVisibility,
          });
          if (response.success) {
            const key = makeCellKey(targetRowId, targetColKey);
            const optimisticEntry: NexusGridCellFeedback = {
              id: `local-${Date.now()}`,
              authorName: 'Tú',
              body: trimmed,
              visibility: targetVisibility,
              createdAt: new Date().toISOString(),
              isResolved: false,
            };
            setLocalFeedback((prev) => ({
              ...prev,
              [key]: [...(prev[key] ?? []), optimisticEntry],
            }));
            setFeedbackBody('');
          } else {
            setFeedbackError(
              response.message ?? 'No se pudo guardar la nota. Intenta de nuevo.',
            );
          }
        } catch {
          setFeedbackError('No se pudo guardar la nota. Intenta de nuevo.');
        }
      });
    },
    [feedbackBody, feedbackVisibility, onAddFeedback, popover],
  );

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) {
        return;
      }
      if (
        isDownloadOpen &&
        downloadMenuRef.current &&
        !downloadMenuRef.current.contains(target)
      ) {
        setIsDownloadOpen(false);
      }
      if (popover && popoverRef.current && !popoverRef.current.contains(target)) {
        const targetEl = target instanceof HTMLElement ? target : null;
        if (!targetEl?.closest('[data-grid-feedback-trigger="true"]')) {
          setPopover(null);
        }
      }
    };

    const handleGlobalEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsDownloadOpen(false);
        setPopover(null);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleGlobalEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleGlobalEscape);
    };
  }, [isDownloadOpen, popover]);

  const buildExportPayload = useCallback(() => {
    const headers: string[] = [
      primaryColumnLabel,
      ...columns.map((col) => (col.subLabel ? `${col.label} (${col.subLabel})` : col.label)),
    ];
    if (hasSummaryColumn) {
      headers.push(summaryColumnLabel);
    }

    const dataRows: Array<Array<SpreadsheetCellValue>> = filteredRows.map((row) => {
      const cells: Array<SpreadsheetCellValue> = [row.primaryLabel];
      for (const col of columns) {
        const raw = getCellValue(row, col.key);
        if (col.kind === 'select' && typeof raw === 'string' && col.options) {
          const matched = col.options.find((opt) => opt.value === raw);
          cells.push(matched ? matched.label : raw);
        } else {
          cells.push(raw ?? null);
        }
      }
      if (hasSummaryColumn) {
        cells.push(row.computedSummary?.label ?? null);
      }
      return cells;
    });

    return { headers, dataRows };
  }, [
    columns,
    filteredRows,
    getCellValue,
    hasSummaryColumn,
    primaryColumnLabel,
    summaryColumnLabel,
  ]);

  const handleDownloadXlsx = useCallback(() => {
    const { headers, dataRows } = buildExportPayload();
    downloadXlsxWorkbook(exportFilename, exportSheetName, headers, dataRows);
    setIsDownloadOpen(false);
  }, [buildExportPayload, exportFilename, exportSheetName]);

  const handleDownloadCsv = useCallback(() => {
    const { headers, dataRows } = buildExportPayload();
    downloadCsvWithBom(exportFilename, headers, dataRows);
    setIsDownloadOpen(false);
  }, [buildExportPayload, exportFilename]);

  const handlePrint = useCallback(() => {
    setIsDownloadOpen(false);
    if (onPrintPdf) {
      onPrintPdf();
      return;
    }
    if (typeof window !== 'undefined') {
      window.print();
    }
  }, [onPrintPdf]);

  const isCompact = density === 'compact';
  const rowHeightClass = isCompact ? 'h-8' : 'h-10';
  const cellTextClass = isCompact ? 'text-[11px]' : 'text-[12px]';
  const headerTextClass = isCompact ? 'text-[10.5px]' : 'text-[11px]';
  const cellPadClass = isCompact ? 'px-2 py-0.5' : 'px-2.5 py-1';
  const dirtyCount = pendingChanges.length;

  const activePopoverFeedbacks = popover
    ? getMergedFeedback(popover.rowId, popover.colKey)
    : [];

  return (
    <section
      className="@container/grid w-full min-w-0 rounded-2xl border border-[color-mix(in_srgb,var(--nexus-ink)_10%,transparent)] bg-[var(--nexus-surface)] text-[var(--nexus-ink)] shadow-[0_10px_35px_-12px_color-mix(in_srgb,var(--nexus-ink)_10%,transparent)]"
      aria-label={title ?? 'Hoja de registro'}
    >
      {/* Cabecera y barra de herramientas */}
      <div className="flex flex-col gap-2.5 border-b border-[color-mix(in_srgb,var(--nexus-ink)_9%,transparent)] px-3 py-2 @lg/grid:flex-row @lg/grid:items-center @lg/grid:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5">
          {title ? (
            <h2 className="truncate text-sm font-semibold tracking-tight text-[var(--nexus-ink)]">
              {title}
            </h2>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 text-xs text-[color-mix(in_srgb,var(--nexus-ink)_62%,transparent)]">
            {subtitle ? <span>{subtitle}</span> : null}
            <span className="font-mono text-[11px] tabular-nums">
              {searchQuery.trim()
                ? `${filteredRows.length} de ${rows.length} registros`
                : `${rows.length} registros`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Búsqueda instantánea */}
          <div className="relative min-w-[160px] flex-1 @md/grid:w-52 @md/grid:flex-none">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[color-mix(in_srgb,var(--nexus-ink)_48%,transparent)]"
              strokeWidth={1.65}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Buscar en la tabla"
              className="min-h-10 w-full rounded-lg border border-[color-mix(in_srgb,var(--nexus-ink)_14%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_55%,var(--nexus-surface))] pr-7 pl-8 text-xs text-[var(--nexus-ink)] placeholder:text-[color-mix(in_srgb,var(--nexus-ink)_45%,transparent)] focus:border-[var(--nexus-accent)] focus:bg-[var(--nexus-surface)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--nexus-accent)_20%,transparent)] focus:outline-none @md/grid:min-h-8"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-1 text-[color-mix(in_srgb,var(--nexus-ink)_55%,transparent)] hover:bg-[color-mix(in_srgb,var(--nexus-ink)_8%,transparent)] hover:text-[var(--nexus-ink)]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            ) : null}
          </div>

          {/* Selector de densidad 11px / 12px */}
          <div
            role="group"
            aria-label="Densidad de filas"
            className="inline-flex min-h-10 items-center rounded-lg border border-[color-mix(in_srgb,var(--nexus-ink)_14%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_60%,var(--nexus-surface))] p-0.5 @md/grid:min-h-8"
          >
            <button
              type="button"
              onClick={() => setDensity('compact')}
              aria-pressed={isCompact}
              aria-label="Densidad compacta de 11px"
              className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums transition-colors ${
                isCompact
                  ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-xs'
                  : 'text-[color-mix(in_srgb,var(--nexus-ink)_65%,transparent)] hover:text-[var(--nexus-ink)]'
              }`}
            >
              11px
            </button>
            <button
              type="button"
              onClick={() => setDensity('comfortable')}
              aria-pressed={!isCompact}
              aria-label="Densidad cómoda de 12px"
              className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums transition-colors ${
                !isCompact
                  ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-xs'
                  : 'text-[color-mix(in_srgb,var(--nexus-ink)_65%,transparent)] hover:text-[var(--nexus-ink)]'
              }`}
            >
              12px
            </button>
          </div>

          {/* Menú Descargar (.xlsx, .csv, Imprimir / PDF) */}
          <div ref={downloadMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsDownloadOpen((prev) => !prev)}
              aria-expanded={isDownloadOpen}
              aria-haspopup="menu"
              className="btn-glass inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium @md/grid:min-h-8"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.65} />
              <span>Descargar</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  isDownloadOpen ? 'rotate-180' : ''
                }`}
                strokeWidth={1.65}
              />
            </button>

            {isDownloadOpen ? (
              <div
                role="menu"
                className="overscroll-contain absolute right-0 z-40 mt-1.5 w-52 rounded-xl border border-[color-mix(in_srgb,var(--nexus-ink)_12%,transparent)] bg-[var(--nexus-surface)] p-1.5 shadow-[0_18px_40px_-12px_color-mix(in_srgb,var(--nexus-ink)_22%,transparent)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleDownloadXlsx}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--nexus-ink)] transition-colors hover:bg-[color-mix(in_srgb,var(--nexus-bg)_85%,var(--nexus-surface))]"
                >
                  <FileSpreadsheet
                    className="h-4 w-4 text-[var(--nexus-accent)]"
                    strokeWidth={1.65}
                  />
                  <span>Libro Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleDownloadCsv}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--nexus-ink)] transition-colors hover:bg-[color-mix(in_srgb,var(--nexus-bg)_85%,var(--nexus-surface))]"
                >
                  <FileText
                    className="h-4 w-4 text-[color-mix(in_srgb,var(--nexus-ink)_72%,transparent)]"
                    strokeWidth={1.65}
                  />
                  <span>Hoja CSV (.csv)</span>
                </button>
                <div className="my-1 border-t border-[color-mix(in_srgb,var(--nexus-ink)_8%,transparent)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={handlePrint}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--nexus-ink)] transition-colors hover:bg-[color-mix(in_srgb,var(--nexus-bg)_85%,var(--nexus-surface))]"
                >
                  <Printer
                    className="h-4 w-4 text-[color-mix(in_srgb,var(--nexus-ink)_72%,transparent)]"
                    strokeWidth={1.65}
                  />
                  <span>Imprimir / PDF</span>
                </button>
              </div>
            ) : null}
          </div>

          {/* CTA Compartir */}
          {onShare ? (
            <button
              type="button"
              onClick={onShare}
              className="btn-glass inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium @md/grid:min-h-8"
            >
              <Share2 className="h-3.5 w-3.5" strokeWidth={1.65} />
              <span>Compartir</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Barra de cambios pendientes / estado de guardado */}
      {(dirtyCount > 0 || statusMessage !== null) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color-mix(in_srgb,var(--nexus-ink)_9%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_65%,var(--nexus-surface))] px-3 py-1.5">
          <div className="flex flex-wrap items-center gap-2">
            {dirtyCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,var(--nexus-accent)_35%,transparent)] bg-[color-mix(in_srgb,var(--nexus-accent)_12%,var(--nexus-surface))] px-2.5 py-0.5 text-[11px] font-medium text-[var(--nexus-ink)] tabular-nums">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--nexus-accent)]" />
                {dirtyCount === 1
                  ? '1 cambio sin guardar'
                  : `${dirtyCount} cambios sin guardar`}
              </span>
            ) : null}

            {statusMessage ? (
              <span
                role="status"
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  statusMessage.kind === 'error'
                    ? 'text-rose-700'
                    : 'text-emerald-800'
                }`}
              >
                {statusMessage.kind === 'error' ? (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                ) : (
                  <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.7} />
                )}
                <span>{statusMessage.text}</span>
              </span>
            ) : null}
          </div>

          {dirtyCount > 0 ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDiscard}
                disabled={isSaving}
                className="btn-glass inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium disabled:opacity-50 @md/grid:min-h-8"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.65} />
                <span>Descartar</span>
              </button>

              {onSaveBatch ? (
                <button
                  type="button"
                  onClick={handleSaveBatch}
                  disabled={isSaving || hasInvalidDrafts}
                  className="btn-obsidian inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-55 @md/grid:min-h-8"
                >
                  <Save className="h-3.5 w-3.5" strokeWidth={1.65} />
                  <span>
                    {isSaving
                      ? 'Guardando...'
                      : `Guardar cambios (${dirtyCount})`}
                  </span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      )}

      {/* Contenedor tabular con scroll contenido */}
      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-7 text-center">
          <p className="text-sm font-medium text-[var(--nexus-ink)]">{emptyTitle}</p>
          <p className="max-w-prose text-xs text-[color-mix(in_srgb,var(--nexus-ink)_62%,transparent)]">
            {emptyDescription}
          </p>
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2.5 px-4 py-7 text-center">
          <p className="text-xs text-[color-mix(in_srgb,var(--nexus-ink)_72%,transparent)]">
            No hay coincidencias para &ldquo;{searchQuery.trim()}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="btn-glass inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium @md/grid:min-h-8"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.65} />
            <span>Limpiar búsqueda</span>
          </button>
        </div>
      ) : (
        <div className="relative w-full max-h-[min(68dvh,560px)] overflow-auto overscroll-contain">
          <table className="w-full border-separate border-spacing-0 text-left">
            <thead>
              <tr>
                {/* Columna fija izquierda (Estudiante) */}
                <th
                  scope="col"
                  className={`sticky top-0 left-0 z-20 min-w-[190px] border-r border-b border-[color-mix(in_srgb,var(--nexus-ink)_12%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_88%,var(--nexus-surface))] px-3 py-2 text-left font-semibold tracking-tight text-[var(--nexus-ink)] shadow-[4px_0_12px_-8px_color-mix(in_srgb,var(--nexus-ink)_20%,transparent)] backdrop-blur-md ${headerTextClass}`}
                >
                  <span>{primaryColumnLabel}</span>
                </th>

                {columns.map((col, colIdx) => {
                  const isTrailingSticky =
                    Boolean(col.sticky) &&
                    colIdx === columns.length - 1 &&
                    !hasSummaryColumn;
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      className={`sticky top-0 ${
                        isTrailingSticky ? 'right-0 z-20 border-l' : 'z-10'
                      } border-r border-b border-[color-mix(in_srgb,var(--nexus-ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_88%,var(--nexus-surface))] px-2.5 py-2 font-semibold tracking-tight text-[var(--nexus-ink)] backdrop-blur-md ${
                        col.kind === 'number' || col.kind === 'computed'
                          ? 'text-right'
                          : 'text-left'
                      } ${col.widthClass ?? 'min-w-[96px]'} ${headerTextClass}`}
                    >
                      <div className="flex flex-col leading-tight">
                        <span className="truncate">{col.label}</span>
                        {col.subLabel ? (
                          <span className="truncate font-mono text-[10px] font-normal text-[color-mix(in_srgb,var(--nexus-ink)_56%,transparent)] tabular-nums">
                            {col.subLabel}
                          </span>
                        ) : null}
                      </div>
                    </th>
                  );
                })}

                {hasSummaryColumn ? (
                  <th
                    scope="col"
                    className={`sticky top-0 right-0 z-20 min-w-[104px] border-b border-l border-[color-mix(in_srgb,var(--nexus-ink)_12%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_88%,var(--nexus-surface))] px-3 py-2 text-right font-semibold tracking-tight text-[var(--nexus-ink)] shadow-[-4px_0_12px_-8px_color-mix(in_srgb,var(--nexus-ink)_16%,transparent)] backdrop-blur-md ${headerTextClass}`}
                  >
                    <span>{summaryColumnLabel}</span>
                  </th>
                ) : null}
              </tr>
            </thead>

            <tbody>
              {filteredRows.map((row, rowIdx) => (
                <tr
                  key={row.id}
                  className={`group transition-colors hover:bg-[color-mix(in_srgb,var(--nexus-bg)_55%,var(--nexus-surface))] ${rowHeightClass}`}
                >
                  {/* Celda fija izquierda */}
                  <th
                    scope="row"
                    className={`sticky left-0 z-10 border-r border-b border-[color-mix(in_srgb,var(--nexus-ink)_10%,transparent)] bg-[var(--nexus-surface)] px-3 py-1 text-left font-normal shadow-[4px_0_12px_-8px_color-mix(in_srgb,var(--nexus-ink)_18%,transparent)] transition-colors group-hover:bg-[color-mix(in_srgb,var(--nexus-bg)_55%,var(--nexus-surface))] ${rowHeightClass}`}
                  >
                    <div className="flex min-w-0 flex-col justify-center leading-tight">
                      <span
                        title={row.primaryLabel}
                        className={`truncate font-medium text-[var(--nexus-ink)] ${cellTextClass}`}
                      >
                        {row.primaryLabel}
                      </span>
                      {row.secondaryLabel ? (
                        <span
                          title={row.secondaryLabel}
                          className="truncate font-mono text-[10px] text-[color-mix(in_srgb,var(--nexus-ink)_54%,transparent)] tabular-nums"
                        >
                          {row.secondaryLabel}
                        </span>
                      ) : null}
                    </div>
                  </th>

                  {columns.map((col, colIdx) => {
                    const cellKey = makeCellKey(row.id, col.key);
                    const value = getCellValue(row, col.key);
                    const dirty = isCellDirty(row.id, col.key);
                    const outOfBounds = isOutOfRange(col, value);
                    const isFocused = focusedCellKey === cellKey;
                    const cellEditable =
                      !readOnly && col.kind !== 'computed' && col.editable !== false;
                    const feedbacks = getMergedFeedback(row.id, col.key);
                    const hasFeedback = feedbacks.length > 0;
                    const hasUnresolvedFeedback = feedbacks.some(
                      (item) => !item.isResolved,
                    );
                    const canOpenFeedback = hasFeedback || Boolean(onAddFeedback);
                    const isTrailingSticky =
                      Boolean(col.sticky) &&
                      colIdx === columns.length - 1 &&
                      !hasSummaryColumn;

                    const cellBgClass = outOfBounds
                      ? 'bg-rose-50/90'
                      : dirty
                        ? 'bg-[color-mix(in_srgb,var(--nexus-accent)_9%,var(--nexus-surface))]'
                        : isTrailingSticky
                          ? 'bg-[var(--nexus-surface)] group-hover:bg-[color-mix(in_srgb,var(--nexus-bg)_55%,var(--nexus-surface))]'
                          : '';

                    return (
                      <td
                        key={col.key}
                        className={`group/cell relative border-r border-b border-[color-mix(in_srgb,var(--nexus-ink)_8%,transparent)] p-0 align-middle transition-colors ${
                          isTrailingSticky ? 'sticky right-0 z-10 border-l' : ''
                        } ${cellBgClass} ${
                          isFocused
                            ? 'z-[5] ring-2 ring-[var(--nexus-accent)] ring-inset'
                            : ''
                        } ${col.widthClass ?? 'min-w-[96px]'} ${rowHeightClass}`}
                      >
                        {/* Indicador sutil en esquina superior derecha para celdas con retroalimentación */}
                        {hasFeedback ? (
                          <button
                            type="button"
                            data-grid-feedback-trigger="true"
                            tabIndex={-1}
                            onClick={(e) => openFeedbackPopover(e.currentTarget, row, col)}
                            aria-label={`Ver ${feedbacks.length} notas en ${col.label} de ${row.primaryLabel}`}
                            className="absolute top-0 right-0 z-10 h-3.5 w-3.5 cursor-pointer focus:outline-none"
                          >
                            <span
                              className="block h-0 w-0 border-t-[7px] border-l-[7px] border-l-transparent ml-auto"
                              style={{
                                borderTopColor: hasUnresolvedFeedback
                                  ? 'var(--nexus-accent)'
                                  : 'color-mix(in srgb, var(--nexus-ink) 38%, transparent)',
                              }}
                            />
                          </button>
                        ) : null}

                        {/* Botón discreto de comentario al pasar el cursor o enfocar */}
                        {canOpenFeedback ? (
                          <button
                            type="button"
                            data-grid-feedback-trigger="true"
                            tabIndex={-1}
                            onClick={(e) => openFeedbackPopover(e.currentTarget, row, col)}
                            aria-label={`Notas de ${col.label} para ${row.primaryLabel}`}
                            className={`absolute top-1/2 left-1 z-10 -translate-y-1/2 rounded p-0.5 text-[color-mix(in_srgb,var(--nexus-ink)_48%,transparent)] transition-opacity hover:bg-[color-mix(in_srgb,var(--nexus-ink)_8%,transparent)] hover:text-[var(--nexus-ink)] ${
                              hasFeedback
                                ? 'opacity-65 group-hover/cell:opacity-100'
                                : 'opacity-0 group-hover/cell:opacity-100 group-focus-within/cell:opacity-100'
                            }`}
                          >
                            <MessageSquare className="h-3 w-3" strokeWidth={1.65} />
                          </button>
                        ) : null}

                        {cellEditable && col.kind === 'number' ? (
                          <input
                            ref={registerCellRef(cellKey)}
                            type="number"
                            min={col.min}
                            max={col.max}
                            step={col.step ?? 'any'}
                            value={value === null ? '' : String(value)}
                            aria-label={`${col.label} de ${row.primaryLabel}`}
                            onFocus={() => setFocusedCellKey(cellKey)}
                            onBlur={() =>
                              setFocusedCellKey((prev) =>
                                prev === cellKey ? null : prev,
                              )
                            }
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              if (raw === '') {
                                updateDraftCell(row.id, col.key, null);
                                return;
                              }
                              const parsed = Number(raw);
                              if (Number.isFinite(parsed)) {
                                updateDraftCell(row.id, col.key, parsed);
                              }
                            }}
                            onKeyDown={(e) => handleCellKeyDown(e, rowIdx, col.key)}
                            className={`h-full w-full [appearance:textfield] bg-transparent text-right font-mono tabular-nums focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${
                              canOpenFeedback ? 'pl-5 pr-2.5' : cellPadClass
                            } ${cellTextClass} ${
                              outOfBounds ? 'font-semibold text-rose-700' : 'text-[var(--nexus-ink)]'
                            }`}
                          />
                        ) : cellEditable && col.kind === 'select' ? (
                          <select
                            ref={registerCellRef(cellKey)}
                            value={value === null ? '' : String(value)}
                            aria-label={`${col.label} de ${row.primaryLabel}`}
                            onFocus={() => setFocusedCellKey(cellKey)}
                            onBlur={() =>
                              setFocusedCellKey((prev) =>
                                prev === cellKey ? null : prev,
                              )
                            }
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              updateDraftCell(
                                row.id,
                                col.key,
                                nextVal === '' ? null : nextVal,
                              );
                            }}
                            onKeyDown={(e) => handleCellKeyDown(e, rowIdx, col.key)}
                            className={`h-full w-full cursor-pointer bg-transparent text-[var(--nexus-ink)] focus:outline-none ${
                              canOpenFeedback ? 'pl-5 pr-1.5' : cellPadClass
                            } ${cellTextClass}`}
                          >
                            <option value="">—</option>
                            {(col.options ?? []).map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.shortLabel ?? opt.label}
                              </option>
                            ))}
                          </select>
                        ) : cellEditable && col.kind === 'text' ? (
                          <input
                            ref={registerCellRef(cellKey)}
                            type="text"
                            value={value === null ? '' : String(value)}
                            aria-label={`${col.label} de ${row.primaryLabel}`}
                            onFocus={() => setFocusedCellKey(cellKey)}
                            onBlur={() =>
                              setFocusedCellKey((prev) =>
                                prev === cellKey ? null : prev,
                              )
                            }
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              updateDraftCell(
                                row.id,
                                col.key,
                                nextVal === '' ? null : nextVal,
                              );
                            }}
                            onKeyDown={(e) => handleCellKeyDown(e, rowIdx, col.key)}
                            className={`h-full w-full bg-transparent text-[var(--nexus-ink)] focus:outline-none ${
                              canOpenFeedback ? 'pl-5 pr-2.5' : cellPadClass
                            } ${cellTextClass}`}
                          />
                        ) : (
                          <div
                            className={`flex h-full w-full items-center ${
                              col.kind === 'number' || col.kind === 'computed'
                                ? 'justify-end font-mono tabular-nums'
                                : 'justify-start'
                            } ${canOpenFeedback ? 'pl-5 pr-2.5' : cellPadClass} ${cellTextClass} text-[color-mix(in_srgb,var(--nexus-ink)_84%,transparent)]`}
                          >
                            <span className="truncate">
                              {col.kind === 'select' &&
                              typeof value === 'string' &&
                              col.options
                                ? (col.options.find((o) => o.value === value)
                                    ?.shortLabel ??
                                  col.options.find((o) => o.value === value)?.label ??
                                  value)
                                : value === null || value === ''
                                  ? '—'
                                  : String(value)}
                            </span>
                          </div>
                        )}
                      </td>
                    );
                  })}

                  {hasSummaryColumn ? (
                    <td
                      className={`sticky right-0 z-10 border-b border-l border-[color-mix(in_srgb,var(--nexus-ink)_10%,transparent)] bg-[var(--nexus-surface)] px-3 py-1 text-right shadow-[-4px_0_12px_-8px_color-mix(in_srgb,var(--nexus-ink)_14%,transparent)] transition-colors group-hover:bg-[color-mix(in_srgb,var(--nexus-bg)_55%,var(--nexus-surface))] ${rowHeightClass}`}
                    >
                      {row.computedSummary ? (
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono font-medium tabular-nums ${cellTextClass} ${getSummaryToneClasses(
                            row.computedSummary.tone,
                          )}`}
                        >
                          {row.computedSummary.label}
                        </span>
                      ) : (
                        <span
                          className={`font-mono text-[color-mix(in_srgb,var(--nexus-ink)_42%,transparent)] tabular-nums ${cellTextClass}`}
                        >
                          —
                        </span>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Popover compacto anclado de retroalimentación por celda */}
      {popover ? (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={`Retroalimentación de ${popover.colLabel}`}
          style={{ top: `${popover.top}px`, left: `${popover.left}px` }}
          className="overscroll-contain fixed z-50 w-80 max-w-[calc(100vw-1.5rem)] rounded-xl border border-[color-mix(in_srgb,var(--nexus-ink)_14%,transparent)] bg-[var(--nexus-surface)] p-3 text-[var(--nexus-ink)] shadow-[0_22px_50px_-14px_color-mix(in_srgb,var(--nexus-ink)_28%,transparent)]"
        >
          <div className="flex items-start justify-between gap-2 border-b border-[color-mix(in_srgb,var(--nexus-ink)_8%,transparent)] pb-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[var(--nexus-ink)]">
                {popover.rowLabel}
              </p>
              <p className="truncate text-[11px] text-[color-mix(in_srgb,var(--nexus-ink)_58%,transparent)]">
                {popover.colLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPopover(null)}
              aria-label="Cerrar notas de celda"
              className="rounded-md p-1 text-[color-mix(in_srgb,var(--nexus-ink)_58%,transparent)] hover:bg-[color-mix(in_srgb,var(--nexus-ink)_8%,transparent)] hover:text-[var(--nexus-ink)]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.7} />
            </button>
          </div>

          <div className="overscroll-contain mt-2.5 max-h-48 space-y-2 overflow-y-auto pr-0.5">
            {activePopoverFeedbacks.length === 0 ? (
              <p className="py-2 text-[11px] text-[color-mix(in_srgb,var(--nexus-ink)_58%,transparent)]">
                Aún no hay notas en esta celda.
              </p>
            ) : (
              activePopoverFeedbacks.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-[color-mix(in_srgb,var(--nexus-ink)_9%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_55%,var(--nexus-surface))] p-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-[11px] font-medium text-[var(--nexus-ink)]">
                      {item.authorName}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        item.visibility === 'family'
                          ? 'bg-amber-100/80 text-amber-900'
                          : 'bg-[color-mix(in_srgb,var(--nexus-ink)_8%,transparent)] text-[color-mix(in_srgb,var(--nexus-ink)_78%,transparent)]'
                      }`}
                    >
                      {item.visibility === 'family' ? (
                        <Eye className="h-2.5 w-2.5" strokeWidth={1.7} />
                      ) : (
                        <Lock className="h-2.5 w-2.5" strokeWidth={1.7} />
                      )}
                      {item.visibility === 'family'
                        ? 'Para familia/alumno'
                        : 'Interno docente'}
                    </span>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-snug text-[color-mix(in_srgb,var(--nexus-ink)_88%,transparent)]">
                    {item.body}
                  </p>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-[color-mix(in_srgb,var(--nexus-ink)_50%,transparent)]">
                    <span>{formatFeedbackDate(item.createdAt)}</span>
                    {item.isResolved ? (
                      <span className="font-medium text-emerald-800">Resuelto</span>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>

          {onAddFeedback ? (
            <form
              onSubmit={handleSubmitFeedback}
              className="mt-3 space-y-2 border-t border-[color-mix(in_srgb,var(--nexus-ink)_8%,transparent)] pt-2.5"
            >
              <div
                role="group"
                aria-label="Visibilidad de la nota"
                className="grid grid-cols-2 gap-1 rounded-lg border border-[color-mix(in_srgb,var(--nexus-ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--nexus-bg)_65%,var(--nexus-surface))] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setFeedbackVisibility('family')}
                  aria-pressed={feedbackVisibility === 'family'}
                  className={`inline-flex items-center justify-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-medium transition-colors ${
                    feedbackVisibility === 'family'
                      ? 'bg-[var(--nexus-surface)] text-[var(--nexus-ink)] shadow-xs'
                      : 'text-[color-mix(in_srgb,var(--nexus-ink)_62%,transparent)] hover:text-[var(--nexus-ink)]'
                  }`}
                >
                  <Eye className="h-3 w-3" strokeWidth={1.65} />
                  <span>Para familia/alumno</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFeedbackVisibility('internal')}
                  aria-pressed={feedbackVisibility === 'internal'}
                  className={`inline-flex items-center justify-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-medium transition-colors ${
                    feedbackVisibility === 'internal'
                      ? 'bg-[var(--nexus-surface)] text-[var(--nexus-ink)] shadow-xs'
                      : 'text-[color-mix(in_srgb,var(--nexus-ink)_62%,transparent)] hover:text-[var(--nexus-ink)]'
                  }`}
                >
                  <Lock className="h-3 w-3" strokeWidth={1.65} />
                  <span>Interno docente</span>
                </button>
              </div>

              <textarea
                rows={2}
                value={feedbackBody}
                onChange={(e) => {
                  setFeedbackBody(e.target.value);
                  if (feedbackError) {
                    setFeedbackError(null);
                  }
                }}
                placeholder="Ej. Excelente manejo del tema en la defensa oral."
                aria-label="Texto de la observación"
                className="w-full resize-none rounded-lg border border-[color-mix(in_srgb,var(--nexus-ink)_14%,transparent)] bg-[var(--nexus-surface)] px-2.5 py-1.5 text-xs text-[var(--nexus-ink)] placeholder:text-[color-mix(in_srgb,var(--nexus-ink)_44%,transparent)] focus:border-[var(--nexus-accent)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--nexus-accent)_20%,transparent)] focus:outline-none"
              />

              {feedbackError ? (
                <p className="text-[11px] font-medium text-rose-700">{feedbackError}</p>
              ) : null}

              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setPopover(null)}
                  className="btn-glass rounded-lg px-2.5 py-1 text-[11px] font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingFeedback || !feedbackBody.trim()}
                  className="btn-obsidian rounded-lg px-3 py-1 text-[11px] font-medium disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmittingFeedback ? 'Guardando...' : 'Guardar nota'}
                </button>
              </div>
            </form>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
