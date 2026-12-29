// Lift/stair gating, wrong-floor ambush, loose-object physics.
// npm run build && node tests/chapter2/gameplay.mjs
import { serve, launch, openCh2, shot } from "./lib.mjs";
const stop = await serve();
const { browser, page, errors } = await launch({ width: 640, height: 360 });
await openCh2(page);
const results = await page.evaluate(() => {
  const g = window.__ch2, out = [];
  const check = (name, ok, extra = "") => out.push([ok ? "PASS" : "FAIL", name, String(extra)]);
  const calm = () => { g.killer.despawn(); g.killerBody.root.visible = false; g.killerDelay = -1; };
  const go = (zone, at = "start") => { calm(); g.cine = null; g.mode = "PLAY"; g.ui.close(); g.enter(zone, at, false); };
  const travel = (floor) => { window.use("elevator"); window.press(floor); window.sim(1.5); };
  g.newGame(); g.cine = null; g.clearCine();

  go("lobby", "fromCourt");
  window.use("elevator");
  check("lift locked before the story reaches floor 7", g.mode === "PLAY" && g.data.zone === "lobby", g.mode);
  window.use("stairs"); window.sim(1.5);
  check("stairs locked too", g.data.zone === "lobby", g.data.zone);
  g.data.flags.read_guard = true; g.data.flags.saw_map = true;

  for (const [label, zone] of [["12th", "f12"], ["B1|Basement|Parking", "parking"]]) {
    go("lobby", "fromCourt");
    travel(label);
    check(`wrong floor ${zone}: killer is there at once`, g.data.zone === zone && g.killer.active && g.killerBody.root.visible, `${g.data.zone} ${g.killer.state}`);
    const d = Math.hypot(g.killer.pos.x - g.player.pos.x, g.killer.pos.z - g.player.pos.z);
    check(`...and not on top of the player (${zone})`, d > 8, d.toFixed(1));
  }
  go("lobby", "fromCourt");
  window.use("stairs"); window.sim(1.5);
  check("stairwell itself is quiet", g.data.zone === "stairs" && !g.killer.active);
  window.use("go_roof"); window.sim(1.5);
  check("wrong floor by stairs (roof): killer is there", g.data.zone === "roof" && g.killer.active);
  go("lobby", "fromCourt");
  travel("7th");
  check("floor 7 is the right floor: no ambush", g.data.zone === "f7" && !g.killer.active);
  go("lobby", "fromCourt");
  travel("12th");
  check("after visiting 7, other floors are normal again", g.data.zone === "f12" && !g.killer.active);

  // ---- physics: walk the real player into every loose object on floor 7
  go("f7");
  const props = g.level.props;
  check("floor 7 has loose objects", props.length > 8, props.length);
  const box = props[props.findIndex((p) => Math.abs(p.x - 0.2) < 0.2 && p.z < -1)];
  const before = [box.x, box.z];
  g.player.pos.set(box.x - 1.4, 0, box.z + 0.1); g.player.vel.set(0, 0, 0);
  g.player.yaw = -Math.PI / 2; g.step(0.02);
  g.player.keys.add("KeyW"); window.sim(1.2, 0.02); g.player.keys.clear(); window.sim(1.5, 0.02);
  const moved = Math.hypot(box.x - before[0], box.z - before[1]);
  check("player pushes a cardboard box", moved > 0.2, moved.toFixed(2));
  const sane = () => props.every((p) => [p.x, p.y, p.z].every(Number.isFinite) && p.y > -0.05 && p.y < 1 && Math.abs(p.x) < 16.5 && Math.abs(p.z) < 10);
  check("objects stay inside the building, on the floor", sane());

  // the man in the raincoat shoves things too
  props.forEach((p) => p.reset());
  const bag = props.reduce((a, p) => (Math.abs(p.x - 14.7) + Math.abs(p.z - 1.3) < Math.abs(a.x - 14.7) + Math.abs(a.z - 1.3) ? p : a));
  const b0 = [bag.x, bag.z];
  g.player.pos.set(-14, 0, 0);
  g.killer.spawn(g.level, g.navs.f7, bag.x - 1, bag.z, "SCRIPTED"); g.killerBody.root.visible = true;
  for (let i = 0; i < 60; i++) { g.killer.pos.x += 0.04; g.step(0.02); }
  window.sim(1, 0.02);
  const km = Math.hypot(bag.x - b0[0], bag.z - b0[1]);
  check("killer pushes a rubbish bag", km > 0.2, km.toFixed(2));
  calm();
  g.resetRun();
  check("a retry puts objects back", Math.hypot(bag.x - b0[0], bag.z - b0[1]) < 0.01);

  // every level: shove everything hard and make sure nothing escapes or blows up
  for (const zone of ["court", "lobby", "flat", "f12"]) {
    go(zone);
    for (const p of g.level.props) p.kick(Math.random() - 0.5, Math.random() - 0.5, 4);
    window.sim(4, 0.033);
    check(`${zone}: ${g.level.props.length} objects settle`, g.level.props.every((p) => Number.isFinite(p.x + p.y + p.z) && p.y > -0.05 && p.y < 1.2 && Math.hypot(p.vel.x, p.vel.z) < 0.05));
  }
  return out;
});
for (const r of results) console.log(...r);
if (errors.length) console.log(errors);
await browser.close();
stop();
process.exit(results.some((r) => r[0] === "FAIL") || errors.length ? 1 : 0);
