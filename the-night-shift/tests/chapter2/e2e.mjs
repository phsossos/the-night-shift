// Full Chapter 2 run through the real interaction / camera / movement code, then every other ending.
// npm run build && PLAYWRIGHT_DIR=... node tests/chapter2/e2e.mjs
import { serve, launch, openCh2, shot, URL_ } from "./lib.mjs";

const results = [];
const check = (name, ok, extra = "") => { results.push([ok ? "PASS" : "FAIL", name, extra]); console.log(ok ? "PASS" : "FAIL", name, extra); };

async function helpers(page) {
  await page.evaluate(() => {
    const g = window.__ch2;
    window.calm = () => { g.killer.despawn(); g.killerBody.root.visible = false; g.killerDelay = -1; g.hurtT = 0; };
    window.close = () => window.press("Close|Đóng");
    const blocked = (p) => g.level.colliders.some((c) => !c.off && c.minY < 1.5 && p.x > c.minX - 0.28 && p.x < c.maxX + 0.28 && p.z > c.minZ - 0.28 && p.z < c.maxZ + 0.28);
    const aim = (t) => { g.player.yaw = Math.atan2(-(t.x - g.player.pos.x), -(t.z - g.player.pos.z)); g.player.pitch = Math.atan2(t.y - 1.66, Math.hypot(t.x - g.player.pos.x, t.z - g.player.pos.z)); };
    // find a standing spot with a view, raise the camera and take the picture
    window.photo = (id) => {
      const target = () => (id === "ev_intruder" ? g.killer.pos.clone().setY(1.45) : g.level.shots.find((s) => s.id === id).pos);
      for (const d of [2.2, 3, 1.6, 4, 5])
        for (let a = 0; a < 16; a++) {
          const t = target();
          g.player.pos.set(t.x + Math.sin((a / 8) * Math.PI) * d, 0, t.z + Math.cos((a / 8) * Math.PI) * d);
          if (blocked(g.player.pos) || Math.abs(g.player.pos.x) > 30) continue;
          g.player.vel.set(0, 0, 0); aim(target()); g.step(0.02); aim(target()); g.step(0.02);
          if (g.framed() !== id) continue;
          g.toggleCamera(); window.sim(0.4); aim(target()); g.step(0.02);
          if (g.framed() !== id) { g.toggleCamera(); window.sim(0.4); continue; }
          g.attackCd = 0; g.capture(); g.render(); g.toggleCamera(); window.sim(1);
          return g.data.evidence.includes(id);
        }
      return false;
    };
    window.ride = (floor) => { window.use("elevator"); window.press(floor); window.sim(1.2); window.calm(); };
  });
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);

