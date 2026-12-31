/** Real-browser regression checks for room chat and secret entity test settings. */
const { chromium } = require("playwright");

const URL = process.env.URL || "http://127.0.0.1:5173/?debug";
const WS = process.env.WS || "ws://127.0.0.1:2567";
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? " — " + detail : ""}`);
  if (!ok) process.exitCode = 1;
};
async function until(test, label, timeout = 10000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await test()) return;
    await wait(100);
  }
  throw new Error("Timed out: " + label);
}
async function client(name, code) {
  const browser = await chromium.launch({
    args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 900, height: 520 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(URL);
  await page.waitForFunction(() => window.__tls?.mode === "MENU", null, { timeout: 120000 });
  await page.evaluate(() => { window.__tls.manual = true; });
  await page.evaluate(([n, room, ws]) => window.__tls.joinMultiplayer(ws, n, room), [name, code, WS]);
  await page.waitForFunction(() => window.__tls?.mode === "PLAYING", null, { timeout: 30000 });
  return { browser, page, errors, name };
}
async function stepAll(clients, frames = 20) {
  for (let i = 0; i < frames; i++) {
    await Promise.all(clients.map((c) => c.page.evaluate(() => window.__tls.step(1 / 30))));
    await wait(22);
  }
}
async function unlockSecret(page, password) {
  await page.evaluate(() => window.__tls.openSettings(() => {}));
  await page.getByRole("button", { name: "Secret settings" }).click();
  await page.locator(".secret-gate input").fill(password);
  await page.getByRole("button", { name: "UNLOCK" }).click();
}

(async () => {
  const room = "chat-secret-" + Date.now();
  const clients = [];
  try {
    clients.push(await client("Shift Host", room));
    clients.push(await client("Shift Mate", room));
    await stepAll(clients, 24);

    const authority = await clients[0].page.evaluate(() => window.__tls.mp.entityAuthority);
    const follower = await clients[1].page.evaluate(() => window.__tls.mp.entityAuthority);
    check("first player is the room authority", authority && !follower);

    // First isolate the server relay from the UI submit path.
    const roomReady = await clients[0].page.evaluate(() => !!window.__tls.mp.room && window.__tls.mp.active);
    check("host multiplayer transport is ready", roomReady);
    await clients[0].page.evaluate(() => window.__tls.mp.room.send("chat:send", { text: "Wire check: room relay" }));
    await until(
      () => clients[1].page.locator(".mp-chat-log").textContent().then((v) => v.includes("Wire check: room relay")),
      "server chat relay",
    );
    check("server relays chat messages to another player", await clients[1].page.locator(".mp-chat-log").textContent().then((v) => v.includes("Shift Host: Wire check: room relay")));
    // The server rate-limits chat to one message every 650 ms per player.
    await wait(750);

    // Now verify the actual input and Enter key call the same send path.
    await clients[0].page.evaluate(() => {
      const mp = window.__tls.mp;
      const original = mp.sendChat.bind(mp);
      window.__chatSendCalls = [];
      mp.sendChat = (text) => { window.__chatSendCalls.push(text); original(text); };
    });
    await clients[0].page.locator(".chat-toggle").click();
    await clients[0].page.locator(".chat-input").fill("Team check: basement route clear");
    await clients[0].page.locator(".chat-input").press("Enter");
    await until(
      () => clients[0].page.evaluate(() => window.__chatSendCalls?.includes("Team check: basement route clear")),
      "UI chat submit callback",
    );
    await until(
      () => clients[1].page.locator(".mp-chat-log").textContent().then((v) => v.includes("Team check: basement route clear")),
      "chat relay from UI to second player",
    );
    check("chat input sends messages to the whole room", await clients[1].page.locator(".mp-chat-log").textContent().then((v) => v.includes("Shift Host: Team check: basement route clear")));

    // A late joiner receives the latest room chat history.
    clients.push(await client("Late Joiner", room));
    await until(
      () => clients[2].page.locator(".mp-chat-log").textContent().then((v) => v.includes("Team check: basement route clear")),
      "chat history for late joiner",
    );
    check("late joiner receives room chat history", await clients[2].page.locator(".mp-chat-log").textContent().then((v) => v.includes("Team check: basement route clear")));

    // Confirm a normal shared spawn is active before the host turns it off.
    const spawned = await clients[0].page.evaluate(() => {
      const g = window.__tls;
      g.spawnEntity(0, 10, [[-10, 10], [10, 10]]);
      return g.ai.state !== "DORMANT";
    });
    await stepAll(clients, 18);
    await until(
      () => clients[1].page.evaluate(() => window.__tls.mp.latestEntityState.state !== "DORMANT"),
      "normal entity snapshot before test mode",
    );
    const replicatedSpawnState = await clients[1].page.evaluate(() => window.__tls.mp.latestEntityState.state);
    check("normal entity can spawn before test mode", spawned && replicatedSpawnState !== "DORMANT", replicatedSpawnState);

    // The password gate must reject incorrect codes and reveal the control only for 1836.
    await unlockSecret(clients[0].page, "0000");
    const rejected = await clients[0].page.locator(".secret-controls").evaluate((node) => node.classList.contains("hidden"));
    check("incorrect password keeps secret switch locked", rejected);
    await clients[0].page.locator(".secret-gate input").fill("1836");
    await clients[0].page.getByRole("button", { name: "UNLOCK" }).click();
    const unlocked = await clients[0].page.locator(".secret-controls").evaluate((node) => !node.classList.contains("hidden"));
    check("password 1836 unlocks secret settings", unlocked);

    // The host can disable regular entity spawning for the whole room.
    await clients[0].page.locator("#disable-entity-spawning").check();
    await until(
      () => Promise.all(clients.map((c) => c.page.evaluate(() => window.__tls.entitySpawningDisabled))).then((xs) => xs.every(Boolean)),
      "room-wide entity suppression",
    );
    await stepAll(clients, 18);
    const hostState = await clients[0].page.evaluate(() => window.__tls.ai.state);
    const followerHidden = await clients[1].page.evaluate(() => !window.__tls.ai.model.root.visible);
    check("host despawns current entity when suppression is enabled", hostState === "DORMANT", hostState);
    const followerState = await clients[1].page.evaluate(() => window.__tls.mp.latestEntityState.state);
    check("other players receive the dormant entity state too", followerHidden && followerState === "DORMANT", followerState);

    // A non-authority player can unlock the panel but cannot change the room switch.
    await unlockSecret(clients[1].page, "1836");
    const followerCannotControl = await clients[1].page.locator("#disable-entity-spawning").isDisabled();
    check("only room host can change the multiplayer switch", followerCannotControl);
    await clients[1].page.evaluate(() => window.__tls.ui.close());

    // The spawn API remains blocked while the switch is on.
    const blocked = await clients[0].page.evaluate(() => {
      const g = window.__tls;
      g.spawnEntity(0, 10, [[-10, 10], [10, 10]]);
      return g.ai.state === "DORMANT";
    });
    check("regular spawn request is blocked in test mode", blocked);

    // Scripted appearances remain possible for the ending cinematics.
    const scripted = await clients[0].page.evaluate(() => {
      const g = window.__tls;
      g.ai.script(0, 10, 0);
      return g.ai.state === "SCRIPTED";
    });
    check("scripted cinematic entity remains available", scripted);

    // Switch spawning back on from the host, then confirm a normal spawn works again.
    await clients[0].page.locator("#disable-entity-spawning").uncheck();
    await until(
      () => Promise.all(clients.map((c) => c.page.evaluate(() => window.__tls.entitySpawningDisabled))).then((xs) => xs.every((v) => !v)),
      "room-wide entity suppression reset",
    );
    const enabled = await clients[0].page.evaluate(() => {
      const g = window.__tls;
      g.spawnEntity(0, 10, [[-10, 10], [10, 10]]);
      return g.ai.state === "PATROL";
    });
    check("regular entity spawning resumes when switch is disabled", enabled);

    check("no browser errors", clients.every((c) => c.errors.length === 0),
      clients.flatMap((c) => c.errors.slice(0, 2)).join(" | "));
  } finally {
    await Promise.all(clients.map((c) => c.browser.close().catch(() => {})));
  }
  if (process.exitCode) process.exit(1);
  console.log("ALL CHAT + SECRET CHECKS PASSED");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
