---
name: nexus-sheets-reporting
description: >-
  Governs automated Google Sheets reporting, schema enforcement, dynamic KPI formulas,
  conditional status badges, and incremental audit logging for Nexus via the installed `gsheets` CLI.
  Use when creating, updating, formatting, auditing, or appending rows to Nexus tracking workbooks
  (`Funcionalidades`, `Queries_y_RPCs`, `Registro_de_Pruebas`, and `Indices_y_Mejoras`).
---

# Nexus Google Sheets Reporting & Audit Automation

Esta skill estandariza la creación, actualización incremental, formateo visual y auditoría de reportes operativos de **Nexus** en Google Sheets utilizando exclusivamente la CLI instalada `gsheets` (ver [skill base `gsheets`](C:\Users\gabri\.gemini\config\plugins\gsheets\skills\gsheets\SKILL.md)).

> Regla de alineación: Sigue siempre [`nexus-deductive-verification`](../nexus-deductive-verification/SKILL.md) (nunca marques `COMPLETADO` ni `PASS` sin evidencia empírica verificada) y la política **Zero-Emoji** de [`nexus-ui-design-system`](../nexus-ui-design-system/SKILL.md) (cero emojis en encabezados, estados, notas o etiquetas).

---

## 1. Arquitectura de Hojas y Layout sin Colisiones

El libro maestro de seguimiento de Nexus utiliza **cuatro pestañas estándar** con nombres sin espacios (compatibles con rangos A1 sin comillas extra):

1. `Funcionalidades`
2. `Queries_y_RPCs`
3. `Registro_de_Pruebas`
4. `Indices_y_Mejoras`

### Regla de Layout (Tabla Contigua en `A1` + Bloque KPI Lateral)
- **La tabla de datos siempre inicia en la fila 1 (`A1`)** y ocupa columnas contiguas (ej. `A:I` o `A:H`).
- **Deja al menos 1 columna vacía separadora** (ej. columna `J`) antes de colocar el **Bloque KPI Dinámico** (ej. `K1:M8`).
- **Por qué**: Permite que `gsheets mutate append SPREADSHEET_ID 'Tab!A1' ...`, `gsheets mutate freeze ... --rows 1 --cols 1`, `gsheets mutate sort` y `gsheets mutate add-table` operen sobre la tabla sin sobrescribir ni desplazar las fórmulas resumen.

---

## 2. Esquemas Estándar de las 4 Pestañas

### 2.1 `Funcionalidades` (Tabla `A:I`, KPIs en `K1:M8`)
Rastrea cada capacidad del ERP Académico y LMS Comercial por módulo (`iam`, `catalog`, `commerce`, `academic-erp`, `gamification`, `certificates`, `analytics`).

| Col | Encabezado | Valores / Formato Permitido |
| :--- | :--- | :--- |
| `A` | `ID` | `FEAT-001`, `FEAT-002`... |
| `B` | `Modulo` | `iam` \| `catalog` \| `commerce` \| `academic-erp` \| `gamification` \| `certificates` \| `analytics` |
| `C` | `Fase` | `Fase 1` .. `Fase 6` |
| `D` | `Funcionalidad` | Descripción concisa en español (sin comas sin escapar) |
| `E` | `Rol_Principal` | `super_admin` \| `coordinator` \| `instructor` \| `student` \| `Todos` |
| `F` | `Estado` | `PENDIENTE` \| `EN PROGRESO` \| `BLOQUEADO` \| `COMPLETADO` |
| `G` | `Ruta_o_Archivo` | Ruta relativa en `src/modules/...` o `src/app/...` |
| `H` | `Evidencia_Verificada` | Hecho real comprobado (ej. `tsc OK + RPC probada en Supabase`) |
| `I` | `Actualizado_ISO` | `YYYY-MM-DD` |

