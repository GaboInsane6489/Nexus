# 08. Análisis Empírico de Base de Datos y Plan Maestro — Pivote Liceo Venezolano & Planillas Tipo Excel

> **Fecha de análisis empírico**: 2026-12-08  
> **Política**: Verificación deductiva sobre PostgreSQL 17 real (`npm run db:verify`) y código fuente en `supabase/migrations/`. Cero emojis.

---

## 1. Diagnóstico Actual de la Base de Datos (Hechos Verificados)

La auditoría directa sobre las migraciones SQL y el entorno vivo en Supabase confirma:
- **Tablas activas en `public` con RLS habilitado**: **30 tablas** (`scripts/verify-supabase.mjs` verifica 29 omitiendo `institution_settings`, y `src/shared/types/database.types.ts` refleja 28 omitiendo `notifications` y `institution_settings`).
- **Tipos `ENUM` activos**: **12 ENUMs** (`app_role`, `term_status`, `lesson_content_type`, `cohort_status`, `order_status`, `payment_method`, `order_item_type`, `enrollment_status`, `risk_level`, `attendance_status`, `evaluation_type`, `rectification_status`).
- **Triggers e Indexación**: Triggers de `updated_at`, sincronización de rol hacia `auth.users`, prevención recursiva de ciclos DAG (`WITH RECURSIVE`), inmutabilidad de actas al cerrar cohorte, y amplia cobertura de índices GIN Trigram (`pg_trgm`), `INCLUDE` covering y parciales (`WHERE payment_status = 'under_review'`).

### 1.1 Incidencias SQL Activas Detectadas en Auditoría
1. **`INC-012` (`rpc_approve_grade_rectification`)**: La función RPC de Fase 13 inserta en `grade_rectifications` con nombres de columna erróneos (`requested_by`, `approved_by`, `reason` en lugar de `requested_by_instructor_id`, `approved_by_coordinator_id`, `justification_reason`) y asigna `nexus.allow_rectification = 'true'`, parámetro que el trigger `enforce_closed_cohort_immutability()` no evalúa actualmente.
2. **`INC-013` (`rpc_confirm_order_and_enroll` y sobrecarga XP)**: La RPC de Fase 12 intenta castear `'free'` al ENUM `payment_method` (donde no existe `'free'`), y coexiste una sobrecarga huérfana de 4 argumentos de `rpc_award_xp_idempotent` junto a la versión de 5 argumentos.

### 1.2 Brechas Estructurales frente al Modelo de Liceo Venezolano y Planillas Excel
1. **Grados, Secciones y Materias Simultáneas**: El modelo actual ata cada inscripción (`enrollments`) a una cohorte de 1 sola materia (`cohorts.course_id`). Un liceo requiere `grade_levels` (1° a 5° Año), `sections` (`1er Año A`, `3er Año B` con docente guía) y `section_subjects` para inscribir al alumno en su sección y evaluar 9–12 asignaturas paralelas.
2. **Año Escolar, 3 Lapsos (Momentos Pedagógicos) y Escala 01–20**: Aunque `institution_settings` define `grading_scale = 20`, las columnas y RPCs (`courses.min_passing_grade`, `submissions.score`, `enrollments.final_grade`, `rpc_close_cohort_gradebook`) aún promedian y validan sobre `0..100`. Faltan `academic_lapsos` (`Lapso 1`, `Lapso 2`, `Lapso 3`, `Revisión`) y promedios definitivos anuales con aproximación oficial (`>= 0.5`).
3. **Rol Representante (`guardian`) y Núcleo Familiar**: `app_role` solo tiene 4 roles (`super_admin`, `coordinator`, `instructor`, `student`) y `profiles.id` exige cuenta en `auth.users`. Falta el rol `'guardian'`, la tabla `student_guardians` (un padre con 1 o varios representados) y políticas RLS familiares.
4. **Cobranza BCV y Mensualidades**: `orders` modela pago único por curso/ruta en `USD` con `stripe`/`mercadopago`. Faltan `bcv_exchange_rates` (tasa oficial diaria), `tuition_plans` / `monthly_invoices` (inscripción + mensualidades en USD y Bs.) y alineación de `payment_method` con pagos venezolanos (`pago_movil`, `transferencia_bs`, `zelle`, `binance`, `efectivo`).
5. **Planillas Tipo Excel Editables con Feedback**: Faltan `data_grids` (esquema de planilla, estado `draft | published | locked`, `version`), carga rápida en lote y `grid_cell_feedback` (comentarios con visibilidad `internal | family` por celda o fila).
6. **Enlaces Compartidos (`shared_links`)**: Actualmente solo existe verificación pública por código de certificado (`/verify/[code]`). Falta una tabla genérica `shared_links` (`token_hash`, `resource_type`, `resource_id`, `scope: 'read' | 'feedback'`, `expires_at`, `max_views`, `is_revoked`) para compartir planillas, boletas y estados de solvencia.

