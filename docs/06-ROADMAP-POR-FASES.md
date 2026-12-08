# 06 — Roadmap de Ingeniería por Fases (Plan de Ejecución Multi-Mes)

> **Propósito de este documento**: Estructurar la evolución completa de **Nexus** desde sus **7 Fases Fundacionales** (Niveles 0 $\to$ 4), pasando por su **Endurecimiento Productivo (Fases 8–14)**, hasta el **Roadmap de Pivote a Liceo Venezolano y Planillas Inteligentes (Fases 15–23 / Bloques A–E)**. Cada bloque entrega valor funcional verificado empíricamente contra PostgreSQL 17 real sin romper las capas previas.

---

## 1. Mapa Visual de Fases del Proyecto

```mermaid
flowchart TD
    P1["FASE 1: Documentación, Arquitectura, Esquemas y Agent Skills<br/>(Base Conceptual y Reglas del Proyecto)"]
    P2["FASE 2: Fundación Técnica, IAM Multi-Rol y Design System Tailwind v4<br/>(Módulos Nivel 0: shared + iam)"]
    P3["FASE 3: Dominio Curricular y Motor de Rutas de Aprendizaje (DAG)<br/>(Módulo Nivel 1: catalog)"]
    P4["FASE 4: Motor Comercial (Checkout Pago Único, Tesorería y Matrículas)<br/>(Módulo Nivel 2: commerce)"]
    P5["FASE 5: Motor ERP Académico (Cohortes, Asistencia, Evaluaciones y Gradebook)<br/>(Módulo Nivel 3: academic-erp)"]
    P6["FASE 6: Motor de Gamificación (XP, Rachas, Insignias) y Certificados Verificables<br/>(Módulos Nivel 4: gamification + certificates)"]
    P7["FASE 7: Analítica Ejecutiva, Auditoría, QA Integral y Producción<br/>(Módulo Nivel 4: analytics + Hardening)"]
    P8_14["FASES 8–14: Endurecimiento Productivo, 30 Tablas RLS, White-Label VE,<br/>Resiliencia App Router, Biblioteca SVG, QR Real y Favicon"]
    BA["BLOQUE A (Fase 15): Saneamiento SQL (INC-012/013) + Esquema Liceo VE y Rol guardian"]
    BB["BLOQUE B (Fases 16–17): Planillas Inteligentes Tipo Excel (NexusDataGrid)"]
    BC["BLOQUE C (Fase 17): Sidebar Directo sin Redundancias y Blindaje Edge"]
    BD["BLOQUE D (Fases 18–19): Caja BCV, Mensualidades y Boletas/Constancias QR"]
    BE["BLOQUE E (Fases 20–23): QA 5 Roles, Virtualización 600+ Filas y CI/CD"]

    P1 --> P2 --> P3 --> P4 --> P5 --> P6 --> P7 --> P8_14
    P8_14 --> BA --> BB --> BC --> BD --> BE
```

---

## 2. Desglose Detallado de Cada Fase y Criterios de Aceptación (*Definition of Done*)

### [Completado] FASE 1: Arquitectura, Modelo de Negocio, Esquemas, Diagramas y Skills
- **Objetivo**: Dejar completamente documentada la arquitectura, el modelo de negocio, el esquema de 24 tablas, los diagramas de secuencia/estado/funcionalidad, el sistema de diseño y las Skills de IA en el repositorio antes de escribir una sola línea de código de aplicación.
- **Entregables**:
  - [`README.md`](../README.md) y [`AGENTS.md`](../AGENTS.md) en la raíz del proyecto.
  - 6 Skills especializadas en [`.agents/skills/`](../.agents/skills/).
  - Documentos `00` al `07` en [`/docs`](./).

---