const stop = await serve();
const { browser, page, errors } = await launch();
let fixture;
const t0 = Date.now();
const stage = async (name, fn) => {
  try { await fn(); } catch (e) { check(name, false, e.message.split("\n")[0]); await shot(page, "fail-" + name.replace(/\W+/g, "_")).catch(() => {}); }
};
try {
  await openCh2(page);
  await helpers(page);
  await ev(page, () => { localStorage.removeItem("tls.ch2.endings"); window.__ch2.newGame(); window.sim(2); });

  await stage("office + payment", async () => {
    await ev(page, () => { window.__ch2.skip(); window.sim(0.1); });
    await shot(page, "payment");
    await ev(page, () => window.press("over"));
    check("payment received", await ev(page, () => window.__ch2.data.flags.paid));
    await ev(page, () => { window.use("office_exit"); window.sim(1.5); window.__ch2.skip(); window.sim(0.1); });
    check("office -> rented apartment", await ev(page, () => window.__ch2.data.zone === "flat"));
  });
  await stage("apartment + notice", async () => {
    await ev(page, () => { window.use("flat_exit"); });
    check("cannot leave before the notice", await ev(page, () => window.__ch2.data.zone === "flat"));
    await ev(page, () => { window.use("boxes"); window.close(); window.use("laptop"); window.close(); window.sim(3); window.use("phone"); });
    await shot(page, "notice");
    await ev(page, () => { window.close(); window.sim(1); });
    check("emergency notice plays as a cinematic", await ev(page, () => window.__ch2.mode === "CINE"));
    await ev(page, () => { window.sim(14); });
    check("control returns after the notice", await ev(page, () => window.__ch2.mode === "PLAY"));
    await ev(page, () => { window.use("take_camera"); window.use("take_torch"); });
    check("camera and flashlight obtained", await ev(page, () => ["camera", "torch"].every((i) => window.__ch2.data.inv.includes(i))));
    await shot(page, "flat_after");
    await ev(page, () => { window.use("flat_exit"); window.sim(1.5); });
    check("apartment -> complex", await ev(page, () => window.__ch2.data.zone === "court"));
  });
  await stage("lobby and floor 7", async () => {
    await ev(page, () => { window.use("guard_note"); window.close(); window.use("to_lobby"); window.sim(1.5); window.use("directory"); window.close(); window.ride("7th"); window.sim(6); });
    check("reached floor 7 by elevator", await ev(page, () => window.__ch2.data.zone === "f7"));
    check("evidence: forced door", await ev(page, () => window.photo("ev_door")));
    await shot(page, "evidence_door");
    await ev(page, () => window.use("w_bat"));
    check("defensive item equipped", await ev(page, () => window.__ch2.data.weapon === "w_bat"));
    await ev(page, () => window.sim(1));
    await shot(page, "weapon");
    await ev(page, () => { window.__ch2.toggleCamera(); window.sim(0.6); });
    await shot(page, "viewfinder");
    await ev(page, () => { window.__ch2.toggleCamera(); window.__ch2.blocking = true; window.sim(0.6); });
    await shot(page, "block");
    await ev(page, () => { window.__ch2.blocking = false; window.ride("Lobby"); });
  });
  await stage("security office", async () => {
    await ev(page, () => { window.use("security_door"); for (const k of "0917") window.press("^" + k + "$"); window.sim(1); });
    check("keypad opens security office", await ev(page, () => window.__ch2.data.doors.security_door === "closed"));
    await ev(page, () => { window.use("security_door"); window.sim(1); window.use("cctv"); window.close(); window.use("drawer"); window.close(); });
    check("CCTV inspected", await ev(page, () => window.__ch2.data.flags.saw_cctv));
    check("evidence: CCTV", await ev(page, () => window.photo("ev_cctv")));
    await shot(page, "security");
    await ev(page, () => { window.use("mgmt_door"); window.sim(1); window.use("tape"); window.close(); window.use("mgmt_log"); window.close(); });
  });
  await stage("first contact", async () => {
    await ev(page, () => { window.use("stairs"); window.sim(1.5); });
    await shot(page, "stairwell");
    await ev(page, () => { window.use("go_f7"); window.sim(1.2); });
    check("killer appears on floor 7", await ev(page, () => window.__ch2.killer.active && window.__ch2.data.flags.first_contact));
    // patrol moves him without any help from the player
    const moved = await ev(page, () => { const g = window.__ch2, a = g.killer.pos.clone(); g.player.pos.set(-14.5, 0, 1); g.player.yaw = Math.PI / 2; g.hands.flashlight.on = false; window.sim(8); return a.distanceTo(g.killer.pos); });
    check("killer patrols", moved > 2, moved.toFixed(1) + " m");
    const chase = await ev(page, () => {
      const g = window.__ch2; g.hands.flashlight.on = true;
      g.killer.spawn(g.level, g.navs.f7, 3, 0); g.killer.yaw = Math.PI / 2; g.killerBody.root.visible = true;
      g.player.pos.set(-4, 0, 0); g.player.yaw = -Math.PI / 2; g.player.pitch = 0;
      for (let i = 0; i < 100 && g.killer.state !== "CHASE"; i++) g.step(0.05);
      return g.killer.state;
    });
    check("killer detects and chases", chase === "CHASE", chase);
    await shot(page, "enemy");
    check("evidence: intruder", await ev(page, () => { const g = window.__ch2; g.killer.state = "STUNNED"; g.killer.timer = 99; return window.photo("ev_intruder"); }));
    const blocked = await ev(page, () => {
      const g = window.__ch2; g.hurtT = 0; g.guard = 100;
      g.killer.spawn(g.level, g.navs.f7, 1, 0); g.killer.yaw = Math.PI / 2; g.player.pos.set(0, 0, 0); g.player.yaw = -Math.PI / 2; g.killer.state = "CHASE";
      g.blocking = true;
      for (let i = 0; i < 80 && g.killer.state !== "STUNNED"; i++) g.step(0.05);
      g.blocking = false;
      return { s: g.killer.state, hurt: g.hurtT, guard: g.guard };
    });
    check("block staggers him and costs guard", blocked.s === "STUNNED" && blocked.hurt === 0 && blocked.guard < 80, JSON.stringify(blocked));
    const hit = await ev(page, () => { const g = window.__ch2; g.killer.spawn(g.level, g.navs.f7, 1.3, 0); g.player.pos.set(0, 0, 0); g.player.yaw = -Math.PI / 2; g.player.pitch = -0.1; g.attackCd = 0; g.step(0.02); g.attack(); window.sim(0.4); return { s: g.killer.state, strikes: g.data.strikes, uses: g.data.weaponUses }; });
    check("weapon swing stuns, is limited and is counted", hit.s === "STUNNED" && hit.strikes === 1 && hit.uses === 3, JSON.stringify(hit));
    const death = await ev(page, () => {
      const g = window.__ch2; g.hurtT = 0; g.hands.flashlight.on = true;
      const run = () => { g.killer.spawn(g.level, g.navs.f7, 1, 0); g.killer.yaw = Math.PI / 2; g.killer.state = "CHASE"; g.player.pos.set(0, 0, 0); window.sim(2); };
      run(); const first = g.mode; run(); return [first, g.mode];
    });
    check("first blow wounds, second kills", death[0] === "PLAY" && death[1] === "DEAD", death.join(">"));
    await shot(page, "death");
    await ev(page, () => { window.press("checkpoint"); window.sim(0.5); window.calm(); });
    check("checkpoint restores after death", await ev(page, () => window.__ch2.mode === "PLAY" && window.__ch2.data.evidence.includes("ev_door")));
    check("key evidence survives death", await ev(page, () => window.__ch2.data.evidence.includes("ev_intruder")));
  });
  await stage("hide + barricade", async () => {
    const hide = await ev(page, () => {
      const g = window.__ch2; if (g.data.zone !== "f7") g.enter("f7", "fromStairs"); window.calm();
      if (g.doorState("door_701") !== "open") { window.use("door_701"); window.sim(1); }
      window.use("hide_701"); const m = g.mode;
      g.killer.spawn(g.level, g.navs.f7, 0, 0); window.sim(5);
      const s = g.killer.state; window.calm(); g.leaveHide();
      return { m, s };
    });
    check("wardrobe hides her from him", hide.m === "HIDE" && !["CHASE", "ATTACK"].includes(hide.s), JSON.stringify(hide));
    const door = await ev(page, () => {
      const g = window.__ch2;
      g.data.doors.door_701 = "closed"; g.syncDoors(true);
      g.player.pos.set(10.5, 0, 7); g.hands.flashlight.on = false;
      g.killer.spawn(g.level, g.navs.f7, -9, 0); g.killer.state = "INVESTIGATE"; g.killer.lastSeen.set(-11, 0, -4);
      let used = false; for (let i = 0; i < 200; i++) { g.step(0.05); used ||= g.killer.state === "DOOR"; }
      const r = { used, door: g.doorState("door_701"), mode: g.mode }; window.calm(); return r;
    });
    check("killer opens a shut door to investigate", door.used && door.door !== "closed", JSON.stringify(door));
    await ev(page, () => { window.ride("12th"); window.use("door_1202"); window.sim(1); window.__ch2.player.pos.set(5, 0, -3); window.use("door_1202"); window.sim(1); window.use("brace_door_1202"); window.sim(2); });
    check("barricade placed", await ev(page, () => window.__ch2.data.flags.braced_door_1202));
    await ev(page, () => { window.use("sc_recording"); window.close(); });
    check("evidence: research files", await ev(page, () => window.photo("ev_research")));
    await ev(page, () => { const g = window.__ch2; window.use("door_1204"); window.sim(1); window.use("kc_drawing"); window.close(); window.use("kc_letter"); window.close(); });
    check("evidence: hideout wall", await ev(page, () => window.photo("ev_wall")));
    await shot(page, "hideout");
    check("evidence: last message", await ev(page, () => window.photo("ev_message")));
  });
  await stage("parking, roof, transmit", async () => {
    await ev(page, () => { window.ride("B1"); window.sim(4); window.calm(); });
    check("evidence: van", await ev(page, () => window.photo("ev_van")));
    await ev(page, () => { window.use("pump_door"); window.sim(1); window.use("sc_symbol"); window.close(); window.use("kc_photo"); window.close(); });
    check("all personal clues + secrets", await ev(page, () => window.__ch2.data.clues.length === 4 && window.__ch2.data.secrets.length === 3));
    await ev(page, () => window.use("w_wrench"));
    await ev(page, () => { window.__ch2.data.strikes = 1; window.ride("Lobby"); window.use("security_door"); });
    await ev(page, () => { const g = window.__ch2; if (g.doorState("security_door") !== "open") window.use("security_door"); window.sim(1); window.use("console"); window.close(); });
    check("console refuses without relay", await ev(page, () => !window.__ch2.data.flags.transmitted));
    // fixture for the other endings: everything found, confrontation not yet triggered
    await ev(page, () => { window.__ch2.data.flags.confronted = true; window.use("stairs"); window.sim(1.5); window.use("go_roof"); window.sim(1.2); window.use("relay"); window.sim(0.5); });
    check("relay reconnected on roof", await ev(page, () => window.__ch2.data.flags.relay_on));
    fixture = await ev(page, () => localStorage.getItem("tls.ch2.save"));
    await ev(page, () => { window.use("stairs"); window.sim(1.5); window.use("go_lobby"); window.sim(1.2); window.calm(); if (window.__ch2.doorState("security_door") !== "open") window.use("security_door"); window.sim(1); window.use("console"); window.close(); });
    check("footage transmitted in time", await ev(page, () => window.__ch2.data.flags.transmitted && !window.__ch2.data.flags.transmitted_late));
  });
  await stage("save and reload", async () => {
    const before = await ev(page, () => JSON.stringify([window.__ch2.data.evidence, window.__ch2.data.clues, window.__ch2.data.secrets]));
    await openCh2(page); await helpers(page);
    await ev(page, () => { window.press = window.press; [...document.querySelectorAll(".c2-menu button")].find((b) => /Continue/.test(b.textContent)).click(); window.sim(0.3); });
    const after = await ev(page, () => JSON.stringify([window.__ch2.data.evidence, window.__ch2.data.clues, window.__ch2.data.secrets]));
    check("reload keeps evidence, clues and secrets", before === after);
    await ev(page, () => window.__ch2.openJournal());
    await shot(page, "journal");
    await ev(page, () => { window.__ch2.resume(); window.__ch2.pause(); });
    await shot(page, "pause");
    await ev(page, () => window.__ch2.resume());
  });
  await stage("NORMAL ending", async () => {
    await ev(page, () => { window.calm(); window.use("lobby_exit"); window.sim(1.5); window.use("gate"); window.press("Walk out"); window.sim(5); });
    await shot(page, "end_normal_a");
    await ev(page, () => window.sim(12));
    await shot(page, "end_normal_b");
    await ev(page, () => window.sim(17));
    await shot(page, "end_normal_c");
    await ev(page, () => window.sim(8));
    await shot(page, "end_normal_card");
    check("NORMAL ending plays and is saved", await ev(page, () => window.__ch2.mode === "ENDING" && !!document.querySelector('[data-ending="normal"]') && localStorage.getItem("tls.ch2.endings").includes("normal")));
  });

  const resume = async (mutate) => {
    await page.evaluate((s) => localStorage.setItem("tls.ch2.save", s), fixture);
    await openCh2(page); await helpers(page);
    await ev(page, mutate);
    await ev(page, () => { [...document.querySelectorAll(".c2-menu button")].find((b) => /Continue/.test(b.textContent)).click(); window.sim(0.3); window.calm(); });
  };

  await stage("BAD ending", async () => {
    await resume(() => { const s = JSON.parse(localStorage.getItem("tls.ch2.save")); s.elapsed = 1801; localStorage.setItem("tls.ch2.save", JSON.stringify(s)); });
    await ev(page, () => { window.use("stairs"); window.sim(1.5); window.use("go_lobby"); window.sim(1.2); window.calm(); window.use("lobby_exit"); window.sim(1.5); window.use("gate"); window.press("Walk out"); window.sim(6); });
    await shot(page, "end_bad_a");
    await ev(page, () => window.sim(14));
    await shot(page, "end_bad_b");
    await ev(page, () => window.sim(12));
    await shot(page, "end_bad_c");
    await ev(page, () => window.sim(14));
    check("BAD ending (escaped, too late) plays and is saved", await ev(page, () => !!document.querySelector('[data-ending="bad"]') && localStorage.getItem("tls.ch2.endings").includes("bad")));
  });
  await stage("SIMP ending", async () => {
    await resume(() => { const s = JSON.parse(localStorage.getItem("tls.ch2.save")); delete s.flags.confronted; localStorage.setItem("tls.ch2.save", JSON.stringify(s)); });
    await ev(page, () => { const g = window.__ch2; g.player.pos.set(0, 0, 4); g.player.keys.add("KeyW"); window.sim(0.3); g.player.keys.clear(); window.sim(3); });
    await shot(page, "confront");
    await ev(page, () => { window.sim(7); window.press("cassette"); window.sim(18); });
    await shot(page, "confront_choice");
    await ev(page, () => { window.press("Together"); window.sim(8); });
    await shot(page, "end_simp_a");
    await ev(page, () => window.sim(22));
    await shot(page, "end_simp_b");
    await ev(page, () => window.sim(8));
    check("SIMP ending: alliance chosen, plays and is saved", await ev(page, () => !!document.querySelector('[data-ending="simp"]') && window.__ch2.data.flags.ending_simp && localStorage.getItem("tls.ch2.endings").includes("simp")));
  });
  await stage("TRUE ending", async () => {
    await resume(() => {});
    await ev(page, () => { window.use("stairs"); window.sim(1.5); window.use("go_b1"); window.sim(1.2); window.calm(); if (window.__ch2.doorState("pump_door") !== "open") window.use("pump_door"); window.sim(1); window.use("hatch"); window.press("Go down"); });
    check("drain chase starts", await ev(page, () => window.__ch2.data.zone === "drain" && !!window.__ch2.chase));
    // drive the chase with the movement keys: weave round debris, crouch under pipes
    const run = async (until) => ev(page, (until) => {
      const g = window.__ch2, k = g.player.keys;
      const way = [[0, 0], [1.6, -12], [1.6, -16], [-1.6, -22], [-1.6, -26], [0, -33], [0, -37], [1.6, -44], [1.6, -48], [-1.6, -56], [-1.6, -60], [0, -66], [0, -70], [1.6, -74], [1.6, -78], [0, -86], [0, -96]];
      for (let i = 0; i < 2000 && g.chase && g.player.pos.z > until; i++) {
        const p = g.player.pos, w = way.find((w) => w[1] < p.z - 0.3) ?? way.at(-1);
        g.player.yaw = Math.atan2(-(w[0] - p.x), -(w[1] - p.z)); g.player.pitch = 0;
        k.add("KeyW"); k.add("ShiftLeft");
        if ([-35, -68].some((z) => Math.abs(p.z - z) < 1.3)) k.add("KeyC"); else k.delete("KeyC");
        g.step(0.05);
      }
      return { z: g.player.pos.z, hasChase: !!g.chase, gap: g.chase ? g.chase.z - g.player.pos.z : 0 };
    }, until);
    const mid = await run(-30);
    await shot(page, "chase");
    check("chase is playable", mid.z <= -29 && mid.hasChase, JSON.stringify(mid));
    const end = await run(-99);
    check("chase ends in the collapse (both fall)", !end.hasChase && (await ev(page, () => window.__ch2.data.flags.fell_together)), JSON.stringify(end));
    await ev(page, () => { window.__ch2.player.keys.clear(); window.sim(2); });
    await shot(page, "fall");
    await ev(page, () => window.sim(7));
    await shot(page, "swept");
    await ev(page, () => window.sim(9));
    await shot(page, "wake");
    await ev(page, () => window.sim(17));
    check("both survive and wake in the lower facility", await ev(page, () => { const g = window.__ch2; return g.data.zone === "depths" && g.mode === "PLAY" && g.killerBody.root.visible; }));
    await ev(page, () => { window.sim(5); });
    await shot(page, "depths");
    await ev(page, () => { window.use("deep_file"); window.close(); window.sim(4); });
    await shot(page, "end_true_a");
    await ev(page, () => window.sim(20));
    await shot(page, "end_true_b");
    await ev(page, () => window.sim(10));
    await shot(page, "end_true_card");
    check("TRUE ending plays and is saved", await ev(page, () => !!document.querySelector('[data-ending="true"]') && /TO BE CONTINUED/.test(document.body.textContent) && localStorage.getItem("tls.ch2.endings").includes("true")));
  });
  await stage("collection", async () => {
    await openCh2(page);
    await ev(page, () => [...document.querySelectorAll(".c2-menu button")].find((b) => /Ending Collection/.test(b.textContent)).click());
    check("collection shows all four after reload", (await page.locator(".c2-ending.open").count()) === 4);
    await shot(page, "collection");
    check("chapter 1 save keys untouched", await ev(page, () => localStorage.getItem("tls.save") === null && localStorage.getItem("tls.endings") === null));
  });
} catch (e) {
  check("run", false, e.message);
}
check("no uncaught errors or console errors", errors.length === 0, errors.slice(0, 5).join(" | "));
console.log(`${results.filter((r) => r[0] === "PASS").length}/${results.length} passed in ${((Date.now() - t0) / 1000) | 0}s`);
await browser.close();
stop();
process.exit(results.some((r) => r[0] === "FAIL") ? 1 : 0);
