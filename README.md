# THE LAST SHIFT — Ca trực cuối cùng

3D psychological survival horror (Three.js on Next.js). Single player or co-op for up to 4. No database: progress is saved in the browser (`localStorage`).

## Chapter 3 — Below the Silence

Chapter Selection → Chapter 3 (unlocked by a good Chapter 2 ending). See `CHAPTER-3.md`, `CHAPTER-3-QA.md`, `CHAPTER-3-PERFORMANCE.md` and `ASSET-LICENSES.md`.

## Which URL to open

| URL | What works |
|---|---|
| **https://the-night-shift-q1xg.onrender.com** (production) | Everything, including multiplayer |
| https://the-night-shift.dream123phong.workers.dev (optional mirror) | Single player only; multiplayer shows a message pointing to Render |

Saves and settings belong to each URL separately (browser storage is per origin).

## Architecture

One long-running Node process (`next start`) serves the page, the static assets (`public/assets`, `public/models`, `public/people`) and the co-op API `/api/mp/[op]` (HTTP polling, **not** WebSocket). Rooms are in memory (`src/server/rooms.ts`), so run exactly one instance; a restart or redeploy ends active rooms. Voice chat is peer-to-peer WebRTC signalled through the same API.

The room decides HP, downed state, bleed-out, revive and drag (`src/server/coop.ts`). Positions and the pursuer are simulated by clients (Chapter 1: one elected client; Chapter 2: each client), as before; this is not cheat-proof.

| Part | Hosted on | Address |
|---|---|---|
| Frontend + static assets | Render (the same Node process) | https://the-night-shift-q1xg.onrender.com |
| Multiplayer server | Render (the same Node process) | `POST /api/mp/join`, `/api/mp/sync`, `/api/mp/leave` (same origin) |
| Health check | Render | `GET /api/health` |
| Database | none | |

## Deploying an update

Merge or push to the branch Render watches (`main`); `autoDeploy` builds it. Use **git** (`git push`), not GitHub's "Add files via upload": the web upload does not delete removed files and can leave binary assets behind, which is what broke the build and every texture and model in December. `npm run build` now runs the asset check first and fails if a referenced file is missing.

Then verify: `node tools/check-assets.mjs --url https://the-night-shift-q1xg.onrender.com`

## Deploy

**Render (production, `render.yaml`)**: New → Blueprint → pick this repository → Deploy. For an existing service set Build `npm ci --include=dev && npm run build`, Start `npm start`, Health check `/api/health`, 1 instance, `NODE_VERSION=22.22.0`. The free plan sleeps when idle; the first visit can take about a minute.

Optional variables: `BLEEDOUT_SECONDS` (10–600, default 45), `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL`.

**Cloudflare mirror (optional, single player only)**: build `npx @opennextjs/cloudflare build`, deploy `npx @opennextjs/cloudflare deploy` (`wrangler.jsonc`), Node 22.19 or newer.

## Co-op survival

| Desktop | Touch | Action |
|---|---|---|
| hold E | hold REVIVE | revive a downed teammate (5 s) |
| X | DRAG / LET GO | drag a downed teammate |
| Z, then 1–5 or click | PING | enemy, need help, safe place, item, objective (8 s, teammates only) |
| H | SHOUT | loud distraction (20 s cooldown) |
| E while down | HELP! | call for help |

- At 0 HP you are downed for 45 s. Revive restores 50 HP (70 in a safe area) and gives 4 s of protection. Releasing, moving away, taking damage or disconnecting cancels it.
- Chapter 1: being caught downs you. Chapter 2: two blows (60 damage each). HP regenerates after 20 s without damage.
- Dragging is slow, blocks attacks and interactions, stays inside one area, and makes noise.
- Cover: while someone is reviving, another player's torch on the pursuer (within 9 m) holds it for 2 s, every 12 s at most.
- If nobody is left standing, bleed-out drops to 5 s. Death returns you to your checkpoint.

**Safe areas** (bleed-out at half speed): outside the hospital gate, the basement security room, the foot of the sewer ladder; Chapter 2 office, flat, courtyard, stairwell, and the stair/lift landings of the lobby, floors 7/12 and car park. Coordinates: `src/coop/rules.ts`.

## Graphics

Settings → Graphics quality: **Mobile / Ultra Low**, Low, Medium, High. Phone mode renders at 0.62 of CSS resolution (adapts down to 0.5), caps at 30 FPS, turns off shadows and post-processing (vignette and damage tint become CSS), uses fewer lamps, 512 px textures and culls small distant objects. It is suggested on weak touch devices and never applied automatically. Antialiasing changes on the next chapter load.

## Tests

```bash
npm ci && npm run build && npm run typecheck && npm run lint
node tools/check-assets.mjs                      # add --url https://host to check a deployment
npm test                                        # co-op rules and story unit tests
# browser suites (set PLAYWRIGHT_DIR to a folder with playwright installed)
npx next start -p 3000 & node tests/coop/e2e.mjs solo|coop|mobile
node tests/chapter2/e2e.mjs                      # also ui, gameplay, clipping, ch1-smoke (start their own server)
node tests/play.cjs                              # full Chapter 1, both endings (needs next start on :3000)
```

Credits: `ASSET_CREDITS.md`. Old patch notes and retired tests: `docs/history/`.
