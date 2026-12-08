-- =============================================================================
-- NEXUS PLATFORM — FASE 16: PLANILLAS INTERACTIVAS, FEEDBACK DE CELDAS Y ENLACES COMPARTIDOS
-- Gobernado por: nexus-supabase-dba, nexus-academic-erp-engine, nexus-deductive-verification
-- Optimizado con: InitPlan (SELECT auth.uid()), Índices FK/Cubrientes/Parciales y RPC Segura
-- =============================================================================

-- =============================================================================
-- 1. TABLA: public.data_grids (Metadatos y Versionado de Planillas Académicas)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.data_grids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cohort_id uuid REFERENCES public.cohorts(id) ON DELETE CASCADE,
  section_id uuid REFERENCES public.sections(id) ON DELETE SET NULL,
  lapso_id uuid REFERENCES public.academic_lapsos(id) ON DELETE SET NULL,
  grid_type text NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  version int NOT NULL DEFAULT 1,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_data_grids_type CHECK (
    grid_type IN ('grades_lapso', 'attendance_matrix', 'section_roster', 'tuition_solvency')
  ),
  CONSTRAINT chk_data_grids_status CHECK (
    status IN ('draft', 'published', 'locked')
  ),
  CONSTRAINT chk_data_grids_version CHECK (version > 0)
);

DROP TRIGGER IF EXISTS trg_data_grids_updated_at ON public.data_grids;
CREATE TRIGGER trg_data_grids_updated_at
  BEFORE UPDATE ON public.data_grids
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- =============================================================================
-- 2. TABLA: public.grid_cell_feedback (Observaciones Contextuales por Celda)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.grid_cell_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  grid_id uuid REFERENCES public.data_grids(id) ON DELETE SET NULL,
  cohort_id uuid NOT NULL REFERENCES public.cohorts(id) ON DELETE CASCADE,
  enrollment_id uuid NOT NULL REFERENCES public.enrollments(id) ON DELETE CASCADE,
  row_key text NOT NULL,
  col_key text NOT NULL,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL,
  visibility text NOT NULL DEFAULT 'family',
  is_resolved boolean NOT NULL DEFAULT false,
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_grid_cell_feedback_body_len CHECK (char_length(btrim(body)) BETWEEN 1 AND 800),
  CONSTRAINT chk_grid_cell_feedback_visibility CHECK (visibility IN ('internal', 'family'))
);

DROP TRIGGER IF EXISTS trg_grid_cell_feedback_updated_at ON public.grid_cell_feedback;
CREATE TRIGGER trg_grid_cell_feedback_updated_at
  BEFORE UPDATE ON public.grid_cell_feedback
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- =============================================================================
-- 3. TABLA: public.shared_links (Enlaces Compartidos con Hash y Control de Vistas)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.shared_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text UNIQUE NOT NULL,
  resource_type text NOT NULL,
  resource_id uuid NOT NULL,
  cohort_id uuid REFERENCES public.cohorts(id) ON DELETE CASCADE,
  title text NOT NULL,
  scope text NOT NULL DEFAULT 'read',
  expires_at timestamptz,
  max_views int,
  view_count int NOT NULL DEFAULT 0,
  is_revoked boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_shared_links_resource_type CHECK (
    resource_type IN ('planilla_notas', 'planilla_asistencia', 'boleta_lapso', 'constancia_estudio')
  ),
  CONSTRAINT chk_shared_links_scope CHECK (scope IN ('read', 'feedback')),
  CONSTRAINT chk_shared_links_max_views CHECK (max_views IS NULL OR max_views > 0),
  CONSTRAINT chk_shared_links_view_count CHECK (view_count >= 0)
);

DROP TRIGGER IF EXISTS trg_shared_links_updated_at ON public.shared_links;
CREATE TRIGGER trg_shared_links_updated_at
  BEFORE UPDATE ON public.shared_links
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- =============================================================================
-- 4. ÍNDICES DE FKs, CUBRIENTES Y PARCIALES (FASE 16)
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_data_grids_cohort_type
  ON public.data_grids (cohort_id, grid_type, status)
  INCLUDE (title, version, published_at)
  WHERE cohort_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_data_grids_section
  ON public.data_grids (section_id)
  WHERE section_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_data_grids_lapso
  ON public.data_grids (lapso_id)
  WHERE lapso_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_data_grids_created_by
  ON public.data_grids (created_by)
  WHERE created_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_grid_cell_feedback_cohort_cell
  ON public.grid_cell_feedback (cohort_id, row_key, col_key, created_at DESC)
  INCLUDE (enrollment_id, visibility, is_resolved);

