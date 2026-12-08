import { NextResponse, type NextRequest } from 'next/server';
import { getCurriculumDagSnapshot } from '@/modules/catalog';
import { getCommerceOfferingsSnapshot } from '@/modules/commerce';

export const dynamic = 'force-dynamic';

function parseBoundedInt(
  raw: string | null,
  fallback: number,
  min: number,
  max: number
): number {
  if (raw === null || raw.trim() === '') {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const limit = parseBoundedInt(request.nextUrl.searchParams.get('limit'), 20, 1, 50);
  const offset = parseBoundedInt(
    request.nextUrl.searchParams.get('offset'),
    0,
    0,
    Number.MAX_SAFE_INTEGER
  );

  try {
    const [dagSnapshot, commerceSnapshot] = await Promise.all([
      getCurriculumDagSnapshot(),
      getCommerceOfferingsSnapshot(),
    ]);

    const totalPaths = dagSnapshot.paths.length;
    const totalCohorts = commerceSnapshot.cohorts.length;
    const paths = dagSnapshot.paths.slice(offset, offset + limit);
    const cohorts = commerceSnapshot.cohorts.slice(offset, offset + limit);

    return NextResponse.json(
      {
        pagination: {
          limit,
          offset,
          totalPaths,
          totalCohorts,
        },
        paths,
        cohorts,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
