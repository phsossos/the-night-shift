/**
 * Browser end-to-end against a production server (software WebGL):
 *   npm run build && npx next start -p 3000 &
 *   PLAYWRIGHT_DIR=/path node tests/coop/e2e.mjs [solo|coop|mobile]
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";

const require = createRequire((process.env.PLAYWRIGHT_DIR ?? process.cwd()) + "/x.js");
const { chromium } = require("playwright");
const URL_ = process.env.URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS ?? "/tmp/shots";
mkdirSync(SHOTS, { recursive: true });
const parts = process.argv.slice(2).length ? process.argv.slice(2) : ["solo", "coop", "mobile"];

let passed = 0, failed = 0;
const check = (name, ok, info = "") => {
  ok ? passed++ : failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info === "" ? "" : "  " + JSON.stringify(info)}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

async function open({ width = 960, height = 540, touch = false, settings = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  await context.addInitScript((s) => {
    if (!localStorage.getItem("tls.settings")) localStorage.setItem("tls.settings", JSON.stringify({ language: "en", ...s }));
  }, settings);
  const page = await context.newPage();
  const errors = [], missing = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("response", (r) => r.status() >= 400 && missing.push(r.status() + " " + r.url()));
  page.setDefaultTimeout(180000);
  await page.goto(URL_ + "/?debug");
  await page.waitForFunction(() => window.__tls?.mode === "MENU");
  return { context, page, errors, missing };
}
/** take over the clock, so a slow software renderer cannot starve the simulation */
const drive = (page) => page.evaluate(() => {
  clearInterval(window.__drv);
  window.__drv = setInterval(() => {
    const g = window.__ch2 ?? window.__tls;
    if (!g || g.mode === "LOADING") return;
    g.manual = true;
    g.step(g.mode === "CUTSCENE" ? 0.4 : 0.05);
  }, 50);
});
async function shot(page, name) {
  await page.evaluate(() => { const g = window.__ch2 ?? window.__tls; g.step(0.001); g.render(); g.render(); });
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}
/** how many animation loops are alive: callbacks requested per displayed frame */
const loops = (page) => page.evaluate(() => new Promise((done) => {
  const real = window.requestAnimationFrame.bind(window);
  let requests = 0, frames = 0;
  window.requestAnimationFrame = (cb) => { requests++; return real(cb); };
  const tick = () => {
    if (++frames < 12) return real(tick);
    window.requestAnimationFrame = real;
    done(Math.round(requests / (frames - 1)));
  };
  real(() => { requests = 0; frames = 1; real(tick); });
}));

