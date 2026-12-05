# UI/UX Audit — TrafficIQ Frontend

Audited: 2026-11-14  
Scope: React/Vite frontend in `frontend/src` (shell, 8 routed pages, shared components, charts, tables, themes, loading/error states). Backend, APIs and ML behavior are explicitly out of scope.

## 1. Audit method

- Read every routed page and shared component source file.
- Compared the shell, page hierarchy, card anatomy, chart annotations, table toolbars and form density across all pages.
- Checked structural consistency at three breakpoints implied by the Tailwind classes: mobile, `lg` (1024 px) and `xl` (1280 px).
- Checked both theme paths (`light` / `dark`) from `ThemeContext` and the CSS variables in `frontend/src/index.css`.
- Checked loading, empty, error and partial-data states in each page.
- No backend, API contract, dataset, database or model file was changed for this audit.

## 2. Executive diagnosis

The application is functionally rich but visually reads as a collection of documentation panels rather than an operations product. The cause is structural, not a single color or spacing mistake:

1. **Every section has the same weight.** KPI cards, charts, explanations, quick links, metadata and reference tables all use the same card surface, radius, border and shadow.
2. **The interface over-explains itself.** Multiple pages place 2–5 sentence interpretive paragraphs directly under charts and KPI cards. This is useful for a report but wrong for a command center, where the first scan should show state and exceptions.
3. **Page titles are duplicated.** `Header.jsx` renders the route title and subtitle, then each page renders another `<h2>` with a longer version of the same title.
4. **The visual language is the Tailwind default.** Slate/blue, white cards, `rounded-xl`, identical borders and the same `shadow-card` are used everywhere. Nothing establishes a distinctive TrafficIQ operations identity.
5. **Navigation is a flat list.** Eight unrelated destinations share one visual level, with solid blue reserved for the active item. There is no separation between operations, records and reference material.
6. **Filters look like content cards.** Repeated `FilterBar` cards and custom filter rows consume a full band of the page before the user reaches the information they came for.
7. **Chart notes compete with the charts.** `ChartCard` permanently renders “What this chart shows” and sometimes “Why it matters” in a bordered footer, so the chart is visually secondary to its own explanation.
8. **Dense technical copy is mixed with operational content.** Model methodology, dataset caveats, glossary tooltips and pipeline descriptions appear at the same hierarchy level as current traffic state.

The result is credible and data-honest, but feels generated from a component checklist: safe palette, uniform panels, repeated explanatory copy, no product-specific composition.

## 3. Shell and navigation

### Findings

| Severity | Finding | Evidence |
|---|---|---|
| High | Sidebar treats 8 destinations as peers; no task grouping or hierarchy. | `frontend/src/layout/navigation.js`, `Sidebar.jsx` |
| High | Active navigation uses a full blue block, which reads as a generic admin template rather than a command-center state. | `Sidebar.jsx` |
| High | Header title duplicates the page title underneath; the page starts with two competing headings. | `Header.jsx`; every page’s first `<h2>` |
| Medium | Header status “Dataset trained” is amber, visually implying a warning rather than a healthy data state. | `Header.jsx` |
| Medium | Sidebar footer is a promotional block (“Real dataset · trained model”) rather than compact system status. | `Sidebar.jsx` |
| Medium | No visible section context in the header (e.g. `Operations / Overview`), so the user loses orientation when scanning. | `Header.jsx` |
| Low | Footer repeats a long disclaimer on every page. | `AppLayout.jsx` |
| Low | Skip link and focus states exist, but focus styling is generic and not part of the visual system. | `AppLayout.jsx`, `index.css` |

### Direction

- Group navigation into **Operations** (Overview, Map, Analytics, Prediction), **Evidence** (History, Dataset) and **Platform** (Video, Model).
- Use a restrained active state: tinted surface, left signal rail, brighter icon, not a saturated block.
- Replace the brand block with a compact wordmark + “Network Intelligence” descriptor and an environment/status line.
- Header becomes an orientation bar: breadcrumb, global dataset/model status, theme control. Page title moves exclusively into the page.
- Footer becomes a single-line provenance strip, not a repeated essay.

## 4. Page hierarchy

### Dashboard

**Highest-impact page. It is currently too long and too even.**

| Severity | Finding |
|---|---|
| High | Four `RichKpiCard`s each carry definitions, “why it matters”, calculation method and comparison copy. The KPI band reads as four mini-articles. |
| High | KPI #1 is “Rows in this view”, a dataset metadata count, not an operational traffic signal. It occupies prime command-center space. |
| High | Charts are followed by long `interpretation` footers; two insight cards then repeat the same observations. |
| High | “Most recent windows” is misleading: the dataset has no timestamps, only sequence positions. |
| Medium | Six quick links duplicate the sidebar and consume a full column. |
| Medium | The split filter is a full card above the page, before any state is visible. |
| Medium | No single “network status” moment. The user must read several cards to answer “how is the network right now?” |
| Low | Six chart/analysis sections plus insights plus table plus links create a very tall scan. |

