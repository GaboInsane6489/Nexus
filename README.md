<div align="center">

<img src="./docs/assets/readme/hero-banner.svg" alt="NEXUS Enterprise Hybrid Platform — LMS Comercial + ERP Académico" width="100%" />

<br />
<br />

<p>
  <img src="https://img.shields.io/badge/NEXT.JS-15.5_APP_ROUTER-06080E?style=for-the-badge&logo=next.js&logoColor=00F5D4&labelColor=0B101B" alt="Next.js 15.5" />
  <img src="https://img.shields.io/badge/REACT-19_SERVER_COMPONENTS-06080E?style=for-the-badge&logo=react&logoColor=38BDF8&labelColor=0B101B" alt="React 19" />
  <img src="https://img.shields.io/badge/TYPESCRIPT-5.8_STRICT-06080E?style=for-the-badge&logo=typescript&logoColor=A855F7&labelColor=0B101B" alt="TypeScript Strict" />
  <img src="https://img.shields.io/badge/TAILWIND-V4_WHITE_LABEL-06080E?style=for-the-badge&logo=tailwindcss&logoColor=00E676&labelColor=0B101B" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/SUPABASE-POSTGRESQL_17_RLS-06080E?style=for-the-badge&logo=supabase&logoColor=00E676&labelColor=0B101B" alt="Supabase PostgreSQL 17" />
  <img src="https://img.shields.io/badge/ZOD-SCHEMA_VALIDATION-06080E?style=for-the-badge&logo=zod&logoColor=FFB800&labelColor=0B101B" alt="Zod Validation" />
  <img src="https://img.shields.io/badge/UI_POLICY-ZERO_EMOJI_SVG-06080E?style=for-the-badge&color=FF2A85&labelColor=0B101B" alt="Zero Emoji SVG Policy" />
</p>

<p>
  <a href="#arquitectura-de-5-niveles"><strong>Arquitectura DDD</strong></a>
  &nbsp;&nbsp;&bull;&nbsp;&nbsp;
  <a href="#roles-y-control-de-acceso"><strong>Roles RBAC</strong></a>
  &nbsp;&nbsp;&bull;&nbsp;&nbsp;
  <a href="#motores-e-invariantes"><strong>Motores e Invariantes</strong></a>
  &nbsp;&nbsp;&bull;&nbsp;&nbsp;
  <a href="#sistema-visual-y-white-label"><strong>Identidad Visual</strong></a>
  &nbsp;&nbsp;&bull;&nbsp;&nbsp;
  <a href="#mapa-de-rutas-y-api-v1"><strong>Rutas y API</strong></a>
  &nbsp;&nbsp;&bull;&nbsp;&nbsp;
  <a href="#despliegue-y-auditoria"><strong>Despliegue</strong></a>
</p>

<br />

<img src="./docs/assets/readme/divider-neon.svg" alt="Neon Divider" width="100%" />

</div>

<br />

<div align="center">

## VISION DEL PRODUCTO

**NEXUS** unifica en una sola instancia el rigor normativo de un **ERP Académico Universitario** (períodos lectivos, cohortes con control de cupos, matriz de asistencia ponderada, detección matemática de riesgo de deserción y cierre inmutable de actas) con la agilidad de un **LMS Comercial Gamificado** (checkout de pago único con cupones/becas, rutas curriculares DAG anti-ciclos, libro contable idempotente de experiencia XP y certificados verificables con **código QR nativo + firma SHA-256**).

</div>

<br />

<div align="center">

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./public/images/hero-academic-studio.jpg" alt="Nexus Hero Academic Studio" width="100%" />
      <br />
      <sub><strong>IDENTIDAD EDITORIAL</strong> &mdash; Hero Astrolabe &amp; Orbital Ticks adaptativos al tema activo</sub>
    </td>
    <td align="center" width="50%">
      <img src="./public/images/auth-atelier.jpg" alt="Nexus Auth Atelier Split Card" width="100%" />
      <br />
      <sub><strong>EXPERIENCIA SPLIT-CARD</strong> &mdash; Portales de acceso con trazado arquitectonico y contraste White-Label</sub>
    </td>
  </tr>
</table>

<br />

<img src="./docs/assets/readme/divider-neon.svg" alt="Neon Divider" width="100%" />

</div>

<br />

<div align="center" id="arquitectura-de-5-niveles">

## ARQUITECTURA DE 5 NIVELES (CLEAN DDD + DAG)

El código fuente aplica aislamiento estricto por dominio (**Feature-First DDD**). Ningún módulo de nivel superior o hermano puede saltarse las fachadas `index.ts`, y toda importación fluye estrictamente hacia niveles inferiores ($N \to N-k$).

<br />

