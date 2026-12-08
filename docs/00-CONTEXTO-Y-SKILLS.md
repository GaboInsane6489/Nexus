# 00 — Contexto Maestro del Proyecto y Catálogo de Skills

> **Propósito de este documento**: Servir como punto de entrada cognitivo para desarrolladores y agentes de IA a lo largo de la construcción y evolución de **Nexus**. Explica la identidad del producto orientada a **Liceos Venezolanos (Media General 1ro a 5to Año)**, el funcionamiento de las reglas automáticas (`AGENTS.md`), las referencias documentales `01` a `08` y el catálogo oficial de **8 Skills** del workspace.

---

## 1. Filosofía de Desarrollo y Visión de Producto

**Nexus** es un sistema educativo integral (**ERP Escolar + Planillas Inteligentes + Portal Familiar y Cobranza BCV**) diseñado para **Liceos Venezolanos de Educación Media General (1ro a 5to Año)** bajo una arquitectura multi-rol unificada. Reemplaza las hojas de cálculo sueltas y el seguimiento por WhatsApp por **Planillas Interactivas Tipo Excel (`NexusDataGrid`)**, control académico por **Lapsos (Momentos Pedagógicos 1, 2 y 3)** en **escala 01–20**, portal del **Representante Legal (`guardian`)** y taquilla digital indexada a la **Tasa Oficial BCV**.

Para evitar deuda técnica y divergencias entre interfaz y base de datos, **Nexus** se rige por cuatro principios de ingeniería:

1. **Documentación Primero (Docs-Driven Development)**: Ninguna tabla, RPC, planilla o flujo por rol se implementa sin estar alineado con los documentos `01` al `08` de `/docs`.
2. **Modularidad Estricta por Dominios**: El sistema se divide en módulos independientes (`iam`, `catalog`, `commerce`, `academic-erp`, `gamification`, `certificates`, `analytics`) gobernados por un grafo acíclico de dependencias (Niveles 0 al 4).
3. **Integridad en la Base de Datos (Database-First Invariants)**: Los promedios de lapso y anuales en escala 01–20, la validación de solvencias y tasas BCV, el bloqueo de actas cerradas, la idempotencia del XP y la emisión/verificación de boletas y constancias QR viven en **PostgreSQL (Supabase)** mediante funciones transaccionales y políticas **RLS**.
4. **Verificación Deductiva y Memoria Persistente para IA**: Ninguna fase o migración se da por completada por suposición o mocks; todo cambio se verifica contra el entorno real según [`AGENTS.md`](../AGENTS.md) y las skills en [`.agents/skills/`](../.agents/skills/).

---

## 2. Arquitectura del Contexto y Skills del Proyecto

```mermaid
flowchart LR
    subgraph Contexto["Memoria Siempre Activa"]
        AGENTS["AGENTS.md (Reglas Globales e Invariantes)"]
        README["README.md (Indice Maestro del Proyecto)"]
    end

    subgraph Skills["Skills del Dominio Nexus (.agents/skills/)"]
        S0["nexus-deductive-verification"]
        S1["nexus-architecture-guard"]
        S2["nexus-supabase-dba"]
        S3["nexus-academic-erp-engine"]
        S4["nexus-gamification-certs"]
        S5["nexus-ui-design-system"]
        S6["nexus-product-ux-ve"]
        S7["nexus-sheets-reporting"]
    end

    subgraph Docs["Especificaciones Profundas (/docs)"]
        D1["01. Modelo de Negocio Liceo y RBAC"]
        D2["02. Arquitectura y Dependencias"]
        D3["03. Esquema BD (ERD) y RLS"]
        D4["04. Diagramas de Procesos"]
        D5["05. Logica Funcional y Motores"]
        D6["06. Roadmap por Fases"]
        D7["07. Sistema de Diseno y UX/UI"]
        D8["08. Analisis BD y Plan Liceo-Excel"]
    end

    Contexto --> Skills
    Skills --> Docs
```