// ------------------------------------------------------------------ single player
if (parts.includes("solo")) {
  const { context, page, errors, missing } = await open();
  await shot(page, "ch1-menu");
  for (let round = 0; round < 2; round++) {
    await page.getByRole("button", { name: "Chapter Selection" }).click();
    await page.locator('[data-chapter="2"]').click();
    await page.waitForFunction(() => window.__ch2?.mode === "MENU");
    check(`menu -> selection -> Chapter 2 (round ${round + 1})`, await page.evaluate(() => !window.__tls && document.querySelectorAll("canvas.view").length === 1));
    if (round === 0) await shot(page, "ch2-menu");
    check("one render loop in Chapter 2", (await loops(page)) === 1);
    await page.getByRole("button", { name: "Chapter Selection" }).click();
    await page.locator('[data-chapter="1"]').click();
    await page.waitForFunction(() => window.__tls?.mode === "MENU");
    check("back to Chapter 1: one canvas, one loop", (await page.evaluate(() => !window.__ch2 && document.querySelectorAll("canvas.view").length === 1)) && (await loops(page)) === 1);
  }
  // checkpoint save and Continue survive a reload
  await page.evaluate(() => { const g = window.__tls; g.manual = true; g.newGame(); });
  await drive(page);
  await page.waitForFunction(() => window.__tls.mode === "CUTSCENE" || window.__tls.mode === "PLAYING");
  await page.waitForFunction(() => window.__tls.mode === "PLAYING");
  await page.evaluate(() => window.__tls.requestSave("test", true));
  await page.reload();
  await page.waitForFunction(() => window.__tls?.mode === "MENU");
  await page.getByRole("button", { name: "Continue" }).click();
  check("reload + Continue", await page.evaluate(() => window.__tls.mode === "PLAYING"));
  await shot(page, "ch1-play");
  // death in single player is unchanged (no downed state)
  await drive(page);
  await page.evaluate(() => window.__tls.caught());
  await page.waitForFunction(() => window.__tls.mode === "GAME_OVER");
  check("single player: caught -> game over, not downed", await page.evaluate(() => !window.__tls.player.downed));
  await page.getByRole("button", { name: "Restart Checkpoint" }).click();
  // the intended ending leads on to Chapter 2
  await page.evaluate(() => { const g = window.__tls; g.setFlag("drained"); g.climb(); });
  await page.getByRole("button", { name: "Continue to Chapter 2" }).click();
  await page.waitForFunction(() => window.__ch2?.mode === "MENU");
  check("Chapter 1 good ending -> Chapter 2", await page.evaluate(() => !window.__tls));
  await page.getByRole("button", { name: /^New Game$/i }).click();
  await drive(page);
  await page.waitForFunction(() => window.__ch2.mode === "CINE" || window.__ch2.mode === "PLAY");
  await sleep(1500);
  await page.evaluate(() => window.__ch2.skip());
  await sleep(1500);
  await shot(page, "ch2-office");
  check("Chapter 2 new game renders", await page.evaluate(() => window.__ch2.renderer.info.render.triangles > 0 && !!window.__ch2.character));

  // graphics presets
  await page.evaluate(() => { const g = window.__ch2; g.newGame(); g.skip(); g.mode = "PLAY"; g.cine = null; g.clearCine(); g.enter("court", "start", false); g.ui.close(); g.data.inv.push("torch"); g.hands.flashlight.on = true; });
  const stats = {};
  for (const quality of ["high", "medium", "low", "mobile", "high"]) {
    stats[quality] = await page.evaluate((q) => {
      const g = window.__ch2;
      g.manual = true;
      g.settings.quality = q;
      g.applySettings();
      g.step(0.05);
      const r = g.renderer;
      r.info.autoReset = false;
      r.info.reset();
      g.render();
      const out = { calls: r.info.render.calls, ratio: r.getPixelRatio(), shadows: r.shadowMap.enabled, lights: g.pool.filter((l) => l.visible).length, mode: g.mode, zone: g.data.zone, ao: !!g.ao?.enabled, mirror: !!g.levels.court.group.getObjectByName("pool_mirror")?.visible };
      r.info.autoReset = true;
      return out;
    }, quality);
    await shot(page, "ch2-court-" + quality);
  }
  console.log("      presets", JSON.stringify(stats));
  check("mobile preset is below low (pixels, draw calls, lights)", stats.mobile.ratio < stats.low.ratio && stats.mobile.calls < stats.low.calls && stats.mobile.lights < stats.low.lights && !stats.mobile.shadows);
  check("High-only effects follow the preset mid-game (pool mirror, AO)", stats.high.ao && stats.high.mirror && ["medium", "low", "mobile"].every((q) => !stats[q].ao && !stats[q].mirror), stats);
  check("switching presets keeps the session", stats.high.zone === "court" && stats.high.mode === "PLAY" && stats.high.shadows);
  await page.evaluate(() => { const g = window.__ch2; g.settings.quality = "mobile"; g.applySettings(); });
  await page.reload();
  await page.waitForFunction(() => window.__tls?.mode === "MENU");
  check("preset persists across reload", await page.evaluate(() => window.__tls.settings.quality === "mobile" && !window.__tls.renderer.shadowMap.enabled));
  await shot(page, "ch1-menu-mobile");
  check("desktop is never forced to mobile", await (async () => {
    const fresh = await open();
    const ok = await fresh.page.evaluate(() => window.__tls.settings.quality === "medium");
    await fresh.context.close();
    return ok;
  })());
  check("no HTTP errors (single player)", missing.length === 0, missing.slice(0, 8));
  check("no console errors (single player)", errors.length === 0, errors.slice(0, 8));
  await context.close();
}