### [Completado y Verificado en Supabase] FASE 2: Fundación Técnica, Autenticación Multi-Rol (IAM) y Design System (Nivel 0)
- **Objetivo**: Inicializar el repositorio con **Next.js (App Router) + React + TypeScript + Tailwind CSS v4 + Supabase**, configurar el sistema de diseño base y dejar funcionando la autenticación y autorización real en Supabase para los 4 roles (`super_admin`, `coordinator`, `instructor`, `student`).
- **Módulos involucrados**: `src/shared/`, `src/modules/iam/`.
- **Tablas SQL migradas en `ttywzvvemkydfuflsoxy`**: `profiles`, `user_roles`, `audit_logs` + funciones helper RLS (`current_user_role()`, `is_admin_or_coordinator()`, `is_super_admin()`, `rpc_assign_user_role()`).
- **Estado Real Verificado (Deducción desde Hechos)**:
  - [x] Código base Next.js + TypeScript estricto + Tailwind CSS v4 (`@theme` Luminous Alabaster, Liquid Platinum & Obsidian Ink) inicializado y compilando.
  - [x] Proyecto real **`Nexus` (`id: ttywzvvemkydfuflsoxy`)** creado y activo (`ACTIVE_HEALTHY`) en `us-east-1`.
  - [x] Archivo `.env.local` configurado con la URL y llaves reales del proyecto.
  - [x] Migraciones `20261117030304_phase2_iam_and_core` y `20261117030424_phase2_security_and_rls_hardening` aplicadas en PostgreSQL 17.
  - [x] Auditoría de `get_advisors` ejecutada (`pg_trgm` movido al esquema `extensions`, permisos `EXECUTE` revocados para `anon` y funciones trigger internas blindadas).
  - [x] Tipos TypeScript reales generados desde Supabase en `src/shared/types/database.types.ts` y conexión empírica verificada con `npm run db:verify`.

---

### [Completado y Verificado en Supabase] FASE 3: Dominio Curricular — Catálogo de Cursos y Motor de Rutas DAG (Nivel 1)
- **Objetivo**: Construir toda la gestión académica de cursos, módulos, lecciones, períodos académicos y el constructor visual de **Rutas de Aprendizaje con Prerrequisitos (DAG)**.
- **Módulos involucrados**: `src/modules/catalog/`.
- **Tablas SQL migradas en `ttywzvvemkydfuflsoxy`**: `academic_terms`, `learning_paths`, `courses`, `learning_path_items`, `course_prerequisites`, `course_modules`, `lessons`.
- **Estado Real Verificado (Deducción desde Hechos)**:
  - [x] Las 7 tablas de Nivel 1 existen en PostgreSQL 17 con `rls_enabled: true`, índices cubrientes (`INCLUDE`), parciales (`WHERE is_published = true`) y GIN Trigram (`extensions.gin_trgm_ops`).
  - [x] Función recursiva CTE `public.enforce_dag_no_cycles()` y trigger `trg_enforce_dag_no_cycles` creados y probados en vivo (rechaza cualquier intento de dependencia circular con `DAG_CYCLE_DETECTED`).
  - [x] Datos reales sembrados en PostgreSQL (`3` períodos académicos, `6` rutas/facultades, `5` cursos troncales `CS-101` a `ERP-401`, `6` aristas de prerrequisitos DAG, módulos y lecciones).
  - [x] Módulo `src/modules/catalog/` implementado bajo arquitectura limpia y conectado en vivo a `/` y `/paths`.

---

