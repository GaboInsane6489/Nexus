-- ============================================================================
-- Fase 12: Corrección de RPCs (Fases 9-10) + Índices de Escalabilidad + Triggers
-- Ejecutar en Supabase SQL Editor después de 20261202000001_phase11_institution_settings.sql
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. ÍNDICES DE ESCALABILIDAD FALTANTES
CREATE INDEX IF NOT EXISTS idx_user_roles_assigned_by
  ON public.user_roles (assigned_by)
  WHERE assigned_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_roles_role_include_user
  ON public.user_roles (role) INCLUDE (user_id);

CREATE INDEX IF NOT EXISTS idx_cohorts_start_date_desc
  ON public.cohorts (start_date DESC);

CREATE INDEX IF NOT EXISTS idx_orders_treasury_queue
  ON public.orders (payment_status, created_at ASC)
  WHERE payment_status IN ('pending', 'under_review');

CREATE INDEX IF NOT EXISTS idx_orders_paid_at_desc
  ON public.orders (paid_at DESC)
  WHERE payment_status = 'paid';

CREATE INDEX IF NOT EXISTS idx_coupons_upper_code_active
  ON public.coupons (upper(code))
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_enrollments_cohort_risk
  ON public.enrollments (cohort_id, academic_risk_level)
  WHERE academic_risk_level <> 'normal';

