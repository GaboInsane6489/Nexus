import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const paymentWebhookSchema = z.object({
  orderId: z.string().uuid(),
  event: z.enum(['payment.confirmed', 'payment.failed']),
  externalReference: z.string().trim().max(200).optional(),
});

function verifyHmacSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader) {
    return false;
  }

  const trimmed = signatureHeader.trim();
  const providedHex = trimmed.startsWith('sha256=')
    ? trimmed.slice('sha256='.length).toLowerCase()
    : trimmed.toLowerCase();

  const expectedHex = createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('hex');

  const providedBuffer = Buffer.from(providedHex, 'utf8');
  const expectedBuffer = Buffer.from(expectedHex, 'utf8');

  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(providedBuffer, expectedBuffer);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const secret =
    process.env.PAYMENT_WEBHOOK_SECRET?.trim() ||
    process.env.N8N_WEBHOOK_SECRET?.trim();

  if (!secret) {
    return NextResponse.json(
      { error: 'WEBHOOK_NOT_CONFIGURED' },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const signatureHeader = request.headers.get('x-nexus-signature');

  if (!verifyHmacSignature(rawBody, signatureHeader, secret)) {
    return NextResponse.json(
      { error: 'INVALID_SIGNATURE' },
      { status: 401 }
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: 'INVALID_JSON' },
      { status: 400 }
    );
  }

  const validated = paymentWebhookSchema.safeParse(parsedJson);
  if (!validated.success) {
    return NextResponse.json(
      {
        error: 'INVALID_PAYLOAD',
        issues: validated.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  return NextResponse.json(
    {
      received: true,
      orderId: validated.data.orderId,
      event: validated.data.event,
      externalReference: validated.data.externalReference ?? null,
      processedAt: new Date().toISOString(),
    },
    { status: 200 }
  );
}