<img src="./docs/assets/readme/architecture-layers.svg" alt="Arquitectura Modular Nexus de 5 Niveles" width="100%" />

<br />
<br />

<table>
  <thead>
    <tr>
      <th align="center">CAPA INTERNA</th>
      <th align="left">RESPONSABILIDAD TECNICA</th>
      <th align="left">REGLA DE ACOPLAMIENTO</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center"><code>domain/</code></td>
      <td>Entidades puras, reglas determinísticas y errores tipados de negocio</td>
      <td>Cero dependencias de React, Next.js o Supabase</td>
    </tr>
    <tr>
      <td align="center"><code>application/</code></td>
      <td>Esquemas <code>zod</code> compartidos y contratos de entrada/salida</td>
      <td>Solo importa <code>domain/</code> y <code>zod</code></td>
    </tr>
    <tr>
      <td align="center"><code>infrastructure/</code></td>
      <td>Queries con proyección explícita y mutaciones transaccionales RPC</td>
      <td>Exclusivo de servidor (<code>'use server'</code>); prohibido <code>.select('*')</code></td>
    </tr>
    <tr>
      <td align="center"><code>presentation/</code></td>
      <td>Server Actions con <code>ActionResult&lt;T&gt;</code> y vistas React con <code>useOptimistic</code></td>
      <td>Consume <code>domain/</code>, <code>application/</code> e <code>infrastructure/</code></td>
    </tr>
    <tr>
      <td align="center"><code>index.ts</code></td>
      <td>Fachada pública del módulo (<em>Barrel Export</em>)</td>
      <td>Único punto de entrada autorizado para el resto del sistema</td>
    </tr>
  </tbody>
</table>

<br />

<img src="./docs/assets/readme/divider-neon.svg" alt="Neon Divider" width="100%" />

</div>

<br />

<div align="center" id="roles-y-control-de-acceso">

## ROLES Y CONTROL DE ACCESO (RBAC + RLS INITPLAN)

Gobierno multi-rol en una sola instancia con sincronización de Custom JWT Claims en Edge Middleware y **28 tablas** protegidas mediante **Row Level Security** con subconsultas escalares `(SELECT auth.uid())` para evaluación única (*InitPlan Caching*) en **PostgreSQL 17**.

<br />

<img src="./docs/assets/readme/roles-showcase.svg" alt="Roles del Sistema Nexus" width="100%" />

<br />
<br />

<img src="./docs/assets/readme/divider-neon.svg" alt="Neon Divider" width="100%" />

</div>

<br />

<div align="center" id="motores-e-invariantes">

## MOTORES MATEMATICOS E INVARIANTES INQUEBRANTABLES

Todas las reglas críticas operan en doble barrera: validación pura determinística en TypeScript y blindaje transaccional físico mediante Triggers y funciones `PL/pgSQL` en Supabase.

<br />

<img src="./docs/assets/readme/engines-invariants.svg" alt="Motores e Invariantes de Dominio" width="100%" />

<br />
<br />

<details>
<summary><strong>VER ESPECIFICACION MATEMATICA FORMAL (GRADEBOOK, ASISTENCIA, QR SHA-256 Y NIVELES XP)</strong></summary>

<br />

1. **Libro de Calificaciones Ponderado (`Gradebook Engine`)**:

$$G_{\text{final}} = \text{round}\left( \sum_{i=1}^{N} \left( S_i \times \frac{w_i}{100} \right), 2 \right) \quad \text{con invariante de cierre} \quad \sum_{i=1}^{N} w_i = 100.00\%$$

2. **Alerta Temprana de Deserción (`Early Warning System`)**:
   Cada sesión dictada asigna $a_j \in \{1.0 \text{ (presente / justificado)}, 0.5 \text{ (tardanza)}, 0.0 \text{ (ausente)}\}$.

$$A_{\text{actual}} = \left( \frac{\sum_{j=1}^{M_{\text{dictadas}}} a_j}{M_{\text{dictadas}}} \right) \times 100 \qquad ; \qquad A_{\text{máx}} = \left( \frac{\left(\sum_{j=1}^{M_{\text{dictadas}}} a_j\right) + M_{\text{restantes}}}{M_{\text{total}}} \right) \times 100$$

3. **Conjunción de Certificación Criptográfica**:

$$\text{Certificable} \iff (G_{\text{final}} \ge G_{\text{mín}}) \land (A_{\text{final}} \ge A_{\text{mín}}) \land (\text{OrderStatus} = \texttt{'paid'})$$

$$\text{SignatureHash} = \texttt{sha256}\left( \text{VerificationCode} \parallel \text{DocumentID} \parallel \text{CourseCode} \parallel G_{\text{final}} \right)$$

4. **Curva Progresiva de Experiencia (`xp_ledger` Idempotente)**:

