export interface NexusBrandMarkProps {
  className?: string;
  title?: string;
}

/**
 * Bespoke geometric faceted emblem for Nexus.
 * Uses `currentColor` for architectural structural strokes and `var(--nexus-accent)`
 * for the faceted diamond core.
 */
export function NexusBrandMark({
  className = 'h-7 w-7',
  title,
}: NexusBrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}

      {/* Outer chamfered architectural frame */}
      <polygon
        points="16,2 27.5,8.5 27.5,23.5 16,30 4.5,23.5 4.5,8.5"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />

      {/* Inner faceted nexus ribs */}
      <path
        d="M16 2V9.5M16 22.5V30M4.5 8.5L11 12.25M27.5 8.5L21 12.25M4.5 23.5L11 19.75M27.5 23.5L21 19.75"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeOpacity={0.65}
      />

      {/* Secondary structural octagon ring */}
      <polygon
        points="16,6.5 23.5,11 23.5,21 16,25.5 8.5,21 8.5,11"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeOpacity={0.35}
      />

      {/* Faceted diamond core */}
      <polygon
        points="16,9.5 21.5,16 16,22.5 10.5,16"
        fill="var(--nexus-accent)"
        fillOpacity={0.18}
        stroke="var(--nexus-accent)"
        strokeWidth={1.65}
        strokeLinejoin="round"
      />

      {/* Upper-left & lower-right diamond facets for depth */}
      <polygon
        points="16,9.5 21.5,16 16,16"
        fill="var(--nexus-accent)"
        fillOpacity={0.42}
      />
      <polygon
        points="16,16 10.5,16 16,22.5"
        fill="var(--nexus-accent)"
        fillOpacity={0.28}
      />

      {/* Precision center node */}
      <circle cx="16" cy="16" r="1.35" fill="currentColor" />
    </svg>
  );
}
