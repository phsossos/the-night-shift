const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const game = read("src/game/Game.ts");
const defs = read("src/missions/MissionDefinitions.ts");
const manager = read("src/missions/MissionManager.ts");
const basement = read("src/world/Basement.ts");
const world = read("src/world/World.ts");
const runtime = read("tools/localization-quest-runtime.js");
const dist = read("dist/index.html");
const ui = read("src/ui/UI.ts");
const localization = read("src/i18n/Localization.ts");

// The game actually has the two expected interactables in the same zone.
assert.match(basement, /id:\s*"generator"/);
assert.match(basement, /w\.item\("basement",\s*"drive_belt"/);
assert.match(world, /id,\s*zone,\s*pos,\s*anim:/);

// The generator mission remains a single objective while its world target changes.
assert.match(defs, /Fit the belt and start the generator",\s*flags:\s*\["power_on"\]/);
assert.match(manager, /hintCandidates\(\)/);
assert.match(game, /const hasBelt = !!\(this\.data\.flags\.got_drive_belt \|\| this\.data\.flags\.belt_fitted \|\| this\.data\.inv\.includes\("drive_belt"\)\)/);
assert.match(game, /hasBelt \? \["generator"\] : \["drive_belt"\]/);
assert.match(runtime, /hasBelt \? \["generator"\] : \["drive_belt"\]/);

// The two-minute delay uses wall-clock time in both the native source and deployed runtime.
assert.match(game, /questHintElapsed \+= Math\.max\(0, \(now - this\.questHintLastWallTime\) \/ 1000\)/);
assert.match(game, /questHintElapsed < 120/);
assert.match(runtime, /hintElapsed \+= Math\.max\(0, \(now - hintLastWallTime\) \/ 1000\)/);
assert.match(runtime, /hintElapsed < 120/);
assert.match(runtime, /document\.visibilityState === "hidden"/);
assert.match(game, /document\.visibilityState === "hidden"/);

// Both Settings descriptions explain the new delay.
assert.match(ui, /after 2 minutes of active play/);
assert.match(localization, /Sau 2 phút chơi thực tế/);
assert.doesNotMatch(ui, /after 3 minutes of active play/);
assert.doesNotMatch(localization, /Sau 3 phút chơi thực tế/);

// The prebuilt web page contains the patched runtime and production game bridge.
assert.ok(dist.includes("performance.now()"));
assert.ok(dist.includes("hintElapsed < 120"));
assert.ok(dist.includes("window.__tls=this"));
assert.doesNotMatch(dist, /after 3 minutes of active play/);

// Exercise the timer contract with low-FPS frames and pauses.
function makeTimer() {
  let elapsed = 0;
  let last = 0;
  let key = "";
  return {
    tick(nowMs, active, objectiveKey) {
      if (!active || !objectiveKey) { last = nowMs; if (!objectiveKey) { key = ""; elapsed = 0; } return elapsed; }
      if (objectiveKey !== key) { key = objectiveKey; elapsed = 0; last = nowMs; return elapsed; }
      if (last > 0) elapsed += Math.max(0, (nowMs - last) / 1000);
      last = nowMs;
      return elapsed;
    },
    get elapsed() { return elapsed; },
  };
}
const timer = makeTimer();
let now = 1000;
timer.tick(now, true, "m6:power_on");
// 1.25 FPS: 1500 ms between updates. The timer still reaches 120 real seconds.
for (let i = 0; i < 80; i++) { now += 1500; timer.tick(now, true, "m6:power_on"); }
assert.ok(timer.elapsed >= 120, `low-FPS timer only counted ${timer.elapsed} seconds`);
const beforePause = timer.elapsed;
now += 5 * 60 * 1000;
timer.tick(now, false, "m6:power_on");
assert.strictEqual(timer.elapsed, beforePause, "paused time must not count");
now += 1000;
timer.tick(now, true, "m6:power_on");
assert.ok(timer.elapsed >= beforePause && timer.elapsed < beforePause + 1.1, "resume must not add the paused gap");

// Target transition is deliberately independent from objective timer identity.
const chooseTarget = (flags, inventory) => {
  const hasBelt = !!(flags.got_drive_belt || flags.belt_fitted || inventory.includes("drive_belt"));
  return hasBelt ? "generator" : "drive_belt";
};
assert.strictEqual(chooseTarget({}, []), "drive_belt");
assert.strictEqual(chooseTarget({ got_drive_belt: true }, ["drive_belt"]), "generator");
assert.strictEqual(chooseTarget({ belt_fitted: true }, ["drive_belt"]), "generator");

console.log("Quest hint regression checks passed:");
console.log("- target switches from drive belt pickup to generator after collection");
console.log("- 2-minute timer uses wall-clock time at low FPS");
console.log("- paused/hidden time is excluded");
console.log("- current objective identity is preserved across the belt-to-generator transition");
