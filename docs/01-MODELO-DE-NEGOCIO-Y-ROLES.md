# 01 — Modelo de Negocio Liceo Venezolano, Cobranza BCV y Matriz RBAC

> **Enfoque del Producto**: **Nexus** es una plataforma integral de gestión escolar (**ERP Académico + Planillas Tipo Excel + Portal Familiar y Cobranza BCV**) diseñada para **Liceos Venezolanos de Educación Media General (1ro a 5to Año)**. Sustituye las hojas de Excel dispersas, los grupos de WhatsApp y los procesos manuales de control de estudios y taquilla por una instancia unificada de **5 roles** (`super_admin`, `coordinator`, `instructor`, `guardian`, `student`), calificación en **escala oficial 01–20 por Lapsos (1, 2 y 3)**, **Planillas Interactivas (`NexusDataGrid`)** y **Boletas/Constancias verificables por QR**.

---

## 1. Propuesta de Valor y Evolución frente al Modelo Tradicional

```mermaid
flowchart TB
    subgraph Tradicional["Gestion Escolar Manual (Excel + WhatsApp + Talonarios)"]
        T1["Hojas de Excel sueltas por docente y sin auditoria"]
        T2["Comprobantes de Pago Movil y Zelle perdidos en chats"]
        T3["Calculo manual de Lapsos, aproximaciones y boletas en Word"]
    end

    subgraph Generico["LMS / ERP Generico Extranjero"]
        G1["Escala 0-100 y ventas por curso aislado tipo bootcamp"]
        G2["Sin Rol Representante para nucleos familiares ni hermanos"]
        G3["Sin tasa BCV diaria ni metodos de pago venezolanos"]
    end

    subgraph Nexus["NEXUS (ERP Liceo Venezolano + Planillas Excel)"]
        N1["Matricula por Ano y Seccion (1ro a 5to Ano, 9 a 12 materias)"]
        N2["Evaluacion por Lapsos 1-3 en Escala 01-20 con aproximacion oficial"]
        N3["Planillas tipo Excel editables, exportables (.xlsx/.csv/PDF) y compartibles"]
        N4["Taquilla BCV: Inscripcion y Mensualidades en USD/Bs (Pago Movil, Zelle, Binance)"]
        N5["Portal Representante y Boletas/Constancias QR con Hash SHA-256"]
    end

    Tradicional -->|"Digitaliza sin friccion"| Nexus
    Generico -->|"Adapta al marco VE"| Nexus
```

---

## 2. Modelo Operativo Académico y Financiero (Liceo Venezolano)

### 2.1 Estructura Escolar (Años, Secciones, Lapsos y Escala 01–20)
1. **Año Escolar y Lapsos (`academic_terms` + `academic_lapsos`)**:
   - Cada año escolar (ej. `2026-2027`) se divide oficialmente en **3 Lapsos (Momentos Pedagógicos)** más un período de **Revisión / Reparación**.
   - Cada lapso tiene fechas de apertura, registro de notas, cierre de acta y bloqueo inmutable (`closed`).
2. **Matrícula por Año y Sección (`grade_levels` + `sections` + `section_subjects`)**:
   - El estudiante se inscribe en un **Año de Media General** (`1er Año` a `5to Año`) y una **Sección** específica (ej. `3er Año B`, con un **Docente Guía** asignado).
   - Al inscribirse en la sección, queda vinculado automáticamente a sus **9 a 12 asignaturas simultáneas** (`section_subjects`), manteniendo también compatibilidad con cursos extracurriculares o nivelaciones individuales.
3. **Escala Oficial `01–20` y Aproximación**:
   - Todas las evaluaciones, planillas docentes, promedios de lapso y definitivas anuales operan en **escala 01–20** (nota mínima aprobatoria `10.00` puntos, con aproximación oficial desde `.50` al entero superior en el cierre definitivo).
   - El porcentaje mínimo de asistencia institucional (ej. `75%` u `80%`) se controla por sesión y puede ser justificado por el Representante o Coordinación con soporte documental.

### 2.2 Cobranza Escolar Indexada a Tasa BCV y Flujo de Taquilla
El modelo financiero reemplaza la compra de cursos sueltos por la gestión recurrente de **Matrícula Escolar y Solvencia Familiar**:
1. **Conceptos Facturables (`tuition_plans` / `tuition_invoices` / `orders`)**:
   - **Inscripción Anual y Seguro Escolar**: Cargo único de inicio de año escolar por estudiante.
   - **Mensualidades (Septiembre a Julio/Agosto)**: Cuotas mensuales por representado con soporte de **descuentos por hermanos** y **becas o exoneraciones** aprobadas por Dirección (`super_admin`).
   - **Derechos de Revisión / Constancias Especiales / Cursos Complementarios**: Conceptos adicionales gestionados desde el mismo libro de taquilla.