### [Completado y Verificado en Supabase] FASE 4: Motor Comercial — Checkout de Pago Único, Tesorería y Matrículas (Nivel 2)
- **Objetivo**: Permitir que los estudiantes compren cursos individuales o rutas completas (pago en línea o transferencia bancaria verificada) y queden matriculados en una cohorte con control de cupos.
- **Módulos involucrados**: `src/modules/commerce/`.
- **Tablas SQL migradas en `ttywzvvemkydfuflsoxy`**: `cohorts`, `coupons`, `orders`, `order_items`, `path_entitlements`, `enrollments`.
- **Estado Real Verificado (Deducción desde Hechos)**:
  - [x] Las 6 tablas de Nivel 2 existen en PostgreSQL 17 (`ttywzvvemkydfuflsoxy`) con `rls_enabled: true`, índices cubrientes (`INCLUDE`), parciales y restricciones de integridad financiera y de cupos (`chk_cohorts_capacity`).
  - [x] Función RPC en PostgreSQL `public.fn_check_cohort_enrollment_eligibility(p_student_id, p_cohort_id)` creada y probada en vivo: autoriza ingreso directo en cursos raíz (`CS101-2027I-A`) y bloquea con `PREREQUISITES_MISSING` en cursos cuyos prerrequisitos DAG aún no han sido aprobados (`DB102-2027I-A`).
  - [x] Sembradas `6` cohortes reales en el período `2027-I` y `3` cupones/becas (`NEXUS20`, `EARLY2027`, `BECA100`).
  - [x] Módulo `src/modules/commerce/` implementado bajo arquitectura limpia y conectado en vivo a `/commerce`.

---

### [Completado y Verificado en Supabase] FASE 5: Motor ERP Académico — Asistencia, Evaluaciones, Gradebook y Actas (Nivel 3)
- **Objetivo**: Construir el corazón operativo universitario/escolar para profesores, coordinadores y estudiantes: aula virtual, sesiones de clase, asistencia con alerta temprana, entregas, libro de calificaciones ponderado y cierre/rectificación de actas.
- **Módulos involucrados**: `src/modules/academic-erp/`.
- **Tablas SQL migradas en `ttywzvvemkydfuflsoxy`**: `class_sessions`, `attendance_records`, `attendance_justifications`, `evaluation_items`, `submissions`, `grade_rectifications`, `lesson_progress`.
- **Estado Real Verificado (Deducción desde Hechos)**:
  - [x] Las 7 tablas de Nivel 3 existen en PostgreSQL 17 (`ttywzvvemkydfuflsoxy`) con `rls_enabled: true`, todas las claves foráneas indexadas e índices cubrientes (`INCLUDE`).
  - [x] Triggers de inmutabilidad en actas cerradas (`trg_immutable_evaluation_items_on_closed`, `trg_immutable_submissions_on_closed`, `trg_immutable_attendance_on_closed`) y función RPC `public.fn_get_cohort_erp_audit(p_cohort_id)` creados y probados en vivo: valida $\sum w_i = 100.00\%$ en `CS101-2027I-A` y `DB102-2027I-A`, y bloquea el cierre de acta en `SEC201-2027I-A` ($\sum w_i = 70.00\%$).
  - [x] Sembradas `9` sesiones de clase sincrónicas y `9` rubros evaluativos ponderados reales en PostgreSQL.
  - [x] Módulo `src/modules/academic-erp/` implementado bajo arquitectura limpia y conectado en vivo a `/erp`.

---

### [Completado y Verificado en Supabase] FASE 6: Motor de Gamificación y Certificados Verificables (Nivel 4)
- **Objetivo**: Elevar la retención estudiantil mediante el motor de experiencia (`xp_ledger`), niveles, rachas diarias con protectores, insignias y la emisión/verificación pública de certificados.
- **Módulos involucrados**: `src/modules/gamification/`, `src/modules/certificates/`.
- **Tablas SQL migradas en `ttywzvvemkydfuflsoxy`**: `user_gamification`, `xp_ledger`, `badges`, `user_badges`, `certificates`.
- **Estado Real Verificado (Deducción desde Hechos)**:
  - [x] Las 5 tablas de Nivel 4 existen en PostgreSQL 17 (`ttywzvvemkydfuflsoxy`) con `rls_enabled: true`, restricción compuesta anti-farming `uq_xp_ledger_idempotent` (`UNIQUE (user_id, event_type, reference_id)`) e índice cubriente $O(\log n)$ `idx_certificates_verification_lookup`.
  - [x] Funciones PostgreSQL `public.fn_calculate_level_from_xp(p_total_xp)` y `public.fn_verify_certificate_by_code(p_verification_code)` creadas y probadas en vivo para los 3 estados (`VALID`, `REVOKED` y `NOT_FOUND`).
  - [x] Sembradas `6` insignias de mérito académico en `public.badges` y `4` certificados con hash criptográfico SHA-256 generado con `extensions.digest(..., 'sha256')` en `public.certificates`.
  - [x] Módulos `src/modules/gamification/` y `src/modules/certificates/` implementados bajo arquitectura limpia y conectados a `/verify`, `/verify/[code]` y `/profile`.

