# 02 — Design and 3D Specification

## 1. Concept: "From blueprint to build"

The visitor scrolls through a technical blueprint. Line drawings build into solid sub-assemblies, one per section. At the end, all sub-assemblies join into a **final assembly: a robotic all-terrain vehicle** that drives out into the landscape.

| Section | Owner's field | Sub-assembly | Role in the final assembly |
|---|---|---|---|
| 1. Blueprint | Industrial planning | Factory-floor layout on the blueprint sheet: zones, flow lines, schedule grid | The workshop where everything is built |
| 2. Experience | Automotive vehicle builds | Chassis moving down an assembly line; each role adds a part (frame → suspension → drivetrain → body) | Vehicle base |
| 3. Projects | Small robotics | Robot modules (servos, sensors, controller boards, arm); each project opens as an exploded view | Robotic systems mounted on the vehicle |
| 4. CV | Mobile device hardware and app UI | A phone assembles in exploded view (frame, board, battery, screen); the screen powers on and shows an app; the visitor navigates the CV in it; the download is a form submit | The vehicle's control display |
| 5. Contact | The outdoors | Topographic contour lines rise into terrain | The finished vehicle drives into the terrain; the contact form sits at the "trailhead" |

## 2. Modes

| | Blueprint (full experience) | Minimal |
|---|---|---|
| Background | Deep navy `#0B1F3A` with a fine grid `#13325C` | Off-white paper `#F7F5F0` |
| Linework | Cyan `#4FD1FF` | Graphite `#2B2B2B` |
| Text | White `#F2F6FA` and muted `#9FB3C8` | Graphite `#1E1E1E` and muted `#5E5E5E` |
| Accent (interactive) | Amber `#FFB020` | One accent, deep blue `#1F5FAF` |
| 3D | Full scroll-driven build | Light 3D accents or pre-rendered stills; content first |

Colours are design tokens in `packages/ui`. All text and interactive elements must meet WCAG 2.2 AA contrast in both modes; adjust the tokens if needed and record the change. Checked for this pack: every text colour above passes AA on its own background (the lowest is the Minimal blue at 5.8:1). Amber buttons must use navy text, because white on amber is only 1.8:1.

**Typography** (self-hosted, open licence, subset, `font-display: swap`): a monospace (e.g. JetBrains Mono or IBM Plex Mono) for technical labels and callouts; a clean sans-serif (e.g. Inter or IBM Plex Sans) for body text. Fluid type scale; body at least 16 px.

## 3. Motion and interaction

- Scroll moves a camera along a spline; each section plays: **linework → solid → exploded view**, with a scrub-able timeline (scrolling back reverses).
- Labels and callouts are real HTML overlaid on the scene (readable by screen readers and selectable as text), positioned with projected coordinates.
- Projects: tap or click to open an exploded view; rotate with a drag or one finger; pinch or scroll to zoom; "Reset view" button. Hover is never the only way to reveal something.
- Respect `prefers-reduced-motion`: no camera flights; cross-fade stills instead.
- Easing: mechanical and precise (ease-in-out cubic), no bouncy springs. Transitions 300–800 ms.

### Journey behaviour

- **Creative**: all animations, longer build sequences, ambient particles (dust in the workshop, terrain mist), process sketches.
- **Technical**: same scenes with dimension lines, part numbers, tolerances and spec tables toggled on; shorter cinematic sequences.
- **Direct**: no scroll-driven build; a single hero render of the final assembly and compact cards; 3D optional ("View in 3D" button).

## 4. 3D implementation

- React Three Fiber and drei inside Astro islands that render only in the browser (`client:only="react"`, with the canvas mounted when it scrolls into view), so 3D never runs during server rendering; three.js loaded only on gated journey pages and the teaser.
- **Code-generated models first.** Every sub-assembly is built procedurally (primitives, extrusions, `ExtrudeGeometry`, `TubeGeometry`, instancing) in `packages/scenes`, so no asset files are needed initially.
- Linework effect: edges geometry plus a shader-based "draw-on" (dash offset); solid reveal by clipping plane or dissolve shader.
- **CAD swap-in later**: each sub-assembly exposes the same interface (`<Subassembly variant="procedural" | "gltf" />`). Document the pipeline in `docs/CAD_PIPELINE.md`: STEP or STL → Blender or FreeCAD → glTF → `gltf-transform` (Meshopt compression, KTX2 textures, simplification) → upload in the dashboard → served from the published media store.
- Post-processing kept minimal (e.g. a light bloom on linework in Blueprint mode only, disabled on mobile).

### Performance budgets (enforced in the pipeline)

| Metric | Budget |
|---|---|
| Largest Contentful Paint | ≤ 2.5 s on a mid-range phone (Lighthouse mobile) |
| Interaction to Next Paint | ≤ 200 ms |
| Cumulative Layout Shift | ≤ 0.1 |
| Initial JavaScript (before 3D) | ≤ 150 KB compressed |
| Total 3D download | ≤ 3 MB desktop, ≤ 1.5 MB mobile |
| Frame rate | Target 60 fps desktop, ≥ 30 fps mobile |
| Lighthouse | Performance ≥ 90 (Minimal) / ≥ 80 (Blueprint), Accessibility 100, Best Practices ≥ 95 |

Techniques: adaptive device pixel ratio, on-demand rendering (`frameloop="demand"` when idle), pause when off-screen or the tab is hidden, instancing, level of detail, a quick GPU check at start-up that falls back to Minimal.

## 5. Fallbacks

No WebGL2, reduced motion, or failing the performance check → Minimal mode with pre-rendered stills (generated at build time with a headless render script, or committed as optimised images), plus a notice: "Showing the lightweight version — switch to Blueprint".

## 6. Dashboard visual language

Same tokens as Blueprint mode, but calmer: a subtle animated blueprint grid in the background (CSS or tiny shader, paused when reduced motion is set), small 3D touches only (e.g. a slowly rotating gear in empty states). Dense but readable layout; mobile-first navigation (bottom bar on phones, sidebar on desktop).