**Bloque KPI lateral (`K1:M8`)**:
- `K1:M1`: `Metricas Funcionalidades` | `Valor` | `Porcentaje`
- `K2:M2`: `Total Funcionalidades` | `=COUNTA(A2:A1000)` | `100%` (`1`)
- `K3:M3`: `Completadas` | `=COUNTIF(F2:F1000,"COMPLETADO")` | `=IFERROR(L3/$L$2,0)`
- `K4:M4`: `En Progreso` | `=COUNTIF(F2:F1000,"EN PROGRESO")` | `=IFERROR(L4/$L$2,0)`
- `K5:M5`: `Bloqueadas` | `=COUNTIF(F2:F1000,"BLOQUEADO")` | `=IFERROR(L5/$L$2,0)`
- `K6:M6`: `Pendientes` | `=COUNTIF(F2:F1000,"PENDIENTE")` | `=IFERROR(L6/$L$2,0)`

### 2.2 `Queries_y_RPCs` (Tabla `A:I`, KPIs en `K1:M7`)
Inventario de consultas Supabase, funciones `PL/pgSQL` (`RPC`), triggers y políticas RLS.

| Col | Encabezado | Valores / Formato Permitido |
| :--- | :--- | :--- |
| `A` | `ID` | `DB-001`, `DB-002`... |
| `B` | `Modulo` | `iam` \| `catalog` \| `commerce` \| `academic-erp` \| `gamification` \| `certificates` \| `analytics` |
| `C` | `Tipo_Objeto` | `RPC` \| `Query` \| `RLS_Policy` \| `Trigger` \| `Migration` |
| `D` | `Nombre_Objeto` | Ej. `close_cohort_acta`, `enrollments_select_own` |
| `E` | `Tabla_Objetivo` | Ej. `enrollments`, `xp_ledger`, `grade_rectifications` |
| `F` | `Estado_BD_Real` | `BORRADOR_SQL` \| `APLICADO_VERIFICADO` \| `FALLA_RLS` \| `DEPRECADO` |
| `G` | `Archivo_Fuente` | Ej. `supabase/migrations/0003_academic_erp.sql` |
| `H` | `Invariante_Cubierto` | Ej. `Suma pesos 100.00%` / `Idempotencia XP` |
| `I` | `Verificado_ISO` | `YYYY-MM-DD` |

**Bloque KPI lateral (`K1:M6`)**:
- `Total Objetos`: `=COUNTA(A2:A1000)`
- `Aplicados y Verificados`: `=COUNTIF(F2:F1000,"APLICADO_VERIFICADO")` (`=IFERROR(L3/$L$2,0)`)
- `Borradores SQL Locales`: `=COUNTIF(F2:F1000,"BORRADOR_SQL")` (`=IFERROR(L4/$L$2,0)`)
- `Fallas RLS`: `=COUNTIF(F2:F1000,"FALLA_RLS")` (`=IFERROR(L5/$L$2,0)`)

### 2.3 `Registro_de_Pruebas` (Tabla `A:H`, KPIs en `J1:L7`)
Bitácora inmutable de ejecuciones reales de pruebas (solo append, nunca reescribir historial previo).

| Col | Encabezado | Valores / Formato Permitido |
| :--- | :--- | :--- |
| `A` | `Test_ID` | `TST-001`, `TST-002`... |
| `B` | `Fecha_ISO` | `YYYY-MM-DD HH:MM` |
| `C` | `Modulo` | `iam` \| `catalog` \| `commerce` \| `academic-erp` \| `gamification` \| `certificates` \| `analytics` \| `core` |
| `D` | `Tipo_Prueba` | `Typecheck` \| `Unit` \| `Integration` \| `SQL_RLS` \| `E2E_Browser` \| `Build` |
| `E` | `Caso_o_Comando` | Comando exacto o caso probado |
| `F` | `Resultado` | `PASS` \| `FAIL` \| `BLOCKED` \| `SKIPPED` |
| `G` | `Evidencia_Real` | Salida observada resumida (exit code, filas reales, error exacto) |
| `H` | `Ejecutado_Por` | `Agent` \| `QA` \| `Developer` |