---

### [Completado y Verificado en Supabase] FASE 7: Analítica Ejecutiva, Auditoría, Pruebas E2E y Lanzamiento (Nivel 4)
- **Objetivo**: Construir los tableros de inteligencia de negocio y control académico, realizar pruebas de verificación deductiva E2E sobre las 28 tablas y funciones RPC en Supabase PostgreSQL, y dejar la compilación lista para despliegue productivo.
- **Módulos involucrados**: `src/modules/analytics/`.
- **Estado Real Verificado (Deducción desde Hechos)**:
  - [x] Función RPC ejecutiva `public.fn_get_executive_analytics_snapshot()` desplegada en PostgreSQL 17 (`ttywzvvemkydfuflsoxy`) consolidando en tiempo real métricas curriculares, financieras/cupos, sesiones/evaluaciones ERP, insignias y certificados SHA-256.
  - [x] Módulo `src/modules/analytics/` implementado bajo arquitectura limpia y conectado en vivo a `/analytics`.
  - [x] Suite de verificación deductiva E2E (`npm run db:verify` en `scripts/verify-supabase.mjs`) validando las 28 tablas con RLS activo y ejecutando aserciones reales (`node:assert/strict`) sobre las funciones RPC de PostgreSQL.

---

## 3. Endurecimiento Productivo y Evolución Visual (Fases 8–14 Completadas)

Tras completar las 7 fases fundacionales, **Nexus** ejecutó las **Fases 8 a 14**, alcanzando **30 tablas activas en `public` con RLS habilitado** en PostgreSQL 17 (`ttywzvvemkydfuflsoxy`) y elevando la calidad operativa, white-label y visual de la plataforma:

1. **Fase 8 — Notificaciones Persistentes (`notifications`)**:
   - Migración `20261127000001_phase8_notifications.sql` con tabla `public.notifications` protegida por RLS por usuario, conteo de no leídas, filtrado por categoría (`academic`, `launch`, `system`) y marcado transaccional conectado al Drawer lateral.
2. **Fase 9 — RPCs Atómicas Comerciales y Tesorería (`PL/pgSQL`)**:
   - Migración `20261127000002_phase9_commerce_atomic_rpcs.sql` con `rpc_confirm_order_and_enroll` y `rpc_approve_pending_order` para confirmar pagos, validar cupos/prerrequisitos DAG y activar matrículas atómicamente con registro en `audit_logs`.
3. **Fase 10 — RPCs de Cierre ERP y Gamificación Idempotente**:
   - Migración `20261127000003_phase10_erp_and_gamification_rpcs.sql` con `rpc_close_cohort_gradebook` (validación $\sum w_i = 100.00\%$ y bloqueo de acta), `rpc_award_xp_idempotent` (`UNIQUE (user_id, event_type, reference_id)`) y `rpc_issue_certificate_on_completion`.
4. **Fase 11 — White-Label Institucional y Reglas Regionales VE (`institution_settings`)**:
   - Migración `20261202000001_phase11_institution_settings.sql` con soporte de identidad institucional (`institution_name`, `certificate_prefix`), presets cromáticos (`alabaster`, `warm-sand`, `slate-pro`, `sage-botanical`, `lavender-studio`, `midnight`, `obsidian-gold`, `ocean-dusk`, `custom`), estilos de fondo (`ambient`, `mesh`, `grid`, `dots`, `solid`), escala configurable (`20 | 100`) y métodos de pago venezolanos (`pago_movil`, `transferencia_bs`, `zelle`, `binance`, `efectivo`).
