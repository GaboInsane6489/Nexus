# 03 — Esquema de Base de Datos (ERD), Diccionario de Tablas y Seguridad RLS

> **Propósito de este documento**: Documentar con precisión empírica el modelo de datos actual en **PostgreSQL 17 (Supabase)** para **Nexus** —**30 tablas activas en `public` con RLS habilitado y 12 tipos `ENUM`** (verificado sobre `supabase/migrations/` y el entorno vivo)— junto con las **incidencias SQL detectadas (`INC-012`, `INC-013`)** y la **evolución planificada Fase 15+** para el modelo de **Liceo Venezolano**, **Planillas tipo Excel (`NexusDataGrid`)** y **Enlaces Compartidos**.

---

## 0. Inventario Empírico Verificado (Estado Actual en `public`)

La auditoría directa de `supabase/migrations/` (Fases 2 a 13) confirma:
- **30 tablas activas en `public` con Row Level Security (RLS) habilitado**:
  - **IAM, Auditoría, Notificaciones y Sede (5)**: `profiles`, `user_roles`, `audit_logs`, `notifications`, `institution_settings`.
  - **Catálogo y Rutas DAG (7)**: `academic_terms`, `learning_paths`, `courses`, `learning_path_items`, `course_prerequisites`, `course_modules`, `lessons`.
  - **Comercio, Cohortes y Matrículas (6)**: `cohorts`, `coupons`, `orders`, `order_items`, `enrollments`, `path_entitlements`.
  - **Motor ERP Académico (7)**: `class_sessions`, `attendance_records`, `attendance_justifications`, `evaluation_items`, `submissions`, `grade_rectifications`, `lesson_progress`.
  - **Gamificación y Certificados SHA-256 (5)**: `user_gamification`, `xp_ledger`, `badges`, `user_badges`, `certificates`.
- **Desfase de sincronización detectado en utilidades locales**: `scripts/verify-supabase.mjs` verifica actualmente 29 tablas (omite `institution_settings`) y `src/shared/types/database.types.ts` refleja 28 tablas (omite `notifications` e `institution_settings`), lo cual se unificará en el Bloque A (Fase 15).

---

## 1. Tipos Enumerados Globales (`12 PostgreSQL ENUMs`)

El esquema vigente define exactamente **12 tipos enumerados** para garantizar integridad referencial en `public`:

```sql
CREATE TYPE public.app_role AS ENUM ('super_admin', 'coordinator', 'instructor', 'student');
CREATE TYPE public.term_status AS ENUM ('planning', 'enrollment_open', 'in_progress', 'closed');
CREATE TYPE public.lesson_content_type AS ENUM ('video', 'reading', 'resource', 'quiz_link');
CREATE TYPE public.cohort_status AS ENUM ('upcoming', 'active', 'grading', 'closed', 'cancelled');
CREATE TYPE public.order_status AS ENUM ('pending', 'under_review', 'paid', 'failed', 'refunded');
CREATE TYPE public.payment_method AS ENUM ('stripe', 'mercadopago', 'bank_transfer', 'scholarship');
CREATE TYPE public.order_item_type AS ENUM ('single_course', 'learning_path', 'retake_fee');
CREATE TYPE public.enrollment_status AS ENUM ('active', 'completed', 'failed_grade', 'failed_attendance', 'dropped');
CREATE TYPE public.risk_level AS ENUM ('normal', 'warning', 'critical_dropout_risk');
CREATE TYPE public.attendance_status AS ENUM ('present', 'late', 'absent', 'excused');
CREATE TYPE public.evaluation_type AS ENUM ('exam', 'quiz', 'assignment', 'project', 'participation');
CREATE TYPE public.rectification_status AS ENUM ('pending', 'approved', 'rejected');
```

---

## 2. Diagramas Entidad-Relación (ERD) del Esquema Base (30 Tablas)

### 2.1 Dominio 1: Identidad (IAM), Sede Institucional, Notificaciones y Catálogo Curricular

