# Prototype Instructions

## Product decisions

- Build a local visual POC of a task-powered ancient village, using the first selected low-poly concept as the art-direction reference.
- Keep the isometric camera fixed. Prioritize visual quality and clear construction feedback over rotation controls.
- Simulate task completion with page buttons for features, fixes, refactors, documentation, and tests. Do not implement Hooks, real task collection, accounts, or cloud services in this POC.
- Preserve distinct seeded worlds and their progress locally in the browser. The first era contains camp, village, settlement, and thriving-home milestones.

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.
