import { createSupabaseServerClient, isSupabaseConfigured } from '@/shared/lib/supabase/server';
import {
  DEFAULT_INSTITUTION_SETTINGS,
  INSTITUTION_SETTINGS_LEGACY_SELECT_COLUMNS,
  INSTITUTION_SETTINGS_SELECT_COLUMNS,
  isMissingBackgroundStyleColumnError,
  mapInstitutionSettingsRow,
  type InstitutionSettings,
  type InstitutionSettingsRow,
} from './config';

export * from './config';

export async function getInstitutionSettings(): Promise<InstitutionSettings> {
  if (!isSupabaseConfigured()) {
    return DEFAULT_INSTITUTION_SETTINGS;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from('institution_settings')
      .select(INSTITUTION_SETTINGS_SELECT_COLUMNS)
      .eq('id', 1)
      .maybeSingle();

    if (error && isMissingBackgroundStyleColumnError(error)) {
      const legacyResult = await supabase
        .from('institution_settings')
        .select(INSTITUTION_SETTINGS_LEGACY_SELECT_COLUMNS)
        .eq('id', 1)
        .maybeSingle();

      if (legacyResult.error || !legacyResult.data) {
        return DEFAULT_INSTITUTION_SETTINGS;
      }

      return mapInstitutionSettingsRow(legacyResult.data as InstitutionSettingsRow);
    }

    if (error || !data) {
      return DEFAULT_INSTITUTION_SETTINGS;
    }

    return mapInstitutionSettingsRow(data as InstitutionSettingsRow);
  } catch {
    return DEFAULT_INSTITUTION_SETTINGS;
  }
}
