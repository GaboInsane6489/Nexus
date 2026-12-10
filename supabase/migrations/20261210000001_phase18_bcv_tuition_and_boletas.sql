-- =============================================================================
-- NEXUS PLATFORM — FASE 18: TAQUILLA BCV, MENSUALIDADES ESCOLARES Y SOLVENCIA
-- Gobernado por: nexus-supabase-dba, nexus-deductive-verification
-- Optimizado con: InitPlan (SELECT auth.uid()), Índices FK/Cubrientes/Parciales y RPCs Seguras
-- =============================================================================

-- =============================================================================
-- 1. TABLA: public.bcv_exchange_rates (Histórico Diario de Tasa Oficial BCV)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.bcv_exchange_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rate_date date UNIQUE NOT NULL DEFAULT CURRENT_DATE,
  usd_to_bs numeric(12,4) NOT NULL CHECK (usd_to_bs > 0),
  source text NOT NULL DEFAULT 'BCV Oficial',
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_bcv_exchange_rates_updated_at ON public.bcv_exchange_rates;
CREATE TRIGGER trg_bcv_exchange_rates_updated_at
  BEFORE UPDATE ON public.bcv_exchange_rates
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.bcv_exchange_rates) THEN
    INSERT INTO public.bcv_exchange_rates (rate_date, usd_to_bs, source)
    VALUES (CURRENT_DATE, 58.5000, 'BCV Referencia Inicial')
    ON CONFLICT (rate_date) DO NOTHING;
  END IF;
END $$;

-- =============================================================================
-- 2. TABLA: public.tuition_invoices (Recibos de Inscripción y Mensualidades)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.tuition_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text UNIQUE NOT NULL,
  academic_term_id uuid NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
  section_id uuid REFERENCES public.sections(id) ON DELETE SET NULL,
  student_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  guardian_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  concept text NOT NULL CHECK (
    concept IN ('inscripcion', 'mensualidad', 'seguro_escolar', 'papeleria', 'constancia')
  ),
  billing_month text NOT NULL,
  amount_usd numeric(10,2) NOT NULL CHECK (amount_usd >= 0),
  bcv_rate_applied numeric(12,4),
  amount_bs numeric(14,2),
  due_date date NOT NULL,
  payment_method public.payment_method,
  payment_reference text,
  receipt_file_url text,
  status public.order_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  paid_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_tuition_invoices_updated_at ON public.tuition_invoices;
CREATE TRIGGER trg_tuition_invoices_updated_at
  BEFORE UPDATE ON public.tuition_invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- =============================================================================
-- 3. ÍNDICES DE FKs, CUBRIENTES Y PARCIALES (FASE 18)
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_bcv_exchange_rates_date_desc
  ON public.bcv_exchange_rates (rate_date DESC)
  INCLUDE (usd_to_bs, source);

CREATE INDEX IF NOT EXISTS idx_bcv_exchange_rates_recorded_by
  ON public.bcv_exchange_rates (recorded_by)
  WHERE recorded_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tuition_invoices_student
  ON public.tuition_invoices (student_id, due_date DESC)
  INCLUDE (invoice_number, concept, billing_month, amount_usd, amount_bs, status);

CREATE INDEX IF NOT EXISTS idx_tuition_invoices_guardian
  ON public.tuition_invoices (guardian_id, due_date DESC)
  WHERE guardian_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tuition_invoices_treasury_queue
  ON public.tuition_invoices (status, due_date ASC)
  INCLUDE (
    invoice_number,
    student_id,
    guardian_id,
    concept,
    billing_month,
    amount_usd,
    bcv_rate_applied,
    amount_bs,
    payment_method,
    payment_reference
  )
  WHERE status IN ('pending', 'under_review');

CREATE INDEX IF NOT EXISTS idx_tuition_invoices_academic_term
  ON public.tuition_invoices (academic_term_id);

CREATE INDEX IF NOT EXISTS idx_tuition_invoices_section
  ON public.tuition_invoices (section_id)
  WHERE section_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tuition_invoices_reviewed_by
  ON public.tuition_invoices (reviewed_by)
  WHERE reviewed_by IS NOT NULL;

-- =============================================================================
-- 4. SEGURIDAD ROW LEVEL SECURITY (INITPLAN + INTEGRIDAD FINANCIERA)
-- =============================================================================

ALTER TABLE public.bcv_exchange_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tuition_invoices ENABLE ROW LEVEL SECURITY;

-- 4.1 Políticas para public.bcv_exchange_rates
DROP POLICY IF EXISTS "bcv_exchange_rates_select_authenticated" ON public.bcv_exchange_rates;
CREATE POLICY "bcv_exchange_rates_select_authenticated"
  ON public.bcv_exchange_rates FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS "bcv_exchange_rates_insert_staff" ON public.bcv_exchange_rates;
CREATE POLICY "bcv_exchange_rates_insert_staff"
  ON public.bcv_exchange_rates FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "bcv_exchange_rates_update_staff" ON public.bcv_exchange_rates;
