'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Code2,
  Cpu,
  ShieldCheck,
  Palette,
  DollarSign,
  Database,
  Zap,
  ChevronDown,
  ChevronRight,
  ArrowRight,
  Search,
  Sparkles,
  Award,
} from 'lucide-react';
import type {
  AcademicTermEntity,
  CourseEntity,
  LearningPathEntity,
} from '@/modules/catalog';
import { EmptyStateSvg } from '@/shared/components/visuals';

const PATH_THUMBNAIL_MAP: Record<string, string> = {
  database: '/images/paths/data.jpg',
  cpu: '/images/paths/data.jpg',
  code: '/images/paths/code.jpg',
  shield: '/images/paths/security.jpg',
  palette: '/images/paths/design.jpg',
  dollar: '/images/paths/data.jpg',
};

const DEFAULT_PATH_THUMBNAIL = '/images/paths/code.jpg';

const ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string; strokeWidth?: number }>
> = {
  code: Code2,
  cpu: Cpu,
  shield: ShieldCheck,
  palette: Palette,
  dollar: DollarSign,
  database: Database,
};

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function computeCountdown(endDateIso: string): CountdownParts {
  const targetMs = new Date(endDateIso).getTime();
  if (Number.isNaN(targetMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const diffMs = targetMs - Date.now();
  if (diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, expired: false };
}

interface HomeExplorerClientProps {
  paths: LearningPathEntity[];
  courses: CourseEntity[];
  activeTerm: AcademicTermEntity | null;
  openCohortsCount: number;
}

export function HomeExplorerClient({
  paths,
  courses,
  activeTerm,
  openCohortsCount,
}: HomeExplorerClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [launchesExpanded, setLaunchesExpanded] = useState(false);
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [countdown, setCountdown] = useState<CountdownParts | null>(null);

  const heroSlides = [
    {
      eyebrow: activeTerm
        ? `PERÍODO ${activeTerm.code} · INSCRIPCIONES ABIERTAS`
        : 'CATÁLOGO ACADÉMICO · OFERTA VIGENTE',
      titleLine1: 'Rutas de estudio',
      titleLine2: 'con rigor académico',
      subtitle:
        'Planes curriculares con materias seriadas, seguimiento continuo de evaluaciones y certificados verificables al aprobar.',
    },
    {
      eyebrow: 'SEGUIMIENTO CONTINUO DE CLASES',
      titleLine1: 'Evaluación clara',
      titleLine2: 'en cada sección',
      subtitle:
        'Consulta tu asistencia, tus calificaciones ponderadas y el avance de cada materia desde un solo panel.',
    },
  ];

  useEffect(() => {
    const slideTimer = setInterval(() => {
      setHeroSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 5500);

    if (!activeTerm) {
      return () => clearInterval(slideTimer);
    }

    const initTimer = setTimeout(() => {
      setCountdown(computeCountdown(activeTerm.endDate));
    }, 0);

    const secTimer = setInterval(() => {
      setCountdown(computeCountdown(activeTerm.endDate));
    }, 1000);

    return () => {
      clearTimeout(initTimer);
      clearInterval(secTimer);
      clearInterval(slideTimer);
    };
  }, [activeTerm, heroSlides.length]);

  const filteredPaths = paths.filter(
    (p) =>
      p.facultyName.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
      p.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const activeSlide = heroSlides[heroSlideIdx];

  return (
    <div className="space-y-6">
      {/* ===================================================================== */}
      {/* 1. HERO EDITORIAL (CRYSTAL & OBSIDIAN)                                */}
      {/* ===================================================================== */}
      <section className="relative rounded-2xl sm:rounded-3xl overflow-hidden border border-[var(--nexus-ink)]/10 bg-gradient-to-br from-[var(--nexus-surface)]/95 via-[var(--nexus-surface)]/85 to-[var(--nexus-bg)]/90 backdrop-blur-xl p-4 sm:p-5 lg:p-6 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-center">
          <div className="lg:col-span-7 space-y-4 sm:space-y-5 z-10">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--nexus-bg)]/85 border border-[var(--nexus-ink)]/10 text-[10px] font-mono font-semibold tracking-widest uppercase text-[var(--nexus-ink)]/70 shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--nexus-accent)] animate-pulse-amber" />
              <span>{activeSlide.eyebrow}</span>
            </div>

            <div key={heroSlideIdx} className="animate-reveal space-y-0.5">
              <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-normal text-[var(--nexus-ink)] tracking-tight leading-[1.08]">
                {activeSlide.titleLine1}
                <br />
                <span className="italic font-medium text-[var(--nexus-ink)]/85">
                  {activeSlide.titleLine2}
                </span>
              </h1>
            </div>

            <p className="text-xs sm:text-[13px] text-[var(--nexus-ink)]/70 max-w-lg leading-relaxed">
              {activeSlide.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/paths"
                className="btn-obsidian px-4 py-2 min-h-10 rounded-full text-xs sm:text-sm font-semibold tracking-wide inline-flex items-center gap-2"
              >
                <span>Rutas de estudio</span>
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
              </Link>
              <Link
                href="/commerce"
                className="btn-glass px-4 py-2 min-h-10 rounded-full text-xs sm:text-sm font-semibold tracking-wide inline-flex items-center gap-2"
              >
                <span>
                  {activeTerm ? `Secciones ${activeTerm.code}` : 'Secciones abiertas'}
                </span>
              </Link>
            </div>

            {/* Cuenta regresiva del período académico activo */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] font-mono text-[var(--nexus-ink)]/65">
              {!activeTerm ? (
                <span className="px-3 py-1 rounded-full bg-[var(--nexus-bg)]/80 border border-[var(--nexus-ink)]/10 text-[var(--nexus-ink)]/70">
                  Sin período académico activo
                </span>
              ) : countdown && !countdown.expired ? (
                <>
                  <span>Cierre de {activeTerm.code}:</span>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--nexus-bg)]/85 border border-[var(--nexus-ink)]/10 text-[var(--nexus-ink)] font-bold">
                    {String(countdown.days).padStart(2, '0')}d
                  </span>
                  <span>:</span>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--nexus-bg)]/85 border border-[var(--nexus-ink)]/10 text-[var(--nexus-ink)] font-bold">
                    {String(countdown.hours).padStart(2, '0')}h
                  </span>
                  <span>:</span>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--nexus-bg)]/85 border border-[var(--nexus-ink)]/10 text-[var(--nexus-ink)] font-bold">
                    {String(countdown.minutes).padStart(2, '0')}m
                  </span>
                  <span>:</span>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--nexus-ink)] text-[var(--nexus-surface)] font-bold">
                    {String(countdown.seconds).padStart(2, '0')}s
                  </span>
                </>
              ) : (
                <span className="px-3 py-1 rounded-full bg-[var(--nexus-bg)]/85 border border-[var(--nexus-ink)]/10 text-[var(--nexus-ink)] font-semibold">
                  Período {activeTerm.code} ({activeTerm.name})
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 relative flex items-center justify-center min-h-[170px] sm:min-h-[200px]">
            <div className="absolute w-44 h-44 sm:w-52 sm:h-52 rounded-full bg-gradient-to-tr from-[var(--nexus-ink)]/10 via-[var(--nexus-surface)]/40 to-[var(--nexus-accent)]/20 blur-2xl" />

            <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border border-[var(--nexus-ink)]/10 animate-orbit-slow" />
              <div className="absolute inset-3 rounded-full border border-dashed border-[var(--nexus-ink)]/20 animate-orbit-slow" />

              {/* Graduated orbital calibration ticks */}
              <svg
                viewBox="0 0 280 280"
                fill="none"
                aria-hidden="true"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <circle
                  cx="140"
                  cy="140"
                  r="128"
                  stroke="var(--nexus-accent)"
                  strokeOpacity={0.28}
                  strokeWidth={1}
                  strokeDasharray="2 6"
                />
                {Array.from({ length: 24 }, (_, tickIdx) => {
                  const angle = (tickIdx * 15 * Math.PI) / 180;
                  const isMajor = tickIdx % 6 === 0;
                  const innerR = isMajor ? 116 : 121;
                  const outerR = 128;
                  const x1 = 140 + innerR * Math.cos(angle);
                  const y1 = 140 + innerR * Math.sin(angle);
                  const x2 = 140 + outerR * Math.cos(angle);
                  const y2 = 140 + outerR * Math.sin(angle);
                  return (
                    <line
                      key={tickIdx}
                      x1={x1.toFixed(2)}
                      y1={y1.toFixed(2)}
                      x2={x2.toFixed(2)}
                      y2={y2.toFixed(2)}
                      stroke="var(--nexus-accent)"
                      strokeWidth={isMajor ? 1.75 : 1.1}
                      strokeOpacity={isMajor ? 0.75 : 0.38}
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>

              {/* Frosted medallion with academic studio imagery */}
              <div className="animate-float-slow relative w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden bg-[var(--nexus-surface)]/85 backdrop-blur-2xl border border-[var(--nexus-ink)]/15 shadow-[0_20px_45px_-10px_rgba(15,23,42,0.22)]">
                <Image
                  src="/images/hero-academic-studio.jpg"
                  alt="Estudio académico Nexus"
                  width={440}
                  height={330}
                  priority
                  className="w-full h-full object-cover scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090B0F]/80 via-[#090B0F]/15 to-transparent" />
                <div className="absolute inset-x-2 bottom-2 rounded-full bg-white/15 backdrop-blur-md border border-white/25 px-2 py-1 flex items-center justify-center gap-1 text-white">
                  <Award className="w-3 h-3 text-amber-300 shrink-0" strokeWidth={1.75} />
                  <span className="text-[9px] font-semibold tracking-wide truncate">
                    Aval oficial
                  </span>
                </div>
              </div>

              <div className="animate-float-reverse absolute -top-1 right-0 w-8 h-8 rounded-xl rotate-12 bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 shadow-[0_10px_20px_rgba(217,119,6,0.35),inset_0_2px_4px_rgba(255,255,255,0.7)] flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-white" strokeWidth={2} />
              </div>

              <div className="animate-float-reverse absolute -bottom-1 -left-3 sm:-left-6 px-2.5 py-1.5 rounded-xl bg-[var(--nexus-surface)]/90 backdrop-blur-xl border border-[var(--nexus-ink)]/10 shadow-[0_12px_24px_rgba(15,23,42,0.12)] flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-[var(--nexus-ink)] text-[var(--nexus-surface)] flex items-center justify-center text-[10px] font-mono font-bold">
                  {openCohortsCount}
                </div>
                <div>
                  <span className="text-[10px] font-bold text-[var(--nexus-ink)] block leading-none">
                    Secciones abiertas
                  </span>
                  <span className="text-[9px] font-mono text-[var(--nexus-ink)]/65">
                    {activeTerm
                      ? `Período ${activeTerm.code}`
                      : 'Sin período activo'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2. DIVISOR INTERACTIVO DE MATERIAS DISPONIBLES                        */}
      {/* ===================================================================== */}
      <div className="space-y-2.5">
        <div className="relative flex items-center justify-center py-1.5">
          <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-[var(--nexus-ink)]/15 to-transparent" />
          <button
            onClick={() => setLaunchesExpanded((prev) => !prev)}
            className="absolute px-3.5 py-1 rounded-full bg-[var(--nexus-surface)]/90 backdrop-blur-md border border-[var(--nexus-ink)]/10 hover:border-[var(--nexus-ink)]/25 text-xs text-[var(--nexus-ink)] font-medium flex items-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-amber-600" strokeWidth={2} />
            <span>{courses.length} materias disponibles</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[var(--nexus-ink)]/70 transition-transform duration-200 ${
                launchesExpanded ? 'rotate-180' : ''
              }`}
              strokeWidth={2}
            />
          </button>
        </div>

        {launchesExpanded && (
          <div className="grid grid-cols-1 @sm/workspace:grid-cols-2 @xl/workspace:grid-cols-3 gap-3 p-3 sm:p-3.5 rounded-2xl bg-[var(--nexus-surface)]/75 backdrop-blur-xl border border-[var(--nexus-ink)]/10 animate-reveal">
            {courses.map((course) => (
              <Link
                key={course.id}
                href="/paths"
                className="p-3 sm:p-3.5 rounded-xl bg-[var(--nexus-surface)]/90 hover:bg-[var(--nexus-surface)] border border-[var(--nexus-ink)]/10 hover:border-[var(--nexus-ink)]/25 flex items-start justify-between gap-2.5 text-[13px] transition"
              >
                <div className="min-w-0 flex-1">
                  <span className="inline-block text-[10px] font-mono font-semibold text-amber-600 uppercase whitespace-nowrap">
                    {course.code} · {course.levelLabel}
                  </span>
                  <p className="text-[13px] font-bold text-[var(--nexus-ink)] mt-0.5 line-clamp-2 leading-snug">
                    {course.title}
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[var(--nexus-ink)] whitespace-nowrap shrink-0">
                  ${course.priceIndividual.toFixed(0)} USD
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 3. SECCIÓN EDITORIAL: RUTAS DE ESTUDIO                                */}
      {/* ===================================================================== */}
      <div className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-serif text-lg sm:text-xl text-[var(--nexus-ink)] tracking-tight">
              Elige tu ruta de estudio
            </h2>
            <p className="text-xs text-[var(--nexus-ink)]/70">
              Explora las escuelas y programas disponibles para este período.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-3.5 h-3.5 text-[var(--nexus-ink)]/50 absolute left-3.5 top-1/2 -translate-y-1/2"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar escuela o programa..."
              className="w-full bg-[var(--nexus-surface)]/90 text-xs text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/45 pl-9 pr-3 py-2 rounded-full border border-[var(--nexus-ink)]/10 focus:outline-none focus:border-[var(--nexus-ink)]/30 shadow-xs"
            />
          </div>
        </div>

        {filteredPaths.length === 0 ? (
          <div className="card-glass rounded-2xl p-5 text-center space-y-2.5">
            <EmptyStateSvg variant="search" className="w-16 h-16 mx-auto mb-2" />
            <p className="text-xs text-[var(--nexus-ink)]/70">
              {searchQuery.trim().length > 0
                ? <>No hay coincidencias para &ldquo;{searchQuery.trim()}&rdquo;.</>
                : 'Aún no hay rutas de estudio publicadas.'}
            </p>
            {searchQuery.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="btn-glass px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer"
              >
                Limpiar filtro
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 @md/workspace:grid-cols-2 @2xl/workspace:grid-cols-3 gap-3">
            {filteredPaths.map((path, idx) => {
              const Icon = ICON_MAP[path.iconKey] ?? Code2;
              const thumbnailSrc = PATH_THUMBNAIL_MAP[path.iconKey] ?? DEFAULT_PATH_THUMBNAIL;
              return (
                <Link
                  key={path.id}
                  href={`/paths?path=${encodeURIComponent(path.slug)}`}
                  style={{ animationDelay: `${idx * 60}ms` }}
                  className="card-glass animate-reveal rounded-2xl p-3 sm:p-3.5 text-[13px] flex items-center gap-3 group"
                >
                  <div className="relative w-10 h-10 rounded-xl overflow-hidden border border-[var(--nexus-ink)]/10 bg-[var(--nexus-bg)] shrink-0">
                    <Image
                      src={thumbnailSrc}
                      alt={path.facultyName}
                      width={80}
                      height={80}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-[var(--nexus-ink)]/[0.06] border border-[var(--nexus-ink)]/10 group-hover:bg-[var(--nexus-ink)] group-hover:text-[var(--nexus-surface)] flex items-center justify-center shrink-0 transition-colors duration-200">
                    <Icon className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[13px] font-bold text-[var(--nexus-ink)] truncate">
                      {path.facultyName}
                    </h3>
                    <p className="text-xs text-[var(--nexus-ink)]/70 mt-0.5 truncate">
                      {path.estimatedWeeks} semanas · Programa ${path.priceBundle.toFixed(0)} USD
                    </p>
                  </div>
                  <ChevronRight
                    className="w-4 h-4 text-[var(--nexus-ink)]/45 group-hover:text-[var(--nexus-ink)] group-hover:translate-x-0.5 transition shrink-0"
                    strokeWidth={2}
                  />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