**Bloque KPI lateral (`J1:L6`)**:
- `Total Ejecuciones`: `=COUNTA(A2:A2000)`
- `PASS`: `=COUNTIF(F2:F2000,"PASS")` (`=IFERROR(K3/$K$2,0)`)
- `FAIL`: `=COUNTIF(F2:F2000,"FAIL")` (`=IFERROR(K4/$K$2,0)`)
- `BLOCKED`: `=COUNTIF(F2:F2000,"BLOCKED")` (`=IFERROR(K5/$K$2,0)`)

### 2.4 `Indices_y_Mejoras` (Tabla `A:H`, KPIs en `J1:L7`)
Registro de índices PostgreSQL, optimizaciones de rendimiento, accesibilidad y deuda técnica.

| Col | Encabezado | Valores / Formato Permitido |
| :--- | :--- | :--- |
| `A` | `ID` | `IMP-001`, `IMP-002`... |
| `B` | `Categoria` | `Indice_SQL` \| `Rendimiento_UI` \| `Seguridad_RLS` \| `Arquitectura` \| `UX_Responsive` |
| `C` | `Prioridad` | `P0` \| `P1` \| `P2` |
| `D` | `Objetivo` | Tabla, índice o componente (ej. `idx_xp_ledger_user_event`) |
| `E` | `Descripcion_Mejora` | Cambio propuesto y justificación técnica |
| `F` | `Estado` | `PROPUESTO` \| `EN PROGRESO` \| `APLICADO` \| `DESCARTADO` |
| `G` | `Impacto_Esperado` | Ej. `Evita seq scan en leaderboard de cohorte` |
| `H` | `Actualizado_ISO` | `YYYY-MM-DD` |

**Bloque KPI lateral (`J1:L6`)**:
- `Total Items`: `=COUNTA(A2:A1000)`
- `Aplicados`: `=COUNTIF(F2:F1000,"APLICADO")` (`=IFERROR(K3/$K$2,0)`)
- `Criticos P0 Abiertos`: `=COUNTIFS(C2:C1000,"P0",F2:F1000,"<>APLICADO",F2:F1000,"<>DESCARTADO")`
- `Propuestos`: `=COUNTIF(F2:F1000,"PROPUESTO")` (`=IFERROR(K5/$K$2,0)`)

---

## 3. Estándar Visual Nexus para Hojas (Zero-Emoji + Paleta Oficial)

1. **Encabezados de Tabla (`row 0 -> 1`) y Encabezados KPI**:
   - Fondo Obsidian Ink `#090B0F`, texto Luminous Alabaster `#F3F5F9`, negrita, centrado y ajuste de texto (`--wrap`).
   - Inmovilizar fila de encabezado y columna de ID (`--rows 1 --cols 1`).
2. **Badges Condicionales por Estado (`gsheets mutate conditional-format`)**:
   - Usar `--condition "TEXT_CONTAINS"` con colores de fondo suaves y legibles:
     - **Positivo (`COMPLETADO`, `APLICADO_VERIFICADO`, `PASS`, `APLICADO`)**: `#DCFCE7`
     - **Atención / En curso (`EN PROGRESO`, `BORRADOR_SQL`, `P1`)**: `#FEF3C7`
     - **Alerta / Bloqueo (`BLOQUEADO`, `FALLA_RLS`, `FAIL`, `P0`)**: `#FEE2E2`
     - **Neutro (`PENDIENTE`, `PROPUESTO`, `SKIPPED`, `BLOCKED`)**: `#F1F5F9`
3. **Validación de Datos (`gsheets mutate data-validation`)**:
   - Aplicar listas desplegables estrictas sobre la columna de estado de cada pestaña para evitar erratas que rompan los `COUNTIF`.
4. **Gráficos Ejecutivos (`gsheets mutate add-chart`)**:
   - Usar únicamente tipos soportados de forma confiable: `BAR`, `LINE` o `AREA` (evitar `PIE`).
   - Anclar con `--overlay --anchor-col 10 --anchor-row 9` debajo del bloque KPI lateral, usando la paleta Nexus (`--colors "#090B0F,#D97706,#64748B"`).

---