CREATE POLICY "bcv_exchange_rates_update_staff"
  ON public.bcv_exchange_rates FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin_or_coordinator()))
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "bcv_exchange_rates_delete_admin" ON public.bcv_exchange_rates;
CREATE POLICY "bcv_exchange_rates_delete_admin"
  ON public.bcv_exchange_rates FOR DELETE TO authenticated
  USING ((SELECT public.is_super_admin()));

-- 4.2 Políticas para public.tuition_invoices
DROP POLICY IF EXISTS "tuition_invoices_select_authenticated" ON public.tuition_invoices;
CREATE POLICY "tuition_invoices_select_authenticated"
  ON public.tuition_invoices FOR SELECT TO authenticated
  USING (
    student_id = (SELECT auth.uid())
    OR guardian_id = (SELECT auth.uid())
    OR (SELECT public.is_student_guardian(student_id))
    OR (SELECT public.is_admin_or_coordinator())
  );

DROP POLICY IF EXISTS "tuition_invoices_insert_staff" ON public.tuition_invoices;
CREATE POLICY "tuition_invoices_insert_staff"
  ON public.tuition_invoices FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "tuition_invoices_update_staff" ON public.tuition_invoices;
CREATE POLICY "tuition_invoices_update_staff"
  ON public.tuition_invoices FOR UPDATE TO authenticated
  USING ((SELECT public.is_admin_or_coordinator()))
  WITH CHECK ((SELECT public.is_admin_or_coordinator()));

DROP POLICY IF EXISTS "tuition_invoices_delete_admin" ON public.tuition_invoices;
CREATE POLICY "tuition_invoices_delete_admin"
  ON public.tuition_invoices FOR DELETE TO authenticated
  USING ((SELECT public.is_super_admin()));

-- =============================================================================
-- 5. RPCS TRANSACCIONALES DE TAQUILLA BCV Y APROBACIÓN DE MENSUALIDADES
-- =============================================================================

