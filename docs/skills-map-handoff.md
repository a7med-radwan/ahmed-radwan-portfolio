# Skills map handoff

## Resume here

**Updated:** 2026-12-04 16:32 +02:00

- **Status:** implementation and local verification are complete. The remaining step is commit, push to `main`, and confirm the Cloudflare Pages production deployment.
- **Branch:** `main`, based on `f655bda5cd5356575e3917d7d7a95d3bea56a124`. No commit has been made for this task yet.
- **Changed files:** `index.html`, `style.css`, `script.js`, `README.md`, `PROJECT_PROGRESS.md`, this handoff, and the before/final evidence in `docs/skills-map/`.
- **Local site:** `http://127.0.0.1:8765/`, served from the repository root with `python -m http.server 8765 --bind 127.0.0.1`.
- **Verification:** the full Playwright matrix passes (`ok: true`), the 14-width responsive sweep reports no overflow, hidden names, or label collisions, and every hero fits its viewport after the 600–690px tablet fix.
- **Deployment:** pending. Cloudflare Pages deploys the repository root from `main`; production URL `https://ahmedradwan.pages.dev/`.

## What changed

### Skills map

- Replaced the seven `<details>` skill groups inside `#about` with a generated seven-line, 49-station map. The existing `#skills` anchor, “What I work with.” heading, section 02 rail link, and scroll indicator are unchanged.
- Desktop: each group is one line; names alternate above and below the line. Tablet keeps the same horizontal line language in two rail columns. Mobile stacks every station vertically on a single branch with natural wrapping.
- Every station is a real `<button>` with `data-skill`, `data-group`, and `data-note`. All 49 names stay in the original order and spelling; the names are readable without hover.
- Entrance: each line traces in yellow for 1.1s with an 80ms stagger, then fades to quiet. It plays once; “Replay entrance” replays it.
- Hover/focus turns the name and station yellow and fires one ~600ms pulse. Click/tap writes the station’s function into the stable `#skills-note` region without moving stations.
- Routes, in the requested order:
  - **Sign-in:** React → Fortify → Laravel 13 → Eloquent ORM → MySQL
  - **AI search:** React → Laravel AI SDK → Vector Embeddings → PostgreSQL
  - **Live updates:** Event-Driven Design → Queues & Jobs → WebSockets → JavaScript → React
- Playback: a yellow dot and lit trail travel the route, stations receive numbered arrivals, and the current step name/function appears above the map. Each stop dwells ~360ms and travel takes ~980ms. Controls are Pause/Resume, Replay, and Clear; Escape clears; starting another route interrupts immediately.
- Mobile route playback uses the same numbering and current-stop pulse without auto-scrolling. Reduced motion or Motion off shows the final numbered route immediately with no entrance animation.
- Colours use the existing tokens. `--map-accent` follows `--accent`; the default mono palette uses gold (`hsl(42 92% 63%)` dark, `hsl(38 88% 32%)` light) so the requested yellow stays readable in both modes.

### Heading and hero scale

- Hero name: `clamp(2.1rem, 12.5cqw, 12rem)/.8` (was `clamp(2.25rem, 17cqw, 16.5rem)/.79`), with tighter masthead margins.
- Section titles: `clamp(3rem, 5.2vw, 6rem)`; the About title uses `clamp(2.5rem, 4.7vw, 5.2rem)` so it does not overpower its column.
- Compact mobile hero spacing was tightened. A `600px–690px` rule gives the signal portrait a wider aspect ratio so the stacked hero still fits a short 900px tablet viewport.

## Verification results

All checks ran in Chrome through `playwright-core` with `channel: 'chrome'`, against the local server.

### Desktop, 1440×960

- Hero: top 72px, bottom 802.47px, fully inside the 960px viewport; h1 157.523px.
- About title 67.68px; Skills and Experience titles 74.88px.
- 7 groups, 49 stations, 49 unique English names; no horizontal overflow.
- Sign-in arrivals: React 1, Fortify 2, Laravel 13 3, Eloquent ORM 4, MySQL 5; status ends “Route complete.”; readout `05 / 05`.
- AI search arrivals: React 1, Laravel AI SDK 2, Vector Embeddings 3, PostgreSQL 4.
- Live updates arrivals: Event-Driven Design 1, Queues & Jobs 2, WebSockets 3, JavaScript 4, React 5 (the repeated React is step 5).
- Pause/resume/replay readouts: paused `01 / 05`, resumed `02 / 05`, replay `01 / 05`.
- Navigation: section 02 reaches `#about` (top 27.6px) and the Experience link reaches `#experience` (top 42.1px) without clipping the Skills block.
- Motion off: the AI search route renders all final numbers immediately.
- No console or page errors.

### Tablet, 834×1112

- Hero bottom 791.88px; h1 95.29px; Skills title 43.37px.
- Two rail columns of 370.14px each; 49 stations; no horizontal overflow.
- Sign-in route completes with the correct 1–5 numbering and does not auto-scroll (`scrollY` stayed 2353).

### Mobile, 390×844

- Hero bottom 800.89px; h1 46.33px; Skills title 41.6px.
- One 351px rail column; 49 stations; no horizontal overflow.
- Tap on Laravel 13 updates the function note without moving the map.
- Live updates arrives with the correct 1–5 numbering and does not auto-scroll (`scrollY` stayed 2601).
- Touch navigation through the collapsed menu works.

### Light mode and reduced motion

- Mono light: accent `hsl(38 88% 32%)`, background `rgb(244, 244, 244)`, title `rgb(23, 23, 23)`, base stroke `rgba(0, 0, 0, 0.19)`, readout `rgb(153, 101, 10)`.
- Reduced motion: no entrance drawing or trace animation; the Live updates route appears at its final numbered state with “Route complete.” and a Replay control.

### Responsive sweep

14 widths from 360×800 to 1920×1080 (including 600/601, 690/691, 768, 834, 1024, 1100/1101, 1280):

- No horizontal overflow, hidden station names, or pair collisions at any width.
- The route SVG is hidden below 1101px; mobile/tablet use the branch line and numbered stops.
- Hero fits every tested viewport. The 600–690px range previously overflowed a 900px viewport; after the portrait aspect-ratio rule: 600→821.33px, 620→846.03px, 650→864.84px, 690→888.13px, 691→710.81px.

## Evidence

- Before: `docs/skills-map/before-{desktop,tablet,mobile}-{hero,work,about,skills,skills-full,experience}.png`.
- After: `docs/skills-map/final-*` for desktop/tablet/mobile hero and skills, the three completed routes, route start, light mode, reduced motion, and the mobile function note.
- The full-page mobile skills capture includes a “Skip to content” focus tooltip left by the test harness; it is keyboard-focus behaviour, not a page defect.

## Caveats

- Chrome is the only engine tested. Safari and Firefox were not exercised.
- Tablet and mobile use Playwright viewport/touch emulation, not physical devices.
- Only the default mono palette was captured in both modes. The other six palettes inherit `--map-accent: var(--accent)` by design and were not individually screenshotted.
- Local tests used the static server, not the Cloudflare production build.

## Next step

Run `node --check script.js` and `git diff --check`, commit the changes, push `main`, then confirm the GitHub SHA and the Cloudflare Pages production deployment.
