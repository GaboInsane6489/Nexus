'use client';

import { useId } from 'react';

export type CertificateSealStatus = 'VALID' | 'REVOKED' | 'valid' | 'revoked';

export interface CertificateGuillocheSealProps {
  status?: CertificateSealStatus;
  className?: string;
  label?: string;
}

const ROSETTE_SPOKES = Array.from({ length: 24 }, (_, idx) => idx * 15);
const INNER_TICKS = Array.from({ length: 12 }, (_, idx) => idx * 30);

/**
 * Intricate geometric guilloche rosette seal for Nexus verifiable certificates.
 * Supports VALID (`--nexus-accent` + `#10B981`) and REVOKED (`#EF4444`) variants
 * with zero emojis and crisp architectural linework.
 */
export function CertificateGuillocheSeal({
  status = 'VALID',
  className = 'h-28 w-28',
  label,
}: CertificateGuillocheSealProps) {
  const uid = useId().replace(/:/g, '');
  const coreGradientId = `nexus-seal-core-${uid}`;
  const isRevoked = status === 'REVOKED' || status === 'revoked';

  const primaryTone = isRevoked ? '#EF4444' : '#10B981';
  const secondaryTone = isRevoked ? '#EF4444' : 'var(--nexus-accent)';

  return (
    <svg
      viewBox="0 0 140 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={label ? 'img' : undefined}
      aria-hidden={label ? undefined : true}
      aria-label={label}
    >
      {label ? <title>{label}</title> : null}
      <defs>
        <radialGradient id={coreGradientId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={primaryTone} stopOpacity="0.22" />
          <stop offset="72%" stopColor={secondaryTone} stopOpacity="0.08" />
          <stop offset="100%" stopColor={secondaryTone} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ambient radial tint */}
      <circle cx="70" cy="70" r="64" fill={`url(#${coreGradientId})`} />

      {/* Outer scalloped guilloche petals (24-fold symmetry) */}
      <g>
        {ROSETTE_SPOKES.map((angle) => (
          <g key={angle} transform={`rotate(${angle} 70 70)`}>
            <path
              d="M70 8C74 14 74 22 70 28C66 22 66 14 70 8Z"
              stroke={secondaryTone}
              strokeWidth={1.1}
              strokeOpacity={isRevoked ? 0.5 : 0.65}
            />
            <line
              x1="70"
              y1="14"
              x2="70"
              y2="24"
              stroke={primaryTone}
              strokeWidth={1}
              strokeOpacity={0.55}
            />
          </g>
        ))}
      </g>

      {/* Interlocking rotated geometric octagrams */}
      <rect
        x="26"
        y="26"
        width="88"
        height="88"
        rx="6"
        stroke={secondaryTone}
        strokeWidth={1.15}
        strokeOpacity={0.55}
        transform="rotate(22.5 70 70)"
      />
      <rect
        x="26"
        y="26"
        width="88"
        height="88"
        rx="6"
        stroke={primaryTone}
        strokeWidth={1.15}
        strokeOpacity={0.45}
        transform="rotate(67.5 70 70)"
      />

      {/* Precision concentric rings */}
      <circle
        cx="70"
        cy="70"
        r="50"
        stroke={secondaryTone}
        strokeWidth={1.4}
        strokeOpacity={0.75}
      />
      <circle
        cx="70"
        cy="70"
        r="44"
        stroke={primaryTone}
        strokeWidth={1}
        strokeDasharray="2.5 3"
        strokeOpacity={0.7}
      />
      <circle
        cx="70"
        cy="70"
        r="34"
        fill="var(--nexus-surface)"
        fillOpacity={0.9}
        stroke={primaryTone}
        strokeWidth={1.6}
      />

      {/* 12-hour precision bezel ticks */}
      <g>
        {INNER_TICKS.map((angle) => (
          <line
            key={angle}
            x1="70"
            y1="38"
            x2="70"
            y2="41.5"
            stroke={secondaryTone}
            strokeWidth={1.3}
            strokeLinecap="round"
            transform={`rotate(${angle} 70 70)`}
          />
        ))}
      </g>

      {/* Center authenticity emblem */}
      {isRevoked ? (
        <g>
          <circle
            cx="70"
            cy="70"
            r="22"
            stroke="#EF4444"
            strokeWidth={1.3}
            strokeOpacity={0.45}
            strokeDasharray="3 3"
          />
          <path
            d="M61 61L79 79M79 61L61 79"
            stroke="#EF4444"
            strokeWidth={2.2}
            strokeLinecap="round"
          />
        </g>
      ) : (
        <g>
          <polygon
            points="70,48 89,59 89,81 70,92 51,81 51,59"
            fill="#10B981"
            fillOpacity={0.12}
            stroke={secondaryTone}
            strokeWidth={1.35}
            strokeLinejoin="round"
          />
          <path
            d="M60.5 70.5L67 77L80.5 63.5"
            stroke="#10B981"
            strokeWidth={2.3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Pure TypeScript ISO/IEC 18004 QR Code Generator (Byte mode, EC Level L)
// Supports Version 3 (29x29, <=53B), Version 4 (33x33, <=78B), Version 5 (37x37, <=106B)
// ---------------------------------------------------------------------------

interface QrVersionSpec {
  version: 3 | 4 | 5;
  size: 29 | 33 | 37;
  dataCodewords: number;
  ecCodewords: number;
  alignmentCenter: number;
  maxBytes: number;
}

const QR_VERSIONS: readonly QrVersionSpec[] = [
  { version: 3, size: 29, dataCodewords: 55, ecCodewords: 15, alignmentCenter: 22, maxBytes: 53 },
  { version: 4, size: 33, dataCodewords: 80, ecCodewords: 20, alignmentCenter: 26, maxBytes: 78 },
  { version: 5, size: 37, dataCodewords: 108, ecCodewords: 26, alignmentCenter: 30, maxBytes: 106 },
] as const;

// Format string for EC Level L (01), Mask 0 (000) after BCH(15,5) + XOR 0x5412
const FORMAT_L_MASK0 = 0x77c4;

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if ((x & 0x100) !== 0) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) {
    return 0;
  }
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(ecCount: number): Uint8Array {
  let gen = new Uint8Array([1]);
  for (let i = 0; i < ecCount; i += 1) {
    const next = new Uint8Array(gen.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < gen.length; j += 1) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], root);
    }
    gen = next;
  }
  return gen;
}

function computeRsRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = buildRsGenerator(ecCount);
  const work = new Uint8Array(data.length + ecCount);
  work.set(data, 0);

  for (let i = 0; i < data.length; i += 1) {
    const factor = work[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        work[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }

  return work.slice(data.length);
}

function selectVersion(byteLength: number): QrVersionSpec {
  for (const spec of QR_VERSIONS) {
    if (byteLength <= spec.maxBytes) {
      return spec;
    }
  }
  return QR_VERSIONS[QR_VERSIONS.length - 1];
}

function encodeBytePayload(rawBytes: Uint8Array, dataCodewords: number): Uint8Array {
  const totalBits = dataCodewords * 8;
  const bits: number[] = [];

  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >> i) & 1);
    }
  };

  // Byte mode indicator (0100) + 8-bit length
  pushBits(0b0100, 4);
  pushBits(rawBytes.length, 8);

  for (let i = 0; i < rawBytes.length; i += 1) {
    pushBits(rawBytes[i], 8);
  }

  // Terminator (up to 4 zero bits)
  const terminatorLen = Math.min(4, totalBits - bits.length);
  for (let i = 0; i < terminatorLen; i += 1) {
    bits.push(0);
  }

  // Align to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const out = new Uint8Array(dataCodewords);
  const byteCount = bits.length / 8;
  for (let i = 0; i < byteCount; i += 1) {
    let b = 0;
    for (let bit = 0; bit < 8; bit += 1) {
      b = (b << 1) | bits[i * 8 + bit];
    }
    out[i] = b;
  }

  // Pad alternating 0xEC and 0x11
  const padBytes = [0xec, 0x11] as const;
  for (let i = byteCount; i < dataCodewords; i += 1) {
    out[i] = padBytes[(i - byteCount) % 2];
  }

  return out;
}