CREATE OR REPLACE FUNCTION public.rpc_report_tuition_payment(
  p_invoice_id uuid,
  p_payment_method text,
  p_reference text,
  p_receipt_url text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_invoice public.tuition_invoices%ROWTYPE;
  v_method public.payment_method;
  v_rate numeric(12,4);
  v_amount_bs numeric(14,2);
  v_clean_ref text;
  v_clean_receipt text;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión para reportar un pago de mensualidad.';
  END IF;

  IF p_payment_method IS NULL OR btrim(p_payment_method) = '' THEN
    RAISE EXCEPTION 'Debes seleccionar un método de pago válido.';
  END IF;

  v_clean_ref := btrim(COALESCE(p_reference, ''));
  IF v_clean_ref = '' THEN
    RAISE EXCEPTION 'Debes indicar el número de referencia o comprobante del pago.';
  END IF;

  v_clean_receipt := NULLIF(btrim(COALESCE(p_receipt_url, '')), '');

  BEGIN
    v_method := btrim(p_payment_method)::public.payment_method;
  EXCEPTION
    WHEN invalid_text_representation THEN
      RAISE EXCEPTION 'Método de pago no soportado: %', p_payment_method;
  END;

  SELECT *
  INTO v_invoice
  FROM public.tuition_invoices
  WHERE id = p_invoice_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Recibo de mensualidad no encontrado.';
  END IF;

  IF NOT (
    v_actor_id = v_invoice.student_id
    OR v_actor_id = v_invoice.guardian_id
    OR public.is_student_guardian(v_invoice.student_id)
    OR public.is_admin_or_coordinator()
  ) THEN
    RAISE EXCEPTION 'No tienes autorización para reportar el pago de este recibo.';
  END IF;

  IF v_invoice.status NOT IN ('pending'::public.order_status, 'failed'::public.order_status) THEN
    RAISE EXCEPTION 'Solo se pueden reportar pagos para recibos en estado pendiente o rechazado (estado actual: %).', v_invoice.status;
  END IF;

  SELECT usd_to_bs
  INTO v_rate
  FROM public.bcv_exchange_rates
  ORDER BY rate_date DESC
  LIMIT 1;

  IF v_rate IS NULL OR v_rate <= 0 THEN
    RAISE EXCEPTION 'No existe una tasa BCV oficial vigente para calcular el monto en bolívares.';
  END IF;

  v_amount_bs := round(v_invoice.amount_usd * v_rate, 2);

  UPDATE public.tuition_invoices
  SET
    payment_method = v_method,
    payment_reference = v_clean_ref,
    receipt_file_url = v_clean_receipt,
    bcv_rate_applied = v_rate,
    amount_bs = v_amount_bs,
    status = 'under_review'::public.order_status,
    guardian_id = COALESCE(guardian_id, v_actor_id)
  WHERE id = p_invoice_id;

  INSERT INTO public.audit_logs (
    actor_id,
    action_code,
    entity_table,
    entity_id,
    previous_data,
    new_data
  ) VALUES (
    v_actor_id,
    'TUITION_PAYMENT_REPORTED',
    'tuition_invoices',
    p_invoice_id,
    jsonb_build_object('status', v_invoice.status),
    jsonb_build_object(
      'status', 'under_review',
      'payment_method', v_method,
      'payment_reference', v_clean_ref,
      'bcv_rate_applied', v_rate,
      'amount_bs', v_amount_bs
    )
  );

  RETURN jsonb_build_object(
    'invoice_id', p_invoice_id,
    'invoice_number', v_invoice.invoice_number,
    'status', 'under_review',
    'payment_method', v_method,
    'payment_reference', v_clean_ref,
    'bcv_rate_applied', v_rate,
    'amount_usd', v_invoice.amount_usd,
    'amount_bs', v_amount_bs
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rpc_approve_tuition_invoice(
  p_invoice_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_invoice public.tuition_invoices%ROWTYPE;
  v_latest_rate numeric(12,4);
  v_final_rate numeric(12,4);
  v_final_amount_bs numeric(14,2);
  v_paid_at timestamptz := now();
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin_or_coordinator() THEN
    RAISE EXCEPTION 'Se requiere rol coordinator o super_admin para aprobar pagos de mensualidades.';
  END IF;

  SELECT *
  INTO v_invoice
  FROM public.tuition_invoices
  WHERE id = p_invoice_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Recibo de mensualidad no encontrado.';
  END IF;

  IF v_invoice.status = 'paid'::public.order_status THEN
    RETURN jsonb_build_object(
      'invoice_id', p_invoice_id,
      'invoice_number', v_invoice.invoice_number,
      'status', 'paid',
      'paid_at', v_invoice.paid_at,
      'amount_usd', v_invoice.amount_usd,
      'amount_bs', v_invoice.amount_bs,
      'already_paid', true
    );
  END IF;

  IF v_invoice.status = 'refunded'::public.order_status THEN
    RAISE EXCEPTION 'No se puede aprobar un recibo que ya fue reembolsado.';
  END IF;

  SELECT usd_to_bs
  INTO v_latest_rate
  FROM public.bcv_exchange_rates
  ORDER BY rate_date DESC
  LIMIT 1;

  v_final_rate := COALESCE(v_invoice.bcv_rate_applied, v_latest_rate);
  v_final_amount_bs := COALESCE(
    v_invoice.amount_bs,
    CASE
      WHEN v_final_rate IS NOT NULL THEN round(v_invoice.amount_usd * v_final_rate, 2)
      ELSE NULL
    END
  );

  UPDATE public.tuition_invoices
  SET
    status = 'paid'::public.order_status,
    paid_at = v_paid_at,
    reviewed_by = v_actor_id,
    bcv_rate_applied = v_final_rate,
    amount_bs = v_final_amount_bs
  WHERE id = p_invoice_id;

  INSERT INTO public.audit_logs (
    actor_id,
    action_code,
    entity_table,
    entity_id,
    previous_data,
    new_data
  ) VALUES (
    v_actor_id,
    'TUITION_INVOICE_APPROVED',
    'tuition_invoices',
    p_invoice_id,
    jsonb_build_object('status', v_invoice.status),
    jsonb_build_object(
      'status', 'paid',
      'paid_at', v_paid_at,
      'student_id', v_invoice.student_id,
      'guardian_id', v_invoice.guardian_id,
      'amount_usd', v_invoice.amount_usd,
      'amount_bs', v_final_amount_bs
    )
  );

  INSERT INTO public.notifications (
    user_id,
    category,
    tag,
    title,
    body,
    action_url
  ) VALUES (
    v_invoice.student_id,
    'system',
    'SOLVENCIA',
    'Solvencia aprobada: ' || v_invoice.invoice_number,
    'Tu recibo de ' || v_invoice.concept || ' (' || v_invoice.billing_month || ') por $' || to_char(v_invoice.amount_usd, 'FM999999990.00') || ' USD fue verificado y aprobado.',
    '/finances'
  );

  IF v_invoice.guardian_id IS NOT NULL AND v_invoice.guardian_id <> v_invoice.student_id THEN
    INSERT INTO public.notifications (
      user_id,
      category,
      tag,
      title,
      body,
      action_url
    ) VALUES (
      v_invoice.guardian_id,
      'system',
      'SOLVENCIA',
      'Solvencia aprobada: ' || v_invoice.invoice_number,
      'El pago de ' || v_invoice.concept || ' (' || v_invoice.billing_month || ') por $' || to_char(v_invoice.amount_usd, 'FM999999990.00') || ' USD fue aprobado por Tesorería.',
      '/finances'
    );
  END IF;

  RETURN jsonb_build_object(
    'invoice_id', p_invoice_id,
    'invoice_number', v_invoice.invoice_number,
    'status', 'paid',
    'paid_at', v_paid_at,
    'bcv_rate_applied', v_final_rate,
    'amount_usd', v_invoice.amount_usd,
    'amount_bs', v_final_amount_bs
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_report_tuition_payment(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_approve_tuition_invoice(uuid) TO authenticated;
