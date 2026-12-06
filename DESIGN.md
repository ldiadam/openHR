# DESIGN.md — openHR Public Careers Portal

> Direction document for `PublicCareersPage` (`/careers`), authored to work with `antislop` + `antislop-ui` + `antislop-copywriting`.

## 1. Identity & Tone

- **Product**: Multi-tenant public recruitment portal for `openHR` (currently serving industrial automation and corporate engineering teams such as SH Automation Pte Ltd in Batam).
- **Character**: Swiss-industrial editorial precision. Confident, structured, tactile, and direct. Reads like a printed engineering monograph and a modern hiring desk, never a generic SaaS landing page.
- **Anti-Slop Dials**: `ENERGY 4 / RHYTHM 4 / MOTION 2`
  - **ENERGY 4**: Oversized editorial display typography, warm tactile paper canvas, high-contrast obsidian anchor band, and a single punchy Signal Vermilion accent.
  - **RHYTHM 4**: Four visually distinct bands with deliberate changes in density and contrast: Masthead -> Asymmetric Statement Hero + Live Spec Sheet -> Interactive Split-Pane Role Workbench -> High-Contrast Obsidian Tracking & Pipeline Band.
  - **MOTION 2**: Crisp border/color transitions (`150ms ease`), smooth active-bar transitions on role selection, and clean Radix dialog transitions. Zero floating orbs, zero bounce/scale cards, zero scroll-triggered gimmicks.

---

## 2. Color System (2 Core Neutrals + 1 Deliberate Accent)

No blue-to-purple gradients, no blurred glow orbs, and no generic `slate-50` wash.

### Light Mode — *Drafting Paper & Signal Vermilion*
| Token | Hex | Role & Reason |
| --- | --- | --- |
| `--careers-bg` | `#F5F2EB` | Warm drafting-paper canvas; tactile editorial ground plane that immediately separates `/careers` from generic white/slate SaaS templates. |
| `--careers-surface` | `#FFFDF9` | Elevated alabaster surface for the live spec sheet, role workbench, and modals. |
| `--careers-surface-subtle` | `#EDE8DC` | Recessed warm stone surface for search inputs, inactive filter wells, and code chips. |
| `--careers-ink` | `#141413` | Deep charcoal ink for high-contrast display type and primary copy (`>14:1` contrast on paper). |
| `--careers-ink-muted` | `#5C5A54` | Graphite secondary text for metadata, locations, and descriptions (`>5.5:1` contrast). |
| `--careers-border` | `#D8D1C2` | Crisp 1px architectural hairline dividers. |
| `--careers-accent` | `#D94E1F` | Signal Vermilion: inspired by industrial control panels and Swiss editorial grids. Used sparingly for the active role indicator, primary apply CTA, and live status dot. |
| `--careers-accent-hover` | `#BC3F15` | Hover state for primary vermilion buttons. |
| `--careers-band-bg` | `#141413` | High-contrast obsidian anchor band for the real 4-stage hiring pipeline & application tracker strip. |
| `--careers-band-ink` | `#F5F2EB` | Warm paper ink on the obsidian band. |

### Dark Mode — *Control Room Obsidian & Signal Vermilion*
| Token | Hex | Role & Reason |
| --- | --- | --- |
| `--careers-bg` | `#0D0D0C` | Deep obsidian canvas matching the site dark setting (`openhr_admin_theme`). |
| `--careers-surface` | `#161614` | Elevated matte slate surface for the workbench and dialogs. |
| `--careers-surface-subtle` | `#1F1E1B` | Recessed control surface for inputs and metadata chips. |
| `--careers-ink` | `#F5F2EB` | Warm off-white ink to reduce halation against dark surfaces. |
| `--careers-ink-muted` | `#9A968C` | Muted warm grey for secondary labels. |
| `--careers-border` | `#2B2A25` | Subtle warm hairline rules. |
| `--careers-accent` | `#F06436` | Luminous Signal Vermilion tuned for WCAG AA contrast on dark obsidian. |
| `--careers-accent-hover` | `#D94E1F` | Hover state on dark. |
| `--careers-band-bg` | `#161614` | Distinct bordered surface band on dark mode. |
| `--careers-band-ink` | `#F5F2EB` | Primary ink on dark band. |

