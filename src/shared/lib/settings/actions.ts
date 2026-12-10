'use server';

import { revalidatePath } from 'next/cache';
import { getCurrentUserProfile } from '@/modules/iam';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/shared/lib/supabase/server';
import type { ActionResult } from '@/shared/types/action-result';
import {
  INSTITUTION_SETTINGS_LEGACY_SELECT_COLUMNS,
  INSTITUTION_SETTINGS_SELECT_COLUMNS,
  isMissingBackgroundStyleColumnError,
  mapInstitutionSettingsRow,
  updateInstitutionSettingsSchema,
  type InstitutionSettings,
  type InstitutionSettingsRow,
  type UpdateInstitutionSettingsInput,
} from './config';

export async function updateInstitutionSettingsAction(
  input: UpdateInstitutionSettingsInput
): Promise<ActionResult<InstitutionSettings>> {
  const currentUser = await getCurrentUserProfile();
  if (!currentUser) {
    return {
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Inicia sesión para guardar la configuración institucional.',
      },
    };
  }

  if (currentUser.role !== 'super_admin') {
    return {
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Solo la administración general puede modificar la identidad de la institución.',
      },
    };
  }

  const parsed = updateInstitutionSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Revisa los datos marcados antes de guardar.',
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'La conexión institucional aún no está configurada para guardar cambios.',
      },
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const dataToSave = parsed.data;
    const uniqueMethods = Array.from(new Set(dataToSave.acceptedPaymentMethods));

    const basePayload = {
      id: 1,
      institution_name: dataToSave.institutionName,
      institution_tagline: dataToSave.institutionTagline,
      logo_url: dataToSave.logoUrl,
      certificate_prefix: dataToSave.certificatePrefix,
      theme_preset: dataToSave.themePreset,
      bg_color: dataToSave.bgColor,
      surface_color: dataToSave.surfaceColor,
      ink_color: dataToSave.inkColor,
      accent_color: dataToSave.accentColor,
      grading_scale: dataToSave.gradingScale,
      min_passing_grade: Number(dataToSave.minPassingGrade.toFixed(2)),
      accepted_payment_methods: uniqueMethods,
      payment_instructions:
        dataToSave.paymentInstructions ||
        'Envía el comprobante con tu número de referencia y Cédula de Identidad.',
      updated_at: new Date().toISOString(),
    };

    const upsertWithMode = async (mode: 'full' | 'legacy_bg' | 'legacy_core') => {
      if (mode === 'full') {
        const payload = {
          ...basePayload,
          ...(dataToSave.backgroundStyle !== undefined
            ? { background_style: dataToSave.backgroundStyle }
            : {}),
          ...(dataToSave.directorName !== undefined
            ? { director_name: dataToSave.directorName }
            : {}),
          ...(dataToSave.directorTitle !== undefined
            ? { director_title: dataToSave.directorTitle }
            : {}),
          ...(dataToSave.institutionCode !== undefined
            ? { institution_code: dataToSave.institutionCode }
            : {}),
          ...(dataToSave.cityLabel !== undefined
            ? { city_label: dataToSave.cityLabel }
            : {}),
        };

        return supabase
          .from('institution_settings')
          .upsert(payload, { onConflict: 'id' })
          .select(INSTITUTION_SETTINGS_SELECT_COLUMNS)
          .single();
      }

      if (mode === 'legacy_bg') {
        const payload =
          dataToSave.backgroundStyle !== undefined
            ? { ...basePayload, background_style: dataToSave.backgroundStyle }
            : basePayload;

        return supabase
          .from('institution_settings')
          .upsert(payload, { onConflict: 'id' })
          .select(INSTITUTION_SETTINGS_LEGACY_SELECT_COLUMNS)
          .single();
      }

      return supabase
        .from('institution_settings')
        .upsert(basePayload, { onConflict: 'id' })
        .select(INSTITUTION_SETTINGS_LEGACY_SELECT_COLUMNS.replace('background_style, ', ''))
        .single();
    };

    let { data, error } = await upsertWithMode('full');

    if (error && isMissingBackgroundStyleColumnError(error)) {
      const legacyBgResult = await upsertWithMode('legacy_bg');
      data = legacyBgResult.data;
      error = legacyBgResult.error;

      if (error && isMissingBackgroundStyleColumnError(error)) {
        const legacyCoreResult = await upsertWithMode('legacy_core');
        data = legacyCoreResult.data;
        error = legacyCoreResult.error;
      }
    }

    if (error || !data) {
      if (error?.code === '42P01' || error?.code === 'PGRST205') {
        return {
          success: false,
          error: {
            code: 'SETTINGS_NOT_READY',
            message:
              'La configuración institucional aún no está habilitada en la plataforma. Contacta a soporte técnico.',
          },
        };
      }
      return {
        success: false,
        error: {
          code: 'SETTINGS_UPDATE_FAILED',
          message: 'No se pudieron guardar los cambios. Intenta nuevamente en unos segundos.',
        },
      };
    }

    const updated = mapInstitutionSettingsRow(data as InstitutionSettingsRow);
    revalidatePath('/', 'layout');
    revalidatePath('/settings');

    return {
      success: true,
      data: updated,
      message: 'Configuración institucional guardada.',
    };
  } catch {
    return {
      success: false,
      error: {
        code: 'SETTINGS_UPDATE_FAILED',
        message: 'No se pudo completar la actualización. Revisa tu conexión e intenta de nuevo.',
      },
    };
  }
}