CREATE INDEX IF NOT EXISTS idx_grid_cell_feedback_enrollment_visibility
  ON public.grid_cell_feedback (enrollment_id, visibility, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_grid_cell_feedback_grid
  ON public.grid_cell_feedback (grid_id)
  WHERE grid_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_grid_cell_feedback_author
  ON public.grid_cell_feedback (author_id);

CREATE INDEX IF NOT EXISTS idx_grid_cell_feedback_resolved_by
  ON public.grid_cell_feedback (resolved_by)
  WHERE resolved_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_shared_links_cohort
  ON public.shared_links (cohort_id, created_at DESC)
  WHERE cohort_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_shared_links_resource
  ON public.shared_links (resource_type, resource_id);

CREATE INDEX IF NOT EXISTS idx_shared_links_created_by
  ON public.shared_links (created_by, created_at DESC);

-- =============================================================================
-- 5. SEGURIDAD ROW LEVEL SECURITY (INITPLAN + ZERO ANON DIRECT ACCESS ON LINKS)
-- =============================================================================

ALTER TABLE public.data_grids ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grid_cell_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_links ENABLE ROW LEVEL SECURITY;

-- 5.1 Políticas para public.data_grids
DROP POLICY IF EXISTS "data_grids_select_authenticated" ON public.data_grids;
CREATE POLICY "data_grids_select_authenticated"
  ON public.data_grids FOR SELECT TO authenticated
  USING (
    (SELECT public.is_admin_or_coordinator())
    OR (cohort_id IS NOT NULL AND (SELECT public.is_cohort_instructor(cohort_id)))
    OR (
      status IN ('published', 'locked')
      AND cohort_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM public.enrollments e
        WHERE e.cohort_id = data_grids.cohort_id
          AND (
            e.student_id = (SELECT auth.uid())
            OR (
              (SELECT public.current_user_role())::text = 'guardian'
              AND (SELECT public.is_student_guardian(e.student_id))
            )
          )
      )
    )
  );

DROP POLICY IF EXISTS "data_grids_insert_staff_or_instructor" ON public.data_grids;
CREATE POLICY "data_grids_insert_staff_or_instructor"
  ON public.data_grids FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.is_admin_or_coordinator())
    OR (cohort_id IS NOT NULL AND (SELECT public.is_cohort_instructor(cohort_id)))
  );

DROP POLICY IF EXISTS "data_grids_update_staff_or_instructor" ON public.data_grids;
CREATE POLICY "data_grids_update_staff_or_instructor"
  ON public.data_grids FOR UPDATE TO authenticated
  USING (
    (SELECT public.is_admin_or_coordinator())
    OR (cohort_id IS NOT NULL AND (SELECT public.is_cohort_instructor(cohort_id)))
  )
  WITH CHECK (
    (SELECT public.is_admin_or_coordinator())
    OR (cohort_id IS NOT NULL AND (SELECT public.is_cohort_instructor(cohort_id)))
  );

DROP POLICY IF EXISTS "data_grids_delete_staff" ON public.data_grids;
CREATE POLICY "data_grids_delete_staff"
  ON public.data_grids FOR DELETE TO authenticated
  USING ((SELECT public.is_admin_or_coordinator()));

-- 5.2 Políticas para public.grid_cell_feedback
DROP POLICY IF EXISTS "grid_cell_feedback_select_authenticated" ON public.grid_cell_feedback;
CREATE POLICY "grid_cell_feedback_select_authenticated"
  ON public.grid_cell_feedback FOR SELECT TO authenticated
  USING (
    (SELECT public.is_admin_or_coordinator())
    OR (SELECT public.is_cohort_instructor(cohort_id))
    OR (
      visibility = 'family'
      AND EXISTS (
        SELECT 1
        FROM public.enrollments e
        WHERE e.id = enrollment_id
          AND (
            e.student_id = (SELECT auth.uid())
            OR (
              (SELECT public.current_user_role())::text = 'guardian'
              AND (SELECT public.is_student_guardian(e.student_id))
            )
          )
      )
    )
  );

DROP POLICY IF EXISTS "grid_cell_feedback_insert_staff_or_instructor" ON public.grid_cell_feedback;
CREATE POLICY "grid_cell_feedback_insert_staff_or_instructor"
  ON public.grid_cell_feedback FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.is_admin_or_coordinator())
    OR (SELECT public.is_cohort_instructor(cohort_id))
  );

