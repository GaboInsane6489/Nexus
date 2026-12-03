---
name: nexus-product-ux-ve
description: >-
  Domain-specific UX, Venezuelan Spanish (es-VE) academic/commercial lexicon, anti-jargon
  guardrails, contextual onboarding, and institution_settings white-label CSS theming rules
  for Nexus. Use whenever authoring UI text, forms, payment flows, grade displays, onboarding,
  help manuals, or institution theming across any Nexus module.
---

# Nexus Product UX & Localization (`es-VE`)

This skill ensures Nexus feels natural, trustworthy, and effortless for Venezuelan academies, universities, institutes, coordinators, instructors, and students—while hiding internal software engineering complexity behind clear academic and commercial language.

> Works alongside [`minimalist-ui-taste`](../minimalist-ui-taste/SKILL.md) and [`better-interface-writing`](../better-interface-writing/SKILL.md).

---

## 1. Léxico Oficial en Español Venezolano (`es-VE`)

Usa de forma consistente los términos propios del entorno educativo y comercial venezolano:

| Concepto del Producto | Término Obligatorio en UI (`es-VE`) | Evitar |
| --- | --- | --- |
| Documento de identidad | **Cédula de Identidad** / **C.I.** (ej. `V-24.518.920`, `E-82.104.310`) | DNI, CURP, SSN, RUT |
| Registro en un curso o período | **Inscripción** (comercial/estudiante) / **Matrícula** (gestión académica) | Enrollment, Suscripción |
| Estructura curricular / ruta | **Pensum**, **Programa** o **Plan de estudios** | Grafo DAG, Learning Path |
| Historial académico del estudiante | **Récord Académico** (o **Boletín de Notas**) | Transcript, Kardex técnico sin contexto |
| Grupo de clase asignado | **Sección** o **Cohorte** (ej. `Sección A · Período 2026-I`) | Cohort ID, Batch |
| Registro oficial de cierre | **Acta de Notas** | Gradebook closure |
| Ajuste formal de calificación | **Rectificación de nota** | Override, Patch de nota |
| Profesor / Facilitador | **Docente** o **Instructor** | Teacher, Staff |
| Encargado académico | **Coordinación** / **Coordinador** | Manager, Supervisor |

### Escalas de Calificación (`institution_settings.grading_scale`)
- Lee siempre `grading_scale` (`20` o `100`) y `min_passing_grade` (por defecto `10.00` sobre `20` o su equivalente configurable) desde `institution_settings`.
- Muestra siempre la escala de forma explícita junto a la nota del estudiante o docente (ej. `16,50 / 20` o `82,50 / 100`, usando formato decimal claro) y explica el mínimo aprobatorio en lenguaje llano (*"Nota mínima aprobatoria: 10 / 20"*).
- Si las notas se almacenan internamente en base `0–100`, realiza la conversión de visualización de forma transparente sin mencionar conversiones internas ni escalas ocultas en la interfaz.

### Medios de Pago Venezuela (`institution_settings.accepted_payment_methods`)
- Presenta únicamente los métodos habilitados en `accepted_payment_methods` con sus nombres locales exactos:
  - **Pago Móvil** (Banco, Teléfono, C.I. / RIF, Referencia, Monto en Bs.)
  - **Transferencia en Bs.** (Banco, Cuenta, Titular, C.I. / RIF, Referencia, Monto en Bs.)
  - **Zelle** (Correo o titular, Código de confirmación, Monto en USD)
  - **Binance** (Binance Pay / USDT, ID de orden o referencia, Monto en USD)
  - **Efectivo** (Pago presencial en sede / taquilla)
- Muestra dinámicamente las instrucciones configuradas en `institution_settings.payment_instructions` (por defecto: *"Envía el comprobante con tu número de referencia y Cédula de Identidad."*).
- Usa moneda clara (`Bs.` para bolívares, `$` o `USD` para divisas) y evita términos ajenos como "OXXO", "PSE", "SPEI" o "SINPE".

---

## 2. Prohibición Estricta de Jerga de Ingeniería en UI

**Ningún usuario final debe leer vocabulario de base de datos, criptografía o arquitectura.** Queda prohibido incluir cualquiera de los siguientes términos en títulos, metadata visible (`<title>`, descripciones de producto), botones, etiquetas, badges, tooltips, mensajes de error o guías de usuario:

