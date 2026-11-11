# Companion opening and complete tree fading — 2026-11-10

New installations and deliberate restarts now use `createCompanionWorld`; the
existing developed garden factory remains available for layout audits. Loading
an existing expanded village preserves its elements, homes, scenery and progress.

The opening contains one resident and one dog near the main camera center. All
prebuilt elements, paths, bridges and scenery are absent; terrain and future
construction parcels remain. Only the saved original camper may initially lack
a home and food facilities. The first shelter assigns that resident a real home
without replacing or teleporting the live actor. Later population still needs
real beds and food. Initial inhabitants earn no task credit.

Trees no longer redraw an opaque lower slice after fading. Woodland trees,
flowering trees, orchards and willows share complete sprite opacity, including
root details. Source atlas pixels, geometry and hit bounds are unchanged. The
renderer audit found no other instances of the opaque lower-slice redraw.

Functional checks:

- 18 starting-camp and town-core tests passed, covering all three landforms,
  rain/night, save validation, 60 completed requests, replay, resident home
  assignment, ordinary growth, task provenance and existing-world preservation.
- 7 pixel-runtime and scene-locator tests passed.
- The existing expanded-world migration test passed with the new one-resident
  default, including verified saves, other-world retention and historical backups.
- TypeScript, Vite production build, Sites build preparation and whitespace
  checks passed. The existing large JavaScript chunk warning remains.

Rendering and interaction checks:

- The isolated real-painter check at `/tests/preview/occlusion.html` passed for
  all four tree families. Their maximum rendered alpha falls from 255 to 82–89
  when obscuring the probe; no opaque trunk slice remains.
- Local desktop preview showed the person-and-dog opening, both renderers,
  and successful first-shelter construction without console errors. The camper
  subsequently entered the actual shelter. Desktop viewports were checked at
  1440 × 900 and 1280 × 800; temporary emulation was cleared afterward.
- Browser checks use temporary worlds. No actual village was restarted, no
  screenshots or recordings were saved in Git, and nothing was published.

These checks establish engineering behavior. The user's aesthetic acceptance
remains separate.

## Animation speed and the requested current-world reset

Visible scene motion now reads the residents' simulation phase through
`runtime.animationTime`: fire, smoke, flowing water, vegetation wind, precipitation,
cloud motion and construction effects follow the persistent life speed (2× by
default). Daylight, seasons and weather progression retain their independent
5× default. Both renderers use the same phase. Six speed tests and two pixel
runtime tests passed; the plugin's TypeScript check and production build passed.

The installed local viewer and core were updated and their running release was
verified. At the user's explicit request, the current canonical village was reset
from 39 elements to exactly one resident and one dog, retaining its terrain and
surveyed future lots. Save readback confirmed zero scenery, paths, bridges,
construction events, pending construction, grants and session balances. Historical
task records remain; other worlds were not touched. The live browser showed the
empty companion opening with one resident, zero boats and identical simulation
and animation phases, while the environment phase advanced at 5×.
