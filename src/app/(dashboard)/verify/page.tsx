import React from 'react';
import { getCurrentUserProfile } from '@/modules/iam';
import { getInstitutionSettings } from '@/shared/lib/settings/institution';
import {
  listIssuedCertificates,
  listConstanciaIssuanceOptions,
  verifyCertificateByCodeRpc,
  CertificateVerifierClient,
  type ConstanciaTargetOptions,
} from '@/modules/certificates';
import {
  listCatalogBadgesWithStatus,
  getUserGamificationSummary,
} from '@/modules/gamification';

interface VerifyPortalPageProps {
  searchParams: Promise<{ code?: string }>;
}

const EMPTY_CONSTANCIA_OPTIONS: ConstanciaTargetOptions = {
  students: [],
  terms: [],
  sections: [],
};

export default async function VerifyPortalPage({
  searchParams,
}: VerifyPortalPageProps) {
  const { code } = await searchParams;
  const trimmedCode = code?.trim();

  const [currentUser, institutionSettings] = await Promise.all([
    getCurrentUserProfile(),
    getInstitutionSettings(),
  ]);

  const [
    allCertificates,
    issuanceOptions,
    initialVerification,
    badges,
    gamificationSummary,
  ] = await Promise.all([
    currentUser ? listIssuedCertificates(10) : Promise.resolve([]),
    currentUser
      ? listConstanciaIssuanceOptions(currentUser)
      : Promise.resolve(EMPTY_CONSTANCIA_OPTIONS),
    trimmedCode
      ? verifyCertificateByCodeRpc(trimmedCode)
      : Promise.resolve(null),
    listCatalogBadgesWithStatus(currentUser?.id),
    currentUser
      ? getUserGamificationSummary(currentUser.id)
      : Promise.resolve(null),
  ]);

  return (
    <CertificateVerifierClient
      initialPayload={initialVerification}
      allCertificates={allCertificates}
      badges={badges}
      userRole={currentUser?.role ?? null}
      initialGamification={gamificationSummary}
      issuanceOptions={issuanceOptions}
      institutionSettings={institutionSettings}
      publicOrigin={process.env.NEXT_PUBLIC_APP_URL ?? ''}
    />
  );
}
