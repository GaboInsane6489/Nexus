-- =============================================================================
-- NEXUS PLATFORM — FASE 15: LICEO MPPE VENEZUELA, EXTENSIÓN DE ENUMS Y FIXES RPC
-- Gobernado por: nexus-supabase-dba, nexus-academic-erp-engine, nexus-deductive-verification
-- Nota: Sin bloque BEGIN/COMMIT externo para permitir ALTER TYPE ... ADD VALUE
-- seguido de políticas/funciones que referencian los nuevos valores en SQL Editor.
-- =============================================================================

-- =============================================================================
-- 1. EXTENSIÓN SEGURA DE ENUMERADOS (app_role y payment_method)
-- =============================================================================

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'guardian';

ALTER TYPE public.payment_method ADD VALUE IF NOT EXISTS 'pago_movil';
ALTER TYPE public.payment_method ADD VALUE IF NOT EXISTS 'transferencia_bs';
ALTER TYPE public.payment_method ADD VALUE IF NOT EXISTS 'zelle';
ALTER TYPE public.payment_method ADD VALUE IF NOT EXISTS 'binance';
ALTER TYPE public.payment_method ADD VALUE IF NOT EXISTS 'efectivo';
ALTER TYPE public.payment_method ADD VALUE IF NOT EXISTS 'free';

-- =============================================================================
-- 2. CORRECCIONES DE INCIDENTES INC-012 Y INC-013 (OVERLOAD XP Y RECTIFICACIÓN)
-- =============================================================================

-- 2.1 Eliminar sobrecarga huérfana de rpc_award_xp_idempotent (Fase 10)
DROP FUNCTION IF EXISTS public.rpc_award_xp_idempotent(uuid, text, text, integer);

