import React from 'react';
import { getCurrentUserProfile } from '@/modules/iam';
import {
  listIssuedCertificates,
  verifyCertificateByCodeRpc,
  CertificateVerifierClient,
} from '@/modules/certificates';
import {
  listCatalogBadgesWithStatus,
  getUserGamificationSummary,
} from '@/modules/gamification';

export default async function VerifyByCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const currentUser = await getCurrentUserProfile();

  const [allCertificates, initialVerification, badges, gamificationSummary] =
    await Promise.all([
      listIssuedCertificates(10),
      verifyCertificateByCodeRpc(code),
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
    />
  );
}