---

## 3. Catálogo de Skills del Proyecto y Cuándo Usarlas

Cada skill en `.agents/skills/<nombre>/SKILL.md` está diseñada con **divulgación progresiva** para que el agente la active según el dominio de la tarea:

| Skill | Ruta | Cuándo se activa | Documentos Asociados |
| :--- | :--- | :--- | :--- |
| **`nexus-deductive-verification`** | [`.agents/skills/nexus-deductive-verification/SKILL.md`](../.agents/skills/nexus-deductive-verification/SKILL.md) | **Siempre activa conceptualmente.** Antes de afirmar que una tabla, RPC, integración o fase está lista, exige verificación empírica en PostgreSQL/Supabase y en la app real sin inducir ni usar mocks silenciosos. | [`AGENTS.md`](../AGENTS.md), [`08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md`](./08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md) |
| **`nexus-architecture-guard`** | [`.agents/skills/nexus-architecture-guard/SKILL.md`](../.agents/skills/nexus-architecture-guard/SKILL.md) | Al crear o modificar módulos en `src/modules/`, Server Actions, esquemas Zod o rutas en `src/app/` (incluyendo rutas limpias por rol en `NexusAppShell`). | [`02-ARQUITECTURA-Y-DEPENDENCIAS.md`](./02-ARQUITECTURA-Y-DEPENDENCIAS.md) |
| **`nexus-supabase-dba`** | [`.agents/skills/nexus-supabase-dba/SKILL.md`](../.agents/skills/nexus-supabase-dba/SKILL.md) | Al escribir migraciones SQL, auditar tablas existentes, definir políticas RLS multi-rol (incluyendo `guardian`) o programar/corregir funciones RPC en `PL/pgSQL`. | [`03-ESQUEMA-BASE-DE-DATOS-Y-RLS.md`](./03-ESQUEMA-BASE-DE-DATOS-Y-RLS.md), [`08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md`](./08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md) |
| **`nexus-academic-erp-engine`** | [`.agents/skills/nexus-academic-erp-engine/SKILL.md`](../.agents/skills/nexus-academic-erp-engine/SKILL.md) | Al implementar años/secciones, lapsos 1–3, escala 01–20, asistencia diaria, planillas de evaluación, cierre de actas o rectificaciones. | [`04-DIAGRAMAS-DE-PROCESOS-Y-FLUJOS.md`](./04-DIAGRAMAS-DE-PROCESOS-Y-FLUJOS.md), [`05-LOGICA-FUNCIONAL-Y-MOTORES.md`](./05-LOGICA-FUNCIONAL-Y-MOTORES.md) |
| **`nexus-gamification-certs`** | [`.agents/skills/nexus-gamification-certs/SKILL.md`](../.agents/skills/nexus-gamification-certs/SKILL.md) | Al implementar `xp_ledger`, niveles y rachas para estudiantes, así como emisión y verificación pública QR/SHA-256 de boletas y constancias escolares. | [`05-LOGICA-FUNCIONAL-Y-MOTORES.md`](./05-LOGICA-FUNCIONAL-Y-MOTORES.md), [`08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md`](./08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md) |
| **`nexus-ui-design-system`** | [`.agents/skills/nexus-ui-design-system/SKILL.md`](../.agents/skills/nexus-ui-design-system/SKILL.md) | Al construir vistas con React 19 y Tailwind CSS v4 (`@theme`), planillas tipo Excel (`NexusDataGrid`), navegación lateral compacta por rol y vistas responsive sin emojis. | [`07-SISTEMA-DE-DISENO-Y-UX-UI.md`](./07-SISTEMA-DE-DISENO-Y-UX-UI.md), [`08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md`](./08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md) |
| **`nexus-product-ux-ve`** | [`.agents/skills/nexus-product-ux-ve/SKILL.md`](../.agents/skills/nexus-product-ux-ve/SKILL.md) | Al redactar copy en español venezolano (`es-VE`), flujos de Pago Móvil/Zelle/BCV, onboarding, mensajes sin jerga técnica y theming de `institution_settings`. | [`01-MODELO-DE-NEGOCIO-Y-ROLES.md`](./01-MODELO-DE-NEGOCIO-Y-ROLES.md), [`07-SISTEMA-DE-DISENO-Y-UX-UI.md`](./07-SISTEMA-DE-DISENO-Y-UX-UI.md) |
| **`nexus-sheets-reporting`** | [`.agents/skills/nexus-sheets-reporting/SKILL.md`](../.agents/skills/nexus-sheets-reporting/SKILL.md) | Al crear, actualizar o auditar libros de seguimiento técnico en Google Sheets (`Funcionalidades`, `Queries_y_RPCs`, `Registro_de_Pruebas`, `Indices_y_Mejoras`). | [`06-ROADMAP-POR-FASES.md`](./06-ROADMAP-POR-FASES.md), [`08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md`](./08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md) |