## 4. Flujo Operativo con la CLI `gsheets`

### Paso 1: Inspección obligatoria antes de escribir
```powershell
gsheets readonly info SPREADSHEET_ID --json
gsheets readonly list-sheets SPREADSHEET_ID --json
gsheets readonly read SPREADSHEET_ID 'Funcionalidades!A1:I50' --json
```
- **Regla de rango estrecho**: Nunca sobrescribas una pestaña completa para añadir o actualizar unas pocas filas; destruirías fórmulas y formatos existentes.

### Paso 2: Inicialización de libro nuevo (solo si no existe)
```powershell
gsheets mutate create --title "Nexus - Seguimiento Maestro"
# Renombrar Sheet 1 inicial (--sheet-id 0) y crear las otras 3 pestañas
gsheets mutate rename-sheet SPREADSHEET_ID --sheet-id 0 --title "Funcionalidades"
gsheets mutate add-sheet SPREADSHEET_ID --title "Queries_y_RPCs"
gsheets mutate add-sheet SPREADSHEET_ID --title "Registro_de_Pruebas"
gsheets mutate add-sheet SPREADSHEET_ID --title "Indices_y_Mejoras"
```
- Obtén los `sheetId` numéricos reales con `gsheets readonly list-sheets SPREADSHEET_ID --json` antes de formatear.

### Paso 3: Escritura inicial de encabezados y KPIs vía `batch`
Usa `gsheets mutate batch SPREADSHEET_ID -f requests.json` cuando escribas encabezados y fórmulas KPI en una sola operación atómica.
- **CRÍTICO**: En `requests.json`, el campo obligatorio es `"data"` (matriz 2D `[[...]]`), **nunca** `"values"`.

```json
[
  {
    "op": "write",
    "range": "Funcionalidades!A1:I1",
    "data": [["ID", "Modulo", "Fase", "Funcionalidad", "Rol_Principal", "Estado", "Ruta_o_Archivo", "Evidencia_Verificada", "Actualizado_ISO"]]
  },
  {
    "op": "write",
    "range": "Funcionalidades!K1:M6",
    "data": [
      ["Metricas Funcionalidades", "Valor", "Porcentaje"],
      ["Total Funcionalidades", "=COUNTA(A2:A1000)", "1"],
      ["Completadas", "=COUNTIF(F2:F1000,\"COMPLETADO\")", "=IFERROR(L3/$L$2,0)"],
      ["En Progreso", "=COUNTIF(F2:F1000,\"EN PROGRESO\")", "=IFERROR(L4/$L$2,0)"],
      ["Bloqueadas", "=COUNTIF(F2:F1000,\"BLOQUEADO\")", "=IFERROR(L5/$L$2,0)"],
      ["Pendientes", "=COUNTIF(F2:F1000,\"PENDIENTE\")", "=IFERROR(L6/$L$2,0)"]
    ]
  }
]
```

### Paso 4: Formateo, congelado, validación y badges condicionales
Ejemplo sobre `Funcionalidades` (reemplaza `SHEET_ID` con el entero devuelto por `list-sheets`):