---

## 3. Typography

- **Display Font**: `'Space Grotesk', system-ui, sans-serif` — geometric technical character with crisp proportions for industrial/engineering credibility.
- **Body Font**: `'Inter', system-ui, -apple-system, sans-serif` — neutral, legible workhorse for responsibilities, requirements, and forms.
- **Mono Font**: `'JetBrains Mono', ui-monospace, monospace` — used strictly for tabular role indices (`01`, `02`), open-role counts, closing dates, compensation figures, and tracking codes (`APP-XXXXXX`).
- **Scale**:
  - Hero Headline: `clamp(2.4rem, 5.2vw, 4.25rem)`, `font-weight: 700`, `line-height: 1.0`, `letter-spacing: -0.035em`.
  - Section / Role Dossier Title: `1.75rem` (`28px`), `font-weight: 700`, `letter-spacing: -0.025em`.
  - Role List Title: `1rem` (`16px`), `font-weight: 600`.
  - Body / Bullets: `0.875rem` (`14px`), `line-height: 1.65`.

---

## 4. Layout Architecture & Identity Motif

- **Identity Motif**: **Architectural Index & Active Vermilion Rule**. Every open role carries a monospace index (`01`, `02`, ...) and snaps into focus with a `4px` Signal Vermilion left rule when selected.
- **Radius Discipline (R-11)**: Architectural, restrained corners — `rounded-md` (`6px`) for buttons, inputs, and tags; `rounded-lg` (`8px`) for the workbench frame and dialogs. Zero pill-shaped buttons or cards.
- **Elevation Discipline (R-12)**: Flat surfaces separated by `1px` hairline borders. Elevation shadows are reserved exclusively for modal dialogs.
- **Section Cadence**:
  1. **Masthead (`h-16`)**: Brand mark + company name on the left; live open-role counter (`02 Open Roles` with a `6px` square vermilion indicator), `Track application` button, `ID / EN` switch, and Light/Dark toggle on the right.
  2. **Statement Hero (`py-14 lg:py-20`)**: Asymmetric 12-column grid.
     - Left (`lg:col-span-8`): Bold display headline with a short vermilion structural rule (`w-12 h-1`) and direct, human lead copy.
     - Right (`lg:col-span-4`): **Live Spec Sheet** card with giant tabular display numeral for open roles, department count, and real office locations from the API.
  3. **Interactive Split-Pane Role Workbench (`lg:grid-cols-12`)**:
     - Top utility bar: Search input, department filter strip, and work-mode selector (when multiple modes exist).
     - Left (`lg:col-span-5`): Selectable indexed role list (`01`, `02`, ...). Clicking a role on desktop updates the live dossier on the right; on mobile it opens the full Role + Application dialog.
     - Right (`lg:col-span-7`, sticky on desktop): **Live Role Dossier** displaying full responsibilities, requirements, compensation (when enabled), closing date, `Copy link`, and the primary Signal Vermilion **`Apply for this role`** button.
  4. **Obsidian Pipeline & Tracker Anchor Band**:
     - High-contrast `#141413` band showing the exact 4 stages tracked by openHR (`01 Applied` -> `02 Screening` -> `03 Interview` -> `04 Offer`) paired with a direct **`Track your application`** button. Only real system stages, zero fabricated claims.
  5. **Minimal Footer**: Legal entity name and `Powered by openHR`.

---

## 5. Copywriting Rules (`antislop-copywriting`)

- Plain, concrete Indonesian and English.
- Zero em dashes (`—`).
- Zero AI buzzwords ("Seamless", "Unlock", "Elevate", "Build your dream career").
- Zero fabricated statistics, testimonials, or "Why Join Us" filler cards.
- Action-specific button labels (`Apply for this role`, `Track application`, `Submit application`, `Copy link`).