```mermaid
erDiagram
    PROFILES ||--o{ USER_ROLES : "posee"
    PROFILES ||--o{ AUDIT_LOGS : "ejecuta"
    PROFILES ||--o{ NOTIFICATIONS : "recibe"
    ACADEMIC_TERMS ||--o{ COHORTS : "enmarca"
    LEARNING_PATHS ||--o{ LEARNING_PATH_ITEMS : "estructura"
    COURSES ||--o{ LEARNING_PATH_ITEMS : "integra"
    COURSES ||--o{ COURSE_PREREQUISITES : "requiere_aprobar"
    COURSES ||--o{ COURSE_MODULES : "divide_en"
    COURSE_MODULES ||--o{ LESSONS : "contiene"

    INSTITUTION_SETTINGS {
        int id PK "Singleton CHECK (id = 1)"
        string institution_name
        string institution_tagline
        string logo_url
        string certificate_prefix "Default: NEX"
        string theme_preset
        string background_style
        string bg_color
        string surface_color
        string ink_color
        string accent_color
        int grading_scale "20 | 100"
        numeric min_passing_grade "Default: 10.00"
        jsonb accepted_payment_methods
        text payment_instructions
        timestamptz updated_at
    }

    PROFILES {
        uuid id PK "FK a auth.users.id"
        string email UK
        string full_name
        string document_id UK "Cedula / DNI / Matricula"
        string phone
        string avatar_url
        string timezone
        boolean is_active
        timestamptz created_at
    }

    USER_ROLES {
        uuid id PK
        uuid user_id FK
        app_role role "super_admin | coordinator | instructor | student"
        uuid assigned_by FK
        timestamptz created_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid actor_id FK
        string action_code
        string entity_table
        uuid entity_id
        jsonb previous_data
        jsonb new_data
        string ip_address
        timestamptz created_at
    }

    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK "FK a auth.users.id"
        string category "academic | launch | system"
        string tag
        string title
        text body
        string action_url
        boolean is_read
        timestamptz created_at
    }

    ACADEMIC_TERMS {
        uuid id PK
        string code UK "Ej: 2026-2027"
        string name
        date start_date
        date end_date
        term_status status
    }

    LEARNING_PATHS {
        uuid id PK
        string slug UK
        string title
        text description
        numeric price_bundle
        boolean is_published
        timestamptz created_at
    }

    COURSES {
        uuid id PK
        string code UK
        string slug UK
        string title
        text summary
        numeric price_individual
        int academic_credits
        int total_hours
        numeric min_passing_grade
        numeric min_attendance_pct
        boolean is_published
    }

    LEARNING_PATH_ITEMS {
        uuid id PK
        uuid learning_path_id FK
        uuid course_id FK
        int step_order
        boolean is_mandatory
    }

    COURSE_PREREQUISITES {
        uuid id PK
        uuid course_id FK
        uuid required_course_id FK
        numeric min_grade_required
    }

    COURSE_MODULES {
        uuid id PK
        uuid course_id FK
        string title
        int sort_order
    }

    LESSONS {
        uuid id PK
        uuid module_id FK
        string title
        lesson_content_type content_type "video | reading | resource | quiz_link"
        string video_url
        text markdown_body
        int duration_minutes
        boolean is_free_preview
        int sort_order
    }
```

### 2.2 Dominio 2: Comercio, Cupones y Matrículas

```mermaid
erDiagram
    PROFILES ||--o{ ORDERS : "compra"
    COUPONS ||--o{ ORDERS : "descuenta"
    ORDERS ||--|{ ORDER_ITEMS : "incluye"
    ORDERS ||--o{ PATH_ENTITLEMENTS : "otorga_creditos_ruta"
    ORDERS ||--o{ ENROLLMENTS : "financia"
    COHORTS ||--o{ ENROLLMENTS : "inscribe"

    COUPONS {
        uuid id PK
        string code UK
        numeric discount_pct "0.00 a 100.00"
        int max_uses
        int current_uses
        timestamptz valid_until
    }

    ORDERS {
        uuid id PK
        string invoice_number UK
        uuid student_id FK
        uuid coupon_id FK
        numeric subtotal_amount
        numeric discount_amount
        numeric total_amount
        string currency
        payment_method method
        order_status payment_status
        string provider_reference
        string receipt_file_url
        uuid reviewed_by FK
        timestamptz paid_at
        timestamptz created_at
    }

    ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        order_item_type item_type "single_course | learning_path | retake_fee"
        uuid course_id FK
        uuid learning_path_id FK
        uuid target_cohort_id FK
        numeric unit_price
    }

    PATH_ENTITLEMENTS {
        uuid id PK
        uuid student_id FK
        uuid order_id FK
        uuid learning_path_id FK
        uuid course_id FK
        boolean is_consumed
        uuid consumed_enrollment_id FK
    }

    ENROLLMENTS {
        uuid id PK
        uuid student_id FK
        uuid cohort_id FK
        uuid order_id FK
        enrollment_status status
        numeric final_grade
        numeric attendance_pct
        risk_level academic_risk_level
        timestamptz enrolled_at
        timestamptz completed_at
    }
```