DROP POLICY IF EXISTS "grid_cell_feedback_update_staff_or_instructor" ON public.grid_cell_feedback;
CREATE POLICY "grid_cell_feedback_update_staff_or_instructor"
  ON public.grid_cell_feedback FOR UPDATE TO authenticated
  USING (
    (SELECT public.is_admin_or_coordinator())
    OR (SELECT public.is_cohort_instructor(cohort_id))
  )
  WITH CHECK (
    (SELECT public.is_admin_or_coordinator())
    OR (SELECT public.is_cohort_instructor(cohort_id))
  );

DROP POLICY IF EXISTS "grid_cell_feedback_delete_staff_or_author" ON public.grid_cell_feedback;
CREATE POLICY "grid_cell_feedback_delete_staff_or_author"
  ON public.grid_cell_feedback FOR DELETE TO authenticated
  USING (
    (SELECT public.is_admin_or_coordinator())
    OR (
      author_id = (SELECT auth.uid())
      AND (SELECT public.is_cohort_instructor(cohort_id))
    )
  );

-- 5.3 Políticas para public.shared_links (SIN SELECT directo para anon)
DROP POLICY IF EXISTS "shared_links_select_authenticated" ON public.shared_links;
CREATE POLICY "shared_links_select_authenticated"
  ON public.shared_links FOR SELECT TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR (SELECT public.is_admin_or_coordinator())
    OR (cohort_id IS NOT NULL AND (SELECT public.is_cohort_instructor(cohort_id)))
  );

DROP POLICY IF EXISTS "shared_links_insert_authenticated" ON public.shared_links;
CREATE POLICY "shared_links_insert_authenticated"
  ON public.shared_links FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    OR (SELECT public.is_admin_or_coordinator())
    OR (cohort_id IS NOT NULL AND (SELECT public.is_cohort_instructor(cohort_id)))
  );

DROP POLICY IF EXISTS "shared_links_update_authenticated" ON public.shared_links;
CREATE POLICY "shared_links_update_authenticated"
  ON public.shared_links FOR UPDATE TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR (SELECT public.is_admin_or_coordinator())
    OR (cohort_id IS NOT NULL AND (SELECT public.is_cohort_instructor(cohort_id)))
  )
  WITH CHECK (
    created_by = (SELECT auth.uid())
    OR (SELECT public.is_admin_or_coordinator())
    OR (cohort_id IS NOT NULL AND (SELECT public.is_cohort_instructor(cohort_id)))
  );

DROP POLICY IF EXISTS "shared_links_delete_staff_or_creator" ON public.shared_links;
CREATE POLICY "shared_links_delete_staff_or_creator"
  ON public.shared_links FOR DELETE TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    OR (SELECT public.is_admin_or_coordinator())
  );

-- =============================================================================
-- 6. RPC SEGURA PARA RESOLUCIÓN PÚBLICA DE ENLACES COMPARTIDOS
-- =============================================================================

