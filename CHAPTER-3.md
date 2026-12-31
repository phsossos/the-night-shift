# THE LAST SHIFT — Chapter 3: Below the Silence

> Contains full spoilers.

## Opening it
Main menu → **Chapter Selection** → Chapter 3. It unlocks with a Chapter 2 **Normal (Rescue), SIMP (Alliance) or True (Depths)** ending; each gives its own opening. The Bad ending does not unlock it: it offers "Your room", a short aftermath.

For review only: `?chapter=3&unlock3` opens all three premises without a Chapter 2 save (nothing is written to Chapter 2 storage).

## Controls
| Desktop | Touch | Action |
|---|---|---|
| WASD, mouse, Shift, C | stick, swipe, run, crouch | move, look |
| E | USE | interact, hide, leave hiding |
| F | LIGHT | flashlight |
| Tab / I | BAG | journal: objective, hints, items, documents |
| Esc | II | pause |
| Space / Esc in a cutscene | Skip | skip (only on your own screen) |
| Enter, M | chat, voice buttons | co-op |

## Acts, areas, tasks
| Act | Areas | Tasks | Threat |
|---|---|---|---|
| I Hollow Creek | town square, Willow Row, gas station, school | radio → fuse → fuel and generator → school gate code (0509, from the diary) → water card | Imitator glimpse, Listener |
| II The Descent | water plant, service tunnels | valve order from the duty log → two breaker handles → lift | Crawler |
| III The Subjects | Wing A, Archive B | 1987 report, observation tape, director's drawer → Subject 10's file | Imitator, Husk |
| IV The Reunion | isolation ward | voice lock: only Linh's own phrase opens cell 10 | Imitator |
| V The Core | flooded sector, the Core | two pumps (Linh knows the way) → last shift log → nutrient lines → master lever | Drowner |
| VI The Last Sacrifice | escape route | drop two shutters, reach the blast door | the Warden |
| Epilogue | the house on the hill | breakfast, eating together, garden, memorial (required), then TV, book, insomnia, boxes, photo, contract (optional) → balcony | none |

## Story
- **Protocol Lullaby**: a 1987 borehole picked up a rhythm like a sleeping brain in the aquifer. It followed voices. St. Aubrey studied it for sleep and memory; children received it best, adults changed. It now speaks with voices it has heard.
- **Meridian / Hale**: Hale bought her Chapter 1 footage to learn who was still alive.
- **The Warden** is Lâm, the night guard who agreed to be built into a frame so the deep subjects could never reach the children. His shift never ended.
- Linh is 21 and learns what her brother did only when he tells her, at the last door. He does not ask to be forgiven. He does not come back.

## Companions
**An** follows behind and to one side, watches and warns, and when something is on you he steps in and staggers it, then needs 30–40 s to recover. At low health in solo he can buy you a few seconds. **Linh** stays close, hears things from farther away, can tell the mimic apart, hides during chases, and sometimes takes your hand.

## Survival
100 HP. A blow takes 30–45, with a 1.8 s grace afterwards; HP returns after 12 quiet seconds. Creatures wind up before striking. Running and wading are heard; crouching is quiet. Checkpoints: entering an area and every story step. Hints: in the journal, in two or three levels.

## Co-op
Chapter Selection → Chapter 3 → Co-op. Chapter 3 rooms are separate from Chapter 1/2 rooms with the same code. Progress is shared, the team changes area together, one client simulates An, Linh and the creatures, and each client plays cutscenes from the shared story flags. Co-op progress never overwrites the solo save. Downed players are revived as in the other chapters.

## Saves
`tls.ch3.save` and `tls.ch3.done`. Chapter 1 and 2 keys are never written.

## Developer map (`src/chapter3/`)
`Chapter3.ts` runtime · `story.ts` zones, objectives, interactions, unlock, save shape · `script.ts` screenplay with acting direction · `docs.ts` documents · `face.ts` emotions and visemes · `actor.ts` rig, IK, contact poses · `cinema.ts` cutscene runner · `ai.ts` companions, creatures, encounter director · `creatures.ts` creature bodies · `kit.ts` materials, zone building, streaming · `zones-town.ts`, `zones-under.ts`, `zones-home.ts` · `save.ts`. Server relay: `src/server/ch3.ts`.

Test: `node --test tests/chapter3/story.test.mjs`.
