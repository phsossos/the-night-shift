// Reachability, keyboard/mouse, touch, layout customisation, viewports and Vietnamese.
// npm run build && PLAYWRIGHT_DIR=... node tests/chapter2/ui.mjs
import { serve, launch, openCh2, shot, URL_ } from "./lib.mjs";

let failed = 0, total = 0;
const check = (name, ok, extra = "") => { total++; if (!ok) failed++; console.log(ok ? "PASS" : "FAIL", name, extra); };
const stop = await serve();
const allErrors = [];
const start = (page, zone = "lobby", at = [0, 6, 0]) => page.evaluate(([zone, at]) => {
  const g = window.__ch2;
  g.newGame(); g.skip(); window.sim(0.1); window.press("over|xong");
  Object.assign(g.data.flags, { left_flat: true, paid: true });
  g.data.inv = ["camera", "torch"]; g.enter(zone, at, false); g.hands.flashlight.on = true; g.timers = []; window.sim(0.5); g.ui.clearText();
}, [zone, at]);
const low = { quality: "low" };

// ---- every object can actually be walked to, and nobody spawns inside a wall
{
  const s = await launch();
  await openCh2(s.page, { settings: low });
  const bad = await s.page.evaluate(() => {
    const g = window.__ch2, out = [];
    const V = g.player.pos.constructor;
    for (const l of Object.values(g.levels)) {
      const nav = g.navs[l.id];
      nav.doorState = () => "open";
      const inside = (x, z) => l.colliders.some((c) => !c.off && !c.door && c.minY < 1.5 && x > c.minX - 0.25 && x < c.maxX + 0.25 && z > c.minZ - 0.25 && z < c.maxZ + 0.25);
      for (const [k, sp] of Object.entries(l.spawn)) if (inside(sp[0], sp[1])) out.push(`${l.id}: spawn ${k} inside collider`);
      if (l.id === "drain") continue; // no nav targets; covered by the chase test
      const from = new V(l.spawn.start[0], 0, l.spawn.start[1]);
      for (const a of l.acts) {
        let ok = false;
        for (const r of [0.6, 0.9, 1.3, 1.7, 2.1]) {
          if (r > a.reach) break;
          for (let i = 0; i < 16 && !ok; i++) {
            const t = new V(a.pos.x + Math.cos((i / 8) * Math.PI) * r, 0, a.pos.z + Math.sin((i / 8) * Math.PI) * r);
            if (inside(t.x, t.z) || t.x < l.bounds[0] || t.x > l.bounds[1] || t.z < l.bounds[2] || t.z > l.bounds[3]) continue;
            const path = nav.path(from, t);
            const end = path?.length ? path[path.length - 1] : from;
            ok = !!path && Math.hypot(end.x - t.x, end.z - t.z) < 0.5;
          }
          if (ok) break;
        }
        if (!ok) out.push(`${l.id}: cannot walk to ${a.id}`);
      }
    }
    return out;
  });
  check("all interactables reachable on foot, spawns clear", bad.length === 0, bad.join("; "));
  const units = await s.page.evaluate(() => Object.values(window.__ch2.levels).flatMap((l) => Object.keys(l.doors)).filter((d) => /door_\d/.test(d)).length);
  check("eight apartments", units === 8, String(units));

  // ---- real keyboard and mouse events
  await start(s.page);
  const p = s.page;
  const get = () => p.evaluate(() => { const g = window.__ch2; return { x: g.player.pos.x, z: g.player.pos.z, light: g.hands.flashlight.on, cam: g.camOn, block: g.blocking, crouch: g.player.crouching, mode: g.mode }; });
  const hold = async (keys, sec = 1) => { for (const k of keys) await p.keyboard.down(k); await p.evaluate((s) => window.sim(s), sec); const r = await get(); for (const k of keys) await p.keyboard.up(k); return r; };
  let a = await get(), b = await hold(["KeyW"]);
  const walked = a.z - b.z;
  check("W walks", walked > 1.5, walked.toFixed(2));
  a = await get(); b = await hold(["ShiftLeft", "KeyW"]);
  check("Shift runs", a.z - b.z > walked * 1.4, (a.z - b.z).toFixed(2));
  check("C crouches", (await hold(["KeyC"], 0.3)).crouch);
  await p.keyboard.press("KeyF"); check("F toggles flashlight", (await get()).light === false); await p.keyboard.press("KeyF");
  await p.keyboard.press("KeyV"); await p.evaluate(() => window.sim(0.5)); check("V raises camera", (await get()).cam);
  await p.mouse.click(480, 300);
  check("left click takes a photo", await p.evaluate(() => window.__ch2.attackCd > 0));
  await p.mouse.click(480, 300, { button: "right" }); check("right click lowers camera", !(await get()).cam);
  check("Q blocks", (await hold(["KeyQ"], 0.3)).block);
  await p.keyboard.press("Tab"); check("Tab opens journal", (await get()).mode === "MODAL");
  await p.keyboard.press("Tab"); check("Tab closes journal", (await get()).mode === "PLAY");
  await p.keyboard.press("Escape"); check("Esc pauses", (await get()).mode === "PAUSE");
  await p.keyboard.press("Escape"); check("Esc resumes", (await get()).mode === "PLAY");
  allErrors.push(...s.errors); await s.browser.close();
}

