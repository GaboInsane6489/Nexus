-- =============================================================================
-- NEXUS PLATFORM — FASE 19: BOLETAS CONSOLIDADAS PDF Y CONSTANCIAS QR VERIFICABLES
-- Gobernado por: nexus-supabase-dba, nexus-gamification-certs, nexus-deductive-verification
-- Optimizado con: InitPlan (SELECT auth.uid()), Índices FK/Cubrientes y RPCs SECURITY DEFINER
-- =============================================================================

-- =============================================================================
-- 1. EXTENSIÓN DE public.institution_settings (Autoridades y Membrete Oficial PDF)
-- =============================================================================

ALTER TABLE public.institution_settings
  ADD COLUMN IF NOT EXISTS director_name text NOT NULL DEFAULT 'Dirección Académica',
  ADD COLUMN IF NOT EXISTS director_title text NOT NULL DEFAULT 'Director(a) del Plantel',
  ADD COLUMN IF NOT EXISTS institution_code text,
  ADD COLUMN IF NOT EXISTS city_label text NOT NULL DEFAULT 'Caracas, Venezuela';

-- =============================================================================
-- 2. EXTENSIÓN DE public.evaluation_items (Opcional: Vínculo a Lapso MPPE)
-- =============================================================================

ALTER TABLE public.evaluation_items
  ADD COLUMN IF NOT EXISTS lapso_id uuid REFERENCES public.academic_lapsos(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_evaluation_items_cohort_lapso
  ON public.evaluation_items (cohort_id, lapso_id)
  WHERE lapso_id IS NOT NULL;

-- =============================================================================
-- 3. EXTENSIÓN DE public.certificates (Certificados de Curso + Constancias QR)
-- =============================================================================

ALTER TABLE public.certificates
  ALTER COLUMN course_id DROP NOT NULL;

ALTER TABLE public.certificates
  ALTER COLUMN final_grade_snapshot SET DEFAULT 0.00,
  ALTER COLUMN attendance_pct_snapshot SET DEFAULT 0.00;

ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS document_type text NOT NULL DEFAULT 'course_completion',
  ADD COLUMN IF NOT EXISTS academic_term_id uuid REFERENCES public.academic_terms(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS section_id uuid REFERENCES public.sections(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS issued_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS snapshot_payload jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $$
DECLARE
  v_constraint text;
BEGIN
  FOR v_constraint IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON c.conrelid = t.oid
    JOIN pg_namespace n ON t.relnamespace = n.oid
    WHERE n.nspname = 'public'
      AND t.relname = 'certificates'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%document_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.certificates DROP CONSTRAINT IF EXISTS %I', v_constraint);
  END LOOP;

  ALTER TABLE public.certificates
    ADD CONSTRAINT chk_certificates_document_type
    CHECK (
      document_type IN (
        'course_completion',
        'constancia_estudio',
        'constancia_inscripcion',
        'constancia_solvencia',
        'constancia_calificaciones'
      )
    );
END $$;

CREATE INDEX IF NOT EXISTS idx_certificates_doc_type_issued
  ON public.certificates (document_type, issued_at DESC)
  INCLUDE (verification_code, student_full_name_snapshot, is_revoked);

CREATE INDEX IF NOT EXISTS idx_certificates_term
  ON public.certificates (academic_term_id)
  WHERE academic_term_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_certificates_section
  ON public.certificates (section_id)
  WHERE section_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_certificates_issued_by
  ON public.certificates (issued_by)
  WHERE issued_by IS NOT NULL;

-- =============================================================================
-- 4. ENDURECIMIENTO RLS EN public.certificates (Sin fuga anónima de C.I./Notas)
-- =============================================================================

DROP POLICY IF EXISTS "certificates_select_all" ON public.certificates;
DROP POLICY IF EXISTS "certificates_select_guardian" ON public.certificates;
DROP POLICY IF EXISTS "certificates_select_authenticated" ON public.certificates;

CREATE POLICY "certificates_select_authenticated"
  ON public.certificates FOR SELECT TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR (SELECT public.is_admin_or_coordinator())
    OR (student_id IS NOT NULL AND (SELECT public.is_student_guardian(student_id)))
  );

DROP POLICY IF EXISTS "certificates_update_admin_only" ON public.certificates;
DROP POLICY IF EXISTS "certificates_update_staff" ON public.certificates;

CREATE POLICY "certificates_update_staff"
  ON public.certificates FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin_or_coordinator()))
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

