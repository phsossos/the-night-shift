// Shared browser harness. Needs Playwright: set PLAYWRIGHT_DIR or `npm i -D playwright`.
import { createRequire } from "module";
import { spawn } from "child_process";
const require = createRequire((process.env.PLAYWRIGHT_DIR ?? process.cwd()) + "/x.js");
const { chromium } = require("playwright");
export const URL_ = "http://localhost:4173/?debug";

export async function serve() {
  const p = spawn("npx", ["next", "start", "-p", "4173"], { stdio: "ignore", detached: true });
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch("http://localhost:4173/")).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  return () => { try { process.kill(-p.pid); } catch { /* gone */ } };
}

export async function launch({ width = 960, height = 540, touch = false } = {}) {
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  // the assertions read English labels; the game defaults to Vietnamese
  await context.addInitScript(() => { if (!localStorage.getItem("tls.settings")) localStorage.setItem("tls.settings", JSON.stringify({ language: "en" })); });
  const page = await context.newPage();
  const errors = [], warnings = new Map();
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text());
    else if (m.type() === "warning") warnings.set(m.text().slice(0, 160), (warnings.get(m.text().slice(0, 160)) ?? 0) + 1);
  });
  page.setDefaultTimeout(240000);
  return { browser, context, page, errors, warnings };
}

/** main menu -> Chapter Selection -> Chapter 2, then take over the clock */
export async function openCh2(page, opts = {}) {
  await page.goto(URL_);
  await page.getByRole("button", { name: /Chapter Selection|Chọn chương/i }).click();
  await page.locator('[data-chapter="2"]').click();
  await page.waitForFunction(() => window.__ch2 && window.__ch2.mode === "MENU");
  await page.evaluate((o) => {
    const g = window.__ch2;
    g.manual = true;
    Object.assign(g.settings, o.settings ?? {});
    g.applySettings();
    window.sim = (sec, dt = 0.05) => { for (let t = 0; t < sec; t += dt) g.step(dt); };
    // stand in front of an object, look at it, and press the real interact path
    window.goto_ = (id, dist = 1.1) => {
      const a = g.level.acts.find((x) => x.id === id);
      if (!a) throw new Error("no object " + id + " in " + g.data.zone);
      const tries = [[0, 1], [0, -1], [1, 0], [-1, 0], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]];
      for (const d of [dist, 0.8, 1.5, 2])
        for (const [dx, dz] of tries) {
          const p = g.player.pos.set(a.pos.x + dx * d, 0, a.pos.z + dz * d);
          const inside = g.level.colliders.some((c) => !c.off && c.minY < 1.5 && p.x > c.minX - 0.28 && p.x < c.maxX + 0.28 && p.z > c.minZ - 0.28 && p.z < c.maxZ + 0.28);
          if (inside) continue;
          g.player.yaw = Math.atan2(-(a.pos.x - p.x), -(a.pos.z - p.z));
          g.player.pitch = Math.atan2(a.pos.y - 1.66, Math.hypot(a.pos.x - p.x, a.pos.z - p.z));
          g.player.vel.set(0, 0, 0);
          g.step(0.02); g.step(0.02);
          if (g.focus?.id === id) return true;
        }
      return false;
    };
    window.use = (id) => {
      if (!window.goto_(id)) throw new Error(`cannot focus ${id} in ${g.data.zone} (focus=${g.focus?.id}, mode=${g.mode})`);
      g.interact();
      // pickups land when her hand reaches the object
      window.sim(/^(take_|w_)/.test(id) ? 0.8 : 0.1);
    };
    window.press = (re) => {
      const b = [...document.querySelectorAll(".modal:not(.hidden) button")].find((x) => new RegExp(re, "i").test(x.textContent));
      if (!b) throw new Error("no button " + re + " in: " + [...document.querySelectorAll(".modal button")].map((x) => x.textContent).join("|"));
      b.click();
      window.sim(0.05);
    };
  }, opts);
}

export async function shot(page, name) {
  await page.evaluate(() => { const g = window.__ch2; if (g) { g.step(0.001); g.render(); g.render(); } });
  await page.waitForTimeout(450); // let CSS flashes and fades finish
  await page.screenshot({ path: `test-output/${name}.png` });
}