---

## 2. Plan Detallado por Bloques de Ejecución

### Bloque A — Saneamiento SQL + Base de Datos Liceo Venezolano (`Semana 2 / Fase 15`)
- **Objetivo**: Corregir `INC-012` e `INC-013`, sincronizar `database.types.ts` y `verify-supabase.mjs` con las 30+ tablas reales y desplegar la migración estructural del Liceo Venezolano.
- **Entregables**:
  - Reparación atómica de `rpc_approve_grade_rectification`, `enforce_closed_cohort_immutability`, `rpc_confirm_order_and_enroll` y limpieza de sobrecarga en `rpc_award_xp_idempotent`.
  - Extensión de `app_role` con `'guardian'` (`Representante`) y `payment_method` con métodos VE reales.
  - Creación de `grade_levels`, `sections`, `section_subjects`, `academic_lapsos`, `student_guardians` y ajuste consistente de escala `0–20` (`10.00` aprobatoria).

### Bloque B — Planillas Inteligentes Tipo Excel (`NexusDataGrid`) (`Semanas 3–4 / Fases 16–17`)
- **Objetivo**: Sustituir el Excel manual del liceo por tablas interactivas modernas dentro de Nexus.
- **Especificación UX y Técnica**:
  - **Tipografía compacta y responsive**: Celdas de `11px–12px` (`tabular-nums`), filas densas (`32px`), cabecera y primera columna fijadas (`sticky top-0` / `sticky left-0`), y adaptación fluida con Container Queries (`@container`) para pantallas pequeñas sin romper el layout.
  - **Edición directa**: Navegación por teclado (`Tab`, `Enter`, flechas), validación inmediata en escala `01–20` o códigos de asistencia (`P/T/A/J`), cálculo en vivo de acumulados y guardado optimista en lote (`useOptimistic`).
  - **Feedback por celda o fila (`grid_cell_feedback`)**: Indicador visual discreto en celdas comentadas + panel lateral para retroalimentación docente ↔ coordinación ↔ representante/estudiante.
  - **Descarga y Compartir**: Exportación directa a **`.xlsx` real**, **`.csv` (UTF-8 BOM para Excel en español)** y **PDF institucional**, además de generación de **enlaces compartidos (`/s/[token]`)** con expiración, lectura o feedback controlado.

### Bloque C — Rediseño Directo del Sidebar y Navegación (`Semana 4 / Fase 17`)
- **Objetivo**: Eliminar redundancias de `NexusAppShell.tsx` y alinear rutas/copys al día a día escolar.
- **Cambios estructurales**:
  - Reducir el sidebar de 11+ enlaces repetidos a **4–6 enlaces directos y específicos por rol**:
    - **Director / Coordinación**: `Inicio`, `Planillas`, `Secciones y Lapsos`, `Caja BCV`, `Sede y Equipo`.
    - **Docente**: `Inicio`, `Mis Planillas`, `Observaciones`.
    - **Representante / Estudiante**: `Resumen`, `Notas y Asistencia`, `Pagos BCV` *(solo Representante)*, `Constancias QR`.
  - Mover Perfil, Ayuda e Identidad exclusivamente al menú de cuenta superior para evitar duplicación en barra lateral; unificar `Usuarios y roles` + `Identidad y tema` bajo `/admin`; ocultar racha/XP en personal docente/administrativo; y adaptar el dock móvil según el rol.
  - Limpiar prefijos sin páginas (`/coordinator`, `/instructor`) en `src/shared/lib/supabase/middleware.ts` y blindar en Edge todas las rutas sensibles (`/analytics`, `/settings`, `/planillas`).

### Bloque D — Taquilla BCV, Mensualidades y Boletas/Constancias QR (`Semanas 5–6 / Fases 18–19`)
- **Objetivo**: Digitalizar cobranza en divisas/bolívares y entrega automática de documentos escolares.
- **Entregables**:
  - Tabla `bcv_exchange_rates` y módulo de mensualidades por núcleo familiar (`USD` + `Bs.` del día, reporte de Pago Móvil/Zelle sin WhatsApp y aprobación 1 clic en Tesorería).
  - Emisión y verificación pública en `/verify/[code]` de **Boletas Consolidadas de Lapso**, **Constancias de Estudio** y **Constancias de Conducta** con `CertificateQrSvg` y hash SHA-256.

### Bloque E — Pruebas Multi-Rol (5 Roles), Escalabilidad y Blindaje CI/CD (`Semanas 7–10 / Fases 20–23`)
- **Objetivo**: Validar E2E con cuentas reales (`super_admin`, `coordinator`, `instructor`, `guardian`, `student`), virtualizar grillas de 600+ estudiantes, aplicar rate limiting en API y automatizar pruebas Vitest + Playwright.