- **Prohibidos**: `DAG`, `RPC`, `SHA-256`, `Invariante`, `PostgreSQL`, `Supabase`, `RLS`, `JWT`, `public.*`, `IAM`, `RBAC`, `app_role`, `Gradebook`, `XP Ledger`, `Webhook`, `UUID`, `Constraint`, `Trigger`, `SQL`, `JSON`, `Edge Function`.

### Diccionario de Traducción Obligatoria (Jerga -> Lenguaje Humano)

| Término Técnico Prohibido | Copy Correcto para Usuario Final (`es-VE`) |
| --- | --- |
| `Rutas DAG` / `Prerrequisitos DAG` | `Plan de estudios` / `Materias previas requeridas` |
| `Certificado SHA-256` / `Hash` | `Certificado verificable` / `Código de verificación` |
| `Invariante: suma = 100%` | `Las evaluaciones deben sumar 100% para poder cerrar el acta` |
| `IAM RBAC` / `app_role` | `Roles y permisos` (`Administrador`, `Coordinación`, `Docente`, `Estudiante`) |
| `Gradebook` | `Registro de notas` / `Evaluaciones` |
| `XP Ledger` | `Historial de puntos` |
| `Webhook de pago confirmado` | `Pago verificado` / `Confirmación de pago` |
| `Error RPC / PostgreSQL / RLS` | `No tienes permiso para esta acción` o `No se pudo completar la operación. Intenta de nuevo.` |

---

## 3. Onboarding Contextual y Manuales de Usuario Accesibles

1. **Primer ingreso guiado por rol**:
   - Cada rol (`Estudiante`, `Docente`, `Coordinación`, `Administrador`) recibe una tarjeta de bienvenida breve y descartable con sus **2 o 3 acciones iniciales reales**:
     - *Estudiante*: 1) Revisa tu inscripción y horario, 2) Consulta el plan de estudios, 3) Sigue tus evaluaciones y asistencia.
     - *Docente*: 1) Configura las evaluaciones hasta sumar 100%, 2) Registra la asistencia de cada clase, 3) Carga las calificaciones antes del cierre.
     - *Coordinación*: 1) Abre el período académico y sus secciones, 2) Asigna docentes, 3) Revisa alertas de inasistencia y cierra actas.
     - *Administrador*: 1) Configura nombre, logo y colores de la institución, 2) Activa métodos de pago, 3) Verifica reportes e inscripciones.
2. **Ayuda contextual sin ruido visual**:
   - En puntos críticos (configuración de porcentajes de evaluación, reporte de Pago Móvil/Zelle, cierre de acta, verificación de certificado), ofrece un enlace discreto o panel deslizable de ayuda (*"¿Cómo funciona el cálculo de notas?"*, *"¿Cómo reportar tu pago?"*) sin saturar la pantalla principal.
   - Mantén los manuales accesibles desde la barra lateral o el buscador rápido (`⌘K`) redactados paso a paso en español claro, sin tecnicismos.

---

## 4. Personalización White-Label vía CSS Variables (`institution_settings`)

Toda institución puede personalizar Nexus desde `public.institution_settings` sin duplicar componentes ni estilos:

1. **Campos de Identidad y Tema en `institution_settings`**:
   - **Identidad**: `institution_name`, `institution_tagline`, `logo_url`, `certificate_prefix`.
   - **Presets y Paleta**: `theme_preset` (`'alabaster' | 'warm-sand' | 'midnight' | 'slate-pro' | 'custom'`), `bg_color`, `surface_color`, `ink_color`, `accent_color`.
2. **Contrato de Variables CSS**:
   - Inyecta en el elemento raíz (`<html>` o contenedor del tema) variables semánticas derivadas de `institution_settings` con fallback a los valores oficiales de Nexus:
     - `--nexus-bg`: `bg_color` (fallback `#F3F5F9`)
     - `--nexus-surface`: `surface_color` (fallback `#FFFFFF`)
     - `--nexus-ink`: `ink_color` (fallback `#090B0F`)
     - `--nexus-accent`: `accent_color` (fallback `#D97706`)
   - En componentes white-label (encabezado, botones primarios, badges de acento, certificados, páginas públicas), referencia estas variables CSS o clases mapeadas en `@theme` en lugar de valores hexadecimales rígidos.
3. **Garantía de Legibilidad**:
   - Al aplicar presets oscuros (`midnight`) o colores personalizados (`custom`), valida que el contraste entre `ink_color` y `bg_color`/`surface_color` cumpla al menos **4.5:1** en texto normal y **3:1** en controles, y ajusta automáticamente el color de texto sobre botones con `accent_color` para que nunca quede ilegible.
