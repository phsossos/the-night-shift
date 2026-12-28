# Deploy THE LAST SHIFT V7.6 to Netlify

This project is configured to build on Netlify. The static client is published from `dist/`; Vite's single-file plugin emits the game as `dist/index.html`. The `buildweb` ZIP contains the deployment project source/configuration, not an already compiled `dist/` site.

1. Extract the source/buildweb ZIP and push the project to a Git repository (for example, GitHub).
2. In Netlify, choose **Add new site → Import an existing project** and connect that repository.
3. Keep the build command `npm ci --include=dev && npm run build` and publish directory `dist` (already stored in `netlify.toml`).
4. Deploy. The build requires Node.js 22.18.0 or newer.

Important: Netlify hosts the static web client. The Colyseus multiplayer server in `server/` is a separate long-running WebSocket service and must be hosted separately with TLS/WSS. In the game's Multiplayer screen, enter that server's public `wss://` address. A Netlify static deploy does not start `npm run server`.

For a local build, run `npm ci` and `npm run build`, then deploy the generated `dist/` directory manually.