-- 2.2 Permitir UPDATE controlado en submissions únicamente durante rpc_approve_grade_rectification
CREATE OR REPLACE FUNCTION public.enforce_closed_cohort_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_cohort_status public.cohort_status;
BEGIN
  IF TG_TABLE_NAME = 'evaluation_items' THEN
    SELECT status INTO v_cohort_status FROM public.cohorts WHERE id = COALESCE(NEW.cohort_id, OLD.cohort_id);
  ELSIF TG_TABLE_NAME = 'submissions' THEN
    SELECT c.status INTO v_cohort_status
    FROM public.evaluation_items ei
    JOIN public.cohorts c ON c.id = ei.cohort_id
    WHERE ei.id = COALESCE(NEW.evaluation_id, OLD.evaluation_id);
  ELSIF TG_TABLE_NAME = 'attendance_records' THEN
    SELECT c.status INTO v_cohort_status
    FROM public.class_sessions cs
    JOIN public.cohorts c ON c.id = cs.cohort_id
    WHERE cs.id = COALESCE(NEW.session_id, OLD.session_id);
  END IF;

  IF v_cohort_status = 'closed' THEN
    IF TG_TABLE_NAME = 'submissions'
       AND TG_OP = 'UPDATE'
       AND current_setting('nexus.allow_rectification', true) = 'true' THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'ACTA_CLOSED_IMMUTABLE: La cohorte tiene el acta cerrada. Todo cambio requiere una solicitud en grade_rectifications aprobada por Coordinación.';
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- 2.3 Alinear rpc_approve_grade_rectification con columnas reales de grade_rectifications
CREATE OR REPLACE FUNCTION public.rpc_approve_grade_rectification(
  p_submission_id uuid,
  p_new_score numeric,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_sub record;
  v_enr record;
  v_course record;
  v_prev_score numeric(5,2);
  v_new_score numeric(5,2);
  v_final_grade numeric(5,2);
  v_rect_id uuid;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin_or_coordinator() THEN
    RAISE EXCEPTION 'Se requiere rol coordinator o super_admin para rectificar actas cerradas.';
  END IF;

  IF p_new_score IS NULL OR p_new_score < 0 OR p_new_score > 100 THEN
    RAISE EXCEPTION 'La calificación debe estar entre 0 y 100.';
  END IF;

  IF p_reason IS NULL OR btrim(p_reason) = '' THEN
    RAISE EXCEPTION 'Debe indicar un motivo de justificación para la rectificación.';
  END IF;

  SELECT s.id, s.enrollment_id, s.evaluation_id, s.score
  INTO v_sub
  FROM public.submissions s
  WHERE s.id = p_submission_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Entrega no encontrada.';
  END IF;

  v_prev_score := COALESCE(v_sub.score, 0.00);
  v_new_score := round(p_new_score, 2);

  IF v_prev_score = v_new_score THEN
    RAISE EXCEPTION 'La nueva calificación (%) debe ser distinta a la calificación actual (%).', v_new_score, v_prev_score;
  END IF;

  SELECT e.id, e.cohort_id, e.attendance_pct
  INTO v_enr
  FROM public.enrollments e
  WHERE e.id = v_sub.enrollment_id
  FOR UPDATE;

  INSERT INTO public.grade_rectifications (
    submission_id,
    requested_by_instructor_id,
    approved_by_coordinator_id,
    previous_score,
    new_score,
    justification_reason,
    status,
    resolved_at
  ) VALUES (
    p_submission_id,
    v_actor_id,
    v_actor_id,
    v_prev_score,
    v_new_score,
    btrim(p_reason),
    'approved'::public.rectification_status,
    now()
  )
  RETURNING id INTO v_rect_id;

  -- Habilitar bypass transaccional local únicamente para esta actualización de submissions
  PERFORM set_config('nexus.allow_rectification', 'true', true);

  UPDATE public.submissions
  SET score = v_new_score,
      graded_by = auth.uid(),
      graded_at = now()
  WHERE id = p_submission_id;

  SELECT cr.min_passing_grade, cr.min_attendance_pct
  INTO v_course
  FROM public.cohorts c
  JOIN public.courses cr ON cr.id = c.course_id
  WHERE c.id = v_enr.cohort_id;

  SELECT COALESCE(sum((COALESCE(s.score, 0) / 100.0) * ei.weight_pct), 0)
  INTO v_final_grade
  FROM public.evaluation_items ei
  LEFT JOIN public.submissions s
    ON s.evaluation_id = ei.id AND s.enrollment_id = v_enr.id
  WHERE ei.cohort_id = v_enr.cohort_id;

  UPDATE public.enrollments
  SET final_grade = round(v_final_grade, 2),
      status = CASE
        WHEN COALESCE(v_enr.attendance_pct, 100) < v_course.min_attendance_pct THEN 'failed_attendance'::public.enrollment_status
        WHEN round(v_final_grade, 2) < v_course.min_passing_grade THEN 'failed_grade'::public.enrollment_status
        ELSE 'completed'::public.enrollment_status
      END
  WHERE id = v_enr.id;

  INSERT INTO public.audit_logs (actor_id, action_code, entity_table, entity_id, previous_data, new_data)
  VALUES (
    v_actor_id,
    'GRADE_RECTIFICATION_APPROVED',
    'submissions',
    p_submission_id,
    jsonb_build_object('score', v_prev_score),
    jsonb_build_object('score', v_new_score, 'rectification_id', v_rect_id, 'justification_reason', btrim(p_reason))
  );

  RETURN jsonb_build_object(
    'rectification_id', v_rect_id,
    'submission_id', p_submission_id,
    'previous_score', v_prev_score,
    'new_score', v_new_score,
    'final_grade', round(v_final_grade, 2)
  );
END;
$$;

-- =============================================================================
-- 3. TABLAS CORE DE LICEO VENEZOLANO MPPE (MEDIA GENERAL)
-- =============================================================================

-- 3.1 TABLA: public.grade_levels (Años / Grados de Educación Media General)
CREATE TABLE IF NOT EXISTS public.grade_levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  stage text NOT NULL DEFAULT 'media_general',
  sort_order int NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_grade_levels_sort_order CHECK (sort_order > 0)
);

DROP TRIGGER IF EXISTS trg_grade_levels_updated_at ON public.grade_levels;
CREATE TRIGGER trg_grade_levels_updated_at
  BEFORE UPDATE ON public.grade_levels
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

INSERT INTO public.grade_levels (code, name, stage, sort_order, is_active)
VALUES
  ('1RO', '1er Año', 'media_general', 1, true),
  ('2DO', '2do Año', 'media_general', 2, true),
  ('3ERO', '3er Año', 'media_general', 3, true),
  ('4TO', '4to Año', 'media_general', 4, true),
  ('5TO', '5to Año', 'media_general', 5, true)
ON CONFLICT (code) DO NOTHING;