CREATE INDEX IF NOT EXISTS idx_certificates_issued_at_desc
  ON public.certificates (issued_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created_desc
  ON public.notifications (user_id, created_at DESC);

-- 2. TRIGGER AUTOMÁTICO PARA MANTENER cohorts.enrolled_count SINCRONIZADO
CREATE OR REPLACE FUNCTION public.fn_sync_cohort_enrolled_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cohort_id uuid;
BEGIN
  v_cohort_id := COALESCE(NEW.cohort_id, OLD.cohort_id);
  IF v_cohort_id IS NOT NULL THEN
    UPDATE public.cohorts
    SET enrolled_count = (
      SELECT count(*)
      FROM public.enrollments
      WHERE cohort_id = v_cohort_id
        AND status IN ('active', 'completed')
    )
    WHERE id = v_cohort_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_cohort_enrolled_count ON public.enrollments;
CREATE TRIGGER trg_sync_cohort_enrolled_count
  AFTER INSERT OR UPDATE OF status, cohort_id OR DELETE ON public.enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_sync_cohort_enrolled_count();

-- 3. RPC ATÓMICA DE CHECKOUT E INSCRIPCIÓN (CORREGIDA AL ESQUEMA REAL)
CREATE OR REPLACE FUNCTION public.rpc_confirm_order_and_enroll(
  p_cohort_id uuid,
  p_payment_method text,
  p_coupon_code text DEFAULT NULL,
  p_receipt_url text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_elig jsonb;
  v_cohort record;
  v_coupon record;
  v_subtotal numeric(10,2);
  v_discount numeric(10,2) := 0;
  v_total numeric(10,2);
  v_order_status public.order_status;
  v_order_id uuid;
  v_enrollment_id uuid;
  v_invoice_no text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Autenticación requerida para inscribirse.';
  END IF;

  SELECT c.id, c.course_id, cr.price_individual, cr.title AS course_title
  INTO v_cohort
  FROM public.cohorts c
  JOIN public.courses cr ON cr.id = c.course_id
  WHERE c.id = p_cohort_id
  FOR UPDATE OF c;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sección no encontrada.';
  END IF;

  v_elig := public.fn_check_cohort_enrollment_eligibility(v_user_id, p_cohort_id);
  IF COALESCE((v_elig->>'eligible')::boolean, false) = false THEN
    RAISE EXCEPTION 'No elegible para inscripción: %', COALESCE(v_elig->>'reason', 'ELIGIBILITY_FAILED');
  END IF;

  v_subtotal := COALESCE(v_cohort.price_individual, 0);

  IF p_coupon_code IS NOT NULL AND btrim(p_coupon_code) <> '' THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE upper(code) = upper(btrim(p_coupon_code))
      AND is_active = true
      AND (valid_until IS NULL OR valid_until > now())
      AND (max_uses IS NULL OR current_uses < max_uses)
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Cupón inválido, expirado o agotado.';
    END IF;

    v_discount := round(v_subtotal * (COALESCE(v_coupon.discount_pct, 0) / 100.0), 2);
    UPDATE public.coupons SET current_uses = current_uses + 1 WHERE id = v_coupon.id;
  END IF;

  v_total := GREATEST(0, v_subtotal - v_discount);
  v_invoice_no := 'INV-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  IF v_total = 0 OR p_payment_method IN ('stripe', 'mercadopago', 'free') THEN
    v_order_status := 'paid'::public.order_status;
  ELSE
    v_order_status := 'under_review'::public.order_status;
  END IF;

  INSERT INTO public.orders (
    invoice_number,
    student_id,
    coupon_id,
    subtotal_amount,
    discount_amount,
    total_amount,
    method,
    payment_status,
    receipt_file_url,
    paid_at
  ) VALUES (
    v_invoice_no,
    v_user_id,
    v_coupon.id,
    v_subtotal,
    v_discount,
    v_total,
    p_payment_method::public.payment_method,
    v_order_status,
    p_receipt_url,
    CASE WHEN v_order_status = 'paid'::public.order_status THEN now() ELSE NULL END
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (
    order_id,
    target_cohort_id,
    unit_price
  ) VALUES (
    v_order_id,
    p_cohort_id,
    v_subtotal
  );

  IF v_order_status = 'paid'::public.order_status THEN
    INSERT INTO public.enrollments (student_id, cohort_id, order_id, status)
    VALUES (v_user_id, p_cohort_id, v_order_id, 'active'::public.enrollment_status)
    ON CONFLICT (student_id, cohort_id) DO UPDATE
      SET status = 'active'::public.enrollment_status, order_id = EXCLUDED.order_id
    RETURNING id INTO v_enrollment_id;
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'invoice_number', v_invoice_no,
    'enrollment_id', v_enrollment_id,
    'status', v_order_status::text,
    'total_usd', v_total
  );
END;
$$;

-- 4. RPC DE APROBACIÓN DE TESORERÍA (CORREGIDA)
CREATE OR REPLACE FUNCTION public.rpc_approve_pending_order(
  p_order_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order record;
  v_item record;
BEGIN
  IF NOT public.is_admin_or_coordinator() THEN
    RAISE EXCEPTION 'Se requiere rol coordinator o super_admin para aprobar pagos.';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Orden no encontrada.';
  END IF;

  IF v_order.payment_status = 'paid'::public.order_status THEN
    RETURN jsonb_build_object('order_id', p_order_id, 'status', 'paid');
  END IF;

  UPDATE public.orders
  SET payment_status = 'paid'::public.order_status, paid_at = now()
  WHERE id = p_order_id;

  FOR v_item IN
    SELECT target_cohort_id FROM public.order_items WHERE order_id = p_order_id AND target_cohort_id IS NOT NULL
  LOOP
    INSERT INTO public.enrollments (student_id, cohort_id, order_id, status)
    VALUES (v_order.student_id, v_item.target_cohort_id, p_order_id, 'active'::public.enrollment_status)
    ON CONFLICT (student_id, cohort_id) DO UPDATE
      SET status = 'active'::public.enrollment_status, order_id = EXCLUDED.order_id;
  END LOOP;

  INSERT INTO public.audit_logs (actor_id, action_code, entity_table, entity_id, new_data)
  VALUES (
    auth.uid(),
    'TREASURY_ORDER_APPROVED',
    'orders',
    p_order_id,
    jsonb_build_object('student_id', v_order.student_id, 'total_amount', v_order.total_amount)
  );

  RETURN jsonb_build_object('order_id', p_order_id, 'status', 'paid');
END;
$$;

-- 5. RPC DE CIERRE DE ACTA (CORREGIDA AL ESQUEMA REAL)
CREATE OR REPLACE FUNCTION public.rpc_close_cohort_gradebook(
  p_cohort_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_weight_sum numeric(6,2);
  v_course record;
  v_enr record;
  v_total_sessions integer;
  v_att_score numeric(10,2);
  v_att_pct numeric(5,2);
  v_final_grade numeric(5,2);
  v_closed_count integer := 0;
BEGIN
  IF NOT public.is_admin_or_coordinator() THEN
    RAISE EXCEPTION 'Se requiere rol coordinator o super_admin para cerrar el acta.';
  END IF;

  SELECT COALESCE(sum(weight_pct), 0) INTO v_weight_sum
  FROM public.evaluation_items
  WHERE cohort_id = p_cohort_id;

  IF v_weight_sum <> 100.00 THEN
    RAISE EXCEPTION 'La suma de pesos de evaluación debe ser exactamente 100.00 (actual: %)', v_weight_sum;
  END IF;

  SELECT cr.min_passing_grade, cr.min_attendance_pct
  INTO v_course
  FROM public.cohorts c
  JOIN public.courses cr ON cr.id = c.course_id
  WHERE c.id = p_cohort_id;

  SELECT count(*) INTO v_total_sessions
  FROM public.class_sessions
  WHERE cohort_id = p_cohort_id;

  FOR v_enr IN
    SELECT id FROM public.enrollments
    WHERE cohort_id = p_cohort_id AND status = 'active'::public.enrollment_status
  LOOP
    SELECT COALESCE(sum((COALESCE(s.score, 0) / 100.0) * ei.weight_pct), 0)
    INTO v_final_grade
    FROM public.evaluation_items ei
    LEFT JOIN public.submissions s
      ON s.evaluation_id = ei.id AND s.enrollment_id = v_enr.id
    WHERE ei.cohort_id = p_cohort_id;

    IF v_total_sessions > 0 THEN
      SELECT COALESCE(sum(
        CASE ar.status
          WHEN 'present' THEN 1.0
          WHEN 'excused' THEN 1.0
          WHEN 'late' THEN 0.5
          ELSE 0.0
        END
      ), 0)
      INTO v_att_score
      FROM public.attendance_records ar
      JOIN public.class_sessions cs ON cs.id = ar.session_id
      WHERE cs.cohort_id = p_cohort_id AND ar.enrollment_id = v_enr.id;

      v_att_pct := round((v_att_score / v_total_sessions) * 100.0, 2);
    ELSE
      v_att_pct := 100.00;
    END IF;

    UPDATE public.enrollments
    SET final_grade = round(v_final_grade, 2),
        attendance_pct = v_att_pct,
        status = CASE
          WHEN v_att_pct < v_course.min_attendance_pct THEN 'failed_attendance'::public.enrollment_status
          WHEN round(v_final_grade, 2) < v_course.min_passing_grade THEN 'failed_grade'::public.enrollment_status
          ELSE 'completed'::public.enrollment_status
        END
    WHERE id = v_enr.id;

    v_closed_count := v_closed_count + 1;
  END LOOP;

  UPDATE public.cohorts SET status = 'closed'::public.cohort_status WHERE id = p_cohort_id;

  INSERT INTO public.audit_logs (actor_id, action_code, entity_table, entity_id, new_data)
  VALUES (
    auth.uid(),
    'COHORT_GRADEBOOK_CLOSED',
    'cohorts',
    p_cohort_id,
    jsonb_build_object('enrollments_processed', v_closed_count)
  );

  RETURN jsonb_build_object('cohort_id', p_cohort_id, 'status', 'closed', 'enrollments_processed', v_closed_count);
END;
$$;

-- 6. RPC DE EMISIÓN DE CERTIFICADOS SHA-256 (CORREGIDA AL ESQUEMA REAL)
CREATE OR REPLACE FUNCTION public.rpc_issue_certificate_on_completion(
  p_enrollment_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enr record;
  v_existing record;
  v_code text;
  v_hash text;
  v_cert_id uuid;
  v_prefix text;
BEGIN
  SELECT
    e.id,
    e.student_id,
    e.status AS enrollment_status,
    e.final_grade,
    e.attendance_pct,
    o.payment_status,
    c.course_id,
    cr.code AS course_code,
    cr.title AS course_title,
    cr.min_passing_grade,
    cr.min_attendance_pct,
    p.full_name AS student_name,
    COALESCE(p.document_id, 'SIN-CI') AS student_doc
  INTO v_enr
  FROM public.enrollments e
  JOIN public.cohorts c ON c.id = e.cohort_id
  JOIN public.courses cr ON cr.id = c.course_id
  JOIN public.profiles p ON p.id = e.student_id
  LEFT JOIN public.orders o ON o.id = e.order_id
  WHERE e.id = p_enrollment_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inscripción no encontrada.';
  END IF;

  IF v_enr.enrollment_status <> 'completed'::public.enrollment_status
     OR COALESCE(v_enr.final_grade, 0) < v_enr.min_passing_grade
     OR COALESCE(v_enr.attendance_pct, 0) < v_enr.min_attendance_pct
     OR COALESCE(v_enr.payment_status::text, '') <> 'paid' THEN
    RAISE EXCEPTION 'No cumple los requisitos de certificación (nota, asistencia y pago confirmado).';
  END IF;

  SELECT id, verification_code, signature_hash INTO v_existing
  FROM public.certificates
  WHERE enrollment_id = p_enrollment_id
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'certificate_id', v_existing.id,
      'verification_code', v_existing.verification_code,
      'signature_hash', v_existing.signature_hash
    );
  END IF;

  SELECT COALESCE(certificate_prefix, 'NEX') INTO v_prefix
  FROM public.institution_settings
  WHERE id = 1;

  v_code := COALESCE(v_prefix, 'NEX') || '-' || to_char(now(), 'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  v_hash := 'sha256:' || encode(
    extensions.digest(v_code || '|' || v_enr.student_id::text || '|' || v_enr.course_id::text || '|' || now()::text, 'sha256'),
    'hex'
  );

  INSERT INTO public.certificates (
    student_id,
    course_id,
    enrollment_id,
    verification_code,
    signature_hash,
    student_full_name_snapshot,
    student_document_snapshot,
    course_code_snapshot,
    course_title_snapshot,
    final_grade_snapshot,
    attendance_pct_snapshot
  ) VALUES (
    v_enr.student_id,
    v_enr.course_id,
    p_enrollment_id,
    v_code,
    v_hash,
    v_enr.student_name,
    v_enr.student_doc,
    v_enr.course_code,
    v_enr.course_title,
    v_enr.final_grade,
    v_enr.attendance_pct
  )
  RETURNING id INTO v_cert_id;

  RETURN jsonb_build_object(
    'certificate_id', v_cert_id,
    'verification_code', v_code,
    'signature_hash', v_hash
  );
END;
$$;
