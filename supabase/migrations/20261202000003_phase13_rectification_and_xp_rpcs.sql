-- ============================================================================
-- Fase 13: Stored Procedures de Rectificación Segura y XP Idempotente Alineado
-- ============================================================================

CREATE OR REPLACE FUNCTION public.rpc_award_xp_idempotent(
  p_user_id uuid,
  p_event_type text,
  p_reference_id uuid,
  p_base_xp integer,
  p_multiplier numeric DEFAULT 1.00
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inserted_id uuid;
  v_final_xp integer;
  v_new_xp integer;
  v_new_level integer;
BEGIN
  IF p_base_xp <= 0 THEN
    RETURN jsonb_build_object('awarded', false, 'reason', 'INVALID_XP');
  END IF;

  v_final_xp := GREATEST(1, round(p_base_xp * COALESCE(p_multiplier, 1.00))::integer);

  INSERT INTO public.xp_ledger (
    user_id,
    event_type,
    reference_id,
    base_xp,
    multiplier,
    final_xp_awarded
  )
  VALUES (
    p_user_id,
    p_event_type,
    p_reference_id,
    p_base_xp,
    COALESCE(p_multiplier, 1.00),
    v_final_xp
  )
  ON CONFLICT (user_id, event_type, reference_id) DO NOTHING
  RETURNING id INTO v_inserted_id;

  IF v_inserted_id IS NULL THEN
    RETURN jsonb_build_object('awarded', false, 'reason', 'ALREADY_AWARDED');
  END IF;

  INSERT INTO public.user_gamification (
    user_id, total_xp, current_level, current_streak_days, longest_streak_days, last_activity_date
  )
  VALUES (
    p_user_id,
    v_final_xp,
    public.fn_calculate_level_from_xp(v_final_xp),
    1,
    1,
    CURRENT_DATE
  )
  ON CONFLICT (user_id) DO UPDATE
    SET total_xp = public.user_gamification.total_xp + v_final_xp,
        current_level = public.fn_calculate_level_from_xp(public.user_gamification.total_xp + v_final_xp),
        current_streak_days = CASE
          WHEN public.user_gamification.last_activity_date = CURRENT_DATE THEN public.user_gamification.current_streak_days
          WHEN public.user_gamification.last_activity_date = CURRENT_DATE - 1 THEN public.user_gamification.current_streak_days + 1
          ELSE 1
        END,
        longest_streak_days = GREATEST(
          public.user_gamification.longest_streak_days,
          CASE
            WHEN public.user_gamification.last_activity_date = CURRENT_DATE THEN public.user_gamification.current_streak_days
            WHEN public.user_gamification.last_activity_date = CURRENT_DATE - 1 THEN public.user_gamification.current_streak_days + 1
            ELSE 1
          END
        ),
        last_activity_date = CURRENT_DATE
  RETURNING total_xp, current_level INTO v_new_xp, v_new_level;

  RETURN jsonb_build_object(
    'awarded', true,
    'final_xp_awarded', v_final_xp,
    'total_xp', v_new_xp,
    'current_level', v_new_level
  );
END;
$$;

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
  v_sub record;
  v_enr record;
  v_course record;
  v_final_grade numeric(5,2);
  v_rect_id uuid;
BEGIN
  IF NOT public.is_admin_or_coordinator() THEN
    RAISE EXCEPTION 'Se requiere rol coordinator o super_admin para rectificar actas cerradas.';
  END IF;

  IF p_new_score < 0 OR p_new_score > 100 THEN
    RAISE EXCEPTION 'La calificación debe estar entre 0 y 100.';
  END IF;

  SELECT s.id, s.enrollment_id, s.evaluation_id, s.score
  INTO v_sub
  FROM public.submissions s
  WHERE s.id = p_submission_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Entrega no encontrada.';
  END IF;

  SELECT e.id, e.cohort_id, e.attendance_pct
  INTO v_enr
  FROM public.enrollments e
  WHERE e.id = v_sub.enrollment_id
  FOR UPDATE;

  INSERT INTO public.grade_rectifications (
    submission_id,
    requested_by,
    approved_by,
    previous_score,
    new_score,
    reason,
    status
  ) VALUES (
    p_submission_id,
    auth.uid(),
    auth.uid(),
    v_sub.score,
    p_new_score,
    p_reason,
    'approved'
  )
  RETURNING id INTO v_rect_id;

  -- Deshabilitar temporalmente solo el trigger de inmutabilidad en la sesión actual si existe
  PERFORM set_config('nexus.allow_rectification', 'true', true);

  UPDATE public.submissions
  SET score = p_new_score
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
    auth.uid(),
    'GRADE_RECTIFICATION_APPROVED',
    'submissions',
    p_submission_id,
    jsonb_build_object('score', v_sub.score),
    jsonb_build_object('score', p_new_score, 'rectification_id', v_rect_id, 'reason', p_reason)
  );

  RETURN jsonb_build_object(
    'rectification_id', v_rect_id,
    'submission_id', p_submission_id,
    'new_score', p_new_score,
    'final_grade', round(v_final_grade, 2)
  );
END;
$$;