-- 3.2 TABLA: public.sections (Secciones por Período Académico y Año/Grado)
CREATE TABLE IF NOT EXISTS public.sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_term_id uuid NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
  grade_level_id uuid NOT NULL REFERENCES public.grade_levels(id) ON DELETE RESTRICT,
  code text UNIQUE NOT NULL,
  section_letter text NOT NULL,
  name text NOT NULL,
  homeroom_teacher_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  max_students int NOT NULL DEFAULT 35,
  status public.cohort_status NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_sections_term_grade_letter UNIQUE (academic_term_id, grade_level_id, section_letter),
  CONSTRAINT chk_sections_max_students CHECK (max_students > 0),
  CONSTRAINT chk_sections_letter_nonempty CHECK (btrim(section_letter) <> '')
);

DROP TRIGGER IF EXISTS trg_sections_updated_at ON public.sections;
CREATE TRIGGER trg_sections_updated_at
  BEFORE UPDATE ON public.sections
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 3.3 TABLA: public.academic_lapsos (Lapsos / Momentos Pedagógicos MPPE)
CREATE TABLE IF NOT EXISTS public.academic_lapsos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_term_id uuid NOT NULL REFERENCES public.academic_terms(id) ON DELETE CASCADE,
  lapso_number int NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  weight_pct numeric(5,2) NOT NULL DEFAULT 33.33,
  status public.cohort_status NOT NULL DEFAULT 'upcoming',
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_academic_lapsos_term_number UNIQUE (academic_term_id, lapso_number),
  CONSTRAINT chk_academic_lapsos_number CHECK (lapso_number BETWEEN 1 AND 4),
  CONSTRAINT chk_academic_lapsos_dates CHECK (end_date >= start_date),
  CONSTRAINT chk_academic_lapsos_weight CHECK (weight_pct BETWEEN 0 AND 100)
);

DROP TRIGGER IF EXISTS trg_academic_lapsos_updated_at ON public.academic_lapsos;
CREATE TRIGGER trg_academic_lapsos_updated_at
  BEFORE UPDATE ON public.academic_lapsos
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 3.4 TABLA: public.section_subjects (Asignaturas / Áreas de Formación por Sección)
CREATE TABLE IF NOT EXISTS public.section_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE RESTRICT,
  cohort_id uuid REFERENCES public.cohorts(id) ON DELETE SET NULL,
  instructor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  weekly_hours int NOT NULL DEFAULT 4,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_section_subjects_section_course UNIQUE (section_id, course_id),
  CONSTRAINT chk_section_subjects_weekly_hours CHECK (weekly_hours > 0)
);

DROP TRIGGER IF EXISTS trg_section_subjects_updated_at ON public.section_subjects;
CREATE TRIGGER trg_section_subjects_updated_at
  BEFORE UPDATE ON public.section_subjects
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- 3.5 TABLA: public.student_guardians (Representantes Legales de Estudiantes)
CREATE TABLE IF NOT EXISTS public.student_guardians (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guardian_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  relationship text NOT NULL,
  is_financial_responsible boolean NOT NULL DEFAULT true,
  is_academic_authorized boolean NOT NULL DEFAULT true,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_student_guardians_pair UNIQUE (guardian_id, student_id),
  CONSTRAINT chk_student_guardians_distinct CHECK (guardian_id <> student_id),
  CONSTRAINT chk_student_guardians_relationship CHECK (
    relationship IN ('madre', 'padre', 'representante_legal', 'tutor')
  )
);

DROP TRIGGER IF EXISTS trg_student_guardians_updated_at ON public.student_guardians;
CREATE TRIGGER trg_student_guardians_updated_at
  BEFORE UPDATE ON public.student_guardians
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- =============================================================================
-- 4. ÍNDICES DE FKs, CUBRIENTES Y PARCIALES (FASE 15)
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_grade_levels_active_sort
  ON public.grade_levels (sort_order ASC)
  INCLUDE (code, name, stage)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_sections_term_grade
  ON public.sections (academic_term_id, grade_level_id, status)
  INCLUDE (code, section_letter, name, max_students);

CREATE INDEX IF NOT EXISTS idx_sections_grade_level
  ON public.sections (grade_level_id);

CREATE INDEX IF NOT EXISTS idx_sections_homeroom_teacher
  ON public.sections (homeroom_teacher_id)
  WHERE homeroom_teacher_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_academic_lapsos_term_number
  ON public.academic_lapsos (academic_term_id, lapso_number ASC)
  INCLUDE (code, name, start_date, end_date, weight_pct, status, is_published);

CREATE INDEX IF NOT EXISTS idx_academic_lapsos_published_status
  ON public.academic_lapsos (status, start_date DESC)
  WHERE is_published = true;