5. **Fase 12 — Hardening de RPCs e Índices de Escalabilidad**:
   - Migración `20261202000002_phase12_rpc_fixes_and_indexes.sql` con índices parciales de cola de tesorería, riesgo académico, códigos de cupón y optimización de consultas en `user_roles`, `cohorts` y `certificates`.
6. **Fase 13 — Rectificación Segura de Actas y Alineación de XP**:
   - Migración `20261202000003_phase13_rectification_and_xp_rpcs.sql` incorporando procedimientos almacenados de rectificación y firma alineada de `rpc_award_xp_idempotent` de 5 argumentos.
7. **Fase 14 — Resiliencia App Router, Biblioteca SVG, QR Real y Favicon**:
   - Resiliencia de rutas (`error.tsx`, `loading.tsx`, `global-error.tsx`), endpoints REST v1 (`/api/v1/catalog/offerings`, `/api/v1/certificates/verify/[code]`, `/api/v1/me/summary`, `/api/v1/webhooks/payments`) y corrección de hidratación/contraste.
   - Renovación visual integral con fotografía editorial (`public/images/`), biblioteca vectorial personalizada (`NexusBrandMark`, `BadgeMedallionSvg`, `CertificateVisuals`, `EmptyStateSvg`), QR verificable real, y **favicon SVG nativo en navegador** (`src/app/icon.svg`) junto con showcase arquitectónico en `README.md`.
   - **Política Zero-Hardcode**: Script reproducible [`supabase/reset_clean.sql`](../supabase/reset_clean.sql) y verificación continua sobre las **30 tablas con RLS activo** en PostgreSQL 17.

---

## 4. Roadmap Liceo Venezolano & Planillas Inteligentes (Fases 15–23 / Bloques A–E)

> **Documento maestro de diagnóstico y especificaciones técnicas**: [`08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md`](./08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md).  
> Este plan transforma el núcleo actual en un sistema operativo escolar adaptado al **Liceo Venezolano** (1° a 5° Año, 3 Lapsos, escala `01–20` con mínima aprobatoria `10.00`, tasa oficial BCV y rol de Representante) y reemplaza las hojas manuales por **Planillas Inteligentes Tipo Excel (`NexusDataGrid`)**.

### [Pendiente] Bloque A — Saneamiento SQL y Esquema Liceo Venezolano (Fase 15)
- **Objetivo**: Resolver las incidencias SQL auditadas (`INC-012` e `INC-013`), sincronizar los artefactos de verificación con las 30+ tablas reales y desplegar la estructura relacional del liceo venezolano con RLS estricto.
- **Alcance técnico**:
  - Reparación de `INC-012`: alinear `rpc_approve_grade_rectification` con las columnas reales de `grade_rectifications` (`requested_by_instructor_id`, `approved_by_coordinator_id`, `justification_reason`) y evaluar `nexus.allow_rectification = 'true'` dentro del trigger `enforce_closed_cohort_immutability()`.
  - Reparación de `INC-013`: corregir el casteo inválido `'free'` al ENUM `payment_method` en `rpc_confirm_order_and_enroll` y eliminar la sobrecarga huérfana de 4 argumentos de `rpc_award_xp_idempotent`.
  - Sincronización de `src/shared/types/database.types.ts` y `scripts/verify-supabase.mjs` para cubrir el 100% de las tablas reales (incluyendo `notifications` e `institution_settings`).
  - Nuevas entidades escolares con RLS: `grade_levels` (1° a 5° Año), `sections` (ej. `1er Año A` con docente guía), `section_subjects`, `academic_lapsos` (`Lapso 1`, `Lapso 2`, `Lapso 3`, `Revisión`), extensión de `app_role` con `'guardian'` (`Representante`) + `student_guardians`, alineación de escala `01–20` y tabla genérica `shared_links`.

