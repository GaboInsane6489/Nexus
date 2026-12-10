import React from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUserProfile } from '@/modules/iam';
import {
  listCohortErpBundles,
  listSectionBoletaScopes,
  AcademicErpWorkspaceClient,
} from '@/modules/academic-erp';
import { getInstitutionSettings } from '@/shared/lib/settings/institution';

export default async function ErpPage() {
  const currentUser = await getCurrentUserProfile();

  if (!currentUser) {
    redirect('/login');
  }

  const isStaff =
    currentUser.role === 'super_admin' ||
    currentUser.role === 'coordinator' ||
    currentUser.role === 'instructor';

  const [bundles, boletaScopes, institutionSettings] = await Promise.all([
    listCohortErpBundles(),
    isStaff
      ? listSectionBoletaScopes()
      : Promise.resolve({ scopes: [], lapsos: [] }),
    getInstitutionSettings(),
  ]);

  return (
    <AcademicErpWorkspaceClient
      bundles={bundles}
      currentUserRole={currentUser.role}
      currentUserId={currentUser.id}
      boletaScopes={boletaScopes}
      institutionSettings={institutionSettings}
    />
  );
}