CREATE INDEX IF NOT EXISTS idx_section_subjects_section
  ON public.section_subjects (section_id)
  INCLUDE (course_id, cohort_id, instructor_id, weekly_hours, is_active);

CREATE INDEX IF NOT EXISTS idx_section_subjects_course
  ON public.section_subjects (course_id);

CREATE INDEX IF NOT EXISTS idx_section_subjects_cohort
  ON public.section_subjects (cohort_id)
  WHERE cohort_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_section_subjects_instructor
  ON public.section_subjects (instructor_id)
  WHERE instructor_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_student_guardians_guardian
  ON public.student_guardians (guardian_id, student_id)
  INCLUDE (relationship, is_financial_responsible, is_academic_authorized, is_primary);

CREATE INDEX IF NOT EXISTS idx_student_guardians_student
  ON public.student_guardians (student_id, guardian_id)
  INCLUDE (relationship, is_primary);

-- =============================================================================
-- 5. FUNCIONES HELPER DE REPRESENTANTES Y REDONDEO VENEZOLANO MPPE
-- =============================================================================

CREATE OR REPLACE FUNCTION public.is_student_guardian(target_student_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.student_guardians sg
    WHERE sg.guardian_id = (SELECT auth.uid())
      AND sg.student_id = target_student_id
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_student_guardian(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.fn_round_ve_grade(raw_score numeric)
RETURNS int
LANGUAGE sql
IMMUTABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT CASE
    WHEN raw_score IS NULL THEN 0
    ELSE GREATEST(0, LEAST(20, floor(raw_score + 0.5)::int))
  END;
$$;

GRANT EXECUTE ON FUNCTION public.fn_round_ve_grade(numeric) TO anon, authenticated;

-- =============================================================================
-- 6. SEGURIDAD ROW LEVEL SECURITY (FASE 15 + ACCESO DE REPRESENTANTES)
-- =============================================================================

ALTER TABLE public.grade_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_lapsos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.section_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_guardians ENABLE ROW LEVEL SECURITY;

-- 6.1 Políticas para public.grade_levels
DROP POLICY IF EXISTS "grade_levels_select_authenticated" ON public.grade_levels;
CREATE POLICY "grade_levels_select_authenticated"
  ON public.grade_levels FOR SELECT TO authenticated
  USING (is_active = true OR (SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "grade_levels_insert_staff" ON public.grade_levels;
CREATE POLICY "grade_levels_insert_staff"
  ON public.grade_levels FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "grade_levels_update_staff" ON public.grade_levels;
CREATE POLICY "grade_levels_update_staff"
  ON public.grade_levels FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin_or_coordinator()))
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "grade_levels_delete_admin" ON public.grade_levels;
CREATE POLICY "grade_levels_delete_admin"
  ON public.grade_levels FOR DELETE TO authenticated
  USING ((SELECT public.is_super_admin()));

-- 6.2 Políticas para public.sections
DROP POLICY IF EXISTS "sections_select_authenticated" ON public.sections;
CREATE POLICY "sections_select_authenticated"
  ON public.sections FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "sections_insert_staff" ON public.sections;
CREATE POLICY "sections_insert_staff"
  ON public.sections FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "sections_update_staff" ON public.sections;
CREATE POLICY "sections_update_staff"
  ON public.sections FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin_or_coordinator()))
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "sections_delete_admin" ON public.sections;
CREATE POLICY "sections_delete_admin"
  ON public.sections FOR DELETE TO authenticated
  USING ((SELECT public.is_super_admin()));

-- 6.3 Políticas para public.academic_lapsos
DROP POLICY IF EXISTS "academic_lapsos_select_authenticated" ON public.academic_lapsos;
CREATE POLICY "academic_lapsos_select_authenticated"
  ON public.academic_lapsos FOR SELECT TO authenticated
  USING (
    is_published = true
    OR (SELECT public.is_admin_or_coordinator())
    OR (SELECT public.current_user_role()) = 'instructor'::public.app_role
  );

DROP POLICY IF EXISTS "academic_lapsos_insert_staff" ON public.academic_lapsos;
CREATE POLICY "academic_lapsos_insert_staff"
  ON public.academic_lapsos FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "academic_lapsos_update_staff" ON public.academic_lapsos;
CREATE POLICY "academic_lapsos_update_staff"
  ON public.academic_lapsos FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin_or_coordinator()))
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "academic_lapsos_delete_admin" ON public.academic_lapsos;
CREATE POLICY "academic_lapsos_delete_admin"
  ON public.academic_lapsos FOR DELETE TO authenticated
  USING ((SELECT public.is_super_admin()));

