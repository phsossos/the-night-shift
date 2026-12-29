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
`killer.ts` AI, `actors.ts` characters and creatures, `cinematics.ts`, `viewmodel.ts`, `sound.ts`, `strings.ts` (EN/VI), `save.ts`.

## Known limitations
- Floors, stairwell and elevator are separate areas joined by a short fade; you cannot walk up the stairs.
- One primary tower with 8 apartments (one locked); the other two towers are exterior only.
- The killer reuses the protagonist's skeleton and animation clips under a coat and mask; officers and residents are the same rig re-dressed.
- No spoken voice acting: dialogue is subtitled (cassettes use the browser's speech synthesis).
- Sounds are synthesised. No rain, and no thrown-object distraction.
- Tested with desktop and phone-sized Chromium on software rendering, not on a physical phone or GPU; frame rate is unmeasured.
- Playtime against the 35–50 minute target has not been measured with a human player; expect noticeably less for someone who knows the route.

## Last verified results
| Suite | Result |
|---|---|
| `story.test.mjs` (ending rules, saves, strings) | 5/5 |
| `e2e.mjs` (playthrough, four endings, collection) | 43/43 |
| `ui.mjs` (reachability, keyboard, touch, layouts, Vietnamese) | 52/52 |
| `ch1-smoke.mjs` | 12/12 |

Existing Chapter 1 scripts, compared with the untouched original (commit 531db84):
`walk.cjs` and `ai.cjs` match (AI 31 pass / 0 fail; one randomised chase trial differed), `mobile-fps-controls`, `ending-player-avatar` and `resolution-placement` pass.
`play.cjs` reports the same 122 `FAIL` lines on both, and `quest-hints.cjs` fails on both: they are out of date, not regressions.
`entity-sync.cjs` and `multiplayer.cjs` need a running server and were **not** verified.
`tsc --noEmit` reports only two unused-variable errors that already exist in `HorrorDirector.ts`.

`e2e.mjs` moves the player by teleporting to objects, then uses the real focus, interaction, camera, combat and movement code. It is not a substitute for a human playing through.

## Merging into the repository
No new npm dependencies are needed. Keep the repository's own `package.json` and `package-lock.json`; copy everything else.