// ------------------------------------------------------------------ four-player co-op
if (parts.includes("coop")) {
  const code = "e2e" + Date.now().toString(36);
  const clients = [];
  for (let i = 0; i < 4; i++) {
    const c = await open({ width: 640, height: 360, settings: { quality: "mobile" } });
    await c.page.evaluate(() => { window.__tls.manual = true; });
    await c.page.evaluate(([n, k]) => window.__tls.joinMultiplayer(n, k), ["P" + (i + 1), code]);
    await drive(c.page);
    clients.push(c);
  }
  const [a, b, c, d] = clients.map((x) => x.page);
  const row = (page, of = page) => of.evaluate(() => window.__tls?.mp.sessionId ?? window.__ch2.mp.sessionId).then((id) =>
    page.evaluate((i) => { const g = window.__ch2 ?? window.__tls; return g.mp.teamPlayers.find((p) => p.id === i)?.player; }, id));
  const until = async (fn, ms = 15000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await fn()) return true;
      await sleep(150);
    }
    return false;
  };
  const place = (page, x, z, yaw = 0) => page.evaluate(([x, z, yaw]) => {
    const g = window.__ch2 ?? window.__tls;
    g.player.pos.set(x, 0, z);
    g.player.vel.set(0, 0, 0);
    g.player.yaw = yaw;
    g.player.pitch = -0.35;
  }, [x, z, yaw]);

  check("4 players in one room", await until(async () => (await Promise.all(clients.map((x) => x.page.evaluate(() => window.__tls.mp.remotes.size)))).every((n) => n === 3)));
  check("a fifth player is refused", await (async () => {
    const res = await fetch(URL_ + "/api/mp/join", { method: "POST", body: JSON.stringify({ name: "five", code }) });
    return res.status === 409;
  })());
  await place(a, 0, 16);
  await place(b, 0, 17.2, 0);
  await place(c, 2.5, 19, 0.5);
  await place(d, -3, 19, -0.6);
  check("movement synchronises", await until(async () => Math.abs((await row(d, a)).z - 16) < 0.3));
  await a.evaluate(() => window.__tls.setFlag("got_floor_plan"));
  check("objectives synchronise", await until(() => d.evaluate(() => window.__tls.data.flags.got_floor_plan === true)));

  // ---- down
  await a.evaluate(() => window.__tls.coop.hurt(100));
  check("zero HP -> downed, seen by everyone", await until(async () => (await Promise.all([a, b, c, d].map((p) => row(p, a)))).every((r) => r.cond === "downed")));
  const fell = await row(a);
  await a.keyboard.down("KeyW");
  await sleep(1200);
  await a.keyboard.up("KeyW");
  const after = await a.evaluate(() => ({ z: window.__tls.player.pos.z, eye: window.__tls.player.eye, mode: window.__tls.mode }));
  check("downed player cannot walk and lies where it fell", Math.abs(after.z - fell.z) < 0.15 && after.eye < 0.6 && after.mode === "PLAYING", after);
  await shot(a, "coop-downed-self");
  check("downed UI and teammate marker", (await a.locator(".coop-down").isVisible()) && /P1 · \d+s · \d+ m/.test(await c.locator(".coop-marker.down").textContent()));
  await shot(c, "coop-marker");

  // ---- interrupted revive
  await place(b, 0, 17.2, 0);
  await sleep(500);
  await b.keyboard.down("KeyE");
  check("revive starts with progress", await until(async () => (await row(a)).revive > 0.2));
  await shot(b, "coop-reviving");
  await b.keyboard.up("KeyE");
  check("releasing the button cancels", await until(async () => (await row(a)).revive === 0 && (await row(a)).reviver === ""));
  await b.keyboard.down("KeyE");
  await until(async () => (await row(a)).revive > 0.2);
  await b.evaluate(() => window.__tls.coop.hurt(10));
  check("damage to the rescuer cancels", await until(async () => (await row(a)).reviver === ""));
  await sleep(1500);
  check("held button does not silently restart after damage", (await row(a)).reviver === "");
  await b.keyboard.up("KeyE");

  // ---- drag
  await place(b, 0, 17.2, Math.PI);
  await place(a, 0, 16);
  await place(b, 0, 17.2, 0);
  await sleep(600);
  await b.keyboard.press("KeyX");
  check("drag attaches", await until(async () => (await row(a)).dragger !== ""));
  await b.evaluate(() => { window.__tls.player.yaw = Math.PI; }); // walk away, pulling
  await b.keyboard.down("KeyW");
  await sleep(2600);
  await shot(c, "coop-drag-third-person");
  await c.evaluate(() => { const g = window.__tls; const p = g.mp.teamPlayers.find((x) => x.player.name === "P1").player; g.player.pos.set(p.x + 2.2, 0, p.z + 0.4); g.player.yaw = Math.PI / 2; g.player.pitch = -0.5; g.flashlight.on = true; });
  await sleep(700);
  await shot(c, "coop-drag-close");
  await sleep(1200);
  await b.keyboard.up("KeyW");
  await sleep(800);
  const [body, hauler] = [await row(c, a), await row(c, b)];
  const gap = Math.hypot(body.x - hauler.x, body.z - hauler.z);
  check("body physically follows the rescuer", body.z > fell.z + 2 && gap < 1.8 && gap > 0.4, { from: fell.z, to: body.z, gap });
  check("downed player's view travels with the body", Math.abs((await a.evaluate(() => window.__tls.player.pos.z)) - body.z) < 0.4);
  check("dragging slows the rescuer and blocks sprint", await b.evaluate(() => window.__tls.player.dragging && !window.__tls.player.running));
  await b.keyboard.press("KeyX");
  check("release", await until(async () => (await row(a)).dragger === ""));

  // ---- revive after drag, timed
  await sleep(600);
  await b.keyboard.down("KeyE");
  await until(async () => (await row(a)).reviver !== "");
  const t0 = Date.now();
  const done = await until(async () => (await row(a)).cond === "up", 12000);
  const took = (Date.now() - t0) / 1000;
  await b.keyboard.up("KeyE");
  check("revive after drag completes in about five seconds", done && took > 4.2 && took < 6.5, took);
  check("revived with half health and can stand", (await row(a)).hp === 50 && (await until(() => a.evaluate(() => window.__tls.player.eye > 1.5 && !window.__tls.player.downed))));

  // ---- pings
  await c.keyboard.press("KeyZ");
  await c.keyboard.press("Digit1");
  check("ping reaches teammates and not the sender", (await until(async () => (await d.locator(".coop-marker.enemy").count()) === 1)) && (await c.locator(".coop-marker.enemy").count()) === 0);

  // ---- disconnect / reconnect while downed
  await sleep(4200);
  await d.evaluate(() => window.__tls.coop.hurt(100));
  await until(async () => (await row(a, d)).cond === "downed");
  await clients[3].context.setOffline(true);
  check("disconnect is detected", await until(async () => (await row(a, d)).connected === false, 20000));
  await clients[3].context.setOffline(false);
  check("reconnect keeps the downed state", await until(async () => { const r = await row(a, d); return r.connected && r.cond === "downed"; }, 20000));
  clients[3].errors.length = 0; // the deliberate offline period

  // ---- everyone to Chapter 2 (three browsers: four Chapter 2 tabs need more than 4 GB with software GL)
  const leaver = clients.pop();
  const leaverErrors = leaver.errors.slice(), leaverMissing = leaver.missing.slice();
  await leaver.page.evaluate(() => window.__tls.mp.leave());
  await leaver.context.close();
  check("a player leaving frees the seat for the others", await until(async () => (await a.evaluate(() => window.__tls.mp.remotes.size)) === 2));
  await a.evaluate(() => window.__tls.setFlag("drained"));
  await sleep(1200);
  await a.evaluate(() => window.__tls.climb());
  check("whole room enters Chapter 2", await until(async () => (await Promise.all(clients.map((x) => x.page.evaluate(() => !!window.__ch2 && window.__ch2.mode !== "LOADING" && !!window.__ch2.mp)))).every(Boolean), 150000));
  for (const x of clients) await x.page.evaluate(() => { const g = window.__ch2; g.manual = true; g.skip(); g.mode = "PLAY"; g.cine = null; g.clearCine(); g.enter("court", "start", false); g.ui.close(); });
  check("Chapter 2: teammates visible, everyone on their feet", await until(async () => (await Promise.all(clients.map((x) => x.page.evaluate(() => window.__ch2.mp.remotes.size === 2 && window.__ch2.mp.self.cond === "up")))).every(Boolean)));
  await place(a, 0, -4);
  await place(b, 0, -2.8, 0);
  await sleep(900);
  await a.evaluate(() => window.__ch2.struck());
  await sleep(2200);
  await a.evaluate(() => window.__ch2.struck());
  check("Chapter 2: two blows down her", await until(async () => (await row(a)).cond === "downed"));
  await sleep(500);
  await b.keyboard.down("KeyE");
  check("Chapter 2: revive works", await until(async () => (await row(a)).cond === "up", 12000));
  await b.keyboard.up("KeyE");
  await shot(b, "coop-ch2");

  const errs = [...leaverErrors, ...clients.flatMap((x) => x.errors)], miss = [...leaverMissing, ...clients.flatMap((x) => x.missing)];
  check("no HTTP errors (co-op)", miss.length === 0, miss.slice(0, 8));
  check("no console errors (co-op)", errs.length === 0, errs.slice(0, 8));
  for (const x of clients) await x.context.close();
}

