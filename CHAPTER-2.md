# Chapter 2 — The Residential Complex

Main menu → **Chapter Selection** → Chapter 2. Chapter 1 is unchanged apart from that button.

> Spoilers below: ending conditions.

## Controls
| Desktop | Touch | Action |
|---|---|---|
| WASD, mouse, Shift, C | stick, swipe, AUTO, CROUCH | move, look, run, crouch |
| E | USE | interact, hide, leave hiding |
| F | LIGHT | flashlight |
| V / right click | CAM | raise or lower camera |
| Left click | SNAP/HIT | photograph, or swing when the camera is down |
| Hold Q | BLOCK | block |
| Tab / I | BAG | journal, evidence, building guide |
| Esc | II | pause |

## Endings (decided in `src/chapter2/story.ts`, never random)
| Ending | Condition |
|---|---|
| Normal | 5 key photos, relay on, footage sent, leave by the main gate within 30 min of active play (counted from leaving the flat) |
| Bad | Leave by the main gate without meeting all of the above |
| SIMP | Cassette plus 2 other personal clues, at most 1 landed weapon hit, then on the roof: play the tape, offer to work together |
| True | 3 hospital secrets (drawer blueprint, B1 symbol, Voss's dictaphone), open the pump-room hatch, survive the chase |

The five key photos: CCTV wall, forced door 702, the man himself, research files in 1202, van in B1.
Security office code (in the guard's note): 0917.

## Storage
`tls.ch2.save` (checkpoint) and `tls.ch2.endings`. Chapter 1 keys are not touched. Settings are shared.

## Tests
Run one at a time: the browser suites use software WebGL and are heavy.
```bash
npm run build
node --test tests/chapter2/story.test.mjs
npm i -D playwright && npx playwright install chromium   # or set PLAYWRIGHT_DIR
node tests/chapter2/e2e.mjs   # full playthrough + four endings
node tests/chapter2/ui.mjs    # reachability, keyboard, touch, layouts, Vietnamese
```

## Code map
`src/chapter2/`: `Chapter2.ts` runtime, `story.ts` flags/missions/endings, `levels.ts` + `kit.ts` + `exterior.ts` world,
`killer.ts` AI, `npc.ts` cast, `actors.ts` protagonist, `creatures.ts`, `director.ts`, `cinematics.ts`, `water.ts`, `vehicles.ts`, `dressing.ts`, `viewmodel.ts`, `sound.ts`, `strings.ts` (EN/VI), `save.ts`.

## Visual overhaul
- People: Rocketbox avatars with their own faces; gait matched to ground speed; head/eye tracking; jaw, blink and brow animation (`npc.ts`).
- Cinematics: shot lists with wide, two-shot, over-the-shoulder, close-up and dolly (`director.ts`, `cinematics.ts`). New: homecoming, building notice, and an optional talk with two residents in the lobby (flag `met_resident`; no effect on missions or endings).
- Depths creatures (non-lethal, endings unchanged): the Stalker lunges when light is held on it or you come too close; the Crawler rushes you if you run; the Watcher vanishes when stared at.
- Tools: `tools/rocketbox/build.mjs` rebuilds the character assets.

## Known limitations
- Floors, stairwell and elevator are separate areas joined by a short fade; you cannot walk up the stairs.
- One primary tower with 8 apartments (one locked); the other two towers are exterior only.
- No recorded voice acting: mouths move to a procedural envelope, not to phonemes.
- The protagonist keeps the Chapter 1 explorer rig: head tracking and arm gestures, but no facial animation.
- Vehicles and creatures are generated in code; they are not scanned or hand-sculpted models.
- No KTX2 or distance LOD. The single-file build grew from 11.0 MB to about 17.5 MB, and all characters load with the chapter.
- Tested only on headless Chromium with software rendering; no frame rate was measured on a GPU or phone.

## Last verified results
| Suite | Result |
|---|---|
| `story.test.mjs` | 5/5 |
| `e2e.mjs` | 45/45 |
| `ui.mjs` | 52/52 |
| `ch1-smoke.mjs` | 12/12 |
| `multiplayer.cjs` | 20 checks passed, none failed; run stopped on a 30 s screenshot timeout, so it is incomplete |

`tsc --noEmit` reports only the two unused variables that already existed in `HorrorDirector.ts`.

## Merging into the repository
No new runtime dependencies are needed (Playwright is only for the browser tests). Keep the repository's own `package.json` and `package-lock.json`; copy everything else.
