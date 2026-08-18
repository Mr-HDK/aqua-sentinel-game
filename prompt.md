# Aqua Sentinel V3 Production Brief

Build a polished third-person watershed adventure in the browser. The game must communicate that water awareness is climate awareness and that individual action becomes durable through infrastructure, science, care, and community trust.

## Product target

- A complete 10-15 minute English story campaign.
- Three acts: The Warning, Shared Decisions, and The Storm Test.
- Six connected locations, eight NPCs, twelve field actions, five systemic meters, and five endings.
- Three replay files: drought, pollution spill, and flash flood.
- A downloadable Watershed Steward Report.

## Experience direction

- Third-person movement with a smooth orbit camera and readable contextual interaction.
- A five-stage cinematic introduction followed by progressive onboarding.
- Strong visual consequences: repaired leaks, cleaner river water, shade, adapted soil, restored wetland, reuse systems, and storm readiness.
- Compact field HUD, checklist, settings, quality profiles, mobile controls, and accessible prompts.
- Short event-based sound cues and subtle environmental accents. Never use a continuous tonal drone.

## Architecture

- Vite, TypeScript, Three.js, Rapier, Vitest, and Playwright.
- Data-driven NPCs, dialogue, actions, missions, meters, mutations, and endings.
- Input, camera, and interaction providers must remain independent from keyboard, mouse, pointer lock, and DOM implementation details.
- Desktop V3 is third-person; actual WebXR is deferred, but future XR adapters must not require mission rewrites.
- Local/generated assets only at runtime, with license inventory and GLB/Draco/KTX2-ready loading conventions.

## Inspiration boundary

Use the Tertir demo only as inspiration for cinematic sequencing, onboarding clarity, campaign structure, progress feedback, compatibility checks, and architectural separation. Do not copy its source, branding, visual identity, or assets.

## Definition of done

- Production build runs locally without console errors or external gameplay assets.
- Unit tests cover effects, chapter progression, content integrity, interaction contracts, and ending calculation.
- Playwright verifies desktop and mobile startup, controls, HUD, canvas rendering, and console health.
- The game remains playable on low quality and targets smooth medium-quality rendering on a normal laptop.
