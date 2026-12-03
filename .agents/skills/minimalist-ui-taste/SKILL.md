---
name: minimalist-ui-taste
description: >-
  Enforces minimalist, anti-bloat UI engineering and visual restraint across layout, density,
  surfaces, spacing, motion, and responsive structure. Distilled from top design-engineering
  skills (taste-skill, frontend-design, better-ui, better-layout) and aligned with Nexus Zero-Emoji SVG policy.
  Use whenever designing, building, or reviewing UI components, layouts, dashboards, or landing pages.
---

# Minimalist UI & Anti-Bloat Taste

This skill prevents cluttered, generic, "AI-slop" interfaces. Every pixel, border, shadow, animation, and label must earn its place by helping the user read or act faster.

> Pairs with [`nexus-ui-design-system`](../nexus-ui-design-system/SKILL.md) for Nexus palette tokens (`Luminous Alabaster`, `Liquid Platinum`, `Obsidian Ink`) and [`better-interface-writing`](../better-interface-writing/SKILL.md) for copy restraint.

---

## 1. Anti-Bloat & Visual Restraint

1. **One primary focus per view or section**:
   - Each screen or section answers one primary job and offers **one primary action**.
   - If a toolbar or header accumulates more than 3 secondary actions, collapse them into a single overflow menu.
   - Prefer concise views that link deeper over dense screens that dump every control at the top level.
2. **Eliminate template chrome & "AI-slop" defaults**:
   - Never add tracked-out `ALL-CAPS` eyebrow labels above every heading.
   - Never inject decorative numbered badges (`01 / 02 / 03`) unless the content is genuinely a sequential step flow.
   - Never chop simple prose or lists into identical rounded cards with identical drop shadows and gradient washes.
   - Never pad metrics rows with decorative subtitles, filler badges, or middle-dot metadata chains (`A · B · C`) when clean whitespace communicates hierarchy.
   - Cut one accessory before finishing: if removing a border, icon, pill, or caption loses zero information, delete it.
3. **Strict Zero-Emoji Policy**:
   - Zero emojis anywhere in UI components, headings, badges, status pills, empty states, or notifications.
   - Use one consistent vector icon library (`lucide-react` or custom geometric SVGs) styled with `currentColor`—never hardcode hex `fill` or `stroke` inside SVG files, and match icon stroke weight (`1.5px`–`1.75px`) to adjacent typography.

---

## 2. Spacing, Grouping & Surface Hierarchy

1. **Group with whitespace first, lines last**:
   - Establish hierarchy through spacing before adding background fills, and use hairline borders/dividers only when space alone cannot separate groups.
   - Keep the gap *between* distinct groups at least **2×** the gap *within* a group (e.g., `8px` inside a field group -> `16px`–`24px` between groups).
2. **Equal content edges & optical alignment**:
   - Align blocks to a small, shared set of grid/container edges—no drifting margins, one-sided bleeds, or mismatched horizontal alignments.
   - Use logical CSS properties (`margin-inline`, `padding-inline`, `text-align: start`) for directional layout.
   - Apply subtle optical nudges where geometry looks off (e.g., `2px` tighter padding on the icon side of a button).
3. **Concentric radii & purposeful surfaces**:
   - When a rounded container wraps a rounded inner element with uniform padding (`<= 24px`), keep radii concentric: `outer_radius = inner_radius + padding`.
   - Use subtle layered shadows for elevated floating surfaces (menus, popovers, cards) and crisp `1px` structural borders for inputs, table cells, dividers, and selected states. Keep `border: 1px solid transparent` on shadow-ringed elements so high-contrast/forced-colors modes still draw an edge.
   - Outline content photos with a subtle `1px` neutral inset (`outline-black/10` on light grounds, `outline-white/10` on dark grounds) rather than tinted borders.

---

## 3. Interactive Discipline & Motion Restraint

1. **Controls must look clearly interactive**:
   - Every button, tab, or clickable row needs an unmistakable affordance (fill, border, underline, or consistent toolbar placement)—never style a control identically to static text.
2. **Purposeful, quiet motion only**:
   - Motion confirms user actions (opening a drawer, saving a grade, switching tabs) or provides one deliberate focal entrance.
   - **Prohibited**: scroll-triggered fade-and-slide-up reveals on every card/section, card tilt gimmicks, scroll-jacking, or continuous decorative loops without pause controls.
   - Always respect `prefers-reduced-motion`: when reduced motion is active, state changes must still remain clear via color, icon, or label without animation.
3. **Pointer-safe hover & overlay containment**:
   - Scope hover-only styles to hover-capable devices (`@media (hover: hover)`—built into Tailwind v4 `hover:` variants) so mobile taps do not leave stuck hover states.
   - Add `overscroll-behavior: contain` to every scrollable dialog, drawer, and dropdown menu so scrolling inside an overlay never scrolls the page behind it.

---

## 4. Responsive Floor & Accessibility Baseline

- **Zero horizontal overflow** from `1440px` down to `390px` and `320px`.
- **Tap targets**: every interactive control outside inline prose must meet at least `44px` touch target height (with `>= 8px` clearance from adjacent targets).
- **Readable line lengths**: constrain prose and long descriptions to `< 80ch` (`max-w-prose`) for effortless scanning.
- **Keyboard & focus**: preserve DOM order matching visual order (never reorder meaning with CSS `order` or `row-reverse`), provide visible focus rings on every focusable control, and ensure truncated text always has an accessible way to inspect the full value.

---

## 5. Pre-Ship Anti-Bloat Checklist

| Symptom to Catch | Required Fix |
| --- | --- |
| Every metric or item wrapped in heavy nested cards | Flatten to clean whitespace + light list or 1-level surface |
| Decorative ALL-CAPS eyebrow above every title | Delete unnecessary eyebrow; let heading scale carry hierarchy |
| Scroll fade-in animation on every card/row | Remove scroll reveal; keep motion tied to direct user actions |
| Same `rounded-xl` on padded parent and inner child | Make outer radius `inner + padding` or separate visually |
| Scrollable drawer/modal scrolls background body | Add `overscroll-behavior-contain` |
| Mobile horizontal scroll or cramped buttons `< 44px` | Stack/reflow cleanly and enforce `min-h-11` (`44px`) targets |