function createQrMatrix(value: string): { size: number; modules: boolean[][] } {
  const encoder = new TextEncoder();
  const encoded = encoder.encode(value || 'NEXUS');
  const spec = selectVersion(encoded.length);
  const payload = encoded.length > spec.maxBytes ? encoded.slice(0, spec.maxBytes) : encoded;

  const dataCodewords = encodeBytePayload(payload, spec.dataCodewords);
  const ecCodewords = computeRsRemainder(dataCodewords, spec.ecCodewords);
  const allCodewords = new Uint8Array(dataCodewords.length + ecCodewords.length);
  allCodewords.set(dataCodewords, 0);
  allCodewords.set(ecCodewords, dataCodewords.length);

  const size = spec.size;
  const modules: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const isFunction: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  );

  const setFn = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = dark;
      isFunction[r][c] = true;
    }
  };

  // Finder patterns (7x7) + 1-module light separators
  const drawFinder = (topRow: number, leftCol: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = topRow + dr;
        const c = leftCol + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) {
          continue;
        }
        const inPattern = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark = inPattern && Math.max(Math.abs(dr - 3), Math.abs(dc - 3)) !== 2;
        setFn(r, c, dark);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    const dark = i % 2 === 0;
    setFn(6, i, dark);
    setFn(i, 6, dark);
  }

  // Alignment pattern (Versions 3, 4, 5 have a single free center at [align, align])
  const align = spec.alignmentCenter;
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
      setFn(align + dr, align + dc, dark);
    }
  }

  // Reserve format info zones + mandatory dark module
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      setFn(8, i, false);
      setFn(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i += 1) {
    setFn(8, size - 1 - i, false);
    if (i < 7) {
      setFn(size - 1 - i, 8, false);
    }
  }
  setFn(size - 8, 8, true);

  // Place data + EC bits in zig-zag with Mask 0: (row + col) % 2 === 0
  const totalBits = allCodewords.length * 8;
  let bitIdx = 0;
  let dirUp = true;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) {
      right = 5;
    }
    for (let vert = 0; vert < size; vert += 1) {
      const row = dirUp ? size - 1 - vert : vert;
      for (let lr = 0; lr < 2; lr += 1) {
        const col = right - lr;
        if (!isFunction[row][col]) {
          let dark = false;
          if (bitIdx < totalBits) {
            dark = ((allCodewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) === 1;
            bitIdx += 1;
          }
          if ((row + col) % 2 === 0) {
            dark = !dark;
          }
          modules[row][col] = dark;
        }
      }
    }
    dirUp = !dirUp;
  }

  // Write 15-bit format information (EC L, Mask 0)
  for (let pos = 0; pos < 15; pos += 1) {
    const bit = ((FORMAT_L_MASK0 >> (14 - pos)) & 1) === 1;

    // Copy 1: around top-left finder
    if (pos < 6) {
      setFn(8, pos, bit);
    } else if (pos === 6) {
      setFn(8, 7, bit);
    } else if (pos === 7) {
      setFn(8, 8, bit);
    } else if (pos === 8) {
      setFn(7, 8, bit);
    } else {
      setFn(14 - pos, 8, bit);
    }

    // Copy 2: bottom-left & top-right
    if (pos < 7) {
      setFn(size - 1 - pos, 8, bit);
    } else {
      setFn(8, size - 15 + pos, bit);
    }
  }

  return { size, modules };
}

