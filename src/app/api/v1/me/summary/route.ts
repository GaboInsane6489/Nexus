import { NextResponse } from 'next/server';
import { getCurrentUserProfile } from '@/modules/iam';
import { getInstitutionSettings } from '@/shared/lib/settings/institution';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  try {
    const user = await getCurrentUserProfile();

    if (!user) {
      return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 });
    }

    const settings = await getInstitutionSettings();
    const settingsSummary = {
      institutionName: settings.institutionName,
      institutionTagline: settings.institutionTagline,
      certificatePrefix: settings.certificatePrefix,
      themePreset: settings.themePreset,
      gradingScale: settings.gradingScale,
      minPassingGrade: settings.minPassingGrade,
      acceptedPaymentMethods: settings.acceptedPaymentMethods,
    };

    return NextResponse.json(
      {
        user,
        settingsSummary,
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