2. **Tasa Oficial BCV y Métodos de Pago Venezolanos**:
   - La tabla **`bcv_exchange_rates`** registra la tasa oficial diaria (USD/Bs.) para calcular automáticamente el monto equivalente en Bolívares al momento de emitir o pagar una mensualidad.
   - Métodos soportados en taquilla y portal familiar (`payment_method`):
     - **Pago Móvil** (`pago_movil`): Registro con banco emisor, teléfono, fecha y los últimos 4–8 dígitos de referencia.
     - **Transferencia Bancaria Nacional en Bs.** (`transferencia_bs`).
     - **Zelle** (`zelle`) y **Binance Pay / USDT** (`binance`).
     - **Efectivo en Taquilla** (`efectivo`, divisas o bolívares) y **Beca / Exoneración** (`scholarship`).
   - **Aprobación en 1 Clic sin WhatsApp**: El Representante (`guardian`) reporta su pago y adjunta el comprobante desde su portal; el estado pasa a `under_review` hasta que Administración valida la referencia en Caja/Tesorería, actualizando la solvencia familiar al instante.

### 2.3 Planillas Inteligentes Tipo Excel (`NexusDataGrid`) y Documentos QR
1. **Planillas Operativas Tipo Excel (`data_grids` + `grid_cell_feedback`)**:
   - Sustituyen el Excel local para carga rápida de notas por lapso, control diario de asistencia, sábana de calificaciones por sección y seguimiento de solvencias.
   - Permiten navegación por teclado (`Tab`, `Enter`, flechas), fijación de cabecera y columna de estudiante (`sticky`), cálculo en vivo, guardado optimista en lote, **comentarios/feedback por celda o fila** (`internal` para personal o `family` para representante/estudiante), exportación real a **`.xlsx`**, **`.csv` (UTF-8 BOM)** y **PDF**, y **enlaces compartidos (`/s/[token]`)** con control de vigencia y permisos (`read` o `feedback`).
2. **Boletas y Constancias Verificables por QR (`certificates`)**:
   - Generación automática de **Boletas Consolidadas de Lapso**, **Constancias de Estudio** y **Constancias de Conducta** firmadas con código único, QR vectorial (`CertificateQrSvg`) y hash SHA-256 verificable públicamente en `/verify/[code]`.

---

## 3. Arquitectura de Roles y Permisos (RBAC Multi-Rol — 5 Roles)

El sistema unifica la operación del liceo en una sola instancia con **5 roles** (`app_role`):

```mermaid
flowchart TD
    SA["Direccion / Super Admin (super_admin)<br/>Gobierno Total, Taquilla BCV, Configuracion, Roles y Auditoria"]
    CO["Coordinacion / Control de Estudios (coordinator)<br/>Anos, Secciones, Lapsos, Planillas, Actas, Justificaciones y Alertas"]
    IN["Docente / Instructor (instructor)<br/>Planillas de sus Materias, Asistencia, Evaluaciones 01-20 y Feedback"]
    GU["Representante Legal (guardian)<br/>Nucleo Familiar (1 o varios hijos), Notas, Asistencia, Pagos BCV y Boletas"]
    ST["Estudiante (student)<br/>Horario, Notas 01-20, Asistencia, Entregas, XP/Rachas y Constancias"]

    SA -->|"Supervisa administracion y finanzas"| CO
    CO -->|"Asigna secciones, materias y lapsos"| IN
    IN -->|"Carga notas, asistencia y observaciones"| ST
    CO -->|"Audita actas y justifica inasistencias"| ST
    GU -->|"Representa, consulta boletas y paga mensualidades BCV"| ST
```

### 3.1 Matriz Detallada de Permisos por Dominio

