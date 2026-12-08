'use client';

import React, { useState } from 'react';
import { Award, Check, ChevronUp, Info, TrendingUp } from 'lucide-react';
import { type UserProfile } from '@/modules/iam';
import { EmptyStateSvg } from '@/shared/components/visuals';

export interface DayActivity {
  dateKey: string;
  label: string;
  shortLabel: string;
  eventsCount: number;
  xpEarned: number;
  isToday: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  initials: string;
  name: string;
  pts: number;
  level: number;
  isUser: boolean;
}

export interface EnrollmentsSummary {
  total: number;
  active: number;
  completed: number;
  averageGrade: number;
  averageAttendance: number;
}

interface ProgressKardexClientProps {
  user: UserProfile;
  weeklyActivity: DayActivity[];
  leaderboard: LeaderboardEntry[];
  enrollmentsCount: EnrollmentsSummary;
}

export function ProgressKardexClient({
  user,
  weeklyActivity,
  leaderboard,
  enrollmentsCount,
}: ProgressKardexClientProps) {
  const defaultDay =
    weeklyActivity.find((day) => day.isToday) ??
    weeklyActivity[weeklyActivity.length - 1] ?? {
      dateKey: '',
      label: 'Hoy',
      shortLabel: 'Hoy',
      eventsCount: 0,
      xpEarned: 0,
      isToday: true,
    };

  const [selectedDateKey, setSelectedDateKey] = useState<string>(defaultDay.dateKey);

  const selectedDay =
    weeklyActivity.find((day) => day.dateKey === selectedDateKey) ?? defaultDay;

  const todayActivity = weeklyActivity.find((day) => day.isToday) ?? defaultDay;
  const maxXp = Math.max(...weeklyActivity.map((day) => day.xpEarned), 1);
  const hasWeeklyXp = weeklyActivity.some((day) => day.xpEarned > 0);
  const streakMultiplier = (1 + Math.min(user.streakDays, 10) * 0.05).toFixed(2);

  const firstDayLabel = weeklyActivity[0]?.shortLabel ?? '';
  const lastDayLabel = weeklyActivity[weeklyActivity.length - 1]?.shortLabel ?? '';
  const periodRangeLabel =
    firstDayLabel && lastDayLabel
      ? `Clasificación general · ${firstDayLabel} — ${lastDayLabel}`
      : 'Clasificación general';

  const academicStatusLabel =
    enrollmentsCount.total === 0
      ? 'Sin inscripciones registradas'
      : enrollmentsCount.averageAttendance >= 80 && enrollmentsCount.averageGrade >= 70
        ? 'Estado académico: Óptimo'
        : 'Estado académico: En seguimiento';

  return (
    <div className="space-y-6 animate-reveal">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-[var(--nexus-ink)] tracking-tight">
            Mi progreso y récord académico
          </h1>
          <p className="text-xs text-[var(--nexus-ink)]/70 mt-0.5">
            Selecciona cualquier día de la semana para consultar tus actividades registradas y
            puntos de experiencia.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50/95 border border-emerald-600/25 text-emerald-900 text-xs font-semibold self-start">
          <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
          <span>{academicStatusLabel}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 @3xl/workspace:grid-cols-12 gap-5">
        <div className="@3xl/workspace:col-span-8 card-glass rounded-3xl p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--nexus-ink)]/10 pb-4">
            <div>
              <h3 className="text-base font-bold text-[var(--nexus-ink)] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
                <span>Actividad semanal</span>
              </h3>
              <p className="text-xs text-[var(--nexus-ink)]/70 mt-0.5">
                {selectedDay.label}:{' '}
                <strong className="text-[var(--nexus-ink)]">
                  {selectedDay.eventsCount}{' '}
                  {selectedDay.eventsCount === 1 ? 'actividad' : 'actividades'}
                </strong>{' '}
                · <strong className="text-[var(--nexus-ink)]">+{selectedDay.xpEarned} pts</strong>
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 sm:gap-6">
              <div>
                <span className="text-[11px] text-[var(--nexus-ink)]/70 block">Inscripciones activas</span>
                <span className="text-xl font-bold text-[var(--nexus-ink)] font-mono">
                  {enrollmentsCount.active}
                </span>
                <span className="text-[10px] text-[var(--nexus-ink)]/60 block">
                  {enrollmentsCount.completed} completadas
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--nexus-ink)]/70 block">Promedio general</span>
                <span className="text-xl font-bold text-[var(--nexus-ink)] font-mono">
                  {enrollmentsCount.averageGrade}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--nexus-ink)]/70 block">Asistencia</span>
                <span className="text-xl font-bold text-[var(--nexus-ink)] font-mono">
                  {enrollmentsCount.averageAttendance}%
                </span>
              </div>
            </div>
          </div>

          {hasWeeklyXp ? (
            <div className="relative h-44 pt-4 flex items-end justify-between gap-2 sm:gap-4 border-b border-dashed border-[var(--nexus-ink)]/15 pb-3 px-1">
              <svg
                aria-hidden="true"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-x-1 top-4 h-[calc(100%-3rem)] w-[calc(100%-0.5rem)]"
              >
                <line
                  x1="0"
                  y1="20"
                  x2="100"
                  y2="20"
                  stroke="var(--nexus-ink)"
                  strokeOpacity={0.08}
                  strokeWidth={1}
                  strokeDasharray="3 4"
                  vectorEffect="non-scaling-stroke"
                />
                <line
                  x1="0"
                  y1="50"
                  x2="100"
                  y2="50"
                  stroke="var(--nexus-ink)"
                  strokeOpacity={0.08}
                  strokeWidth={1}
                  strokeDasharray="3 4"
                  vectorEffect="non-scaling-stroke"
                />
                <line
                  x1="0"
                  y1="80"
                  x2="100"
                  y2="80"
                  stroke="var(--nexus-ink)"
                  strokeOpacity={0.08}
                  strokeWidth={1}
                  strokeDasharray="3 4"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {weeklyActivity.map((day) => {
                const isSelected = selectedDay.dateKey === day.dateKey;
                const barHeightPx =
                  day.xpEarned > 0 ? Math.max(18, Math.round((day.xpEarned / maxXp) * 128)) : 10;

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(day.dateKey)}
                    className="relative z-10 group flex-1 flex flex-col items-center gap-2 focus:outline-none cursor-pointer"
                  >
                    <div
                      style={{ height: `${barHeightPx}px` }}
                      className={`w-full max-w-[42px] rounded-t-xl transition-all duration-300 ${
                        day.isToday || isSelected
                          ? 'bg-[var(--nexus-ink)] shadow-[0_10px_20px_rgba(9,11,15,0.22)]'
                          : 'bg-[var(--nexus-ink)]/15 group-hover:bg-[var(--nexus-ink)]/30'
                      }`}
                    />
                    <span
                      className={`text-[11px] ${
                        day.isToday || isSelected
                          ? 'text-[var(--nexus-ink)] font-bold'
                          : 'text-[var(--nexus-ink)]/70 group-hover:text-[var(--nexus-ink)]'
                      }`}
                    >
                      {day.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="min-h-44 py-4 flex flex-col items-center justify-center text-center border border-dashed border-[var(--nexus-ink)]/15 rounded-2xl px-4 bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)]">
              <EmptyStateSvg variant="activity" className="w-20 h-20 mx-auto mb-2" />
              <p className="text-sm font-semibold text-[var(--nexus-ink)]">
                Sin puntos registrados en los últimos 7 días
              </p>
              <p className="text-xs text-[var(--nexus-ink)]/70 mt-1 max-w-md">
                Completa lecciones, evaluaciones o clases para sumar puntos en tu historial
                semanal.
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--nexus-ink)]/70">
            <div className="flex items-center gap-5">
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-[var(--nexus-ink)]/20 inline-block" /> Días anteriores
              </span>
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-[var(--nexus-ink)] inline-block" /> Hoy (+
                {todayActivity.xpEarned} pts)
              </span>
            </div>
            <span className="text-[var(--nexus-ink)]/70">
              Bonificación por racha de {user.streakDays}{' '}
              {user.streakDays === 1 ? 'día' : 'días'}:{' '}
              <strong className="text-[var(--nexus-ink)]">{streakMultiplier}x</strong>
            </span>
          </div>
        </div>

        <div className="@3xl/workspace:col-span-4 card-glass rounded-3xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[var(--nexus-ink)]">Tabla de posiciones</h3>
              <Info className="w-4 h-4 text-[var(--nexus-ink)]/50" strokeWidth={1.75} />
            </div>
            <p className="text-xs text-[var(--nexus-ink)]/70 mt-0.5">{periodRangeLabel}</p>

            {leaderboard.length > 0 ? (
              <div className="mt-4 space-y-2.5 text-xs">
                {leaderboard.map((row) => (
                  <div
                    key={row.userId}
                    className={`flex items-center justify-between p-2.5 rounded-xl transition ${
                      row.isUser
                        ? 'bg-[var(--nexus-ink)] text-[var(--nexus-surface)] shadow-[0_10px_24px_rgba(9,11,15,0.2)]'
                        : 'bg-[var(--nexus-surface)]/90 border border-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ChevronUp
                        className={`w-3.5 h-3.5 shrink-0 ${
                          row.isUser ? 'text-[var(--nexus-accent)]' : 'text-emerald-600'
                        }`}
                        strokeWidth={2.5}
                      />
                      <span
                        className={`font-mono font-bold w-4 ${
                          row.isUser
                            ? 'text-[var(--nexus-surface)]/75'
                            : 'text-[var(--nexus-ink)]/70'
                        }`}
                      >
                        {row.rank}
                      </span>
                      <div
                        className={`w-6 h-6 rounded-full text-[10px] flex items-center justify-center font-bold shrink-0 ${
                          row.isUser
                            ? 'bg-[var(--nexus-surface)] text-[var(--nexus-ink)]'
                            : 'bg-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]'
                        }`}
                      >
                        {row.initials}
                      </div>
                      <span className="truncate font-semibold">{row.name}</span>
                    </div>
                    <span className="font-mono font-bold shrink-0">
                      {row.pts.toLocaleString('es-VE')} pts
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-6 py-8 px-4 rounded-2xl border border-dashed border-[var(--nexus-ink)]/15 bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] text-center">
                <Award className="w-6 h-6 text-[var(--nexus-ink)]/50 mx-auto mb-2" strokeWidth={1.6} />
                <p className="text-xs font-semibold text-[var(--nexus-ink)]">
                  Clasificación aún sin participantes
                </p>
                <p className="text-[11px] text-[var(--nexus-ink)]/70 mt-1">
                  Cuando los estudiantes sumen puntos en la plataforma, aparecerán aquí ordenados
                  por puntaje.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
