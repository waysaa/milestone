# Medieval UI validation · 2026-11-12

All browser checks used an isolated temporary SQLite service on port 41993 with synthetic fixtures. The user's real town database was not mutated. No fixture/event injection route was added to the application.

## Passed

- Ancient 200 unlock opens explicit old-map preservation/new-map explanation. Cancel and Escape close it; keyboard focus returns to the trigger.
- Confirm displays pending state, disables repeat buttons, creates a new medieval map and archive tabs.
- Ancient archive displays its own completed task history, hides active-task and scene-mutation controls, and deep-clones its scene input.
- While viewing archive, new synthetic completed tasks grow only the active medieval map. Archive count and environment elapsed time remain unchanged. Returning to active view resumes queued scene playback.
- Reload restores medieval state. With service stopped, reload displays reconnect protection instead of restoring ancient browser mirror over the newer era. Restarting isolated service and clicking reconnect restores medieval 200.
- Ancient browser mirror writes are skipped for medieval worlds. Reset is hidden after an archive exists.
- Latest UI TypeScript check succeeds; `townEraView.test.ts` passes 5/5.

## Browser performance

Measured via canvas QA DOM attributes in local Chrome, 1488 × 1003, existing bounded renderer cadence:

| Fixture | Paint p50 | Paint p95 | Frame p95 | Max frame gap |
| --- | ---: | ---: | ---: | ---: |
| Early medieval 32 | 3.9ms | 5.7ms | 41.5ms | 42.1ms |
| Earlier medieval 200 + 32 residents | 4.4ms | 6.9ms | 41.7ms | 43.3ms |
| Final dense medieval 200 + 32 residents | 4.5ms | 6.4ms | 34.5ms | 58ms |

120 recent samples per snapshot. No captured console warnings/errors during normal rendering. This is a single desktop sample, not a low-end-device guarantee.

## Visual review, not acceptance

Final verification regenerated the isolated fixture through `advanceTownEra` then 241 normal `applyTaskEvent` completed fixture events. Actual full world: 200 non-resident elements, 32 residents, 30 residential buildings, 17 distinct residential styles, 44 assigned style IDs overall, 3 routes and 3 vehicles. All route segments passed `segmentClear` against current world obstacles (0 blocked segments). Assets provide 36 architecture styles, 6 workstations, 6 stalls and 16 cart frames.

The final screenshots read as a medieval market town: stone street network, denser varied houses, striped market canopies, civic hall and gatehouse are visibly distinct from ancient. It remains a leafy small town, not tightly packed continuous metropolitan blocks. Residents still use the original clothing sprites; some secondary props and labels also retain old-era vocabulary. These are explicit limitations, not aesthetic acceptance.

Observed carts on the actual street network at multiple positions and zoom levels, with ordinary building occlusion rather than visible travel through facades. Screenshot sampling cannot prove every animation frame; geometric route clearance above is the complementary check. Final archive/current switch and return were retested successfully.

Final internal review images remain outside Git at `/tmp/time-medieval-final-city.jpg` and `/tmp/time-medieval-final-overview.jpg`; older initial/full images are superseded. Do not ship synthetic fixture state or review images in package payload.

## Scheduling follow-up

Replaced fixed 32ms redraw gate with fractional-deadline adaptive 60/30fps policy. The load estimator includes both draw and runtime simulation tick costs, with recovery hysteresis. Input accelerates immediately. Reduced-motion uses a lower target; paused/archive unchanged scenes skip painting entirely, while changed camera/environment/world and pending terrain still repaint. Both render and simulation loops cancel their outstanding animation callback when hidden and restore a single loop without accumulating hidden time.

Four scheduling unit tests pass, including fractional 120Hz timestamps, expensive-load fallback/recovery, paused/reduced-motion cadence and immediate input wakeup. TypeScript check passed after integration.

Real browser full-town heavy-rain test after terrain warmup: paint p50 3.3ms / p95 3.6ms, frame p95 25.1ms, max 26.5ms, target 16.67ms. Drag plus zoom: paint p50 3.2ms / p95 3.7ms, frame p95 25.4ms, max 33.3ms. These measurements reflect the actual callback/render cadence, not a claim of locked 60fps. Earlier first-load outliers during parallel HMR/terrain preparation were excluded from steady-state claims. Terrain rebuild is off-thread but still has warmup latency (observed ~210ms composition); stable terrain draw ~0.1ms.

Paused frame counter remained exactly 2426 across separate observations; zoom immediately advanced to 2438, proving static draw suppression does not block interaction. Resume succeeded, and captured normal-operation console logs remained empty. The final paving rainy screenshot is `/tmp/time-medieval-paving-rain.jpg`; paving reads connected streets/courts rather than a checkerboard. Semantic-layout and clothing refinements continue separately, so this performance fixture is not their final aesthetic acceptance.
