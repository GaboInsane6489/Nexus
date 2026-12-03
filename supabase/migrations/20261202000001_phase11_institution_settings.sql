-- Fase 11: Configuración White-Label, Identidad, Tema Visual y Reglas Regionales (Venezuela)
CREATE TABLE IF NOT EXISTS public.institution_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  institution_name text NOT NULL DEFAULT 'Academia Nexus',
  institution_tagline text NOT NULL DEFAULT 'Formación y Control Académico',
  logo_url text,
  certificate_prefix text NOT NULL DEFAULT 'NEX',
  theme_preset text NOT NULL DEFAULT 'alabaster' CHECK (theme_preset IN ('alabaster', 'warm-sand', 'slate-pro', 'sage-botanical', 'lavender-studio', 'midnight', 'obsidian-gold', 'ocean-dusk', 'custom')),
  background_style text NOT NULL DEFAULT 'ambient' CHECK (background_style IN ('ambient', 'mesh', 'grid', 'dots', 'solid')),
  bg_color text NOT NULL DEFAULT '#F3F5F9',
  surface_color text NOT NULL DEFAULT '#FFFFFF',
  ink_color text NOT NULL DEFAULT '#090B0F',
  accent_color text NOT NULL DEFAULT '#D97706',
  grading_scale integer NOT NULL DEFAULT 20 CHECK (grading_scale IN (20, 100)),
  min_passing_grade numeric(5,2) NOT NULL DEFAULT 10.00,
  accepted_payment_methods jsonb NOT NULL DEFAULT '["pago_movil","transferencia_bs","zelle","binance","efectivo"]'::jsonb,
  payment_instructions text DEFAULT 'Envía el comprobante con tu número de referencia y Cédula de Identidad.',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.institution_settings
  ADD COLUMN IF NOT EXISTS background_style text NOT NULL DEFAULT 'ambient' CHECK (background_style IN ('ambient', 'mesh', 'grid', 'dots', 'solid'));

DO $$
DECLARE
  constraint_name text;
BEGIN
  FOR constraint_name IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE n.nspname = 'public'
      AND t.relname = 'institution_settings'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%theme_preset%'
  LOOP
    EXECUTE format('ALTER TABLE public.institution_settings DROP CONSTRAINT IF EXISTS %I', constraint_name);
  END LOOP;

  ALTER TABLE public.institution_settings
    ADD CONSTRAINT institution_settings_theme_preset_check
    CHECK (theme_preset IN ('alabaster', 'warm-sand', 'slate-pro', 'sage-botanical', 'lavender-studio', 'midnight', 'obsidian-gold', 'ocean-dusk', 'custom'));
END $$;

ALTER TABLE public.institution_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'institution_settings' AND policyname = 'Anyone can read institution settings'
  ) THEN
    CREATE POLICY "Anyone can read institution settings"
      ON public.institution_settings FOR SELECT
      TO anon, authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'institution_settings' AND policyname = 'Super admin can manage institution settings'
  ) THEN
    CREATE POLICY "Super admin can manage institution settings"
      ON public.institution_settings FOR ALL
      TO authenticated
      USING (public.is_super_admin())
      WITH CHECK (public.is_super_admin());
  END IF;
END $$;

INSERT INTO public.institution_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;
