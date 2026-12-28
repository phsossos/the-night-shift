/** Co-op floor-collapse regression test. Requires the Colyseus server and Vite dev server. */
const { chromium } = require("playwright");

const URL = process.env.URL || "http://127.0.0.1:5173/?debug";
const WS = process.env.WS || "ws://127.0.0.1:2567";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? " — " + detail : ""}`);
  if (!ok) process.exitCode = 1;
};

async function join(name, code) {
  const browser = await chromium.launch({
    args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(URL);
  await page.waitForFunction(() => window.__tls?.mode === "MENU", null, { timeout: 120000 });
  await page.evaluate(() => { window.__tls.manual = true; });
  await page.evaluate(([playerName, roomCode, ws]) =>
    window.__tls.joinMultiplayer(ws, playerName, roomCode), [name, code, WS]);
  await page.waitForFunction(() => window.__tls?.mode === "PLAYING", null, { timeout: 30000 });
  return { browser, page, errors, name };
}

async function run(clients, seconds) {
  const frames = Math.ceil(seconds * 30);
  for (let frame = 0; frame < frames; frame++) {
    await Promise.all(clients.map((client) =>
      client.page.evaluate(() => window.__tls.step(1 / 30))));
    await wait(34);
  }
}

(async () => {
  const room = "fall-sync-" + Date.now();
  const clients = [];
  try {
    clients.push(await join("Fall Test A", room));
    clients.push(await join("Fall Test B", room));

    // Put both players far from the opening. In co-op the collapse must still move both.
    await Promise.all(clients.map((client, index) =>
      client.page.evaluate((i) => {
        const g = window.__tls;
        g.ai.despawn();
        g.teleport("surface", i === 0 ? 0 : 5, 31, 0);
      }, index)));

    const distances = await Promise.all(clients.map((client) =>
      client.page.evaluate(() => Math.hypot(
        window.__tls.player.pos.x + 20,
        window.__tls.player.pos.z + 30,
      ))));
    check("both test players start away from the collapse tile",
      distances.every((distance) => distance > 1.9),
      distances.map((distance) => distance.toFixed(1)).join(" m / ") + " m");

    // One player opens the tile. Shared room progression should start the same
    // collapse sequence for every connected player, regardless of their position.
    await clients[0].page.evaluate(() => window.__tls.setFlag("tile_lifted"));
    await run(clients, 9.5);

    const states = await Promise.all(clients.map((client) =>
      client.page.evaluate(() => ({
        mode: window.__tls.mode,
        zone: window.__tls.data.zone,
        tileLifted: !!window.__tls.data.flags.tile_lifted,
        x: window.__tls.player.pos.x,
        z: window.__tls.player.pos.z,
      }))));

    check("collapse flag reaches both players", states.every((state) => state.tileLifted));
    check("both distant players are moved into the basement",
      states.every((state) => state.zone === "basement"),
      states.map((state) => `${state.zone} @ ${state.x.toFixed(1)},${state.z.toFixed(1)} (${state.mode})`).join(" | "));
    check("no browser errors", clients.every((client) => client.errors.length === 0),
      clients.flatMap((client) => client.errors.slice(0, 2)).join(" | "));
  } finally {
    await Promise.all(clients.map(async (client) => {
      await client.browser.close().catch(() => {});
    }));
  }

  if (process.exitCode) process.exit(1);
  console.log("ALL FALL SYNC CHECKS PASSED");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
