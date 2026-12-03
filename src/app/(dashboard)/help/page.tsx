import React from 'react';
import type { Metadata } from 'next';
import { getCurrentUserProfile } from '@/modules/iam';
import { UserManualClient } from '@/shared/components/help/UserManualClient';

export const metadata: Metadata = {
  title: 'Centro de ayuda y manual de usuario | Nexus',
  description:
    'Guías prácticas paso a paso para estudiantes, profesores, coordinadores y administradores.',
};

export default async function HelpPage() {
  const user = await getCurrentUserProfile();

  return <UserManualClient initialRole={user?.role ?? 'student'} />;
}