**Target composition**

1. Page header with short operational summary and split control.
2. Four compact KPIs: current index, peak period, high+severe exposure, monitored sensors.
3. Primary trend chart (2/3) + network composition/status panel (1/3).
4. Hourly profile and location ranking.
5. Compact recent-window table + 3 short operational signals.
6. Remove duplicate quick links and permanent chart essays.

### Traffic Analytics

| Severity | Finding |
|---|---|
| High | Four KPI cards, four charts, insights, a peak ranking and a location profile accumulate without a clear primary question. |
| High | Long chart interpretations duplicate the insight section. |
| Medium | Peak-hour ranking is labelled “evening-dominant” regardless of the selected filter. This is a hard-coded conclusion. |
| Medium | `StatCardIndex` reimplements card markup and icon handling instead of using a shared primitive. |
| Low | Scope copy switches between “traffic volume” and “traffic index” in labels; the unit must stay consistently “traffic index”. |

### Traffic Map

| Severity | Finding |
|---|---|
| High | The 6×6 grid is visually flat: colour appears only in a tiny status dot, so the map does not read as a heat/status surface at a glance. |
| High | Missing status rows default to `low`, which can falsely imply a healthy location. |
| Medium | Selected-location detail is small and visually equal to the network-average donut. |
| Medium | The schematic limitation is explained in a full sentence instead of a compact label. |
| Low | The page title says “Sensor network status” while navigation says “Traffic Map”; use one product term consistently. |
| Low | Loading is a text line, not a map-shaped skeleton. |

### Congestion Prediction

| Severity | Finding |
|---|---|
| High | “How prediction works” is a permanently visible 5-column explanation before the actual tool. |
| High | Ten lag override fields are fully exposed, making an advanced path look mandatory. |
| Medium | The primary action sits below the selectors and the advanced block; the result panel is visually secondary. |
| Medium | The page repeats model metrics in a second large `ModelCard` that overlaps with `/model`. |
| Medium | Prediction vs actual is text-heavy; there is no compact visual comparison of the two values. |
| Low | Empty state is a large box with explanatory copy rather than a compact prompt. |

### Historical Records

| Severity | Finding |
|---|---|
| High | The table—the reason for the page—starts below a filter card, an active-filter strip and a six-metric summary card. |
| High | Filters are split across two rows with inconsistent widths and control heights. |
| Medium | Search hint and active-filter list repeat what the controls already show. |
| Medium | `PillStats` displays a full SHA-256 hash in the page header area; this is provenance, not a primary metric. |
| Medium | Pagination repeats “page x/y” twice. |
| Low | “History unavailable” error copy explains implementation instead of offering a recovery action. |

### Dataset Explorer

| Severity | Finding |
|---|---|
| High | Four identity cards, threshold/target panels, a 52-row feature table, adjacency explanation and a 36×36 matrix all appear in one vertical stream. |
| High | The reference dictionary is below identity content even though it is the page’s main utility. |
| Medium | The adjacency matrix is visually dominant for a display-only artifact. |
| Medium | Multiple paragraphs explain what the data is not used for; this belongs in a short callout or disclosure. |
| Low | “Dataset explorer — the raw material behind every number” is promotional rather than operational. |

### Model Information

| Severity | Finding |
|---|---|
| High | Metrics are embedded in a four-column definition list with long sentences; the evaluation story is hard to scan. |
| High | The methodology disclosure contains a second full page of copy and tables. |
| Medium | Duplicate metric labels and repeated explanations (“verified facts only”, “no stated accuracies without receipts”) reduce trust by over-protesting. |
| Low | The page title is simply “Model information” while navigation says “Model Info & Methodology”. |

### Video Analysis

| Severity | Finding |
|---|---|
| High | Upload form, seven configuration fields, job list, job detail, preview, four metrics, class counts, lane counts, congestion, forecast, signal advisory, two tables and image detection all share one page with no task hierarchy. |
| High | The seven configuration fields are always visible, even though most users only need a file and defaults. |
| Medium | Job detail appears below the full upload + jobs block, far from the selected job. |
| Medium | “Recent jobs” lacks timestamps and a clear selected-state header. |
| Medium | Still-image detection is a full card at the bottom, visually equivalent to the primary video workflow. |
| Low | Error banners use page-level surfaces rather than an inline alert primitive. |

## 5. Component-level findings

### Cards and surfaces

- `.card` applies the same border, radius, background and shadow to KPI, chart, form, table and reference content.
- Card headers are all `text-sm` and `text-xs`; there is no display, section or metric hierarchy.
- Page-specific cards use ad-hoc padding (`p-4`, `p-5`) without a spacing rule.
- Cards rarely use internal dividers or grouping, so long cards become undifferentiated.

### Typography