### [Pendiente] Bloque B — Planillas Inteligentes Tipo Excel (`NexusDataGrid`) (Fases 16–17)
- **Objetivo**: Sustituir el Excel manual de docentes, coordinadores y administración por una grilla web compacta, reactiva, auditable y exportable.
- **Alcance técnico y UX**:
  - **Alta densidad tabular**: Tipografía compacta de `11px–12px` (`tabular-nums`), altura de fila de `32px`, encabezado y columna del estudiante fijados (`sticky top-0` / `sticky left-0`) y adaptación fluida por Container Queries (`@container`) para uso cómodo en escritorio y móvil.
  - **Edición directa y teclado**: Navegación con `Enter`, `Tab` y flechas direccionales, validación instantánea (`01–20` o códigos `P/T/A/J`), cálculo en vivo de acumulados/aproximación oficial (`>= 0.5`) y guardado optimista en lote (`useOptimistic`).
  - **Feedback contextual (`grid_cell_feedback`)**: Indicadores discretos en celdas/filas comentadas con popover lateral y visibilidad controlada (`internal | family`).
  - **Descarga y compartición**: Exportación directa a **`.xlsx` real**, **`.csv` (UTF-8 BOM para Excel en español)** y **PDF institucional**, junto con enlaces compartidos (`/s/[token]`) de lectura o feedback con expiración y revocación.

### [Pendiente] Bloque C — Sidebar Directo sin Redundancias y Blindaje Edge (Fase 17)
- **Objetivo**: Simplificar `NexusAppShell.tsx` para reducir fricción cognitiva, eliminar enlaces duplicados y garantizar control de acceso uniforme en Edge Middleware.
- **Alcance técnico**:
  - Reducción del menú lateral a **4–6 enlaces directos específicos por rol** (`Inicio`, `Planillas`, `Secciones y Lapsos`, `Caja BCV`, `Sede y Equipo`, según corresponda a Dirección/Coordinación, Docente, Representante o Estudiante).
  - Eliminación de enlaces redundantes de Perfil, Ayuda e Identidad en el sidebar (centralizados en el menú de cuenta superior) y unificación administrativa bajo `/admin`.
  - Ocultamiento de métricas de gamificación (XP/racha) para roles de personal docente, coordinación y representantes; dock móvil inferior acotado dinámicamente al rol activo.
  - Limpieza de rutas huérfanas y refuerzo de protección en `src/shared/lib/supabase/middleware.ts` para `/analytics`, `/settings` y `/planillas`.

### [Pendiente] Bloque D — Caja BCV, Mensualidades y Boletas/Constancias QR (Fases 18–19)
- **Objetivo**: Digitalizar la cobranza escolar multimoneda referenciada al BCV y automatizar la emisión de constancias y boletas escolares verificables.
- **Alcance técnico**:
  - Tablas `bcv_exchange_rates`, `tuition_plans` y `monthly_invoices` con cálculo dual `USD` + `Bs.` del día, métodos locales (`pago_movil`, `transferencia_bs`, `zelle`, `binance`, `efectivo`) y conciliación de 1 clic en Tesorería.
  - Emisión de **Boletas Consolidadas de Lapso**, **Constancias de Estudio** y **Constancias de Conducta** con `CertificateQrSvg`, hash SHA-256 y verificación pública SSR en `/verify/[code]`.

### [Pendiente] Bloque E — Verificación E2E de 5 Roles, Escalabilidad y CI/CD (Fases 20–23)
- **Objetivo**: Certificar la operación completa del liceo bajo carga real y blindar cada despliegue futuro.
- **Alcance técnico**:
  - Pruebas E2E reales sobre los **5 roles** (`super_admin`, `coordinator`, `instructor`, `guardian`, `student`) validando aislamiento RLS familiar, rectificación `INC-012`, cobranza BCV y compartición `/s/[token]`.
  - Virtualización de grillas en `NexusDataGrid` para matrículas masivas de `600+` estudiantes sin degradar FPS ni memoria.
  - Rate limiting en endpoints API, suite automatizada **Vitest + Playwright** y pipeline CI/CD obligatorio antes de producción.
