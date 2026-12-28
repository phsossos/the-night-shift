/** Two independent browsers against a real Colyseus server. `npm run server`, `npm run dev`, then `node tests/multiplayer.cjs` */
const { chromium } = require("playwright");
const URL = process.env.URL || "http://localhost:5173/?debug";
const SHOTS = process.env.SHOTS || "tests/shots";
let failed = 0;
const check = (name, ok, info = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info ? "  " + info : ""}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function client(name, room) {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(URL);
  await page.waitForFunction(() => window.__tls?.mode === "MENU", null, { timeout: 120000 });
  await page.evaluate(() => { window.__tls.manual = true; });
  await page.evaluate(([n, r]) => window.__tls.joinMultiplayer("ws://localhost:2567", n, r), [name, room]);
  return { browser, page, errors, name };
}

/** drive both games in lock step so a slow software renderer cannot starve the simulation */
async function run(clients, seconds) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    await Promise.all(clients.map((c) => c.page.evaluate(() => window.__tls.step(1 / 30))));
    await wait(25);
  }
}
const remote = (c) => c.page.evaluate(() => [...window.__tls.mp.remotes.values()].map((r) => ({
  name: r.latest.name, x: r.root.position.x, y: r.root.position.y, z: r.root.position.z, yaw: r.root.rotation.y,
  visible: r.root.visible, state: r.animator.state, crouch: r.latest.crouch, flashlight: r.latest.flashlight, light: r.light.intensity,
})));
const shot = async (c, file) => {
  await c.page.evaluate(() => window.__tls.render());
  await c.page.screenshot({ path: `${SHOTS}/${file}` });
};