export interface CertificateQrSvgProps {
  value: string;
  className?: string;
  quietZone?: number;
  ariaLabel?: string;
}

/**
 * Pure TypeScript ISO/IEC 18004 QR Code SVG generator (Byte mode, EC Level L,
 * Versions 3-5 with Reed-Solomon EC and Mask 0). Renders crisp `<rect>` modules
 * with zero external dependencies.
 */
export function CertificateQrSvg({
  value,
  className = 'h-24 w-24',
  quietZone = 2,
  ariaLabel,
}: CertificateQrSvgProps) {
  const { size, modules } = createQrMatrix(value);
  const totalSize = size + quietZone * 2;
  const label = ariaLabel ?? `Codigo QR de verificacion ${value}`;

  return (
    <svg
      viewBox={`0 0 ${totalSize} ${totalSize}`}
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
    >
      <rect x={0} y={0} width={totalSize} height={totalSize} fill="#FFFFFF" />
      {modules.map((rowModules, rowIdx) =>
        rowModules.map((isDark, colIdx) =>
          isDark ? (
            <rect
              key={`${rowIdx}-${colIdx}`}
              x={colIdx + quietZone}
              y={rowIdx + quietZone}
              width={1}
              height={1}
              fill="var(--nexus-ink)"
            />
          ) : null
        )
      )}
    </svg>
  );
}