// ------------------------------------------------------------------ phones
if (parts.includes("mobile")) {
  for (const [w, h] of [[360, 800], [390, 844], [430, 932]]) {
    const code = "m" + w + Date.now().toString(36);
    const phone = await open({ width: w, height: h, touch: true });
    check(`${w}x${h}: phone mode is suggested, not forced`, (await phone.page.evaluate(() => window.__tls.settings.quality)) === "medium" && (await phone.page.getByRole("button", { name: /Use Mobile mode/ }).count()) === 1);
    await shot(phone.page, `m${w}-portrait-menu`);
    check(`${w}x${h}: portrait shows the rotate prompt`, await phone.page.locator(".rotate-gate").isVisible());
    await phone.page.setViewportSize({ width: h, height: w });
    await phone.page.getByRole("button", { name: /Use Mobile mode/ }).tap();
    await shot(phone.page, `m${w}-menu`);
    const mate = await open({ width: 640, height: 360, settings: { quality: "mobile" } });
    for (const [x, n] of [[phone, "Phone"], [mate, "Mate"]]) {
      await x.page.evaluate(() => { window.__tls.manual = true; });
      await x.page.evaluate(([n, k]) => window.__tls.joinMultiplayer(n, k), [n, code]);
      await drive(x.page);
    }
    const p = phone.page, m = mate.page;
    await p.evaluate(() => { const g = window.__tls; g.player.pos.set(0, 0, 17); g.player.yaw = 0; g.player.pitch = -0.3; });
    await m.evaluate(() => { window.__tls.player.pos.set(0, 0, 15.9); });
    await sleep(800);
    await m.evaluate(() => window.__tls.coop.hurt(100));
    await p.locator('[data-coop="revive"]').waitFor({ state: "visible" });
    const overlaps = () => p.evaluate(() => {
      const els = [...document.querySelectorAll(".touch-button, .touch-stick, .coop-btn, .comms-button, .chat-toggle, .coop-team")].filter((e) => e.offsetParent !== null && !e.hidden);
      const bad = [], out = [];
      for (let i = 0; i < els.length; i++) {
        const a = els[i].getBoundingClientRect(), name = (e) => e.dataset.control ?? e.dataset.coop ?? e.className;
        if (a.left < -1 || a.top < -1 || a.right > innerWidth + 1 || a.bottom > innerHeight + 1) out.push(name(els[i]));
        for (let j = i + 1; j < els.length; j++) {
          const b = els[j].getBoundingClientRect();
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 6 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 6) bad.push(name(els[i]) + "+" + name(els[j]));
        }
      }
      return { bad, out };
    });
    const o = await overlaps();
    await shot(p, `m${w}-rescuer`);
    check(`${w}x${h}: touch buttons on screen and not overlapping`, o.bad.length === 0 && o.out.length === 0, o);
    const touch = await p.context().newCDPSession(p);
    const centre = async (sel) => { const r = await p.locator(sel).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    const finger = (type, points = []) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    await finger("touchStart", [await centre('[data-coop="drag"]')]);
    await finger("touchEnd");
    await p.waitForFunction(() => window.__tls.mp.self.dragging !== "");
    await finger("touchStart", [await centre('[data-coop="drag"]')]);
    await finger("touchEnd");
    await p.waitForFunction(() => window.__tls.mp.self.dragging === "");
    check(`${w}x${h}: touch drag and release`, true);
    await sleep(400);
    await finger("touchStart", [await centre('[data-coop="revive"]')]);
    await sleep(2000);
    await shot(p, `m${w}-reviving`);
    const ok = await m.waitForFunction(() => window.__tls.mp.self.cond === "up", null, { timeout: 12000 }).then(() => true, () => false);
    await finger("touchEnd");
    check(`${w}x${h}: touch hold revives`, ok);
    await p.locator('[data-coop="ping"]').tap();
    await p.locator('[data-ping="help"]').tap();
    check(`${w}x${h}: touch ping`, await m.locator(".coop-marker.help").waitFor().then(() => true, () => false));
    // stick, look, bag and pause
    const before = await p.evaluate(() => [window.__tls.player.pos.z, window.__tls.player.yaw]);
    const s = await centre(".touch-stick");
    await finger("touchStart", [{ ...s, id: 1 }]);
    await finger("touchMove", [{ x: s.x, y: s.y - 50, id: 1 }]);
    await sleep(700);
    await finger("touchEnd");
    await finger("touchStart", [{ x: h * 0.55, y: w * 0.35 }]);
    await finger("touchMove", [{ x: h * 0.65, y: w * 0.35 }]);
    await finger("touchEnd");
    await sleep(200);
    const moved = await p.evaluate(() => [window.__tls.player.pos.z, window.__tls.player.yaw]);
    check(`${w}x${h}: stick moves, swipe looks`, Math.abs(moved[0] - before[0]) > 0.3 && Math.abs(moved[1] - before[1]) > 0.05);
    await p.locator(".touch-inventory").tap();
    check(`${w}x${h}: inventory`, await p.evaluate(() => window.__tls.mode === "INVENTORY"));
    await p.evaluate(() => window.__tls.resume());
    await sleep(200);
    await p.locator(".touch-pause").tap();
    check(`${w}x${h}: pause`, await p.evaluate(() => window.__tls.mode === "PAUSED"));
    await p.evaluate(() => window.__tls.resume());
    await p.evaluate(() => window.__tls.coop.hurt(100));
    await p.waitForFunction(() => window.__tls.player.downed);
    await sleep(600);
    await shot(p, `m${w}-downed`);
    const d = await overlaps();
    check(`${w}x${h}: downed layout`, d.out.length === 0 && d.bad.length === 0 && (await p.locator(".coop-down").isVisible()), d);
    await p.setViewportSize({ width: w, height: h });
    await sleep(500);
    check(`${w}x${h}: portrait asks to rotate`, await p.locator(".rotate-gate").isVisible());
    check(`${w}x${h}: no console or HTTP errors`, phone.errors.length + mate.errors.length + phone.missing.length + mate.missing.length === 0, [...phone.errors, ...mate.errors, ...phone.missing].slice(0, 6));
    await phone.context.close();
    await mate.context.close();
  }
}

await browser.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