-- =============================================================================
-- 5. RPC ACTUALIZADA: public.fn_verify_certificate_by_code (Pública por código único)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.fn_verify_certificate_by_code(p_verification_code text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cert record;
  v_inst record;
  v_term_code text;
  v_term_name text;
  v_section_label text;
  v_clean_code text := upper(trim(coalesce(p_verification_code, '')));
BEGIN
  IF v_clean_code = '' THEN
    RETURN jsonb_build_object(
      'found', false,
      'status', 'NOT_FOUND',
      'verification_code', ''
    );
  END IF;

  SELECT
    c.id,
    c.verification_code,
    c.document_type,
    c.student_full_name_snapshot,
    c.student_document_snapshot,
    c.course_code_snapshot,
    c.course_title_snapshot,
    c.academic_credits_snapshot,
    c.final_grade_snapshot,
    c.attendance_pct_snapshot,
    c.signature_hash,
    c.is_revoked,
    c.revoked_reason,
    c.issued_at,
    c.academic_term_id,
    c.section_id,
    c.snapshot_payload
  INTO v_cert
  FROM public.certificates c
  WHERE c.verification_code = v_clean_code;

  IF v_cert.id IS NULL THEN
    RETURN jsonb_build_object(
      'found', false,
      'status', 'NOT_FOUND',
      'verification_code', v_clean_code
    );
  END IF;

  IF v_cert.academic_term_id IS NOT NULL THEN
    SELECT code, name
    INTO v_term_code, v_term_name
    FROM public.academic_terms
    WHERE id = v_cert.academic_term_id;
  END IF;

  IF v_cert.section_id IS NOT NULL THEN
    SELECT concat_ws(' · ', gl.name, 'Sección ' || s.section_letter)
    INTO v_section_label
    FROM public.sections s
    LEFT JOIN public.grade_levels gl ON gl.id = s.grade_level_id
    WHERE s.id = v_cert.section_id;
  END IF;

  SELECT
    institution_name,
    institution_tagline,
    director_name,
    director_title,
    institution_code,
    city_label,
    grading_scale,
    min_passing_grade
  INTO v_inst
  FROM public.institution_settings
  WHERE id = 1;

  RETURN jsonb_build_object(
    'found', true,
    'status', CASE WHEN v_cert.is_revoked THEN 'REVOKED' ELSE 'VALID' END,
    'certificate_id', v_cert.id,
    'verification_code', v_cert.verification_code,
    'document_type', coalesce(v_cert.document_type, 'course_completion'),
    'student_full_name', v_cert.student_full_name_snapshot,
    'student_document', v_cert.student_document_snapshot,
    'course_code', v_cert.course_code_snapshot,
    'course_title', v_cert.course_title_snapshot,
    'academic_credits', v_cert.academic_credits_snapshot,
    'final_grade', v_cert.final_grade_snapshot,
    'attendance_pct', v_cert.attendance_pct_snapshot,
    'signature_hash', v_cert.signature_hash,
    'is_revoked', v_cert.is_revoked,
    'revoked_reason', v_cert.revoked_reason,
    'issued_at', v_cert.issued_at,
    'academic_term_code', coalesce(v_term_code, v_cert.snapshot_payload ->> 'academic_term_code'),
    'academic_term_name', coalesce(v_term_name, v_cert.snapshot_payload ->> 'academic_term_name'),
    'section_label', coalesce(v_section_label, v_cert.snapshot_payload ->> 'section_label'),
    'snapshot_payload', coalesce(v_cert.snapshot_payload, '{}'::jsonb),
    'institution', jsonb_build_object(
      'institution_name', coalesce(v_inst.institution_name, 'Academia Nexus'),
      'institution_tagline', coalesce(v_inst.institution_tagline, 'Formación y Control Académico'),
      'director_name', coalesce(v_inst.director_name, 'Dirección Académica'),
      'director_title', coalesce(v_inst.director_title, 'Director(a) del Plantel'),
      'institution_code', v_inst.institution_code,
      'city_label', coalesce(v_inst.city_label, 'Caracas, Venezuela'),
      'grading_scale', coalesce(v_inst.grading_scale, 20),
      'min_passing_grade', coalesce(v_inst.min_passing_grade, 10)
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.fn_verify_certificate_by_code(text) TO anon, authenticated;

-- =============================================================================
-- 6. RPC TRANSACCIONAL: public.rpc_revoke_certificate (Admin / Coordinador)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.rpc_revoke_certificate(
  p_certificate_id uuid,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_clean_reason text := btrim(coalesce(p_reason, ''));
  v_cert record;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para revocar un documento.';
  END IF;

  IF NOT public.is_admin_or_coordinator() THEN
    RAISE EXCEPTION 'Solo coordinación académica o dirección general pueden revocar documentos.';
  END IF;

  IF char_length(v_clean_reason) < 5 THEN
    RAISE EXCEPTION 'El motivo de revocación debe tener al menos 5 caracteres.';
  END IF;

  UPDATE public.certificates
  SET
    is_revoked = true,
    revoked_reason = v_clean_reason
  WHERE id = p_certificate_id
  RETURNING id, verification_code, document_type, student_id
  INTO v_cert;

  IF v_cert.id IS NULL THEN
    RAISE EXCEPTION 'Documento no encontrado.';
  END IF;

  INSERT INTO public.audit_logs (
    actor_id,
    action_code,
    entity_table,
    entity_id,
    new_data
  )
  VALUES (
    v_actor_id,
    'CERTIFICATE_REVOKED',
    'certificates',
    v_cert.id,
    jsonb_build_object(
      'verification_code', v_cert.verification_code,
      'document_type', v_cert.document_type,
      'reason', v_clean_reason
    )
  );

  RETURN jsonb_build_object(
    'certificate_id', v_cert.id,
    'verification_code', v_cert.verification_code,
    'is_revoked', true
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_revoke_certificate(uuid, text) TO authenticated;

-- =============================================================================
-- 7. RPC TRANSACCIONAL: public.rpc_issue_constancia (Estudio / Inscripción / Solvencia / Notas)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.rpc_issue_constancia(
  p_student_id uuid,
  p_document_type text,
  p_academic_term_id uuid DEFAULT NULL,
  p_section_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_student record;
  v_inst record;
  v_term_code text := NULL;
  v_term_name text := NULL;
  v_section_letter text;
  v_grade_level_name text;
  v_resolved_term_id uuid := p_academic_term_id;
  v_resolved_section_id uuid := p_section_id;
  v_enrollments_count int := 0;
  v_unpaid_invoices_count int := 0;
  v_paid_invoices_count int := 0;
  v_paid_usd numeric(12,2) := 0;
  v_pending_usd numeric(12,2) := 0;
  v_unpaid_orders_count int := 0;
  v_avg_grade numeric(5,2) := 0;
  v_avg_attendance numeric(5,2) := 0;
  v_subjects_json jsonb := '[]'::jsonb;
  v_section_label text;
  v_prefix text;
  v_doc_title text;
  v_doc_code text;
  v_verification_code text;
  v_issued_at timestamptz := now();
  v_snapshot jsonb;
  v_signature_hash text;
  v_certificate_id uuid;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para emitir una constancia.';
  END IF;

  IF p_document_type NOT IN (
    'constancia_estudio',
    'constancia_inscripcion',
    'constancia_solvencia',
    'constancia_calificaciones'
  ) THEN
    RAISE EXCEPTION 'Tipo de constancia inválido: %', p_document_type;
  END IF;

  IF NOT (
    public.is_admin_or_coordinator()
    OR v_actor_id = p_student_id
    OR public.is_student_guardian(p_student_id)
  ) THEN
    RAISE EXCEPTION 'No tienes autorización para emitir constancias de este estudiante.';
  END IF;

  SELECT id, full_name, document_id, email, is_active
  INTO v_student
  FROM public.profiles
  WHERE id = p_student_id;

  IF v_student.id IS NULL THEN
    RAISE EXCEPTION 'Estudiante no encontrado.';
  END IF;

  SELECT
    institution_name,
    institution_tagline,
    certificate_prefix,
    director_name,
    director_title,
    institution_code,
    city_label,
    grading_scale,
    min_passing_grade
  INTO v_inst
  FROM public.institution_settings
  WHERE id = 1;

  v_prefix := upper(coalesce(nullif(btrim(v_inst.certificate_prefix), ''), 'NEX'));

  -- Resolver período académico objetivo
  IF v_resolved_term_id IS NULL THEN
    SELECT id INTO v_resolved_term_id
    FROM public.academic_terms
    WHERE status IN ('in_progress', 'enrollment_open')
    ORDER BY CASE status WHEN 'in_progress' THEN 0 ELSE 1 END, start_date DESC
    LIMIT 1;

    IF v_resolved_term_id IS NULL THEN
      SELECT id INTO v_resolved_term_id
      FROM public.academic_terms
      ORDER BY start_date DESC
      LIMIT 1;
    END IF;
  END IF;

  IF v_resolved_term_id IS NOT NULL THEN
    SELECT code, name
    INTO v_term_code, v_term_name
    FROM public.academic_terms
    WHERE id = v_resolved_term_id;
  END IF;

  -- Resolver sección si no vino explícita
  IF v_resolved_section_id IS NULL THEN
    SELECT ti.section_id
    INTO v_resolved_section_id
    FROM public.tuition_invoices ti
    WHERE ti.student_id = p_student_id
      AND ti.section_id IS NOT NULL
      AND (v_resolved_term_id IS NULL OR ti.academic_term_id = v_resolved_term_id)
    ORDER BY ti.due_date DESC
    LIMIT 1;
  END IF;

  IF v_resolved_section_id IS NULL THEN
    SELECT ss.section_id
    INTO v_resolved_section_id
    FROM public.enrollments e
    JOIN public.cohorts ch ON ch.id = e.cohort_id
    JOIN public.section_subjects ss ON ss.cohort_id = ch.id
    WHERE e.student_id = p_student_id
      AND e.status IN ('active', 'completed')
      AND (v_resolved_term_id IS NULL OR ch.academic_term_id = v_resolved_term_id)
    ORDER BY e.enrolled_at DESC
    LIMIT 1;
  END IF;

  IF v_resolved_section_id IS NOT NULL THEN
    SELECT
      s.section_letter,
      gl.name AS grade_level_name
    INTO v_section_letter, v_grade_level_name
    FROM public.sections s
    LEFT JOIN public.grade_levels gl ON gl.id = s.grade_level_id
    WHERE s.id = v_resolved_section_id;

    IF v_section_letter IS NOT NULL OR v_grade_level_name IS NOT NULL THEN
      v_section_label := concat_ws(' · ', v_grade_level_name, CASE WHEN v_section_letter IS NOT NULL THEN 'Sección ' || v_section_letter ELSE NULL END);
    END IF;
  END IF;

  -- Matrículas reales del estudiante
  WITH student_enrollments AS (
    SELECT
      e.id AS enrollment_id,
      e.status::text AS enrollment_status,
      e.final_grade,
      public.fn_round_ve_grade(e.final_grade) AS rounded_ve,
      e.attendance_pct,
      ch.code AS cohort_code,
      ch.name AS cohort_name,
      co.code AS course_code,
      co.title AS course_title,
      co.academic_credits
    FROM public.enrollments e
    JOIN public.cohorts ch ON ch.id = e.cohort_id
    JOIN public.courses co ON co.id = ch.course_id
    WHERE e.student_id = p_student_id
      AND e.status IN ('active', 'completed')
      AND (v_resolved_term_id IS NULL OR ch.academic_term_id = v_resolved_term_id)
    ORDER BY co.code ASC
  )
  SELECT
    count(*)::int,
    coalesce(round(avg(final_grade)::numeric, 2), 0.00),
    coalesce(round(avg(attendance_pct)::numeric, 2), 0.00),
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'course_code', course_code,
          'course_title', course_title,
          'cohort_code', cohort_code,
          'final_grade', final_grade,
          'rounded_ve', rounded_ve,
          'attendance_pct', attendance_pct,
          'status', enrollment_status
        )
      ),
      '[]'::jsonb
    )
  INTO v_enrollments_count, v_avg_grade, v_avg_attendance, v_subjects_json
  FROM student_enrollments;

  -- Fallback por si el estudiante tiene matrículas activas en otro período
  IF v_enrollments_count = 0 AND v_resolved_term_id IS NOT NULL THEN
    WITH any_enrollments AS (
      SELECT
        e.id AS enrollment_id,
        e.status::text AS enrollment_status,
        e.final_grade,
        public.fn_round_ve_grade(e.final_grade) AS rounded_ve,
        e.attendance_pct,
        ch.code AS cohort_code,
        co.code AS course_code,
        co.title AS course_title
      FROM public.enrollments e
      JOIN public.cohorts ch ON ch.id = e.cohort_id
      JOIN public.courses co ON co.id = ch.course_id
      WHERE e.student_id = p_student_id
        AND e.status IN ('active', 'completed')
      ORDER BY co.code ASC
    )
    SELECT
      count(*)::int,
      coalesce(round(avg(final_grade)::numeric, 2), 0.00),
      coalesce(round(avg(attendance_pct)::numeric, 2), 0.00),
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'course_code', course_code,
            'course_title', course_title,
            'cohort_code', cohort_code,
            'final_grade', final_grade,
            'rounded_ve', rounded_ve,
            'attendance_pct', attendance_pct,
            'status', enrollment_status
          )
        ),
        '[]'::jsonb
      )
    INTO v_enrollments_count, v_avg_grade, v_avg_attendance, v_subjects_json
    FROM any_enrollments;
  END IF;

  -- Resumen real de solvencia administrativa (Mensualidades BCV + Órdenes)
  SELECT
    count(*) FILTER (WHERE status = 'paid')::int,
    count(*) FILTER (WHERE status IN ('pending', 'under_review', 'failed'))::int,
    coalesce(sum(amount_usd) FILTER (WHERE status = 'paid'), 0.00),
    coalesce(sum(amount_usd) FILTER (WHERE status IN ('pending', 'under_review', 'failed')), 0.00)
  INTO v_paid_invoices_count, v_unpaid_invoices_count, v_paid_usd, v_pending_usd
  FROM public.tuition_invoices
  WHERE student_id = p_student_id
    AND (v_resolved_term_id IS NULL OR academic_term_id = v_resolved_term_id);

  SELECT count(*)::int
  INTO v_unpaid_orders_count
  FROM public.orders
  WHERE student_id = p_student_id
    AND payment_status IN ('pending', 'under_review', 'failed');

  -- Validaciones de integridad por tipo de constancia
  IF p_document_type IN ('constancia_estudio', 'constancia_inscripcion', 'constancia_calificaciones')
     AND v_enrollments_count = 0 THEN
    RAISE EXCEPTION 'El estudiante no posee inscripciones activas ni cursadas para emitir esta constancia.';
  END IF;

  IF p_document_type = 'constancia_solvencia' THEN
    IF v_unpaid_invoices_count > 0 OR v_unpaid_orders_count > 0 THEN
      RAISE EXCEPTION 'No es posible emitir Constancia de Solvencia: existen recibos u órdenes pendientes de validación en Taquilla BCV.';
    END IF;
    IF v_paid_invoices_count = 0 AND v_enrollments_count = 0 THEN
      RAISE EXCEPTION 'El estudiante no registra inscripciones ni pagos verificados en el período seleccionado.';
    END IF;
  END IF;

  CASE p_document_type
    WHEN 'constancia_estudio' THEN
      v_doc_title := 'Constancia de Estudios Regulares';
      v_doc_code := 'CONST-EST';
    WHEN 'constancia_inscripcion' THEN
      v_doc_title := 'Constancia de Inscripción Oficial';
      v_doc_code := 'CONST-INS';
    WHEN 'constancia_solvencia' THEN
      v_doc_title := 'Constancia de Solvencia Administrativa';
      v_doc_code := 'CONST-SOL';
    ELSE
      v_doc_title := 'Constancia Certificada de Calificaciones';
      v_doc_code := 'CONST-NOT';
  END CASE;

  v_verification_code := v_prefix || '-C-' || to_char(v_issued_at, 'YYYY') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  v_snapshot := jsonb_build_object(
    'document_type', p_document_type,
    'document_title', v_doc_title,
    'academic_term_id', v_resolved_term_id,
    'academic_term_code', v_term_code,
    'academic_term_name', v_term_name,
    'section_id', v_resolved_section_id,
    'section_label', v_section_label,
    'enrollments_count', v_enrollments_count,
    'subjects', v_subjects_json,
    'solvency', jsonb_build_object(
      'is_solvent', (v_unpaid_invoices_count = 0 AND v_unpaid_orders_count = 0),
      'paid_invoices_count', v_paid_invoices_count,
      'pending_invoices_count', v_unpaid_invoices_count,
      'pending_orders_count', v_unpaid_orders_count,
      'paid_usd', v_paid_usd,
      'pending_usd', v_pending_usd
    )
  );

  v_signature_hash := 'sha256:' || encode(
    extensions.digest(
      v_verification_code || '|' || p_student_id::text || '|' || p_document_type || '|' || v_snapshot::text || '|' || v_issued_at::text,
      'sha256'
    ),
    'hex'
  );

  INSERT INTO public.certificates (
    verification_code,
    document_type,
    enrollment_id,
    student_id,
    student_full_name_snapshot,
    student_document_snapshot,
    course_id,
    course_code_snapshot,
    course_title_snapshot,
    academic_credits_snapshot,
    final_grade_snapshot,
    attendance_pct_snapshot,
    academic_term_id,
    section_id,
    issued_by,
    snapshot_payload,
    signature_hash,
    issued_at
  )
  VALUES (
    v_verification_code,
    p_document_type,
    NULL,
    v_student.id,
    v_student.full_name,
    coalesce(nullif(btrim(v_student.document_id), ''), v_student.email),
    NULL,
    v_doc_code,
    v_doc_title,
    v_enrollments_count,
    least(100.00, greatest(0.00, v_avg_grade)),
    least(100.00, greatest(0.00, v_avg_attendance)),
    v_resolved_term_id,
    v_resolved_section_id,
    v_actor_id,
    v_snapshot,
    v_signature_hash,
    v_issued_at
  )
  RETURNING id INTO v_certificate_id;

  INSERT INTO public.audit_logs (
    actor_id,
    action_code,
    entity_table,
    entity_id,
    new_data
  )
  VALUES (
    v_actor_id,
    'CONSTANCIA_ISSUED',
    'certificates',
    v_certificate_id,
    jsonb_build_object(
      'student_id', v_student.id,
      'document_type', p_document_type,
      'verification_code', v_verification_code,
      'academic_term_id', v_resolved_term_id,
      'section_id', v_resolved_section_id
    )
  );

  RETURN jsonb_build_object(
    'certificate_id', v_certificate_id,
    'verification_code', v_verification_code,
    'document_type', p_document_type,
    'signature_hash', v_signature_hash,
    'issued_at', v_issued_at
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_issue_constancia(uuid, text, uuid, uuid) TO authenticated;

-- =============================================================================
-- 8. RPC SEGURA: public.rpc_get_section_consolidated_boleta
-- =============================================================================

CREATE OR REPLACE FUNCTION public.rpc_get_section_consolidated_boleta(
  p_section_id uuid DEFAULT NULL,
  p_cohort_id uuid DEFAULT NULL,
  p_lapso_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_is_staff boolean := public.is_admin_or_coordinator();
  v_inst record;
  v_section record;
  v_cohort record;
  v_lapso record;
  v_section_json jsonb := NULL;
  v_lapso_json jsonb := NULL;
  v_resolved_term_id uuid;
  v_subjects jsonb := '[]'::jsonb;
  v_students jsonb := '[]'::jsonb;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para consultar la boleta consolidada.';
  END IF;

  IF p_section_id IS NULL AND p_cohort_id IS NULL THEN
    RAISE EXCEPTION 'Debes indicar una sección o una cohorte para consolidar la boleta.';
  END IF;

  IF p_lapso_id IS NOT NULL THEN
    SELECT id, academic_term_id, lapso_number, code, name, weight_pct
    INTO v_lapso
    FROM public.academic_lapsos
    WHERE id = p_lapso_id;

    IF v_lapso.id IS NOT NULL THEN
      v_lapso_json := jsonb_build_object(
        'id', v_lapso.id,
        'lapso_number', v_lapso.lapso_number,
        'code', v_lapso.code,
        'name', v_lapso.name,
        'weight_pct', v_lapso.weight_pct
      );
    END IF;
  END IF;

  SELECT
    institution_name,
    institution_tagline,
    director_name,
    director_title,
    institution_code,
    city_label,
    grading_scale,
    min_passing_grade
  INTO v_inst
  FROM public.institution_settings
  WHERE id = 1;

  IF p_section_id IS NOT NULL THEN
    SELECT
      s.id,
      s.code,
      s.name,
      s.section_letter,
      s.academic_term_id,
      s.homeroom_teacher_id,
      gl.name AS grade_level_name,
      at.code AS term_code,
      at.name AS term_name,
      hp.full_name AS homeroom_teacher_name
    INTO v_section
    FROM public.sections s
    LEFT JOIN public.grade_levels gl ON gl.id = s.grade_level_id
    LEFT JOIN public.academic_terms at ON at.id = s.academic_term_id
    LEFT JOIN public.profiles hp ON hp.id = s.homeroom_teacher_id
    WHERE s.id = p_section_id;

    IF v_section.id IS NULL THEN
      RAISE EXCEPTION 'Sección no encontrada.';
    END IF;

    IF NOT (
      v_is_staff
      OR v_section.homeroom_teacher_id = v_actor_id
      OR EXISTS (
        SELECT 1
        FROM public.section_subjects ss
        WHERE ss.section_id = p_section_id
          AND ss.instructor_id = v_actor_id
      )
    ) THEN
      RAISE EXCEPTION 'Solo dirección, coordinación, docente guía o docentes de la sección pueden ver la boleta consolidada.';
    END IF;

    v_resolved_term_id := v_section.academic_term_id;

    v_section_json := jsonb_build_object(
      'id', v_section.id,
      'code', v_section.code,
      'name', v_section.name,
      'section_letter', v_section.section_letter,
      'grade_level_name', v_section.grade_level_name,
      'term_code', v_section.term_code,
      'term_name', v_section.term_name,
      'homeroom_teacher_name', coalesce(v_section.homeroom_teacher_name, 'Por asignar')
    );

    WITH sec_subjects AS (
      SELECT
        ss.id AS section_subject_id,
        ss.cohort_id,
        co.id AS course_id,
        co.code AS course_code,
        co.title AS course_title,
        co.min_passing_grade,
        co.min_attendance_pct,
        coalesce(ip.full_name, 'Sin docente asignado') AS instructor_name
      FROM public.section_subjects ss
      JOIN public.courses co ON co.id = ss.course_id
      LEFT JOIN public.profiles ip ON ip.id = ss.instructor_id
      WHERE ss.section_id = p_section_id
        AND ss.is_active = true
      ORDER BY co.code ASC
    )
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'cohort_id', cohort_id,
          'course_id', course_id,
          'course_code', course_code,
          'course_title', course_title,
          'min_passing_grade', min_passing_grade,
          'min_attendance_pct', min_attendance_pct,
          'instructor_name', instructor_name
        )
      ),
      '[]'::jsonb
    )
    INTO v_subjects
    FROM sec_subjects;

    WITH target_cohorts AS (
      SELECT DISTINCT ss.cohort_id
      FROM public.section_subjects ss
      WHERE ss.section_id = p_section_id
        AND ss.cohort_id IS NOT NULL
        AND ss.is_active = true
    ),
    lapso_eval_weights AS (
      SELECT
        ei.cohort_id,
        coalesce(sum(ei.weight_pct), 0) AS total_weight
      FROM public.evaluation_items ei
      JOIN target_cohorts tc ON tc.cohort_id = ei.cohort_id
      WHERE p_lapso_id IS NOT NULL
        AND ei.lapso_id = p_lapso_id
      GROUP BY ei.cohort_id
    ),
    student_scores AS (
      SELECT
        e.student_id,
        p.full_name AS student_name,
        coalesce(nullif(btrim(p.document_id), ''), p.email) AS student_document,
        e.cohort_id,
        e.status::text AS enrollment_status,
        e.attendance_pct,
        CASE
          WHEN p_lapso_id IS NOT NULL AND coalesce(lew.total_weight, 0) > 0 THEN
            coalesce(
              round(
                (
                  SELECT sum(
                    coalesce(sub.score, 0) * (ei.weight_pct / lew.total_weight)
                  )
                  FROM public.evaluation_items ei
                  LEFT JOIN public.submissions sub
                    ON sub.evaluation_id = ei.id
                   AND sub.enrollment_id = e.id
                  WHERE ei.cohort_id = e.cohort_id
                    AND ei.lapso_id = p_lapso_id
                )::numeric,
                2
              ),
              0.00
            )
          ELSE
            e.final_grade
        END AS effective_grade
      FROM public.enrollments e
      JOIN target_cohorts tc ON tc.cohort_id = e.cohort_id
      JOIN public.profiles p ON p.id = e.student_id
      LEFT JOIN lapso_eval_weights lew ON lew.cohort_id = e.cohort_id
      WHERE e.status IN ('active', 'completed', 'failed_grade', 'failed_attendance')
    ),
    grouped_students AS (
      SELECT
        student_id,
        max(student_name) AS student_name,
        max(student_document) AS student_document,
        round(avg(effective_grade)::numeric, 2) AS avg_grade,
        public.fn_round_ve_grade(round(avg(effective_grade)::numeric, 2)) AS avg_ve,
        round(avg(attendance_pct)::numeric, 2) AS avg_attendance,
        jsonb_object_agg(
          cohort_id::text,
          jsonb_build_object(
            'grade', effective_grade,
            'rounded_ve', public.fn_round_ve_grade(effective_grade),
            'attendance_pct', attendance_pct,
            'status', enrollment_status
          )
        ) AS grades_by_cohort
      FROM student_scores
      GROUP BY student_id
      ORDER BY max(student_name) ASC
    )
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'student_id', student_id,
          'student_name', student_name,
          'student_document', student_document,
          'avg_grade', avg_grade,
          'avg_ve', avg_ve,
          'avg_attendance', avg_attendance,
          'grades_by_cohort', grades_by_cohort
        )
      ),
      '[]'::jsonb
    )
    INTO v_students
    FROM grouped_students;
  ELSE
    -- Fallback directo por cohorte (compatible cuando aún no se agrupa en section_subjects)
    SELECT
      ch.id,
      ch.code,
      ch.name,
      ch.status::text AS cohort_status,
      ch.academic_term_id,
      ch.instructor_id,
      co.id AS course_id,
      co.code AS course_code,
      co.title AS course_title,
      co.min_passing_grade,
      co.min_attendance_pct,
      at.code AS term_code,
      at.name AS term_name,
      coalesce(ip.full_name, 'Sin docente asignado') AS instructor_name
    INTO v_cohort
    FROM public.cohorts ch
    JOIN public.courses co ON co.id = ch.course_id
    LEFT JOIN public.academic_terms at ON at.id = ch.academic_term_id
    LEFT JOIN public.profiles ip ON ip.id = ch.instructor_id
    WHERE ch.id = p_cohort_id;

    IF v_cohort.id IS NULL THEN
      RAISE EXCEPTION 'Cohorte no encontrada.';
    END IF;

    IF NOT (v_is_staff OR v_cohort.instructor_id = v_actor_id) THEN
      RAISE EXCEPTION 'No tienes permisos para consolidar la boleta de esta cohorte.';
    END IF;

    v_resolved_term_id := v_cohort.academic_term_id;

    v_section_json := jsonb_build_object(
      'id', v_cohort.id,
      'code', v_cohort.code,
      'name', v_cohort.name,
      'section_letter', '',
      'grade_level_name', v_cohort.course_title,
      'term_code', v_cohort.term_code,
      'term_name', v_cohort.term_name,
      'homeroom_teacher_name', v_cohort.instructor_name
    );

    v_subjects := jsonb_build_array(
      jsonb_build_object(
        'cohort_id', v_cohort.id,
        'course_id', v_cohort.course_id,
        'course_code', v_cohort.course_code,
        'course_title', v_cohort.course_title,
        'min_passing_grade', v_cohort.min_passing_grade,
        'min_attendance_pct', v_cohort.min_attendance_pct,
        'instructor_name', v_cohort.instructor_name
      )
    );

    WITH lapso_weight AS (
      SELECT coalesce(sum(ei.weight_pct), 0) AS total_weight
      FROM public.evaluation_items ei
      WHERE ei.cohort_id = v_cohort.id
        AND p_lapso_id IS NOT NULL
        AND ei.lapso_id = p_lapso_id
    ),
    student_rows AS (
      SELECT
        e.student_id,
        p.full_name AS student_name,
        coalesce(nullif(btrim(p.document_id), ''), p.email) AS student_document,
        e.status::text AS enrollment_status,
        e.attendance_pct,
        CASE
          WHEN p_lapso_id IS NOT NULL AND (SELECT total_weight FROM lapso_weight) > 0 THEN
            coalesce(
              round(
                (
                  SELECT sum(
                    coalesce(sub.score, 0) * (ei.weight_pct / (SELECT total_weight FROM lapso_weight))
                  )
                  FROM public.evaluation_items ei
                  LEFT JOIN public.submissions sub
                    ON sub.evaluation_id = ei.id
                   AND sub.enrollment_id = e.id
                  WHERE ei.cohort_id = v_cohort.id
                    AND ei.lapso_id = p_lapso_id
                )::numeric,
                2
              ),
              0.00
            )
          ELSE
            e.final_grade
        END AS effective_grade
      FROM public.enrollments e
      JOIN public.profiles p ON p.id = e.student_id
      WHERE e.cohort_id = v_cohort.id
        AND e.status IN ('active', 'completed', 'failed_grade', 'failed_attendance')
      ORDER BY p.full_name ASC
    )
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'student_id', student_id,
          'student_name', student_name,
          'student_document', student_document,
          'avg_grade', effective_grade,
          'avg_ve', public.fn_round_ve_grade(effective_grade),
          'avg_attendance', attendance_pct,
          'grades_by_cohort', jsonb_build_object(
            v_cohort.id::text,
            jsonb_build_object(
              'grade', effective_grade,
              'rounded_ve', public.fn_round_ve_grade(effective_grade),
              'attendance_pct', attendance_pct,
              'status', enrollment_status
            )
          )
        )
      ),
      '[]'::jsonb
    )
    INTO v_students
    FROM student_rows;
  END IF;

  RETURN jsonb_build_object(
    'generated_at', now(),
    'institution', jsonb_build_object(
      'institution_name', coalesce(v_inst.institution_name, 'Academia Nexus'),
      'institution_tagline', coalesce(v_inst.institution_tagline, 'Formación y Control Académico'),
      'director_name', coalesce(v_inst.director_name, 'Dirección Académica'),
      'director_title', coalesce(v_inst.director_title, 'Director(a) del Plantel'),
      'institution_code', v_inst.institution_code,
      'city_label', coalesce(v_inst.city_label, 'Caracas, Venezuela'),
      'grading_scale', coalesce(v_inst.grading_scale, 20),
      'min_passing_grade', coalesce(v_inst.min_passing_grade, 10)
    ),
    'section', v_section_json,
    'lapso', v_lapso_json,
    'subjects', v_subjects,
    'students', v_students
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_get_section_consolidated_boleta(uuid, uuid, uuid) TO authenticated;