> **Nota sobre skills auxiliares de UI**: El workspace también dispone de `better-interface-writing` y `minimalist-ui-taste` como refuerzo de redacción clara y minimalismo visual al diseñar pantallas.

---

## 4. Glosario Oficial del Dominio (Ubiquitous Language)

Para mantener consistencia absoluta entre PostgreSQL, TypeScript y la interfaz escolar venezolana, todo el proyecto utiliza estos términos estándar:

| Término en Negocio (ES-VE) | Identificador en Código / BD (EN) | Definición Exacta en Nexus |
| :--- | :--- | :--- |
| **Año Escolar / Período** | `AcademicTerm` / `academic_terms` | Año escolar institucional (ej. `2026-2027`) dentro del cual operan los lapsos, secciones y matrículas. |
| **Año / Grado (Media General)** | `GradeLevel` / `grade_levels` | Nivel escolar oficial de Media General (1ro a 5to Año) que agrupa las secciones y el pensum correspondiente. |
| **Sección / Cohorte** | `Section` / `sections` *(evolución de `cohorts`)* | Grupo escolar vivo (ej. `1er Año A`, `3er Año B`) con docente guía, cupo máximo, horarios y materias simultáneas (`section_subjects`). |
| **Lapso / Momento Pedagógico** | `AcademicLapso` / `academic_lapsos` | Subdivisión oficial del año escolar (`Lapso 1`, `Lapso 2`, `Lapso 3` y `Revisión`), con fecha de inicio, cierre y bloqueo de actas. |
| **Asignatura / Materia** | `Course` / `courses` & `section_subjects` | Unidad curricular del pensum (Matemática, Castellano, Física, etc.) con escala oficial `01–20` y nota mínima aprobatoria (`10.00`). |
| **Matrícula Escolar** | `Enrollment` / `enrollments` | Vínculo formal del estudiante con su sección/cohorte y asignaturas cursadas, con promedio ponderado y porcentaje de asistencia. |
| **Planilla Interactiva** | `NexusDataGrid` / `data_grids` | Tabla operativa estilo Excel moderno (notas por lapso, asistencia diaria, carga masiva o solvencias) con guardado optimista, exportación `.xlsx`/`.csv`/PDF y enlaces compartidos. |
| **Feedback de Celda / Fila** | `GridCellFeedback` / `grid_cell_feedback` | Comentario contextual anclado a una celda o fila de planilla con visibilidad controlada (`internal` para staff/docentes o `family` para representante/estudiante). |
| **Enlace Compartido** | `SharedLink` / `shared_links` | Token temporal y revocable (`/s/[token]`) con alcance `read` o `feedback` para compartir planillas, boletas o estados de cuenta. |
| **Representante Legal** | `Guardian` / `app_role = 'guardian'` & `student_guardians` | Padre, madre o representante legal vinculado a uno o varios estudiantes (hermanos), autorizado para consultar notas/asistencia, reportar pagos BCV y descargar boletas. |
| **Mensualidad y Tasa BCV** | `TuitionInvoice` / `tuition_invoices` & `bcv_exchange_rates` | Obligación mensual o inscripción facturada en USD referencial y su equivalente oficial en Bolívares (Bs.) según la tasa diaria del Banco Central de Venezuela. |
| **Rubro de Evaluación** | `EvaluationItem` / `evaluation_items` | Estrategia evaluativa dentro de un lapso/materia (Prueba escrita, Taller, Exposición, Rasgos) con peso porcentual que suma `100.00%`. |
| **Entrega / Calificación** | `Submission` / `submissions` | Registro de evaluación del estudiante en escala `01–20`, fecha, evidencia y observación pedagógica. |
| **Sesión de Clase y Asistencia** | `ClassSession` / `class_sessions` & `attendance_records` | Jornada de clase sobre la cual se registra asistencia (`present`, `late`, `absent`, `excused`) y justificaciones del representante/coordinación. |
| **Acta de Rectificación** | `GradeRectification` / `grade_rectifications` | Solicitud auditada para corregir una nota tras el cierre del lapso/cohorte (`closed`), aprobada exclusivamente por `coordinator` o `super_admin`. |
| **Boleta y Constancia QR** | `Certificate` / `certificates` | Documento académico oficial (Boleta de Lapso, Constancia de Estudio, Constancia de Conducta o Certificado) firmado con hash SHA-256 y QR verificable en `/verify/[code]`. |
| **Libro Mayor de XP** | `XpLedger` / `xp_ledger` | Registro transaccional e idempotente de experiencia académica para estudiantes (visible solo en el entorno estudiantil; oculto para staff). |