$$\text{XP}_{\text{requerido}}(L) = \lfloor 100 \times (L - 1)^{1.5} \rfloor \qquad \text{con llave única } \texttt{UNIQUE(user\_id, event\_type, reference\_id)}$$

</details>

<br />

<img src="./docs/assets/readme/divider-neon.svg" alt="Neon Divider" width="100%" />

</div>

<br />

<div align="center" id="sistema-visual-y-white-label">

## SISTEMA VISUAL, WHITE-LABEL & LIBRERIA SVG PROPIA

Interfaz diseñada bajo la política estricta **Zero-Emoji SVG** en **Tailwind CSS v4**, adaptable en tiempo real desde `/settings` mediante variables CSS (`--nexus-bg`, `--nexus-surface`, `--nexus-ink`, `--nexus-accent`) con **8 paletas preconfiguradas** (incluyendo *Obsidian Gold* y *Luminous Alabaster*) y **5 texturas de fondo**.

<br />

<table>
  <thead>
    <tr>
      <th align="center">COMPONENTE / ACTIVO</th>
      <th align="left">UBICACION REAL</th>
      <th align="left">FUNCION Y ESTANDAR</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center"><strong>Favicon Vectorial</strong></td>
      <td><code>src/app/icon.svg</code></td>
      <td>Emblema hexagonal Obsidian + Gold visible en pestañas de navegador</td>
    </tr>
    <tr>
      <td align="center"><strong>Marca Dinámica</strong></td>
      <td><code>src/shared/components/visuals/NexusBrandMark.tsx</code></td>
      <td>Isotipo reactivo al tema White-Label en Shell, Login, Registro y 404</td>
    </tr>
    <tr>
      <td align="center"><strong>QR Escaneable &amp; Sello</strong></td>
      <td><code>src/shared/components/visuals/CertificateVisuals.tsx</code></td>
      <td>Generador puro TypeScript ISO/IEC 18004 + sello guilloché <code>VALID</code> / <code>REVOKED</code></td>
    </tr>
    <tr>
      <td align="center"><strong>Medallones &amp; Estados</strong></td>
      <td><code>BadgeMedallionSvg.tsx</code> &amp; <code>EmptyStateSvg.tsx</code></td>
      <td>6 medallones vectoriales, 4 ilustraciones por rol y 6 estados vacíos sin emojis</td>
    </tr>
    <tr>
      <td align="center"><strong>Arte Editorial</strong></td>
      <td><code>public/images/</code> &amp; <code>public/images/paths/</code></td>
      <td>Escultura Hero, panel Auth y portadas por disciplina (<code>data</code>, <code>code</code>, <code>security</code>, <code>design</code>)</td>
    </tr>
  </tbody>
</table>

<br />

<img src="./docs/assets/readme/divider-neon.svg" alt="Neon Divider" width="100%" />

</div>

<br />

<div align="center" id="mapa-de-rutas-y-api-v1">

## MAPA DE RUTAS PRODUCTIVAS Y API REST V1

