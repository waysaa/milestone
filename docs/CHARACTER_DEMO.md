# Character-life demo

The 小镇 / 人物 tabs provide independent views. Existing village components remain mounted, preserving world, camera and live transport state. A product-activity context pauses the hidden village's simulation, environment clock and pending growth batch; the Pixel renderer also skips hidden draws. No village save keys or world data are changed by the character demo.

The character view has six bounded, reversible steps: underwear → ragged tee → ragged trousers → worn shoes → old bed → closed window. Clothing accumulates. The bed remains when the window is installed. Only a small shiver runs, with a damped amplitude transition to zero at the final step. Reduced-motion mode disables it. Character state stays in memory across product tabs and resets on refresh.

Open `/?product=character` for the demo, or add `&product=character` to the existing `?sample=main-village` route to compare with the living main village. The default URL still opens its original town view. No real-task API, account, share, payment or reward integration is included.

Runtime art lives in `public/character-demo/`: four same-canvas character PNGs and three same-camera room PNGs. All are preloaded and decoded before controls become active. Loading failures expose a retry button instead of a broken-image stage. The room keeps its authored 4:3 registration on desktop and mobile.

Checks run during implementation: full `npm test` (118 passing), `npm run build`, `npm run test:sites` (4 passing). These are functional checks, not user acceptance of the art. Browser verification is recorded separately at handoff; no review screenshots are retained in the repository.

Browser checks completed in Chrome: all six stages visually inspected; transparent sprites compose cleanly; Back and Reset work; final Next is disabled; 390×844 mobile and 1366×768 desktop inspected. Final shiver amplitude settles at 0.000. Across a town/character round-trip the same runtime ID, seed and zoom were retained; the hidden town stayed at simulation time 7.979 and advanced after returning. Character stage 5 also survived the round-trip. Browser reduced-motion emulation and the living-main-village pending-batch flow were not separately exercised; their guards are covered by source/state checks.
