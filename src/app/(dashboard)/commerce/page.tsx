import React from 'react';
import { getCurrentUserProfile } from '@/modules/iam';
import {
  getCommerceOfferingsSnapshot,
  getLatestBcvRate,
  listStudentOrders,
  listPendingTreasuryOrders,
  listCatalogSelectOptions,
  listTuitionInvoicesForActor,
  listGuardianLinkedStudents,
  listActiveTermsAndStudentsForBilling,
  CommerceCheckoutExplorerClient,
} from '@/modules/commerce';

export default async function CommercePage() {
  const currentUser = await getCurrentUserProfile();
  const isStaff =
    currentUser?.role === 'coordinator' || currentUser?.role === 'super_admin';
  const isGuardian = currentUser?.role === 'guardian';

  const [
    snapshot,
    studentOrders,
    pendingOrders,
    selectOptions,
    latestBcvRate,
    tuitionInvoices,
    linkedStudents,
    billingCatalog,
  ] = await Promise.all([
    getCommerceOfferingsSnapshot(),
    currentUser ? listStudentOrders(currentUser.id) : Promise.resolve([]),
    isStaff ? listPendingTreasuryOrders() : Promise.resolve([]),
    listCatalogSelectOptions(),
    getLatestBcvRate(),
    currentUser
      ? listTuitionInvoicesForActor(currentUser.id, currentUser.role)
      : Promise.resolve([]),
    currentUser && isGuardian
      ? listGuardianLinkedStudents(currentUser.id)
      : Promise.resolve([]),
    isStaff
      ? listActiveTermsAndStudentsForBilling()
      : Promise.resolve({ terms: [], sections: [], students: [] }),
  ]);

  return (
    <CommerceCheckoutExplorerClient
      cohorts={snapshot.cohorts}
      coupons={snapshot.coupons}
      currentUserRole={currentUser?.role ?? null}
      studentOrders={studentOrders}
      pendingOrders={pendingOrders}
      selectOptions={selectOptions}
      latestBcvRate={latestBcvRate}
      tuitionInvoices={tuitionInvoices}
      billingOptions={{
        terms: billingCatalog.terms,
        sections: billingCatalog.sections,
        students: billingCatalog.students,
        linkedStudents,
      }}
    />
  );
}
