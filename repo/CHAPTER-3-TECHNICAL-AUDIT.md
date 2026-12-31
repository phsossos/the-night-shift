# Chapter 3 — technical audit of the source before work

Repository: https://github.com/phsossos/the-night-shift, branch `main` at `0b1d0f7`, clean tree. Work branch: `feature/chapter-3-below-the-silence` (nothing pushed).

## What was there
| Area | Finding |
|---|---|
| Stack | Three.js 0.180 + TypeScript inside Next.js 16. About 22k lines. No physics or game engine. |
| Chapter 1 | `src/game/Game.ts` (1,822 lines), `src/world/*`, `src/enemy/*`. |
| Chapter 2 | `src/chapter2/*`: runtime, story and endings, procedural levels, killer AI, Rocketbox cast, shot-based director. |
| Saves | `localStorage`: `tls.save`, `tls.endings` (Ch1); `tls.ch2.save`, `tls.ch2.endings` (Ch2). |
| Multiplayer | **Not Colyseus.** HTTP polling to `/api/mp/[op]`, rooms in memory (`src/server/rooms.ts`), max 4 players, one elected client simulates the pursuer. |
| Chat / voice | Text chat with length and rate limits and no word filter; WebRTC voice signalled through the room. |
| Revive | Server-authoritative downed / bleed-out / revive / drag (`src/server/coop.ts`, `src/coop/CoopClient.ts`). |
| Faces | Chapter 2 moved face *bones* procedurally; no blendshapes; the Chapter 1 protagonist rig had no facial animation. |
| Tests | Node tests (co-op rules, Ch2 story) and Playwright browser suites. |

## Reused
UI and mobile controls, `PlayerController`, `NavGrid`, line of sight, audio synthesiser and ambience beds, `chapter2/director.ts` shots, Rocketbox animation library (`public/people/anims.glb`), quality presets, multiplayer client, rescue system, Poly Haven prop models already in the repository.

## Problems found that shaped the design
- `AnimationMixer` does not rewrite unchanged tracks, so procedural bone layers accumulate unless removed each frame.
- `NavGrid` ignores a collider's `off` flag, so Chapter 3 filters and rebuilds it when a gate or shutter changes.
- The canon for the pursuer and his sister is **An (Subject 09)** and **Linh (Subject 10)**; the protagonist is never named. Chapter 3 keeps both.
