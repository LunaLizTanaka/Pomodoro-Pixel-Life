# Third-party systems

| Package | Version | Licence | Purpose | Status |
|---|---:|---|---|---|
| three | 0.186.0 | MIT | 3D scene, camera, geometry and rendering | Integrated |
| @pixiv/three-vrm | 3.7.0 | MIT | VRM loader and avatar runtime | Integrated |
| dexie | 4.4.7 | Apache-2.0 | IndexedDB local storage | Integrated |
| vite | 8.4.6 | MIT | Development server and build | Dev |
| typescript | 7.1.2 | Apache-2.0 | Type checking | Dev |
| vitest | 5.1.2 | MIT | Simulation unit tests | Dev |
| @types/three | 0.186.0 | MIT | Three.js declarations | Dev |

## Official sources
- Three.js: https://github.com/mrdoob/three.js
- three-vrm: https://github.com/pixiv/three-vrm
- Dexie: https://github.com/dexie/Dexie.js
- Vite: https://github.com/vitejs/vite
- TypeScript: https://github.com/microsoft/TypeScript
- Vitest: https://github.com/vitest-dev/vitest

## Evaluated but deferred
- Yuka (MIT): https://github.com/Mugen87/yuka — possible future NPC goal/state AI.
- recast-navigation-js (MIT): https://github.com/isaac-mason/recast-navigation-js — possible future navmesh and pathfinding.
- bitECS (MPL-2.0): https://github.com/NateTheGreatt/bitECS — not adopted; modular TypeScript is enough for the first slice.
- CharacterStudio (MIT): https://github.com/M3-org/CharacterStudio — studied as a VRM editor reference, not embedded.

## Asset policy
A public repository is not automatically permission to redistribute its contents. Record a source and licence for every asset or copied code fragment. The game does not embed the VRoid Studio editor or assume .vroidcustomitem is a generic runtime format. Player-imported files remain local to the browser.