- Body and UI text rely heavily on `text-xs`; several explanatory paragraphs are 11–12 px with low-contrast slate.
- Uppercase tracked labels are used for almost every metadata label, which flattens hierarchy.
- Long sentences are set at the same size/weight as labels, making the page read as prose.
- Numeric values lack a consistent tabular treatment outside some tables.

### Colour

- Primary blue and slate are the only real brand colours.
- Status colours are correct and meaningful, but they are often reduced to 6–8 px dots, so they do not carry the intended urgency.
- The amber “Dataset trained” badge conflicts with amber’s congestion/warning meaning.
- Dark mode is consistent but flat: the same card colour sits on the same page colour with a thin border.

### Charts

- `ChartCard` permanently displays interpretation and context, competing with the visualization.
- The area chart uses a gradient fill; bars use generic blue; pies use a four-colour set without a central total or dominant-label treatment.
- `CongestionPieChart` calls `formatNumber` without importing it. The tooltip throws when hovered. This is a functional bug, not only a visual issue.
- `WeekdayWeekendChart` is unused dead code.
- Charts lack a consistent “last point” or annotation treatment, so peaks are not immediately readable.

### Tables

- Table headers are uppercase, 12 px and visually similar to filter labels.
- The same header background and row hover are used for every table, including reference matrices.
- No sticky header/key column on long tables.
- Pagination is duplicated in `HistoricalData` (manual footer plus `DataTable` props disabled) and implemented differently from `DataTable`’s own pagination.
- Empty states occupy large dashed boxes even inside compact table contexts.

### Forms

- Inputs have no consistent width scale; some are `w-auto`, some `w-full`, some `min-w-*`.
- Advanced fields are not progressively disclosed.
- Labels are uppercase microcopy; the form lacks a primary/secondary action hierarchy.
- File inputs use dense `file:` styling but no drop state or selected-file summary.

### States

- Dashboard, Analytics, Map and History use plain centered text for loading instead of skeletons that preserve layout.
- Empty states default to generic “No data to display” copy.
- Error cards explain the backend implementation; they should lead with a recovery action and a short cause.
- Partial data (e.g. `info` still loading while analytics is ready) is handled inconsistently.

### Accessibility

- Page title duplication creates multiple competing landmarks/headings.
- Focus rings are visible but not consistently offset against dark surfaces.
- Some icon-only controls have labels; some table row controls rely on surrounding context.
- Low-contrast 10–11 px text is used for meaningful metadata, not only decorative labels.
- Mobile map tiles become very small and are hard to target reliably.

## 6. Responsive findings

| Area | Finding |
|---|---|
| Shell | The 256 px fixed sidebar is hidden below `lg`; the drawer works, but the header loses page context and the content area has no compact orientation. |
| Dashboard | KPI cards collapse cleanly, but six large sections make the mobile page extremely long. |
| Map | A fixed 6-column grid leaves ~35 px tiles on small screens; labels and tap targets are too small. |
| Prediction | The lag grid becomes one column and pushes the primary action far below the fold. |
| History | The filter card takes most of the first screen; the table is below. |
| Dataset | The feature dictionary forces horizontal scrolling, but the table has no visual cue that more columns exist. |
| Video | The upload form and job list stack, so job detail is separated from the selected job by several screens. |
| Tables | Horizontal scrolling works, but no sticky first column or affordance indicates overflow. |

## 7. Priority plan

### P0 — structural credibility

1. Introduce a real design token layer and typography scale.
2. Rebuild the shell: grouped navigation, single page-title source, compact global status.
3. Redesign Dashboard first; it defines the product.
4. Replace permanent chart essays with compact captions and disclosures.
5. Remove dataset-metadata copy from operational KPI positions.

### P1 — page-level clarity

6. Give Map a heat/status surface, selected-location focus and honest missing-state treatment.
7. Collapse Prediction’s advanced inputs and elevate the result comparison.
8. Move History’s table above secondary statistics and unify its toolbar.
9. Reorganize Dataset Explorer around the dictionary and disclosures.
10. Turn Model Info into a metric-led report.

### P2 — system consistency

11. Unify card anatomy, table toolbar, empty/error states and loading skeletons.
12. Restore chart correctness (`formatNumber` import) and remove dead chart code.
13. Rebuild Video Analysis around one primary workflow and progressive disclosure.
14. Verify light/dark, 375/768/1024/1440 px layouts and keyboard focus.

## 8. Explicit constraints for the redesign

- Preserve every route and backend API contract.
- Preserve real-data behavior; never add mock traffic values.
- Keep the distinction between normalized traffic index and camera vehicle counts.
- Keep the SADG regression pipeline separate from the legacy SQLite/Metro pipeline.
- Do not claim live GPS, live cameras or real signal control.
- Do not remove honest limitations; move them to compact disclosures instead of deleting them.
- Do not introduce gradients, glassmorphism, oversized decorative headings or gratuitous animation.
- Prefer progressive disclosure over deleting useful methodology content.