-- 6.4 Políticas para public.section_subjects
DROP POLICY IF EXISTS "section_subjects_select_authenticated" ON public.section_subjects;
CREATE POLICY "section_subjects_select_authenticated"
  ON public.section_subjects FOR SELECT TO authenticated
  USING (
    is_active = true
    OR (SELECT public.is_admin_or_coordinator())
    OR instructor_id = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "section_subjects_insert_staff" ON public.section_subjects;
CREATE POLICY "section_subjects_insert_staff"
  ON public.section_subjects FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "section_subjects_update_staff" ON public.section_subjects;
CREATE POLICY "section_subjects_update_staff"
  ON public.section_subjects FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin_or_coordinator()))
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "section_subjects_delete_admin" ON public.section_subjects;
CREATE POLICY "section_subjects_delete_admin"
  ON public.section_subjects FOR DELETE TO authenticated
  USING ((SELECT public.is_super_admin()));

-- 6.5 Políticas para public.student_guardians
DROP POLICY IF EXISTS "student_guardians_select_authenticated" ON public.student_guardians;
CREATE POLICY "student_guardians_select_authenticated"
  ON public.student_guardians FOR SELECT TO authenticated
  USING (
    guardian_id = (SELECT auth.uid())
    OR student_id = (SELECT auth.uid())
    OR (SELECT public.is_admin_or_coordinator())
  );

DROP POLICY IF EXISTS "student_guardians_insert_staff" ON public.student_guardians;
CREATE POLICY "student_guardians_insert_staff"
  ON public.student_guardians FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "student_guardians_update_staff" ON public.student_guardians;
CREATE POLICY "student_guardians_update_staff"
  ON public.student_guardians FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin_or_coordinator()))
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "student_guardians_delete_staff" ON public.student_guardians;
CREATE POLICY "student_guardians_delete_staff"
  ON public.student_guardians FOR DELETE TO authenticated
  USING ((SELECT public.is_admin_or_coordinator()));

-- 6.6 Políticas SELECT de Representantes ('guardian') sobre tablas de sus estudiantes
DROP POLICY IF EXISTS "profiles_select_guardian" ON public.profiles;
CREATE POLICY "profiles_select_guardian"
  ON public.profiles FOR SELECT TO authenticated
  USING (
    (SELECT public.current_user_role())::text = 'guardian'
    AND (SELECT public.is_student_guardian(id))
  );

DROP POLICY IF EXISTS "enrollments_select_guardian" ON public.enrollments;
CREATE POLICY "enrollments_select_guardian"
  ON public.enrollments FOR SELECT TO authenticated
  USING (
    (SELECT public.current_user_role())::text = 'guardian'
    AND (SELECT public.is_student_guardian(student_id))
  );

DROP POLICY IF EXISTS "orders_select_guardian" ON public.orders;
CREATE POLICY "orders_select_guardian"
  ON public.orders FOR SELECT TO authenticated
  USING (
    (SELECT public.current_user_role())::text = 'guardian'
    AND (SELECT public.is_student_guardian(student_id))
  );

DROP POLICY IF EXISTS "certificates_select_guardian" ON public.certificates;
CREATE POLICY "certificates_select_guardian"
  ON public.certificates FOR SELECT TO authenticated
  USING (
    (SELECT public.current_user_role())::text = 'guardian'
    AND student_id IS NOT NULL
    AND (SELECT public.is_student_guardian(student_id))
  );

DROP POLICY IF EXISTS "attendance_records_select_guardian" ON public.attendance_records;
CREATE POLICY "attendance_records_select_guardian"
  ON public.attendance_records FOR SELECT TO authenticated
  USING (
    (SELECT public.current_user_role())::text = 'guardian'
    AND EXISTS (
      SELECT 1
      FROM public.enrollments e
      WHERE e.id = enrollment_id
        AND (SELECT public.is_student_guardian(e.student_id))
    )
  );

DROP POLICY IF EXISTS "submissions_select_guardian" ON public.submissions;
CREATE POLICY "submissions_select_guardian"
  ON public.submissions FOR SELECT TO authenticated
  USING (
    (SELECT public.current_user_role())::text = 'guardian'
    AND EXISTS (
      SELECT 1
      FROM public.enrollments e
      WHERE e.id = enrollment_id
        AND (SELECT public.is_student_guardian(e.student_id))
    )
  );