// ---- desktop viewports
for (const [w, h] of [[1920, 1080], [1366, 768]]) {
  const s = await launch({ width: w, height: h });
  await openCh2(s.page);
  await shot(s.page, `v${w}_menu`);
  await start(s.page);
  await shot(s.page, `v${w}_game`);
  await s.page.evaluate(() => { window.__ch2.pause(); [...document.querySelectorAll(".modal button")].find((b) => b.textContent === "Settings").click(); });
  await shot(s.page, `v${w}_settings`);
  check(`${w}x${h}: settings panel fits`, await s.page.evaluate(() => { const r = document.querySelector(".c2-settings").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }));
  allErrors.push(...s.errors); await s.browser.close();
}

// ---- touch, landscape phones
for (const [w, h] of [[844, 390], [740, 360]]) {
  const s = await launch({ width: w, height: h, touch: true });
  const p = s.page;
  const cdp = await s.context.newCDPSession(p);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  await p.goto(URL_);
  await p.evaluate(() => localStorage.clear());
  await openCh2(p, { settings: low });
  await shot(p, `m${w}_menu`);
  check(`${w}: every menu button on screen`, await p.evaluate(() => [...document.querySelectorAll(".c2-menu button")].every((b) => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })));
  await start(p);
  await p.evaluate(() => { window.__ch2.data.weapon = "w_bat"; window.__ch2.syncProps(); window.sim(0.5); });
  await shot(p, `m${w}_hud`);
  const layout = await p.evaluate(() => {
    const els = [...document.querySelectorAll(".mobile-controls .touch-button:not([hidden]), .mobile-controls .touch-stick")].filter((e) => e.getClientRects().length);
    const rects = els.map((e) => ({ id: e.dataset.control ?? "move", r: e.getBoundingClientRect() }));
    const out = rects.filter(({ r }) => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight).map((e) => e.id + " off-screen");
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i].r, b = rects[j].r;
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 4 && oy > 4) out.push(`${rects[i].id}/${rects[j].id} overlap`);
    }
    return { ids: rects.map((r) => r.id), out };
  });
  check(`${w}: touch buttons on screen without overlap`, layout.out.length === 0 && layout.ids.length === 10, `${layout.ids.join(",")} ${layout.out.join(";")}`);
  const center = (id) => p.evaluate((id) => { const r = document.querySelector(id === "move" ? ".touch-stick" : `.mobile-controls .touch-${id}`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
  const state = () => p.evaluate(() => { const g = window.__ch2; return { z: g.player.pos.z, yaw: g.player.yaw, light: g.hands.flashlight.on, cam: g.camOn, block: g.blocking, crouch: g.player.crouching, mode: g.mode, cd: g.attackCd, auto: g.player.autoRun }; });
  const tap = async (id, sec = 0.4) => { const [x, y] = await center(id); await touch("touchStart", x, y); await touch("touchEnd"); await p.evaluate((s) => window.sim(s), sec); return state(); };
  const held = async (id) => { const [x, y] = await center(id); await touch("touchStart", x, y); await p.evaluate(() => window.sim(0.3)); const r = await state(); await touch("touchEnd"); await p.evaluate(() => window.sim(0.1)); return r; };
  let a = await state();
  const [sx, sy] = await center("move");
  await touch("touchStart", sx, sy); await touch("touchMove", sx, sy - 50); await p.evaluate(() => window.sim(1));
  let b = await state(); await touch("touchEnd");
  check(`${w}: joystick moves`, a.z - b.z > 1, (a.z - b.z).toFixed(2));
  a = await state();
  await touch("touchStart", w * 0.6, h * 0.3); await touch("touchMove", w * 0.6 - 80, h * 0.3); await touch("touchEnd");
  check(`${w}: swipe turns the camera`, Math.abs((await state()).yaw - a.yaw) > 0.05);
  check(`${w}: LIGHT`, (await tap("flashlight")).light === false); await tap("flashlight");
  check(`${w}: CAM`, (await tap("camera")).cam);
  await shot(p, `m${w}_finder`);
  check(`${w}: SNAP`, (await tap("shutter", 0.05)).cd > 0); await tap("camera");
  check(`${w}: BLOCK hold`, (await held("block")).block);
  check(`${w}: CROUCH hold`, (await held("crouch")).crouch);
  check(`${w}: AUTO run`, (await tap("sprint", 0.3)).auto); await tap("sprint");
  await p.evaluate(() => { window.__ch2.enter("lobby", [4, 6.2, Math.PI], false); window.__ch2.player.pitch = -0.1; window.sim(0.3); });
  check(`${w}: USE interacts`, (await tap("interact")).mode === "MODAL"); await p.evaluate(() => window.press("Close"));
  check(`${w}: BAG`, (await tap("inventory")).mode === "MODAL"); await shot(p, `m${w}_journal`); await p.evaluate(() => window.press("Close"));
  check(`${w}: pause`, (await tap("pause")).mode === "PAUSE"); await shot(p, `m${w}_pause`);

  if (w === 844) {
    await p.evaluate(() => { [...document.querySelectorAll(".modal button")].find((b) => b.textContent === "Settings").click(); [...document.querySelectorAll(".modal button")].find((b) => /Customize/.test(b.textContent)).click(); });
    const item = p.locator('.touch-editor-stage [data-control="camera"]');
    await item.scrollIntoViewIfNeeded();
    const r = await item.boundingBox(), stage = await p.locator(".touch-editor-stage").boundingBox();
    await touch("touchStart", r.x + r.width / 2, r.y + r.height / 2);
    await touch("touchMove", stage.x + stage.width * 0.4, stage.y + stage.height * 0.4);
    await touch("touchEnd");
    await shot(p, "m_editor");
    const moved = await p.evaluate(() => JSON.parse(localStorage.getItem("tls.settings")).mobileControls.layout.camera);
    check("drag customises the camera button", Math.abs(moved.x - 40) < 6 && Math.abs(moved.y - 40) < 8, JSON.stringify(moved));
    await openCh2(p, { settings: low });
    const applied = await p.evaluate(() => document.querySelector(".mobile-controls .touch-camera").style.left);
    check("custom layout survives reload", Math.abs(parseFloat(applied) - moved.x) < 0.1, applied);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    check("portrait shows the rotate prompt", await p.locator(".rotate-gate").isVisible());
    await shot(p, "m_portrait");
  }
  allErrors.push(...s.errors); await s.browser.close();
}

// ---- Vietnamese
{
  const s = await launch({ width: 844, height: 390 });
  const p = s.page;
  await openCh2(p, { settings: { ...low, language: "vi" } });
  await p.evaluate(() => window.__ch2.showMenu());
  await shot(p, "vi_menu");
  check("Vietnamese menu", /Trò chơi mới/.test(await p.textContent("#game")));
  await start(p);
  // the two residents who now live in the lobby are expected; nothing from a finished cinematic may remain
  check("no cinematic actor left behind in the lobby", await p.evaluate(() => window.__ch2.cineActors.every((a) => window.__ch2.data.zone === "lobby" && ["elder", "res_f"].includes(a.role))), await p.evaluate(() => window.__ch2.data.zone + " " + window.__ch2.cineActors.map((a) => a.role ?? "explorer")));
  await shot(p, "vi_hud");
  check("Vietnamese objective", /NHIỆM VỤ|MỤC TIÊU/.test(await p.textContent(".objective")) && !/OBJECTIVE/.test(await p.textContent(".objective")));
  await p.evaluate(() => { const g = window.__ch2; g.data.flags.packed = true; g.enter("flat", "start", false); g.use("phone"); });
  await shot(p, "vi_notice");
  check("Vietnamese emergency notice", /Toàn bộ cư dân phải ở yên/.test(await p.textContent(".c2-notice")));
  await p.evaluate(() => { window.__ch2.resume(); window.__ch2.data.evidence = ["ev_door", "ev_van"]; window.__ch2.data.clues = ["kc_letter"]; window.__ch2.openJournal(); });
  await shot(p, "vi_journal");
  await p.evaluate(() => { window.__ch2.resume(); window.__ch2.endCard("true"); });
  await shot(p, "vi_end");
  check("Vietnamese ending title persists", /KẾT THÚC THẬT/.test(await p.textContent(".c2-endcard")));
  await p.reload();
  await p.getByRole("button", { name: /Chọn chương/i }).click();
  check("language persists across reload", /Khu chung cư/.test(await p.textContent(".chapter-select")));
  await shot(p, "vi_chapters");
  allErrors.push(...s.errors); await s.browser.close();
}
check("no console errors", allErrors.length === 0, allErrors.slice(0, 4).join(" | "));
console.log(`${total - failed}/${total} passed`);
stop();
process.exit(failed ? 1 : 0);