```powershell
# Encabezado de tabla (A1:I1) y encabezado KPI (K1:M1) en Obsidian Ink
gsheets mutate format SPREADSHEET_ID --sheet-id SHEET_ID --start-row 0 --end-row 1 --start-col 0 --end-col 9 --bold --align CENTER --bg-color "#090B0F" --fg-color "#F3F5F9" --wrap
gsheets mutate format SPREADSHEET_ID --sheet-id SHEET_ID --start-row 0 --end-row 1 --start-col 10 --end-col 13 --bold --align CENTER --bg-color "#090B0F" --fg-color "#F3F5F9" --wrap

# Congelar fila 1 y columna A; ajustar anchos y bordes
gsheets mutate freeze SPREADSHEET_ID --sheet-id SHEET_ID --rows 1 --cols 1
gsheets mutate autosize SPREADSHEET_ID --sheet-id SHEET_ID --start-col 0 --end-col 13
gsheets mutate borders SPREADSHEET_ID --sheet-id SHEET_ID --style SOLID --color "#CBD5E1"

# Dropdown estricto en Estado (F2:F1000)
gsheets mutate data-validation SPREADSHEET_ID 'Funcionalidades!F2:F1000' --values "PENDIENTE,EN PROGRESO,BLOQUEADO,COMPLETADO"

# Badges condicionales en columna Estado (indice col 5..6)
gsheets mutate conditional-format SPREADSHEET_ID --sheet-id SHEET_ID --start-row 1 --end-row 1000 --start-col 5 --end-col 6 --condition "TEXT_CONTAINS" --value "COMPLETADO" --color "#DCFCE7"
gsheets mutate conditional-format SPREADSHEET_ID --sheet-id SHEET_ID --start-row 1 --end-row 1000 --start-col 5 --end-col 6 --condition "TEXT_CONTAINS" --value "EN PROGRESO" --color "#FEF3C7"
gsheets mutate conditional-format SPREADSHEET_ID --sheet-id SHEET_ID --start-row 1 --end-row 1000 --start-col 5 --end-col 6 --condition "TEXT_CONTAINS" --value "BLOQUEADO" --color "#FEE2E2"
gsheets mutate conditional-format SPREADSHEET_ID --sheet-id SHEET_ID --start-row 1 --end-row 1000 --start-col 5 --end-col 6 --condition "TEXT_CONTAINS" --value "PENDIENTE" --color "#F1F5F9"
```

### Paso 5: Alta incremental de filas (`append`) y actualización puntual
- **Para agregar nuevos registros** sin tocar filas existentes ni KPIs:
```powershell
gsheets mutate append SPREADSHEET_ID 'Registro_de_Pruebas!A1' "TST-014,2026-12-03 10:15,academic-erp,SQL_RLS,Verificar suma weight_pct = 100.00%,PASS,Trigger rechazo suma 95% con SQLSTATE P0001,Agent"
```
- **Escape obligatorio**: Si un texto contiene una coma real, escápala como `\,` en `write`/`append`, o usa `mutate batch` con arreglo JSON (`"data": [[...]]`) para evitar errores de separación CSV.
- **Para actualizar una fila existente** (ej. cambiar `Estado` y `Evidencia_Verificada` de `FEAT-004` en fila 5): lee primero la fila para confirmar el número exacto y escribe solo `Funcionalidades!F5:I5`.

### Paso 6: Verificación empírica post-escritura (Obligatoria)
Antes de reportar que el reporte quedó actualizado:
1. Verifica fórmulas sin errores (`#REF!`, `#NAME?`, `#VALUE!`, `#DIV/0!`, `#N/A`):
   ```powershell
   gsheets readonly read SPREADSHEET_ID 'Funcionalidades!K1:M6' --value-render-option FORMULA --json
   gsheets readonly inspect-cell SPREADSHEET_ID 'Funcionalidades!L3' --json
   ```
2. Exporta una vista visual cuando hayas aplicado formato o gráficos nuevos:
   ```powershell
   gsheets readonly export SPREADSHEET_ID ./scratch/sheet_preview.png --format png --page 1
   ```

---

## 5. Prohibiciones y Seguridad Operativa

1. **Cero comandos destructivos sin confirmación explícita**: Nunca ejecutes `mutate delete`, `mutate delete-sheet`, `mutate delete-rows`, `mutate delete-cols` ni `mutate clear` sin autorización directa del usuario.
2. **Privacidad del documento**: Nunca compartas un spreadsheet con enlaces públicos ni permisos de organización (`share`) salvo instrucción explícita del usuario.
3. **Prohibido raspar URLs web**: Nunca uses `search_web` ni scrapers HTTP sobre `docs.google.com/spreadsheets/...`; usa exclusivamente `gsheets readonly`.
4. **Cero datos inventados**: Cada fila en `Registro_de_Pruebas` y cada `COMPLETADO` / `APLICADO_VERIFICADO` debe corresponder a una salida real observada en terminal, Supabase o navegador.