CREATE OR REPLACE FUNCTION public.rpc_resolve_shared_link(p_token_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link public.shared_links%ROWTYPE;
  v_new_view_count int;
  v_cohort record;
  v_cohort_json jsonb := NULL;
  v_columns jsonb := '[]'::jsonb;
  v_roster jsonb := '[]'::jsonb;
  v_feedback jsonb := '[]'::jsonb;
BEGIN
  IF p_token_hash IS NULL OR btrim(p_token_hash) = '' THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'NOT_FOUND');
  END IF;

  SELECT *
  INTO v_link
  FROM public.shared_links
  WHERE token_hash = btrim(p_token_hash)
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'NOT_FOUND');
  END IF;

  IF v_link.is_revoked THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'REVOKED');
  END IF;

  IF v_link.expires_at IS NOT NULL AND v_link.expires_at < now() THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'EXPIRED');
  END IF;

  IF v_link.max_views IS NOT NULL AND v_link.view_count >= v_link.max_views THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'MAX_VIEWS_REACHED');
  END IF;

  UPDATE public.shared_links
  SET view_count = view_count + 1
  WHERE id = v_link.id
  RETURNING view_count INTO v_new_view_count;

  IF v_link.cohort_id IS NOT NULL THEN
    SELECT
      c.id,
      c.code AS cohort_code,
      c.name AS cohort_name,
      c.status AS cohort_status,
      c.schedule_label,
      c.start_date,
      c.end_date,
      cr.code AS course_code,
      cr.title AS course_title,
      cr.min_passing_grade,
      cr.min_attendance_pct
    INTO v_cohort
    FROM public.cohorts c
    JOIN public.courses cr ON cr.id = c.course_id
    WHERE c.id = v_link.cohort_id;

    IF FOUND THEN
      v_cohort_json := jsonb_build_object(
        'id', v_cohort.id,
        'code', v_cohort.cohort_code,
        'name', v_cohort.cohort_name,
        'status', v_cohort.cohort_status,
        'schedule_label', v_cohort.schedule_label,
        'start_date', v_cohort.start_date,
        'end_date', v_cohort.end_date,
        'course_code', v_cohort.course_code,
        'course_title', v_cohort.course_title,
        'min_passing_grade', v_cohort.min_passing_grade,
        'min_attendance_pct', v_cohort.min_attendance_pct
      );
    END IF;

    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', ei.id,
          'title', ei.title,
          'type', ei.type,
          'weight_pct', ei.weight_pct,
          'due_date', ei.due_date,
          'sort_order', ei.sort_order
        )
        ORDER BY ei.sort_order ASC, ei.created_at ASC
      ),
      '[]'::jsonb
    )
    INTO v_columns
    FROM public.evaluation_items ei
    WHERE ei.cohort_id = v_link.cohort_id;

    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'enrollment_id', r.enrollment_id,
          'student_name', r.student_name,
          'student_initials', r.student_initials,
          'status', r.status,
          'final_grade', r.final_grade,
          'attendance_pct', r.attendance_pct,
          'scores', r.scores
        )
        ORDER BY r.student_name ASC
      ),
      '[]'::jsonb
    )
    INTO v_roster
    FROM (
      SELECT
        e.id AS enrollment_id,
        (
          split_part(btrim(p.full_name), ' ', 1) ||
          CASE
            WHEN array_length(regexp_split_to_array(btrim(p.full_name), '\s+'), 1) > 1
            THEN ' ' || (regexp_split_to_array(btrim(p.full_name), '\s+'))[array_length(regexp_split_to_array(btrim(p.full_name), '\s+'), 1)]
            ELSE ''
          END
        ) AS student_name,
        upper(
          left(split_part(btrim(p.full_name), ' ', 1), 1) ||
          CASE
            WHEN array_length(regexp_split_to_array(btrim(p.full_name), '\s+'), 1) > 1
            THEN left((regexp_split_to_array(btrim(p.full_name), '\s+'))[array_length(regexp_split_to_array(btrim(p.full_name), '\s+'), 1)], 1)
            ELSE ''
          END
        ) AS student_initials,
        e.status,
        e.final_grade,
        e.attendance_pct,
        COALESCE(
          (
            SELECT jsonb_object_agg(s.evaluation_id::text, s.score)
            FROM public.submissions s
            WHERE s.enrollment_id = e.id
          ),
          '{}'::jsonb
        ) AS scores
      FROM public.enrollments e
      JOIN public.profiles p ON p.id = e.student_id
      WHERE e.cohort_id = v_link.cohort_id
        AND e.status <> 'dropped'::public.enrollment_status
    ) r;

    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', gcf.id,
          'enrollment_id', gcf.enrollment_id,
          'row_key', gcf.row_key,
          'col_key', gcf.col_key,
          'body', gcf.body,
          'is_resolved', gcf.is_resolved,
          'created_at', gcf.created_at
        )
        ORDER BY gcf.created_at DESC
      ),
      '[]'::jsonb
    )
    INTO v_feedback
    FROM public.grid_cell_feedback gcf
    WHERE gcf.cohort_id = v_link.cohort_id
      AND gcf.visibility = 'family';
  END IF;

  RETURN jsonb_build_object(
    'valid', true,
    'link', jsonb_build_object(
      'id', v_link.id,
      'resource_type', v_link.resource_type,
      'resource_id', v_link.resource_id,
      'cohort_id', v_link.cohort_id,
      'title', v_link.title,
      'scope', v_link.scope,
      'expires_at', v_link.expires_at,
      'max_views', v_link.max_views,
      'view_count', v_new_view_count
    ),
    'snapshot', jsonb_build_object(
      'cohort', v_cohort_json,
      'evaluation_items', v_columns,
      'roster', v_roster,
      'feedback', v_feedback
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_resolve_shared_link(text) TO anon, authenticated;
