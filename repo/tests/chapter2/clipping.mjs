// Plays every Chapter 2 cutscene and reports any moment an actor overlaps level geometry.
// npm run build && node tests/chapter2/clipping.mjs
import { serve, launch, openCh2 } from "./lib.mjs";
const stop = await serve();
const { browser, page, errors } = await launch({ width: 480, height: 270 });
await openCh2(page);
const report = await page.evaluate(() => {
  const g = window.__ch2, C = window.__cine;
  const R = 0.22;
  const out = {};
  const audit = (name, start) => {
    start();
    const hits = new Map();
    let t = 0, guard = 0;
    while (g.cine && guard++ < 900) {
      const actors = [...g.cineActors];
      if (g.killerBody.root.visible) actors.push(g.killerBody);
      const level = g.level.id;
      actors.forEach((a, i) => {
        const p = a.root.position;
        // swimming / falling actors and the seated executive are placed on purpose
        if (!a.root.visible || Math.abs(p.y) > 0.3 || a.idle?.startsWith("m_sit")) return;
        for (const c of g.level.colliders) {
          if (c.off || c.door || c.maxY < 0.25 || c.minY > 1.2) continue;
          const dx = p.x - Math.max(c.minX, Math.min(c.maxX, p.x)), dz = p.z - Math.max(c.minZ, Math.min(c.maxZ, p.z));
          if (dx * dx + dz * dz >= R * R) continue;
          if (level === "court" && Math.abs(c.minZ - 33.05) < 0.01) continue; // invisible boundary across the open gate
          const key = `${a.role ?? "player"}#${i} box[${[c.minX, c.maxX, c.minZ, c.maxZ].map((v) => v.toFixed(1))}]`;
          const h = hits.get(key) ?? { from: t, to: t, at: [p.x.toFixed(1), p.z.toFixed(1)] };
          h.to = t;
          hits.set(key, h);
        }
        actors.slice(i + 1).forEach((b) => {
          const q = b.root.position;
          if (b.root.visible && Math.abs(q.y) < 0.3 && Math.hypot(p.x - q.x, p.z - q.z) < 0.4) {
            const key = `${a.role ?? "player"}#${i} <> ${b.role ?? "player"}`;
            const h = hits.get(key) ?? { from: t, to: t, at: [p.x.toFixed(1), p.z.toFixed(1)] };
            h.to = t;
            hits.set(key, h);
          }
        });
      });
      g.step(0.1);
      t += 0.1;
    }
    out[name] = [...hits].map(([k, h]) => `${k} t=${h.from.toFixed(1)}..${h.to.toFixed(1)} @${h.at}`);
    g.cine = null;
    g.ui.close();
  };
  const fresh = () => { g.newGame(); window.sim(0.1); };
  audit("office", () => fresh());
  const go = (zone, at = "start") => { g.clearCine(); g.killer.despawn(); g.killerBody.root.visible = false; g.mode = "PLAY"; g.enter(zone, at, false); g.killer.despawn(); g.killerBody.root.visible = false; g.killerDelay = -1; };
  audit("homecoming", () => { go("flat"); C.homecoming(g); });
  audit("notice", () => { go("flat"); g.player.pos.set(-2, 0, 0); C.notice(g); });
  // talk to the neighbours from several sides
  for (const [x, z] of [[-4.4, -1.6], [-2.8, -3.3], [-5.3, -1.4], [-3.2, -2.2]]) audit(`residents ${x},${z}`, () => { go("lobby"); g.player.pos.set(x, 0, z); C.residentTalk(g); });
  for (const [x, z] of [[0, 3], [-2, 0], [3, 1.5]]) audit(`confront ${x},${z}`, () => { go("roof"); g.player.pos.set(x, 0, z); g.killer.spawn(g.level, g.navs.roof, -2.4, -2.4, "SCRIPTED"); g.killerBody.root.visible = true; g.killerBody.place(-2.4, -2.4, 0); C.confront(g); });
  audit("trueEnding", () => { go("depths"); const f = g.finish; g.finish = () => {}; C.trueEnding(g); });
  for (const id of ["normal", "bad", "simp"]) audit(id, () => { go("court"); g.endCard = () => {}; C.ending(g, id); });
  return out;
});
for (const [name, hits] of Object.entries(report)) console.log(`\n== ${name}: ${hits.length ? hits.length + " overlaps" : "clean"}\n` + hits.join("\n"));
if (errors.length) console.log(errors);
await browser.close();
stop();
process.exit(Object.values(report).some((h) => h.length) ? 1 : 0);