### 2.3 Dominio 3: ERP Académico (Cohortes, Asistencia, Evaluaciones y Actas)

```mermaid
erDiagram
    COURSES ||--o{ COHORTS : "abre_instancia"
    PROFILES ||--o{ COHORTS : "dicta_como_instructor"
    COHORTS ||--o{ CLASS_SESSIONS : "agenda"
    CLASS_SESSIONS ||--o{ ATTENDANCE_RECORDS : "registra"
    ENROLLMENTS ||--o{ ATTENDANCE_RECORDS : "asiste"
    ATTENDANCE_RECORDS ||--o| ATTENDANCE_JUSTIFICATIONS : "justifica"
    COHORTS ||--o{ EVALUATION_ITEMS : "pondera"
    EVALUATION_ITEMS ||--o{ SUBMISSIONS : "recibe"
    ENROLLMENTS ||--o{ SUBMISSIONS : "entrega"
    SUBMISSIONS ||--o{ GRADE_RECTIFICATIONS : "audita_cambio"
    ENROLLMENTS ||--o{ LESSON_PROGRESS : "avanza"

    COHORTS {
        uuid id PK
        string code UK
        uuid course_id FK
        uuid academic_term_id FK
        uuid instructor_id FK
        int max_students
        int enrolled_count
        date start_date
        date end_date
        cohort_status status "upcoming | active | grading | closed | cancelled"
        uuid closed_by FK
        timestamptz closed_at
    }

    CLASS_SESSIONS {
        uuid id PK
        uuid cohort_id FK
        int session_number
        string title
        timestamptz starts_at
        timestamptz ends_at
        string meeting_or_room_url
        boolean is_attendance_taken
    }

    ATTENDANCE_RECORDS {
        uuid id PK
        uuid session_id FK
        uuid enrollment_id FK
        attendance_status status "present | late | absent | excused"
        uuid recorded_by FK
        timestamptz recorded_at
    }

    ATTENDANCE_JUSTIFICATIONS {
        uuid id PK
        uuid attendance_record_id FK
        uuid requested_by FK
        text reason
        string evidence_file_url
        rectification_status status "pending | approved | rejected"
        uuid reviewed_by FK
    }

    EVALUATION_ITEMS {
        uuid id PK
        uuid cohort_id FK
        string title
        evaluation_type type
        numeric weight_pct
        timestamptz due_date
        boolean allow_late_submission
        int sort_order
    }

    SUBMISSIONS {
        uuid id PK
        uuid evaluation_id FK
        uuid enrollment_id FK
        string file_url
        text submission_text
        numeric score
        text instructor_feedback
        timestamptz submitted_at
        uuid graded_by FK
        timestamptz graded_at
    }

    GRADE_RECTIFICATIONS {
        uuid id PK
        uuid submission_id FK
        uuid requested_by_instructor_id FK
        numeric previous_score
        numeric new_score
        text justification_reason
        string evidence_url
        rectification_status status
        uuid approved_by_coordinator_id FK
        timestamptz resolved_at
    }

    LESSON_PROGRESS {
        uuid id PK
        uuid enrollment_id FK
        uuid lesson_id FK
        boolean is_completed
        int watched_seconds
        timestamptz completed_at
    }
```

### 2.4 Dominio 4: Gamificación (XP, Rachas, Insignias) y Certificados Verificables

