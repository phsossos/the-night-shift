// Chapter 1 regression through the real menu, including a round trip to Chapter 2.
// npm run build && PLAYWRIGHT_DIR=... node tests/chapter2/ch1-smoke.mjs
import { serve, launch, shot, URL_ } from "./lib.mjs";

let failed = 0, total = 0;
const check = (name, ok, extra = "") => { total++; if (!ok) failed++; console.log(ok ? "PASS" : "FAIL", name, extra); };
const stop = await serve();
const { browser, page: p, errors } = await launch();
try {
  const ready = () => p.waitForFunction(() => window.__tls && window.__tls.mode === "MENU");
  const take = () => p.evaluate(() => { const g = window.__tls; g.manual = true; window.sim = (s) => { for (let t = 0; t < s; t += 0.05) g.step(0.05); }; });
  const menu = () => p.evaluate(() => [...document.querySelectorAll(".modal button")].map((b) => b.textContent));
  await p.goto(URL_);
  await ready();
  await take();
  const items = await menu();
  check("main menu keeps its entries and adds Chapter Selection", ["New Game", "Continue", "Multiplayer", "Chapter Selection", "Settings", "Credits"].every((x) => items.includes(x)), items.join(","));
  await p.evaluate(() => { window.__tls.newGame(); window.sim(15); });
  check("intro finishes into gameplay", await p.evaluate(() => window.__tls.mode === "PLAYING"));
  const z0 = await p.evaluate(() => window.__tls.player.pos.z);
  await p.keyboard.down("KeyW");
  await p.evaluate(() => window.sim(1));
  await p.keyboard.up("KeyW");
  check("walking", await p.evaluate((z) => z - window.__tls.player.pos.z > 1, z0));
  await shot(p, "ch1_game");
  await p.evaluate(() => { window.__tls.render(); });
  await p.screenshot({ path: "test-output/ch1_game.png" });
  await p.keyboard.press("KeyF");
  check("flashlight toggles", await p.evaluate(() => window.__tls.hands.flashlight.on === false));
  await p.keyboard.press("Tab");
  check("inventory opens", await p.evaluate(() => window.__tls.mode === "INVENTORY"));
  await p.keyboard.press("Tab");
  await p.keyboard.press("Escape");
  check("pause opens", await p.evaluate(() => window.__tls.mode === "PAUSED"));
  await p.evaluate(() => { window.__tls.settings.language = "vi"; window.__tls.applySettings(); window.__tls.showMenu(); });
  check("Vietnamese localisation, including the new button", (await menu()).includes("Chọn chương"));
  await p.reload();
  await ready();
  await take();
  check("save survives reload (Continue enabled)", await p.evaluate(() => !!localStorage.getItem("tls.save") && ![...document.querySelectorAll(".modal button")].find((b) => /Tiếp tục/.test(b.textContent)).disabled));
  const save = await p.evaluate(() => localStorage.getItem("tls.save"));
  await p.getByRole("button", { name: "Chọn chương" }).click();
  await p.locator('[data-chapter="2"]').click();
  await p.waitForFunction(() => window.__ch2 && window.__ch2.mode === "MENU");
  await p.evaluate(() => [...document.querySelectorAll(".c2-menu button")].find((b) => /Chọn chương/.test(b.textContent)).click());
  await p.locator('[data-chapter="1"]').click();
  await ready();
  await take();
  await p.evaluate(() => { window.__tls.loadCheckpoint(); window.sim(1); });
  check("Chapter 1 resumes after visiting Chapter 2", await p.evaluate(() => window.__tls.mode === "PLAYING"));
  check("Chapter 1 save unchanged by Chapter 2", await p.evaluate((s) => JSON.parse(s).checkpoint === JSON.parse(localStorage.getItem("tls.save")).checkpoint, save));
  check("only one canvas after switching", (await p.locator("canvas.view").count()) === 1);
} catch (e) {
  check("run", false, e.message.split("\n")[0]);
}
check("no console errors", errors.length === 0, errors.slice(0, 4).join(" | "));
console.log(`${total - failed}/${total} passed`);
await browser.close();
stop();
process.exit(failed ? 1 : 0);
