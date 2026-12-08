export type EmptyStateVariant =
  | 'sections'
  | 'orders'
  | 'notifications'
  | 'activity'
  | 'search'
  | 'not-found';

export interface EmptyStateSvgProps {
  variant: EmptyStateVariant;
  className?: string;
}

/**
 * Minimalist architectural line-art SVGs for empty states across Nexus.
 * Enforces 1.5px structural strokes in `--nexus-ink` with `--nexus-accent` focal geometry.
 */
export function EmptyStateSvg({ variant, className = 'h-24 w-24' }: EmptyStateSvgProps) {
  const ink = 'var(--nexus-ink)';
  const accent = 'var(--nexus-accent)';

  const renderIllustration = () => {
    switch (variant) {
      case 'sections':
        return (
          <g>
            {/* Stacked modular syllabus layers */}
            <rect
              x="22"
              y="26"
              width="52"
              height="14"
              rx="3"
              stroke={ink}
              strokeWidth={1.5}
              strokeOpacity={0.85}
            />
            <rect
              x="22"
              y="46"
              width="52"
              height="14"
              rx="3"
              stroke={ink}
              strokeWidth={1.5}
              strokeOpacity={0.55}
              strokeDasharray="3.5 3.5"
            />
            <rect
              x="22"
              y="66"
              width="36"
              height="10"
              rx="2.5"
              stroke={ink}
              strokeWidth={1.5}
              strokeOpacity={0.35}
            />
            {/* Accent index tab & corner diamond */}
            <path
              d="M29 33H46M59 33H66"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeOpacity={0.65}
            />
            <polygon
              points="68,16 74,22 68,28 62,22"
              fill={accent}
              fillOpacity={0.18}
              stroke={accent}
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
          </g>
        );

      case 'orders':
        return (
          <g>
            {/* Architectural ledger folio */}
            <path
              d="M27 18H63C65.2 18 67 19.8 67 22V76L61 72L55 76L49 72L43 76L37 72L31 76L23 72V22C23 19.8 24.8 18 27 18Z"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinejoin="round"
              strokeOpacity={0.85}
            />
            {/* Ledger rows */}
            <path
              d="M32 32H58M32 42H52M32 52H46"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeOpacity={0.55}
            />
            {/* Verification seal ring */}
            <circle
              cx="60"
              cy="56"
              r="11"
              fill="var(--nexus-surface)"
              stroke={accent}
              strokeWidth={1.5}
            />
            <path
              d="M55.5 56H64.5M60 51.5V60.5"
              stroke={accent}
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          </g>
        );

      case 'notifications':
        return (
          <g>
            {/* Concentric acoustic wave arcs */}
            <path
              d="M24 38C24 26 32.5 18 48 18C63.5 18 72 26 72 38"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeDasharray="3 3.5"
              strokeOpacity={0.35}
            />
            {/* Architectural resonator bell */}
            <path
              d="M33 43C33 34.7 39.7 28 48 28C56.3 28 63 34.7 63 43V56L68 62H28L33 56V43Z"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinejoin="round"
              strokeOpacity={0.88}
            />
            <path
              d="M42.5 67C43.7 69.5 45.7 71 48 71C50.3 71 52.3 69.5 53.5 67"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeOpacity={0.8}
            />
            {/* Silent calibration node */}
            <circle
              cx="64"
              cy="28"
              r="5"
              fill={accent}
              fillOpacity={0.2}
              stroke={accent}
              strokeWidth={1.5}
            />
          </g>
        );

      case 'activity':
        return (
          <g>
            {/* Calibrated baseline grid */}
            <path
              d="M18 68H78M18 26V68"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeOpacity={0.45}
            />
            <path
              d="M18 48H78"
              stroke={ink}
              strokeWidth={1.2}
              strokeDasharray="2.5 3.5"
              strokeOpacity={0.25}
            />
            {/* Telemetry waveform */}
            <path
              d="M23 58L35 46L46 53L59 33L73 41"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={0.88}
            />
            {/* Key milestone nodes */}
            <circle cx="35" cy="46" r="2.8" fill="var(--nexus-surface)" stroke={ink} strokeWidth={1.5} />
            <circle cx="46" cy="53" r="2.8" fill="var(--nexus-surface)" stroke={ink} strokeWidth={1.5} />
            <circle
              cx="59"
              cy="33"
              r="4.2"
              fill={accent}
              fillOpacity={0.24}
              stroke={accent}
              strokeWidth={1.5}
            />
          </g>
        );

      case 'search':
        return (
          <g>
            {/* Background catalog rows */}
            <path
              d="M20 26H52M20 36H40M20 68H48"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeOpacity={0.35}
            />
            {/* Optical reticle circle */}
            <circle
              cx="49"
              cy="45"
              r="18"
              fill="var(--nexus-surface)"
              fillOpacity={0.75}
              stroke={ink}
              strokeWidth={1.5}
              strokeOpacity={0.9}
            />
            {/* Reticle crosshairs */}
            <path
              d="M49 34V38M49 52V56M38 45H42M56 45H60"
              stroke={accent}
              strokeWidth={1.5}
              strokeLinecap="round"
            />
            {/* Focal prism */}
            <polygon
              points="49,40 54,45 49,50 44,45"
              fill={accent}
              fillOpacity={0.22}
              stroke={accent}
              strokeWidth={1.4}
              strokeLinejoin="round"
            />
            {/* Loupe handle */}
            <path
              d="M62 58L75 71"
              stroke={ink}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
          </g>
        );

      case 'not-found':
      default:
        return (
          <g>
            {/* Disconnected architectural frame */}
            <path
              d="M20 34V22H34M62 22H76V34M76 60V74H62M34 74H20V60"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={0.55}
            />
            {/* Broken compass link */}
            <circle
              cx="48"
              cy="48"
              r="15"
              stroke={ink}
              strokeWidth={1.5}
              strokeDasharray="4 3.5"
              strokeOpacity={0.85}
            />
            <path
              d="M36 60L60 36"
              stroke={accent}
              strokeWidth={1.5}
              strokeLinecap="round"
            />
            <polygon
              points="48,42 54,48 48,54 42,48"
              fill={accent}
              fillOpacity={0.24}
              stroke={accent}
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle architectural baseline */}
      <circle
        cx="48"
        cy="48"
        r="41"
        stroke={ink}
        strokeWidth={1}
        strokeOpacity={0.08}
      />
      {renderIllustration()}
    </svg>
  );
}

export type NexusRoleKey =
  | 'student'
  | 'guardian'
  | 'instructor'
  | 'coordinator'
  | 'super_admin';

export interface RoleSpotSvgProps {
  role: NexusRoleKey;
  className?: string;
}

/**
 * Architectural spot illustrations for each Nexus role tab in the Help Center.
 * 1.5px stroke hierarchy using `--nexus-ink` and `--nexus-accent`.
 */
export function RoleSpotSvg({ role, className = 'h-14 w-14' }: RoleSpotSvgProps) {
  const ink = 'var(--nexus-ink)';
  const accent = 'var(--nexus-accent)';

  const renderRoleArt = () => {
    switch (role) {
      case 'student':
        return (
          <g>
            {/* Learning path nodes & ascending folio */}
            <path
              d="M14 48L28 36L40 42L52 24"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="14" cy="48" r="3" fill="var(--nexus-surface)" stroke={ink} strokeWidth={1.5} />
            <circle cx="28" cy="36" r="3" fill="var(--nexus-surface)" stroke={ink} strokeWidth={1.5} />
            <circle cx="40" cy="42" r="3" fill="var(--nexus-surface)" stroke={ink} strokeWidth={1.5} />
            <polygon
              points="52,16 58,24 52,32 46,24"
              fill={accent}
              fillOpacity={0.24}
              stroke={accent}
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
            <path
              d="M14 22H34M14 28H26"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeOpacity={0.45}
            />
          </g>
        );

      case 'guardian':
        return (
          <g>
            {/* Protective family crest & linked guardian-student nodes */}
            <path
              d="M32 12L50 19V33C50 43.5 42.2 50.8 32 54C21.8 50.8 14 43.5 14 33V19L32 12Z"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
            <path
              d="M24 38C24 34.5 27.5 32 32 32C36.5 32 40 34.5 40 38"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeOpacity={0.75}
            />
            <circle
              cx="26"
              cy="27"
              r="3.2"
              fill="var(--nexus-surface)"
              stroke={ink}
              strokeWidth={1.5}
            />
            <circle
              cx="38"
              cy="28"
              r="2.8"
              fill={accent}
              fillOpacity={0.24}
              stroke={accent}
              strokeWidth={1.5}
            />
            <path
              d="M28.5 39.5L31 42L36 37"
              stroke={accent}
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );

      case 'instructor':
        return (
          <g>
            {/* Evaluation rubric board & calibrated indicator */}
            <rect
              x="14"
              y="14"
              width="38"
              height="36"
              rx="4"
              stroke={ink}
              strokeWidth={1.5}
            />
            <path
              d="M21 24H45M21 32H39M21 40H33"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeOpacity={0.7}
            />
            <circle
              cx="45"
              cy="44"
              r="9"
              fill="var(--nexus-surface)"
              stroke={accent}
              strokeWidth={1.5}
            />
            <path
              d="M41.5 44L44 46.5L49 41.5"
              stroke={accent}
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );

      case 'coordinator':
        return (
          <g>
            {/* Cohort DAG orchestration matrix */}
            <path
              d="M20 22L34 33M20 44L34 33M34 33H48"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeOpacity={0.75}
            />
            <rect
              x="12"
              y="16"
              width="12"
              height="12"
              rx="2.5"
              fill="var(--nexus-surface)"
              stroke={ink}
              strokeWidth={1.5}
            />
            <rect
              x="12"
              y="38"
              width="12"
              height="12"
              rx="2.5"
              fill="var(--nexus-surface)"
              stroke={ink}
              strokeWidth={1.5}
            />
            <circle
              cx="34"
              cy="33"
              r="6"
              fill={accent}
              fillOpacity={0.22}
              stroke={accent}
              strokeWidth={1.5}
            />
            <polygon
              points="50,25 57,33 50,41 43,33"
              fill="var(--nexus-surface)"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
          </g>
        );

      case 'super_admin':
      default:
        return (
          <g>
            {/* Sovereign governance prism & concentric security frame */}
            <polygon
              points="32,10 52,21.5 52,44.5 32,56 12,44.5 12,21.5"
              stroke={ink}
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
            <circle
              cx="32"
              cy="33"
              r="12"
              stroke={ink}
              strokeWidth={1.4}
              strokeDasharray="3 3"
              strokeOpacity={0.6}
            />
            <polygon
              points="32,23 41,33 32,43 23,33"
              fill={accent}
              fillOpacity={0.24}
              stroke={accent}
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
            <circle cx="32" cy="33" r="2.2" fill={ink} />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {renderRoleArt()}
    </svg>
  );
}