```mermaid
erDiagram
    PROFILES ||--|| USER_GAMIFICATION : "mantiene_estado"
    PROFILES ||--o{ XP_LEDGER : "registra_transaccion_xp"
    PROFILES ||--o{ USER_BADGES : "desbloquea"
    BADGES ||--o{ USER_BADGES : "otorga"
    ENROLLMENTS ||--o| CERTIFICATES : "certifica"

    USER_GAMIFICATION {
        uuid user_id PK
        int total_xp
        int current_level
        int current_streak_days
        int longest_streak_days
        int streak_freezes_available
        date last_activity_date
        timestamptz updated_at
    }

    XP_LEDGER {
        uuid id PK
        uuid user_id FK
        string event_type
        uuid reference_id
        int base_xp
        numeric multiplier
        int final_xp_awarded
        timestamptz created_at
    }

    BADGES {
        uuid id PK
        string code UK
        string name
        string description
        string icon_url
        int xp_bonus
    }

    USER_BADGES {
        uuid id PK
        uuid user_id FK
        uuid badge_id FK
        uuid cohort_id FK
        timestamptz awarded_at
    }

    CERTIFICATES {
        uuid id PK
        string verification_code UK
        uuid enrollment_id FK UK
        uuid student_id FK
        uuid course_id FK
        numeric final_grade_snapshot
        numeric attendance_pct_snapshot
        string signature_hash "SHA-256 de integridad"
        string pdf_storage_path
        boolean is_revoked
        text revoked_reason
        timestamptz issued_at
    }
```

---

## 3. Restricciones Únicas, Triggers e Índices Críticos

1. **Claves Compuestas de Unicidad (`UNIQUE CONSTRAINTS`)**:
   - `enrollments`: `UNIQUE (student_id, cohort_id)` — Impide doble inscripción en la misma cohorte/sección.
   - `attendance_records`: `UNIQUE (session_id, enrollment_id)` — Un solo registro de asistencia por alumno y sesión.
   - `submissions`: `UNIQUE (evaluation_id, enrollment_id)` — Una entrega activa por rubro evaluativo y matrícula.
   - `xp_ledger`: `UNIQUE (user_id, event_type, reference_id)` — Barrera física Anti-Farming en PostgreSQL.
   - `course_prerequisites`: `UNIQUE (course_id, required_course_id)` + `CHECK (course_id <> required_course_id)`.
   - `institution_settings`: Singleton garantizado mediante `id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1)`.
2. **Triggers e Indexación Avanzada Activa**:
   - Triggers `handle_updated_at()`, sincronización de rol hacia `auth.users`, prevención recursiva de ciclos DAG (`WITH RECURSIVE`) e inmutabilidad de actas al cerrar cohorte.
   - Índices `INCLUDE` covering (`idx_user_roles_userid_covering_role`), índices GIN Trigram (`pg_trgm`) para búsqueda instantánea en `profiles`, índices parciales (`WHERE is_active = true`, `WHERE payment_status = 'under_review'`), índice compuesto `idx_notifications_user_unread_created` y `idx_certificates_verification_code` para `/verify/[code]`.

---

## 4. Especificación de Políticas Row Level Security (RLS)

Todas las **30 tablas** en `public` tienen `ENABLE ROW LEVEL SECURITY` activo:

