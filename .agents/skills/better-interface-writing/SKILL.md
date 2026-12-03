---
name: better-interface-writing
description: >-
  Governs plain-language UX copy across labels, CTAs, errors, confirmations, empty states,
  and microcopy. Distilled from top GitHub interface-writing skills (jakubkrehel/better-writing,
  anthropics/frontend-design, taste-skill copy rules). Prevents internal engineering jargon from
  leaking into end-user screens and ensures every message guides the user forward.
---

# Better Interface Writing

Words in an interface exist for one reason: to help people understand where they are and what happens next. Copy is functional navigation, never decoration or marketing fluff.

> For Venezuelan academic/commercial terminology and Nexus-specific banned technical terms, also enforce [`nexus-product-ux-ve`](../nexus-product-ux-ve/SKILL.md).

---

## 1. Plain Human Language & Zero Internal Jargon

1. **Name things by what the user does, not how the system is built**:
   - Users manage *notificaciones*, not *configuración de webhooks*; they view *plan de estudios*, not *grafo DAG*; they download a *certificado verificable*, not *hash SHA-256*.
   - Never expose database tables, column names, RPCs, auth internals, constraints, or stack terms in any user-facing label, toast, or error message.
2. **Cut AI-slop & marketing puffery**:
   - Delete hollow slogans ("Potencia tu aprendizaje", "Lleva tu academia al siguiente nivel", "Revoluciona tu experiencia", "Todo en un solo lugar").
   - State the concrete capability, price, schedule, or next step in words a tired user grasps in five seconds.
3. **One vocabulary across the whole product**:
   - Pick one noun per concept and one verb per action, and keep it identical across menus, headings, buttons, and confirmation toasts.
   - If the button says **"Publicar"**, the toast says **"Publicado"**—never switch to "Activado" or "Guardado".
   - If an object is called **"Sección"**, do not rename it "Grupo" on the next screen.

---

## 2. Direct, Consistent Voice & Grammar

1. **Address the reader directly**:
   - Write in direct second person (**"tú"**) for instructions and guidance, never third-person ("el usuario debe...").
   - Avoid defensive first-person plural ("nosotros no pudimos") in errors; state the situation plainly and give the fix.
   - Never mix perspectives in the same flow (e.g., `"Mi cuenta"` next to `"Tu configuración"`).
2. **Sentence case & consistency**:
   - Use sentence case (`Guardar cambios`, `Nueva inscripción`) consistently across headings, tabs, buttons, and labels. Never mix `Guardar Cambios` beside `Descartar cambios`.
3. **Whole, localizable strings**:
   - Never concatenate translated fragments around variables (`"Tienes " + n + " mensajes"`). Always author complete message templates with placeholders and proper pluralization.
   - Format dates, numbers, and currencies using `Intl.DateTimeFormat` and `Intl.NumberFormat` with the user's locale (`es-VE`).

---

## 3. Buttons, Links & Settings

1. **Verb-first, specific CTAs (1–5 words)**:
   - Start buttons with a concrete action verb plus its object: **"Guardar cambios"**, **"Registrar asistencia"**, **"Enviar comprobante"**, **"Crear sección"**.
   - Never use vague buttons like **"OK"**, **"Aceptar"**, **"Enviar"**, **"Sí"**, **"No"**, or **"¡Vamos!"**.
   - Icon-only buttons must carry an `aria-label` naming the action (*"Eliminar evaluación"*), never the glyph (*"Ícono de papelera"*).
2. **Self-explanatory links**:
   - Links must make sense out of context: **"Ver requisitos del programa"**, never **"Haz clic aquí"** or multiple bare **"Ver más"** links on the same page.
3. **Toggles describe the ON state**:
   - Label switches for what happens when enabled: **"Enviar recordatorios de clase"**, never negative double-negatives like **"No enviar recordatorios"**.
   - Link directly to a referenced setting instead of writing breadcrumb trails (*"Ve a Configuración > Notificaciones > Correo"*).

---

## 4. Errors, Destructive Actions & Empty States

1. **Errors explain what broke and how to fix it—beside the field**:
   - Never blame the user, never apologize, never use **"Ups"**, **"¡Algo salió mal!"**, or exclamation marks (`!`).
   - Show known rules *before* input as concise helper text; when validation fails, give the exact recovery step:

   | Avoid | Use Instead |
   | --- | --- |
   | `Contraseña inválida` | `Usa al menos 8 caracteres para tu contraseña` |
   | `Fecha incorrecta` | `Ingresa la fecha con formato DD/MM/AAAA` |
   | `¡Ups! Algo salió mal.` | `No se pudo guardar. Revisa tu conexión e intenta de nuevo.` |

2. **Undo beats confirmation; destructive confirmations state exact impact**:
   - For reversible actions (archiving, hiding, moving to trash), act immediately and offer **"Deshacer"** in the toast.
   - For irreversible or multi-user destructive actions (closing an academic record, deleting a section), confirm with:
     - **Title**: Action + exact object (`¿Eliminar la sección "Matemática I — Mañana"?`, never `¿Estás seguro?`).
     - **Body**: Exact consequence and item count that cannot be undone.
     - **Buttons**: Verb + object (`Eliminar sección`) and `Cancelar`.
3. **Empty states orient and point forward**:
   - Never leave a bare `"No hay datos"` or `"Sin resultados"`.
   - Standard empty state: what belongs in this space + one sentence explaining why it helps + one primary CTA button (*"Aún no hay evaluaciones · Crea las evaluaciones del período para comenzar a calificar · [Crear evaluación]"*).
   - Filtered empty state: repeat the active search/filter term and offer an immediate reset (*"No hay coincidencias para 'Física'. [Limpiar filtros]"*).
4. **Placeholders show realistic examples**:
   - Use realistic sample values (`maria.perez@correo.com`, `V-24.518.920`, `0414-5551234`), never instructions inside `placeholder`.

---

## 5. Pre-Ship Copy Audit

| Pattern Found | Fix |
| --- | --- |
| `Haz clic aquí` or repeated `Ver más` | Name the exact destination |
| `Ups`, `Algo salió mal`, or `!` in error text | State what failed + next step calmly |
| `OK`, `Aceptar`, `Sí`, `No` on dialog buttons | Use `Verb + Object` and `Cancelar` |
| `¿Estás seguro?` in confirmation modal | Name the action and exact record |
| `exitosamente` / `Por favor` in routine UI | Trim filler (`Cambios guardados`) |
| Toggle starting with `No ...` or `Desactivar ...` | Describe the active ON state |
| Technical jargon (`DAG`, `RPC`, `SHA-256`, `SQL`) | Replace with plain user language |