---

## 5. Índice de Documentación de Referencia (`/docs`)

- [`01-MODELO-DE-NEGOCIO-Y-ROLES.md`](./01-MODELO-DE-NEGOCIO-Y-ROLES.md) — Modelo de Liceo Venezolano, cobranza BCV, matriz RBAC de 5 roles y navegación compacta.
- [`02-ARQUITECTURA-Y-DEPENDENCIAS.md`](./02-ARQUITECTURA-Y-DEPENDENCIAS.md) — Niveles de dependencia (0 a 4), estructura modular y reglas Next.js App Router.
- [`03-ESQUEMA-BASE-DE-DATOS-Y-RLS.md`](./03-ESQUEMA-BASE-DE-DATOS-Y-RLS.md) — Inventario empírico (30 tablas con RLS, 12 ENUMs), ERDs, evolución Fase 15+ e incidencias SQL activas.
- [`04-DIAGRAMAS-DE-PROCESOS-Y-FLUJOS.md`](./04-DIAGRAMAS-DE-PROCESOS-Y-FLUJOS.md) — Secuencias operativas de matrícula, pagos, asistencia, notas y rectificaciones.
- [`05-LOGICA-FUNCIONAL-Y-MOTORES.md`](./05-LOGICA-FUNCIONAL-Y-MOTORES.md) — Reglas de cálculo académico, alertas tempranas, gamificación y verificación criptográfica.
- [`06-ROADMAP-POR-FASES.md`](./06-ROADMAP-POR-FASES.md) — Plan histórico y progreso verificado por fases.
- [`07-SISTEMA-DE-DISENO-Y-UX-UI.md`](./07-SISTEMA-DE-DISENO-Y-UX-UI.md) — Identidad visual Luminous Alabaster, cero emojis, Container Queries y patrones de UI.
- [`08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md`](./08-ANALISIS-BD-Y-PLAN-LICEO-EXCEL.md) — Diagnóstico empírico PostgreSQL 17, incidencias `INC-012`/`INC-013` y plan de ejecución Bloques A–E.