| Tabla | Política `SELECT` | Política `INSERT` | Política `UPDATE` | Política `DELETE` |
| :--- | :--- | :--- | :--- | :--- |
| `profiles` | Propio usuario, profesores de su cohorte o staff (`coordinator`, `super_admin`) | Automático vía Trigger de `auth.users` | Propio usuario (campos no sensibles) o `super_admin` | Solo `super_admin` |
| `user_roles` | Propio usuario o staff (`coordinator`, `super_admin`) | Solo `super_admin` | Solo `super_admin` | Solo `super_admin` |
| `audit_logs` | Solo `super_admin` y `coordinator` | Solo funciones/triggers internos `SECURITY DEFINER` o staff autorizado | Prohibido (inmutable) | Prohibido (inmutable) |
| `notifications` | Propio usuario (`auth.uid() = user_id`) | `super_admin` y `coordinator` | Propio usuario (`is_read`) | Prohibido / Staff según política |
| `institution_settings` | Público (`anon`, `authenticated`) para theming/branding | Singleton (`id = 1`) | Solo `super_admin` | Prohibido |
| `courses`, `learning_paths`, `academic_terms` | Público si publicado / activo; staff ve todos | `super_admin`, `coordinator` | `super_admin`, `coordinator` | Solo `super_admin` |
| `lessons` | Metadatos públicos; contenido solo si `is_free_preview = true`, matriculado o staff | `super_admin`, `coordinator`, `instructor` asignado | `super_admin`, `coordinator`, `instructor` asignado | `super_admin`, `coordinator` |
| `orders` | `student_id = auth.uid()` o `is_admin_or_coordinator()` | `student_id = auth.uid()` | Solo vía RPC `SECURITY DEFINER` o `super_admin` | Nadie (inmutable, se usa estado) |
| `enrollments` | `student_id = auth.uid()`, instructor de la cohorte o staff | Solo vía RPC transaccional al confirmar pago/matrícula | Solo vía RPC de cálculo de notas / asistencia | Nadie (se usa `status = 'dropped'`) |
| `attendance_records` | Alumno dueño, instructor de la cohorte o staff | Instructor de la cohorte (`active`) o staff | Instructor (`active`) o Coordinador (justificaciones) | Prohibido |
| `submissions` | Alumno dueño, instructor de la cohorte o staff | Alumno dueño (en fecha o con prórroga) | Alumno (antes de calificar) / Instructor (`active`, `grading`) | Prohibido |
| `grade_rectifications` | Instructor solicitante, `coordinator` y `super_admin` | Instructor de la cohorte (`closed`) | Solo `coordinator` o `super_admin` | Prohibido (auditoría) |
| `xp_ledger` | Alumno dueño o miembros de su cohorte | Solo vía `rpc_award_xp_idempotent` | Prohibido (libro contable inmutable) | Prohibido |
| `certificates` | Público por `verification_code` (vía RPC segura); dueño y staff | Solo vía función de cierre de acta / emisión | Solo `super_admin` (`is_revoked = true`) | Prohibido |

---

## 5. Incidencias SQL Detectadas en Auditoría Empírica (`INC-012`, `INC-013`)

La revisión directa de las migraciones de Fases 12 y 13 contra PostgreSQL 17 detectó dos defectos activos que deben corregirse antes del despliegue del modelo Liceo (Bloque A / Fase 15):

1. **`INC-012` (`rpc_approve_grade_rectification` y trigger de inmutabilidad)**:
   - La función RPC definida en Fase 13 intenta insertar en `grade_rectifications` utilizando nombres de columna inexistentes (`requested_by`, `approved_by`, `reason`) en lugar de las columnas reales de la tabla (`requested_by_instructor_id`, `approved_by_coordinator_id`, `justification_reason`).
   - Adicionalmente, establece `SET LOCAL nexus.allow_rectification = 'true'`, parámetro de sesión que el trigger `enforce_closed_cohort_immutability()` no evalúa actualmente al bloquear modificaciones en cohortes cerradas.
2. **`INC-013` (`rpc_confirm_order_and_enroll` y sobrecarga huérfana de XP)**:
   - La función `rpc_confirm_order_and_enroll` de Fase 12 intenta castear el literal `'free'` al ENUM `payment_method`, valor inexistente en el tipo actual (`'stripe'`, `'mercadopago'`, `'bank_transfer'`, `'scholarship'`).
   - Coexiste una sobrecarga huérfana de 4 argumentos de `rpc_award_xp_idempotent` junto a la versión de 5 argumentos, generando ambigüedad de mantenimiento.

---

## 6. Evolución Planificada del Esquema (Fase 15+ — Liceo Venezolano & Planillas Excel)

Para cerrar las brechas estructurales entre el esquema actual de 30 tablas y la operación completa de un Liceo Venezolano con `NexusDataGrid`, las siguientes migraciones incrementales componen la evolución Fase 15+:

### 6.1 Extensión de ENUMs y Escala `01–20`
- **`app_role`**: Incorporar `'guardian'` (`Representante Legal`).
- **`payment_method`**: Incorporar métodos venezolanos reales (`'pago_movil'`, `'transferencia_bs'`, `'zelle'`, `'binance'`, `'efectivo'`, conservando `'scholarship'` y compatibilidad heredada controlada).
- **Escala `01–20`**: Alinear columnas y RPCs (`courses.min_passing_grade`, `submissions.score`, `enrollments.final_grade`, `rpc_close_cohort_gradebook`) al rango `0.00–20.00` con nota mínima aprobatoria `10.00` y redondeo oficial (`>= 0.5`).

### 6.2 Nuevas Tablas Planificadas por Bloque

| Tabla Planificada | Bloque / Fase | Propósito y Relación Principal |
| :--- | :--- | :--- |
| **`grade_levels`** | Bloque A / Fase 15 | Catálogo de años escolares de Media General (`1er Año` a `5to Año`) ordenados por nivel oficial. |
| **`sections`** | Bloque A / Fase 15 | Secciones por año escolar y `grade_level` (ej. `1er Año A`) con `homeroom_teacher_id` (docente guía) y cupo. |
| **`section_subjects`** | Bloque A / Fase 15 | Relación N:M entre `sections`, `courses` (asignaturas del pensum) y docente asignado (`instructor_id`), habilitando 9–12 materias paralelas por alumno. |
| **`academic_lapsos`** | Bloque A / Fase 15 | Subdivisión del `academic_term` en `Lapso 1`, `Lapso 2`, `Lapso 3` y `Revisión`, con fechas de apertura, cierre y estado de acta. |
| **`student_guardians`** | Bloque A / Fase 15 | Vínculo familiar entre `profiles` (`guardian`) y uno o varios estudiantes (hermanos), con parentesco, autorización de retiro/pagos y políticas RLS familiares. |
| **`data_grids`** | Bloque B / Fase 16 | Definición persistente de planillas tipo Excel (`NexusDataGrid`) asociadas a sección/materia/lapso, esquema de columnas, estado (`draft`, `published`, `locked`) y `version` optimista. |
| **`grid_cell_feedback`** | Bloque B / Fase 16 | Hilos de comentarios anclados a `(grid_id, row_key, col_key)` con visibilidad explícita (`internal` solo staff/docentes o `family` visible para representante/estudiante). |
| **`shared_links`** | Bloque B / Fase 16 | Enlaces compartidos (`/s/[token]`) con `token_hash`, `resource_type`, `resource_id`, `scope` (`read` o `feedback`), `expires_at`, `max_views` e `is_revoked`. |
| **`bcv_exchange_rates`** | Bloque D / Fase 18 | Histórico diario de tasa oficial USD/Bs. publicada por el BCV para cálculo automático en taquilla y comprobantes. |
| **`tuition_invoices`** | Bloque D / Fase 18 | Facturación de inscripción y mensualidades escolares por estudiante/núcleo familiar en USD referencial y Bs. al cambio BCV, con verificación de referencia Pago Móvil/Zelle/Binance. |

### 6.3 Mapa Conceptual de la Evolución Fase 15+

```mermaid
flowchart LR
    subgraph Escolar["Nucleo Escolar VE (Fase 15)"]
        GL["grade_levels (1ro-5to Ano)"] --> SEC["sections (Docente Guia)"]
        SEC --> SUB["section_subjects (9-12 Materias)"]
        AT["academic_terms"] --> LAP["academic_lapsos (Lapsos 1-3 + Revision)"]
        SG["student_guardians (Rol guardian + Hermanos)"]
    end

    subgraph Planillas["Planillas Tipo Excel y Compartir (Fase 16)"]
        DG["data_grids (draft/published/locked)"] --> GCF["grid_cell_feedback (internal | family)"]
        DG --> SL["shared_links (/s/token read|feedback)"]
    end

    subgraph Taquilla["Taquilla BCV (Fase 18)"]
        BCV["bcv_exchange_rates (Tasa diaria USD/Bs)"] --> TI["tuition_invoices (Mensualidades)"]
        SG --> TI
    end

    SUB --> DG
    LAP --> DG
```
