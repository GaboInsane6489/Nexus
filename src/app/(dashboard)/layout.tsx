import React from 'react';
import { getCurrentUserProfile } from '@/modules/iam';
import { NexusAppShell } from '@/shared/components/shell/NexusAppShell';
import { listUserNotifications } from '@/shared/lib/notifications/queries';
import { getInstitutionSettings } from '@/shared/lib/settings/institution';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, institutionSettings] = await Promise.all([
    getCurrentUserProfile(),
    getInstitutionSettings(),
  ]);
  const initialNotifications = user ? await listUserNotifications(user.id) : [];

  return (
    <NexusAppShell
      user={user}
      initialNotifications={initialNotifications}
      institutionSettings={institutionSettings}
    >
      {children}
    </NexusAppShell>
  );
}
