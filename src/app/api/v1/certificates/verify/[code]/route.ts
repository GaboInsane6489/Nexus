import { NextResponse, type NextRequest } from 'next/server';
import { verifyCertificateByCodeRpc } from '@/modules/certificates';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> }
): Promise<NextResponse> {
  const { code } = await context.params;
  const normalizedCode = decodeURIComponent(code ?? '').trim();

  if (!normalizedCode) {
    return NextResponse.json(
      { error: 'INVALID_CODE', message: 'Verification code is required.' },
      { status: 400 }
    );
  }

  try {
    const result = await verifyCertificateByCodeRpc(normalizedCode);

    if (result.status === 'NOT_FOUND') {
      return NextResponse.json(
        { error: 'NOT_FOUND', status: result.status },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        status: result.status,
        certificate: result.certificate ?? null,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, max-age=60',
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