| Dominio / Funcionalidad | `super_admin` | `coordinator` | `instructor` | `guardian` | `student` |
| :--- | :-: | :-: | :-: | :-: | :-: |
| **1. IAM, Sede y Núcleo Familiar** | | | | | |
| Gestionar roles, equipo e identidad (`institution_settings`) | Total | Lectura / Apoyo | Sin acceso | Sin acceso | Sin acceso |
| Vincular representantes con representados (`student_guardians`) | Total | Total | Sin acceso | Solo sus representados | Sin acceso |
| Ver directorio de docentes, secciones y alumnos | Total | Total | Sus secciones asignadas | Solo sus representados | Solo su perfil |
| **2. Estructura Escolar (Años, Secciones, Lapsos)** | | | | | |
| Gestionar años escolares, `grade_levels` y `academic_lapsos` | Total | Total | Lectura | Lectura | Lectura |
| Crear secciones (`sections`), docente guía y materias (`section_subjects`) | Total | Total | Sus asignaturas | Secciones de sus hijos | Su sección |
| Gestionar módulos, guías y recursos de clase (`lessons`) | Total | Total | Sus materias asignadas | Lectura (hijos) | Si está matriculado |
| **3. Taquilla BCV, Mensualidades y Matrículas** | | | | | |
| Actualizar tasa oficial BCV (`bcv_exchange_rates`) | Total | Si autorizado | Sin acceso | Lectura | Lectura |
| Emitir mensualidades, becas y exoneraciones (`tuition_invoices`) | Total | Lectura | Sin acceso | Sus representados | Solo consulta |
| Reportar Pago Móvil / Transferencia / Zelle / Binance | Registra taquilla | Sin acceso | Sin acceso | Sus representados | Sin acceso (o si es mayor autorizado) |
| Aprobar comprobantes de pago y procesar reembolsos | Total | Si autorizado | Sin acceso | Sin acceso | Sin acceso |
| Matricular o retirar estudiantes en secciones | Total | Total | Sin acceso | Sin acceso | Sin acceso |
| **4. Planillas Excel (`NexusDataGrid`), Notas 01–20 y Actas** | | | | | |
| Configurar rubros y pesos por lapso ($\sum = 100\%$) | Total | Total | Sus materias activas | Lectura (hijos) | Sus materias |
| Cargar notas `01–20` y asistencia en Planillas (`data_grids`) | Total | Total | Sus materias activas | Solo lectura (boleta) | Solo lectura (propias) |
| Exportar `.xlsx`/`.csv`/PDF y crear enlaces (`/s/[token]`) | Total | Total | Sus planillas | Descarga boletas | Descarga boletas |
| Comentar celdas/filas (`grid_cell_feedback`) | Total | Total | Sus planillas | Solo hilos `family` | Lectura hilos `family` |
| Aprobar justificaciones de inasistencia (`excused`) | Total | Total | Puede solicitar | Puede solicitar con soporte | Puede solicitar |
| Cerrar Lapso/Acta (`status = closed`) y aprobar Rectificaciones | Total | Total | Solicitar cierre/rectif. | Sin acceso | Sin acceso |
| **5. Boletas QR, Constancias y Gamificación** | | | | | |
| Emitir y revocar Boletas de Lapso y Constancias QR | Total | Emisión | Lectura sus alumnos | Descarga (si solvente/regla) | Descarga propias |
| Ganar XP, mantener rachas y ver ranking estudiantil | Sin acceso (oculto) | Sin acceso (oculto) | Sin acceso (oculto) | Progreso de sus hijos | Propio / Sección |

---

## 4. Navegación Compacta por Rol (Sidebar Rediseñado)

Para evitar menús saturados o enlaces redundantes en `NexusAppShell`, cada rol visualiza únicamente **4 a 6 accesos directos** en su barra lateral (y dock móvil adaptado), mientras que **Perfil**, **Ayuda** e **Identidad/Tema** se centralizan en el menú de cuenta superior:

| Rol | Enlaces Directos del Sidebar (4–6 ítems) | Reglas de Visibilidad UI |
| :--- | :--- | :--- |
| **`super_admin` / `coordinator`** | `Inicio`, `Planillas`, `Secciones y Lapsos`, `Caja BCV`, `Sede y Equipo` | Oculta XP/rachas; unifica usuarios, roles e identidad institucional bajo `/admin`. |
| **`instructor`** | `Inicio`, `Mis Planillas`, `Observaciones` | Enfoque directo en toma de asistencia, carga 01–20 tipo Excel y feedback por celda/fila; oculta XP/rachas. |
| **`guardian`** | `Resumen`, `Notas y Asistencia`, `Pagos BCV`, `Constancias QR` | Selector rápido de representados (hermanos), resumen de solvencia en USD/Bs y descarga directa de boletas. |
| **`student`** | `Resumen`, `Notas y Asistencia`, `Constancias QR` *(+ Aula/Retos)* | Muestra progreso académico en escala 01–20, tareas, asistencia y gamificación estudiantil. |

---

## 5. Indicadores Clave de Gestión Escolar (KPIs)

El módulo `analytics` consolida métricas operativas reales para Dirección y Coordinación:

1. **KPIs Académicos (Dirección, Coordinación y Docentes)**:
   - **Rendimiento por Año/Sección y Lapso**: Promedio general en escala `01–20` y porcentaje de aprobados ($\ge 10.00$ pts).
   - **Alerta Temprana de Riesgo Escolar**: Estudiantes con promedio parcial $< 10.00$ pts en 2 o más asignaturas o asistencia cercana al mínimo institucional.
   - **Cumplimiento de Planillas y Retroalimentación**: Planillas publicadas vs. pendientes al cierre de lapso y observaciones docentes atendidas.
2. **KPIs Administrativos y de Taquilla BCV (Dirección)**:
   - **Índice de Solvencia Mensual**: % de representados solventes vs. mora por año/sección en USD y Bs. (tasa BCV del día).
   - **SLA de Conciliación de Taquilla**: Tiempo promedio de validación de comprobantes Pago Móvil, Transferencias y Zelle.
   - **Retención Escolar Interanual**: Continuidad de matrícula entre lapsos y años escolares consecutivos.
