import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { getCurrentUserProfile } from '@/modules/iam';
import { InstitutionSettingsClient } from '@/shared/components/settings/InstitutionSettingsClient';
import { getInstitutionSettings } from '@/shared/lib/settings/institution';

export default async function SettingsPage() {
  const currentUser = await getCurrentUserProfile();

  if (!currentUser) {
    redirect('/login');
  }

  if (currentUser.role !== 'super_admin') {
    return (
      <section className="max-w-xl mx-auto py-8">
        <div className="rounded-2xl bg-[var(--nexus-surface)]/90 border border-slate-900/10 p-6 sm:p-8 space-y-4">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-semibold text-[var(--nexus-ink)]">Acceso restringido</h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Esta sección es exclusiva para la administración general de la institución. Si
              necesitas actualizar el logotipo, los colores o los medios de pago, solicítalo al
              administrador principal.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/"
              className="min-h-11 px-4 py-2.5 rounded-xl btn-obsidian text-sm font-medium inline-flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
              <span>Volver al inicio</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const initialSettings = await getInstitutionSettings();

  return <InstitutionSettingsClient initialSettings={initialSettings} />;
}