(async () => {
  const room = "t" + Date.now();
  const a = await client("Alice", room);
  const b = await client("Bea", room);
  const all = [a, b];
  for (const c of all) await c.page.evaluate(() => { window.__tls.ai.despawn(); window.__tls.director.update = () => {}; });
  await run(all, 2);
  let ra = (await remote(a))[0], rb = (await remote(b))[0];
  check("each client sees the other", ra?.name === "Bea" && rb?.name === "Alice");
  const initialSpawn = await a.page.evaluate(() => ({ x: window.__tls.player.pos.x, z: window.__tls.player.pos.z }));
  const secondSpawn = await b.page.evaluate(() => ({ x: window.__tls.player.pos.x, z: window.__tls.player.pos.z }));
  check("second player joins at first player's spawn", Math.hypot(initialSpawn.x - secondSpawn.x, initialSpawn.z - secondSpawn.z) < 0.15,
    `${initialSpawn.x.toFixed(2)},${initialSpawn.z.toFixed(2)} / ${secondSpawn.x.toFixed(2)},${secondSpawn.z.toFixed(2)}`);
  check("idle state, torch lit", ra.state === "idle" && ra.light > 0, `${ra.state} ${ra.light.toFixed(0)}`);

  // Room progression is shared without copying player positions or single-player saves.
  await a.page.evaluate(() => {
    const g = window.__tls;
    g.data.flags.got_floor_plan = true;
    g.data.inv.push("floor_plan", "battery_a");
    g.data.flags.got_battery_a = true;
    g.data.doors.gate = "open";
  });
  await run(all, 1);
  const shared = await b.page.evaluate(() => ({
    flag: !!window.__tls.data.flags.got_floor_plan,
    item: window.__tls.data.inv.includes("floor_plan"),
    battery: window.__tls.data.inv.includes("battery_a"),
    hidden: window.__tls.world.refs.item_floor_plan.visible === false,
    door: window.__tls.world.doors.gate.state,
  }));
  check("shared quest flags", shared.flag);
  check("shared collected items", shared.item && shared.hidden);
  check("shared team battery available", shared.battery);
  check("shared door state", shared.door === "open", shared.door);
  await b.page.evaluate(() => {
    const g = window.__tls;
    g.data.doors.gate = "closed";
    const battery = g.data.inv.indexOf("battery_a");
    if (battery >= 0) g.data.inv.splice(battery, 1);
  });
  await run(all, 1);
  check("door state changes sync back", await a.page.evaluate(() => window.__tls.world.doors.gate.state === "closed"));
  check("consumed team battery is removed from all players", await a.page.evaluate(() => !window.__tls.data.inv.includes("battery_a")));

  // Alice looks at Bea from the front
  await b.page.evaluate(() => { const g = window.__tls; g.player.pos.set(0, 0, 28.2); g.player.yaw = Math.PI; });
  await a.page.evaluate(() => { const g = window.__tls; g.player.pos.set(0, 0, 30.6); g.player.yaw = 0; g.player.pitch = -0.12; });
  await run(all, 1.5);
  await shot(a, "remote-front.png");
  await b.page.evaluate(() => { window.__tls.player.yaw = Math.PI / 2; });
  await run(all, 1);
  await shot(a, "remote-side.png");
  await b.page.evaluate(() => { window.__tls.player.yaw = 0; });
  await run(all, 1);
  await shot(a, "remote-back.png");

  // walking, facing the direction of travel, without pops
  await b.page.evaluate(() => window.__tls.player.keys.add("KeyW"));
  const path = [];
  for (let i = 0; i < 8; i++) {
    await run(all, 0.25);
    path.push((await remote(a))[0]);
  }
  check("walk animation", path.some((p) => p.state === "walking"), [...new Set(path.map((p) => p.state))].join(","));
  check("moves forward along -Z at yaw 0", path.at(-1).z < path[0].z - 1, `${path[0].z.toFixed(2)} -> ${path.at(-1).z.toFixed(2)}`);
  check("no teleporting", path.every((p, i) => !i || Math.abs(p.z - path[i - 1].z) < 1.6));
  await shot(a, "remote-walk.png");
  await b.page.evaluate(() => { const g = window.__tls; g.player.pos.set(0, 0, 33); g.player.keys.add("ShiftLeft"); });
  await run(all, 1);
  check("run animation", (await remote(a))[0].state === "running", (await remote(a))[0].state);
  await b.page.evaluate(() => { const g = window.__tls; g.player.keys.clear(); g.player.pos.set(0, 0, 28.4); g.player.yaw = Math.PI; g.player.keys.add("KeyC"); });
  await run(all, 1.5);
  check("crouch synced", (await remote(a))[0].state === "crouching" && (await remote(a))[0].crouch);
  await shot(a, "remote-crouch.png");
  await b.page.evaluate(() => { const g = window.__tls; g.player.keys.clear(); g.flashlight.on = false; });
  await run(all, 1);
  ra = (await remote(a))[0];
  check("flashlight off synced", !ra.flashlight && ra.light === 0);
  await b.page.evaluate(() => window.__tls.player.keys.add("Space"));
  const air = [];
  for (let i = 0; i < 6; i++) { await run(all, 0.12); air.push((await remote(a))[0].state); }
  await b.page.evaluate(() => window.__tls.player.keys.clear());
  check("jump / fall", air.includes("jumping") || air.includes("falling"), [...new Set(air)].join(","));
  await run(all, 1);
  await b.page.evaluate(() => { window.__tls.hands.play("door", {}); });
  await run(all, 0.4);
  check("interaction synced", (await remote(a))[0].state === "interacting", (await remote(a))[0].state);
  await shot(a, "remote-interact.png");
  await run(all, 2);

  // Move the first player into another zone before the third player joins.
  // The late joiner must inherit this current location, not the surface lobby spawn.
  await a.page.evaluate(() => window.__tls.teleport("basement", 116.4, -5.2, 1.15));
  await run(all, 2);
  const anchorSpawn = await a.page.evaluate(() => ({
    x: window.__tls.player.pos.x, z: window.__tls.player.pos.z,
    zone: window.__tls.data.zone, yaw: window.__tls.player.yaw, pitch: window.__tls.player.pitch,
  }));

  // third client, then leave
  const c = await client("Cara", room);
  all.push(c);
  await c.page.evaluate(() => { window.__tls.ai.despawn(); window.__tls.director.update = () => {}; });
  await run(all, 2);
  const lateSpawn = await c.page.evaluate(() => ({
    x: window.__tls.player.pos.x, z: window.__tls.player.pos.z,
    zone: window.__tls.data.zone, yaw: window.__tls.player.yaw, pitch: window.__tls.player.pitch,
  }));
  check("three players", (await remote(a)).length === 2 && (await remote(c)).length === 2);
  check("late joiner spawns beside first player in the current zone",
    Math.hypot(anchorSpawn.x - lateSpawn.x, anchorSpawn.z - lateSpawn.z) < 0.15 && lateSpawn.zone === anchorSpawn.zone && Math.abs(lateSpawn.yaw - anchorSpawn.yaw) < 0.05 && Math.abs(lateSpawn.pitch - anchorSpawn.pitch) < 0.05,
    `${lateSpawn.zone} ${lateSpawn.x.toFixed(2)},${lateSpawn.z.toFixed(2)} yaw ${lateSpawn.yaw.toFixed(2)}`);
  check("late joiner receives canonical progression", await c.page.evaluate(() => {
    const g = window.__tls;
    return !!g.data.flags.got_floor_plan && g.data.inv.includes("floor_plan") && !g.data.inv.includes("battery_a") && g.world.doors.gate.state === "closed";
  }));
  const geo = () => a.page.evaluate(() => window.__tls.renderer.info.memory.geometries);
  await shot(a, "three-players.png");
  const before = await geo();
  await c.page.evaluate(() => window.__tls.showMenu());
  await run([a, b], 1.5);
  check("leaving player is removed", (await remote(a)).length === 1);
  check("no geometry growth after leave", (await geo()) <= before, `${before} -> ${await geo()}`);
  await c.page.evaluate((r) => window.__tls.joinMultiplayer("ws://localhost:2567", "Cara", r), room);
  await run(all, 1.5);
  check("rejoin", (await remote(a)).length === 2);
  const rejoinedSpawn = await c.page.evaluate(() => ({ x: window.__tls.player.pos.x, z: window.__tls.player.pos.z, zone: window.__tls.data.zone }));
  check("rejoining player returns to its assigned room spawn",
    Math.hypot(anchorSpawn.x - rejoinedSpawn.x, anchorSpawn.z - rejoinedSpawn.z) < 0.15 && rejoinedSpawn.zone === anchorSpawn.zone,
    `${rejoinedSpawn.zone} ${rejoinedSpawn.x.toFixed(2)},${rejoinedSpawn.z.toFixed(2)}`);

  // abrupt network drop: the seat is held and the client reconnects by itself
  await c.page.evaluate(() => window.__tls.mp.room.connection.transport.ws.close(4010));
  await run(all, 6);
  const rs = { seen: (await remote(a)).length, active: await c.page.evaluate(() => window.__tls.mp.active), mode: await c.page.evaluate(() => window.__tls.mode) };
  check("reconnects after a dropped socket", rs.seen === 2 && rs.active, JSON.stringify(rs));

  check("single-player save untouched", (await a.page.evaluate(() => localStorage.getItem("tls.save"))) === null);
  for (const x of all) check(`no page errors (${x.name})`, x.errors.length === 0, x.errors.slice(0, 3).join(" | "));
  await Promise.all(all.map((x) => x.browser.close()));
  console.log(failed ? `${failed} FAILED` : "ALL PASSED");
  process.exit(failed ? 1 : 0);
})();
