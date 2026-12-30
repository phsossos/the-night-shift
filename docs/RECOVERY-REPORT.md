# Production recovery report

Branch `fix/production-recovery`, based on `main` at `9962369`.

## Root causes

The `update and fix bugs` commit (`9962369`) only partly landed. Text files were added and modified, but:

1. **Obsolete files were not deleted.** `server/index.ts` (Colyseus) and `vite.config.ts` stayed, and `tsconfig.json` type-checked them without their packages. That failed the Cloudflare build.
2. **Binary assets were not moved.** The code requests `/assets`, `/models` and `/people` from `public/`, but the files were still under `src/`. That caused the 404s, and Chapter 2 could not load its models.

## Architecture

One Node process (`next start`) on Render serves the game, its assets and the co-op API `/api/mp/*` (HTTP polling). Rooms live in memory (`src/server/rooms.ts`), so run one instance. Cloudflare is an optional single-player mirror. There is no database.

## Changes

- Moved every GLB and JPG into `public/` (renames only, contents unchanged).
- Removed: Colyseus server, Vite entry and config, `tests/src` source copy, `src/db`, Drizzle config, Netlify files, duplicate patch notes, retired tests, unused `serverUrl.ts`.
- Uninstalled `drizzle-orm`, `drizzle-kit`, `pg`, `@types/pg`, `dotenv`.
- `npm run build` runs the asset check first (`prebuild`).
- Node raised to 22.22.0 (current Wrangler needs 22.19 or newer).
- Pool mirror, ambient occlusion and the lamp count now follow the graphics preset mid-game.
- Added a grab animation and dragging sounds.
- Updated `tests/play.cjs` for the current Chapter 1 story (power, equipment room, loose tile).

## Test results

Run locally against production builds, in headless Chromium with software WebGL.

| Check | Result |
|---|---|
| `npm ci`, build, typecheck, lint on Node 22.22.0 | pass |
| Unit tests (`npm test`) | 16/16 |
| Asset check over HTTP: `next start` and the local Workers runtime | 42/42 |
| `npx @opennextjs/cloudflare build` | pass |
| Single player (`tests/coop/e2e.mjs solo`) | 17/17 |
| Co-op, up to four browsers | 28/28 |
| Touch: 360x800, 390x844, 430x932 | 36/36 |
| Chapter 2 playthrough, all endings | 45/45 |
| Chapter 2 UI and reachability | 52/52 |
| Chapter 1 smoke, both full Chapter 1 endings | pass |

The co-op transition to Chapter 2 was run with three browsers, not four (memory limit of the test machine).

## Not verified

- The live Render and Cloudflare sites (nothing has been pushed or deployed).
- Real phones: frame rate, heat, touch feel. Headless software WebGL says nothing about speed.
- Voice chat audio, TURN, high-latency networks.
- The torch "cover" stagger and SHOUT have no automated test.
- Sounds were not listened to.

## Known limits

- Positions, damage reports and the pursuer are simulated by clients; this is not cheat-proof.
- A restart or redeploy ends active rooms. Render's free plan sleeps when idle.
- Antialiasing changes on the next chapter load.
- `npm audit --omit=dev` lists 4 moderate advisories in the OpenNext dependency chain. No forced fix was applied.

## Deploying

Push with git. GitHub's web upload is what dropped the deletions and binaries last time.

- **Render:** merge into `main`. Build `npm ci --include=dev && npm run build`, start `npm start`, health `/api/health`, 1 instance, `NODE_VERSION=22.22.0` (update it in the dashboard if the service is not a Blueprint).
- **Cloudflare:** build `npx @opennextjs/cloudflare build`, deploy `npx @opennextjs/cloudflare deploy`; set `NODE_VERSION=22.22.0`.
- **Verify:** `node tools/check-assets.mjs --url https://the-night-shift-q1xg.onrender.com`
