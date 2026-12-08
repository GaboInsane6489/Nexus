'use client';

import { useId } from 'react';

export type BadgeMedallionIconKey =
  | 'sparkles'
  | 'flame'
  | 'rocket'
  | 'calendar'
  | 'award'
  | 'shield'
  | (string & {});

export interface BadgeMedallionSvgProps {
  iconKey: BadgeMedallionIconKey;
  unlocked: boolean;
  className?: string;
}

/**
 * Custom layered SVG medallions and architectural shields for the Nexus
 * gamification system. Renders rich layered fills with `--nexus-accent` radial
 * highlights when unlocked, and crisp dashed wireframes when locked.
 */
export function BadgeMedallionSvg({
  iconKey,
  unlocked,
  className = 'h-16 w-16',
}: BadgeMedallionSvgProps) {
  const uid = useId().replace(/:/g, '');
  const glowId = `nexus-medallion-glow-${uid}`;
  const surfaceId = `nexus-medallion-surface-${uid}`;

  const strokePrimary = 'var(--nexus-ink)';
  const accent = 'var(--nexus-accent)';
  const lockedOpacity = 0.4;

  const renderCoreMotif = () => {
    switch (iconKey) {
      case 'sparkles':
        return (
          <g>
            {/* Orbital precision ring */}
            <circle
              cx="36"
              cy="36"
              r="18"
              stroke={unlocked ? accent : strokePrimary}
              strokeWidth={1.5}
              strokeOpacity={unlocked ? 0.55 : lockedOpacity}
              strokeDasharray={unlocked ? '2 3' : '3 3'}
            />
            {/* Primary 4-point faceted star */}
            <path
              d="M36 18L39.6 32.4L54 36L39.6 39.6L36 54L32.4 39.6L18 36L32.4 32.4L36 18Z"
              fill={unlocked ? accent : 'none'}
              fillOpacity={unlocked ? 0.2 : 0}
              stroke={unlocked ? strokePrimary : strokePrimary}
              strokeWidth={1.6}
              strokeLinejoin="round"
              strokeOpacity={unlocked ? 1 : lockedOpacity}
              strokeDasharray={unlocked ? undefined : '3 3'}
            />
            {/* Inner star facet */}
            <path
              d="M36 24.5L38.2 33.8L47.5 36L38.2 38.2L36 47.5L33.8 38.2L24.5 36L33.8 33.8L36 24.5Z"
              fill={unlocked ? accent : 'none'}
              fillOpacity={unlocked ? 0.72 : 0}
            />
            {/* Satellite micro-stars */}
            <path
              d="M23 21V25M21 23H25M49 46V50M47 48H51"
              stroke={unlocked ? accent : strokePrimary}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeOpacity={unlocked ? 0.95 : lockedOpacity}
            />
          </g>
        );

      case 'flame':
        return (
          <g>
            {/* Outer architectural flame silhouette */}
            <path
              d="M36 18C39.5 23.5 45.5 27.2 46.5 35.2C47.3 41.9 42.6 48.5 36 49.5C29.4 48.5 24.7 41.9 25.5 35.2C26.2 29.8 29.5 26.8 31.2 24.5C31.8 27 33.2 28.4 34.4 28.8C33.8 24.5 34.5 20.8 36 18Z"
              fill={unlocked ? accent : 'none'}
              fillOpacity={unlocked ? 0.22 : 0}
              stroke={strokePrimary}
              strokeWidth={1.65}
              strokeLinejoin="round"
              strokeOpacity={unlocked ? 1 : lockedOpacity}
              strokeDasharray={unlocked ? undefined : '3 3'}
            />
            {/* Inner ember core */}
            <path
              d="M36 30.5C38.6 33.6 40.5 36.2 40.5 39.8C40.5 43.1 38.5 45.5 36 46C33.5 45.5 31.5 43.1 31.5 39.8C31.5 36.2 33.4 33.6 36 30.5Z"
              fill={unlocked ? accent : 'none'}
              fillOpacity={unlocked ? 0.85 : 0}
              stroke={unlocked ? accent : strokePrimary}
              strokeWidth={1.5}
              strokeLinejoin="round"
              strokeOpacity={unlocked ? 1 : lockedOpacity}
              strokeDasharray={unlocked ? undefined : '2.5 2.5'}
            />
            {/* Base pedestal bar */}
            <path
              d="M27 52.5H45"
              stroke={unlocked ? strokePrimary : strokePrimary}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeOpacity={unlocked ? 0.85 : lockedOpacity}
            />
          </g>
        );

      case 'rocket':
        return (
          <g>
            {/* Trajectory guide arc */}
            <path
              d="M21 51C24.5 47.5 27.5 44.5 30 42"
              stroke={unlocked ? accent : strokePrimary}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeDasharray="2.5 3"
              strokeOpacity={unlocked ? 0.85 : lockedOpacity}
            />
            {/* Rocket fuselage */}
            <path
              d="M47 21C41 21.5 35.5 24.5 31.5 28.5L26.5 33.5L32.5 39.5L37.5 34.5C41.5 30.5 44.5 25 47 21Z"
              fill={unlocked ? accent : 'none'}
              fillOpacity={unlocked ? 0.24 : 0}
              stroke={strokePrimary}
              strokeWidth={1.65}
              strokeLinejoin="round"
              strokeOpacity={unlocked ? 1 : lockedOpacity}
              strokeDasharray={unlocked ? undefined : '3 3'}
            />
            {/* Twin stabilizer fins */}
            <path
              d="M31.5 28.5L24.5 29.5L22.5 33.5L26.5 33.5M37.5 34.5L36.5 41.5L32.5 43.5L32.5 39.5"
              fill={unlocked ? strokePrimary : 'none'}
              fillOpacity={unlocked ? 0.14 : 0}
              stroke={strokePrimary}
              strokeWidth={1.5}
              strokeLinejoin="round"
              strokeOpacity={unlocked ? 0.9 : lockedOpacity}
              strokeDasharray={unlocked ? undefined : '3 3'}
            />
            {/* Porthole viewport */}
            <circle
              cx="38"
              cy="28"
              r="2.4"
              fill={unlocked ? accent : 'none'}
              stroke={strokePrimary}
              strokeWidth={1.5}
              strokeOpacity={unlocked ? 1 : lockedOpacity}
            />
            {/* Exhaust pulse */}
            <path
              d="M27.5 38.5L23.5 42.5M29.5 41.5L27 44"
              stroke={unlocked ? accent : strokePrimary}
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeOpacity={unlocked ? 0.95 : lockedOpacity}
            />
          </g>
        );

      case 'calendar':
        return (
          <g>
            {/* Chronometer frame */}
            <rect
              x="22"
              y="24"
              width="28"
              height="25"
              rx="4"
              fill={unlocked ? 'var(--nexus-surface)' : 'none'}
              fillOpacity={unlocked ? 0.72 : 0}
              stroke={strokePrimary}
              strokeWidth={1.65}
              strokeOpacity={unlocked ? 1 : lockedOpacity}
              strokeDasharray={unlocked ? undefined : '3 3'}
            />
            {/* Header band */}
            <path
              d="M22 31.5H50"
              stroke={strokePrimary}
              strokeWidth={1.5}
              strokeOpacity={unlocked ? 0.85 : lockedOpacity}
              strokeDasharray={unlocked ? undefined : '3 3'}
            />
            {/* Top anchor lugs */}
            <path
              d="M29 20.5V25.5M43 20.5V25.5"
              stroke={unlocked ? accent : strokePrimary}
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeOpacity={unlocked ? 1 : lockedOpacity}
            />
            {/* Milestone matrix nodes */}
            <rect
              x="27"
              y="36"
              width="4.5"
              height="4.5"
              rx="1"
              fill={unlocked ? accent : 'none'}
              stroke={unlocked ? accent : strokePrimary}
              strokeWidth={1.2}
              strokeOpacity={unlocked ? 1 : lockedOpacity}
            />
            <rect
              x="33.75"
              y="36"
              width="4.5"
              height="4.5"
              rx="1"
              fill={unlocked ? accent : 'none'}
              fillOpacity={unlocked ? 0.45 : 0}
              stroke={strokePrimary}
              strokeWidth={1.2}
              strokeOpacity={unlocked ? 0.7 : lockedOpacity}
            />
            <rect
              x="40.5"
              y="36"
              width="4.5"
              height="4.5"
              rx="1"
              fill={unlocked ? strokePrimary : 'none'}
              fillOpacity={unlocked ? 0.14 : 0}
              stroke={strokePrimary}
              strokeWidth={1.2}
              strokeOpacity={unlocked ? 0.5 : lockedOpacity}
            />
            <path
              d="M27.5 44.5H44.5"
              stroke={unlocked ? accent : strokePrimary}
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeOpacity={unlocked ? 0.9 : lockedOpacity}
            />
          </g>
        );

      case 'award':
        return (
          <g>
            {/* Split laureate ribbons */}
            <path
              d="M30.5 41.5L26 53.5L32.5 50.5L35 53.5L36 44M41.5 41.5L46 53.5L39.5 50.5L37 53.5L36 44"
              fill={unlocked ? accent : 'none'}
              fillOpacity={unlocked ? 0.22 : 0}
              stroke={strokePrimary}
              strokeWidth={1.5}
              strokeLinejoin="round"
              strokeOpacity={unlocked ? 0.9 : lockedOpacity}
              strokeDasharray={unlocked ? undefined : '3 3'}
            />
            {/* Rosette seal */}
            <circle
              cx="36"
              cy="31.5"
              r="11.5"
              fill={unlocked ? accent : 'none'}
              fillOpacity={unlocked ? 0.18 : 0}
              stroke={strokePrimary}
              strokeWidth={1.65}
              strokeOpacity={unlocked ? 1 : lockedOpacity}
              strokeDasharray={unlocked ? undefined : '3 3'}
            />
            {/* Inner faceted crest */}
            <polygon
              points="36,24 41.5,31.5 36,39 30.5,31.5"
              fill={unlocked ? accent : 'none'}
              fillOpacity={unlocked ? 0.78 : 0}
              stroke={unlocked ? strokePrimary : strokePrimary}
              strokeWidth={1.4}
              strokeLinejoin="round"
              strokeOpacity={unlocked ? 0.9 : lockedOpacity}
            />
          </g>
        );

      case 'shield':
      default:
        return (
          <g>
            {/* Heraldic architectural shield */}
            <path
              d="M36 19L49 24.5V35C49 43.2 43.4 49.4 36 52.5C28.6 49.4 23 43.2 23 35V24.5L36 19Z"
              fill={unlocked ? accent : 'none'}
              fillOpacity={unlocked ? 0.18 : 0}
              stroke={strokePrimary}
              strokeWidth={1.65}
              strokeLinejoin="round"
              strokeOpacity={unlocked ? 1 : lockedOpacity}
              strokeDasharray={unlocked ? undefined : '3 3'}
            />
            {/* Inner shield facet */}
            <path
              d="M36 24L44.5 27.6V34.8C44.5 40.4 40.8 44.8 36 47.2C31.2 44.8 27.5 40.4 27.5 34.8V27.6L36 24Z"
              fill={unlocked ? accent : 'none'}
              fillOpacity={unlocked ? 0.25 : 0}
              stroke={unlocked ? accent : strokePrimary}
              strokeWidth={1.4}
              strokeLinejoin="round"
              strokeOpacity={unlocked ? 0.85 : lockedOpacity}
              strokeDasharray={unlocked ? undefined : '2.5 2.5'}
            />
            {/* Keystone diamond */}
            <polygon
              points="36,29.5 40,35 36,40.5 32,35"
              fill={unlocked ? accent : 'none'}
              fillOpacity={unlocked ? 0.88 : 0}
              stroke={strokePrimary}
              strokeWidth={1.35}
              strokeOpacity={unlocked ? 0.95 : lockedOpacity}
            />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 72 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.34" />
          <stop offset="62%" stopColor={accent} stopOpacity="0.1" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={surfaceId} x1="12" y1="8" x2="60" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--nexus-surface)" stopOpacity="0.95" />
          <stop offset="100%" stopColor="var(--nexus-bg)" stopOpacity="0.88" />
        </linearGradient>
      </defs>

      {/* Ambient radial halo when unlocked */}
      {unlocked ? <circle cx="36" cy="36" r="34" fill={`url(#${glowId})`} /> : null}

      {/* Outer octagonal medallion frame */}
      <polygon
        points="36,5 56,13.5 64.5,36 56,58.5 36,67 16,58.5 7.5,36 16,13.5"
        fill={unlocked ? `url(#${surfaceId})` : 'none'}
        stroke={unlocked ? strokePrimary : strokePrimary}
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeOpacity={unlocked ? 0.88 : lockedOpacity}
        strokeDasharray={unlocked ? undefined : '3.5 3.5'}
      />

      {/* Precision inner bezel ring */}
      <circle
        cx="36"
        cy="36"
        r="25"
        stroke={unlocked ? accent : strokePrimary}
        strokeWidth={1.25}
        strokeOpacity={unlocked ? 0.45 : lockedOpacity * 0.75}
        strokeDasharray={unlocked ? undefined : '2.5 3'}
      />

      {/* Cardinal calibration ticks (unlocked emphasis) */}
      <path
        d="M36 7.5V10.5M36 61.5V64.5M7.5 36H10.5M61.5 36H64.5"
        stroke={unlocked ? accent : strokePrimary}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeOpacity={unlocked ? 0.9 : lockedOpacity * 0.7}
      />

      {renderCoreMotif()}
    </svg>
  );
}