<table>
  <thead>
    <tr>
      <th align="center">RUTA</th>
      <th align="center">NIVEL</th>
      <th align="left">CAPACIDAD OPERATIVA EN PRODUCCION</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center"><code>/</code></td>
      <td align="center"><code>Nivel 1</code></td>
      <td>Portal principal, convocatoria <code>2027-I</code>, Hero orbital, Command Palette <code>Ctrl+K</code> y notificaciones en vivo</td>
    </tr>
    <tr>
      <td align="center"><code>/paths</code></td>
      <td align="center"><code>Nivel 1</code></td>
      <td>Explorador curricular con diagramación SVG de prerrequisitos, portadas por área y CRUD académico</td>
    </tr>
    <tr>
      <td align="center"><code>/commerce</code></td>
      <td align="center"><code>Nivel 2</code></td>
      <td>Selección reactiva de cohortes, validación pre-compra vía RPC, cupones (<code>NEXUS20</code>, <code>BECA100</code>) y órdenes</td>
    </tr>
    <tr>
      <td align="center"><code>/erp</code></td>
      <td align="center"><code>Nivel 3</code></td>
      <td>Libro de calificaciones ponderado al <code>100.00%</code>, matriz de asistencia (<code>P/T/A/J</code>), riesgo y cierre de actas</td>
    </tr>
    <tr>
      <td align="center"><code>/progress</code></td>
      <td align="center"><code>Nivel 4</code></td>
      <td>Actividad semanal XP, Kardex consolidado de notas/asistencia y tabla de posiciones por cohorte</td>
    </tr>
    <tr>
      <td align="center"><code>/verify</code> &amp; <code>/verify/[code]</code></td>
      <td align="center"><code>Nivel 4</code></td>
      <td>Verificador público sin login con firma SHA-256, QR nativo, sello guilloché y vitrina de 6 insignias</td>
    </tr>
    <tr>
      <td align="center"><code>/analytics</code></td>
      <td align="center"><code>Nivel 4</code></td>
      <td>Centro ejecutivo en tiempo real alimentado por <code>fn_get_executive_analytics_snapshot()</code></td>
    </tr>
    <tr>
      <td align="center"><code>/profile</code> &amp; <code>/admin/users</code></td>
      <td align="center"><code>Nivel 0</code></td>
      <td>Expediente estudiantil, certificados emitidos y consola transaccional RBAC con <code>useOptimistic</code></td>
    </tr>
    <tr>
      <td align="center"><code>/settings</code> &amp; <code>/help</code></td>
      <td align="center"><code>Nivel 0</code></td>
      <td>Personalización White-Label (8 paletas, escala 0&ndash;20, pagos VE) y manual interactivo con ilustraciones por rol</td>
    </tr>
    <tr>
      <td align="center"><code>/api/v1/*</code></td>
      <td align="center"><code>REST v1</code></td>
      <td><code>/api/health</code>, <code>/api/v1/catalog/offerings</code>, <code>/api/v1/certificates/verify/[code]</code>, <code>/api/v1/me/summary</code>, <code>/api/v1/webhooks/payments</code></td>
    </tr>
  </tbody>
</table>

<br />

<img src="./docs/assets/readme/divider-neon.svg" alt="Neon Divider" width="100%" />

</div>

<br />

<div align="center" id="despliegue-y-auditoria">

## DESPLIEGUE, BASE DE DATOS Y AUDITORIA DEDUCTIVA

<details>
<summary><strong>VER ARBOL DE DIRECTORIOS Y DOCUMENTACION MAESTRA (/docs/00..07)</strong></summary>

<br />

<div align="left">

```text
nexus/
├── .agents/skills/          # Skills de arquitectura, DBA Supabase, ERP, gamificación, UX VE y Google Sheets
├── docs/
│   ├── assets/readme/       # Banners y diagramas SVG neón vectoriales del repositorio
│   └── 00..07-*.md          # Especificación formal de negocio, ERD, flujos, motores, roadmap y diseño
├── public/images/           # Activos editoriales 3D/glass (hero, auth y 4 disciplinas)
├── scripts/
│   └── verify-supabase.mjs  # Auditoría empírica de 28 tablas RLS, vistas y funciones RPC
├── supabase/
│   ├── migrations/          # Migraciones SQL versionadas (PostgreSQL 17 + RLS + Triggers + RPCs)
│   └── seed.sql             # Datos iniciales de períodos, rutas, cohortes y certificaciones
└── src/
    ├── app/                 # App Router, icon.svg (favicon), middleware bypass y rutas /(auth) y /(dashboard)
    ├── modules/             # Dominios desacoplados Nivel 0..4 (iam, catalog, commerce, academic-erp, gamification, certificates, analytics)
    └── shared/              # Clientes Supabase SSR, settings White-Label, Shell responsivo y librería SVG propia
```

</div>

</details>

<br />

<div align="left">

### 1. Variables de Entorno (`.env.local`)

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-jwt-key>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_<key>
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 2. Comandos de Verificación y Producción (`output: 'standalone'`)

```bash
# Instalar dependencias
npm install

# Auditoría real de esquema Supabase PostgreSQL (28 tablas RLS + RPCs)
npm run db:verify

# Verificación estricta TypeScript + ESLint + Build productivo
npm run typecheck && npm run lint && npm run build

# Levantar servidor standalone empaquetado en producción
node .next/standalone/server.js
```

</div>

<br />

<img src="./docs/assets/readme/divider-neon.svg" alt="Neon Divider" width="100%" />

<br />

### ESTADO DE INGENIERIA VERIFICADO

<p>
  <img src="https://img.shields.io/badge/FASES_1_A_14-COMPLETADAS-06080E?style=for-the-badge&color=00E676&labelColor=0B101B" alt="Fases 1 a 14 Completadas" />
  <img src="https://img.shields.io/badge/VISUAL_MEDIA_&_SVGs-VERIFICADO-06080E?style=for-the-badge&color=00F5D4&labelColor=0B101B" alt="Visuales y SVGs Verificados" />
  <img src="https://img.shields.io/badge/NEXT_15_STANDALONE-OPERATIVO-06080E?style=for-the-badge&color=A855F7&labelColor=0B101B" alt="Standalone Operativo" />
</p>

<sub><strong>NEXUS PLATFORM</strong> &mdash; Ingeniería Deductiva, Arquitectura Clean DDD y Estándar Visual Zero-Emoji</sub>

</div>
