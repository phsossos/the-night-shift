// node --test tests/qa/qa.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";

const data = new Map();
globalThis.localStorage = {
  getItem: (k) => (data.has(k) ? data.get(k) : null),
  setItem: (k, v) => void data.set(k, String(v)),
  removeItem: (k) => void data.delete(k),
};

const tabData = new Map();
globalThis.sessionStorage = {
  getItem: (k) => (tabData.has(k) ? tabData.get(k) : null),
  setItem: (k, v) => void tabData.set(k, String(v)),
  removeItem: (k) => void tabData.delete(k),
};

// one bundle, so every module shares the same storage and state
const entry = `
export * as storage from "./src/qa/storage";
export * as catalog from "./src/qa/catalog";
export * as s2 from "./src/chapter2/story";
export * as s3 from "./src/chapter3/story";
export * as script from "./src/chapter3/script";
export * as journal from "./src/journal/model";
export * as tension from "./src/horror/Tension";
export * as equipment from "./src/player/equipment";
export { SaveManager } from "./src/save/SaveManager";
export { Store } from "./src/chapter2/save";
export { Store3 } from "./src/chapter3/save";
export { S as strings2 } from "./src/chapter2/strings";
`;
const out = buildSync({ stdin: { contents: entry, resolveDir: ".", loader: "ts" }, bundle: true, format: "esm", write: false, platform: "neutral" }).outputFiles[0].text;
const M = await import("data:text/javascript," + encodeURIComponent(out));
const { storage, catalog, s2, s3, script, journal, tension, equipment, SaveManager, Store, Store3 } = M;

const realKeys = () => Object.fromEntries([...data].filter(([k]) => !k.startsWith("qa:") && !k.startsWith("tls.qa.")));

test("a QA session never writes the player's saves", () => {
  data.clear();
  Store.save(s2.newData());
  Store.unlock("normal");
  SaveManager.unlockEnding("good");
  const before = JSON.stringify(realKeys());
  storage.qaSession.start("copy");
  assert.equal(storage.qaActive(), true);
  assert.deepEqual(Store.endings(), ["normal"], "the copy starts from the player's progress");
  Store.unlock("true");
  Store.save({ ...s2.newData(), zone: "roof" });
  Store3.complete();
  SaveManager.resetAll();
  Store.clear();
  assert.equal(JSON.stringify(realKeys()), before);
  storage.qaSession.reset();
  assert.deepEqual(Store.endings(), ["normal"], "reset returns to the baseline");
  storage.qaSession.end(false);
  assert.equal(storage.qaActive(), false);
  assert.equal(JSON.stringify(realKeys()), before);
  assert.equal([...data.keys()].filter((k) => k.startsWith("qa:") || k.startsWith("tls.qa.")).length, 0, "test data is removed");
});

test("the session belongs to one tab: another tab keeps writing the real save", () => {
  data.clear();
  storage.qaSession.start("empty");
  const mine = new Map(tabData);
  tabData.clear(); // a second tab has its own sessionStorage
  Store.unlock("normal");
  assert.ok(data.has("tls.ch2.endings"));
  for (const [k, v] of mine) tabData.set(k, v);
  assert.deepEqual(Store.endings(), []);
  storage.qaSession.end(false);
  assert.deepEqual(Store.endings(), ["normal"]);
});

test("an empty test session has no progress", () => {
  data.clear();
  Store.unlock("bad");
  storage.qaSession.start("empty");
  assert.deepEqual(Store.endings(), []);
  storage.qaSession.end(false);
  assert.deepEqual(Store.endings(), ["bad"]);
});

test("every scenario builds a save the game accepts", () => {
  assert.equal(new Set(catalog.SCENARIOS.map((s) => s.id)).size, catalog.SCENARIOS.length, "unique ids");
  for (const s of catalog.SCENARIOS) {
    const d = s.data();
    data.clear();
    if (s.chapter === 1) {
      SaveManager.saveGame(d);
      assert.ok(SaveManager.loadGame(), s.id);
    } else if (s.chapter === 2) assert.ok(s2.sanitize(structuredClone(d)), s.id);
    else assert.ok(s3.sanitize(structuredClone(d)), s.id);
  }
});

test("ending presets are decided by the game's real rules", () => {
  const get = (id) => catalog.SCENARIOS.find((s) => s.id === id).data();
  assert.equal(s2.gateEnding(get("c2_end_normal")), "normal");
  assert.equal(s2.gateEnding(get("c2_end_bad")), "bad");
  const simp = get("c2_end_simp");
  assert.equal(s2.confrontStep(simp, 0, "tape"), "continue");
  assert.equal(s2.confrontStep(simp, 1, "cooperate"), "simp");
  assert.equal(simp.flags.confronted, undefined, "the confrontation must still trigger");
  assert.equal(s2.trueReady(get("c2_end_true")), true);
});

test("Chapter 3 checkpoints follow the real interaction rules to the end", () => {
  const d = catalog.ch3State("normal", "mansion", "m_final");
  assert.equal(s3.check(d, "m_final").ok, true);
  assert.equal(s3.check(catalog.ch3State("normal", "escape"), "x_door").ok, false);
  assert.equal(s3.check(catalog.ch3State("normal", "escape", "x_door"), "x_door").ok, true);
});

test("every Chapter 3 scene has a test entry that will actually play it", () => {
  for (const id of Object.keys(script.SCENES)) {
    assert.ok(catalog.SCENE_ZONE[id], "zone for " + id);
    const s = catalog.SCENARIOS.find((x) => x.id === "c3_cine_" + id);
    assert.ok(s && !s.data().seen.includes(id), id);
  }
});

test("journal shows only what was found, in both languages", () => {
  const d = s2.newData();
  assert.deepEqual(journal.buildJournal({ chapter: 2, data: d }, "en").entries, []);
  d.clues.push("kc_photo");
  let j = journal.buildJournal({ chapter: 2, data: d }, "en");
  assert.ok(j.entries.some((e) => e.id === "kc_photo"));
  assert.ok(!j.entries.some((e) => e.id === "kc_tape"));
  assert.equal(j.links.length, 0, "no link until both halves are found");
  d.clues.push("kc_tape");
  j = journal.buildJournal({ chapter: 2, data: d }, "en");
  assert.ok(journal.findLink(j, "kc_tape", "kc_photo"));
  const vi = journal.buildJournal({ chapter: 2, data: d }, "vi");
  assert.notEqual(vi.entries[0].title, j.entries[0].title);
});

test("journal does not name the man before he does", () => {
  const d = s2.newData();
  d.flags.saw_cctv = true;
  const person = () => journal.buildJournal({ chapter: 2, data: d }, "en").entries.find((e) => e.id === "raincoat").title;
  assert.notEqual(person(), "An");
  d.flags.confronted = true;
  assert.equal(person(), "An");
  assert.equal(s2.speakerLabel("AN: Quiet.", {}), "HIM: Quiet.");
  assert.equal(s2.speakerLabel("AN: Nói nhỏ thôi.", {}), "HẮN: Nói nhỏ thôi.");
  assert.equal(s2.speakerLabel("AN: Quiet.", { knows_name: true }), "AN: Quiet.");
});

test("hands only hold what the inventory holds", () => {
  assert.equal(equipment.equipState(false, false), "none");
  assert.equal(equipment.equipState(false, true), "none");
  assert.equal(equipment.equipState(true, true), "stowed");
  assert.equal(equipment.equipState(true, false), "equipped");
});

test("horror director: cooldowns, caps and a breather after scares", () => {
  const T = new tension.Tension();
  const idle = { moving: false, running: false, litInDark: false, danger: 0, chased: false, quiet: false };
  const run = (seconds, s = idle) => {
    const cues = [];
    for (let t = 0; t < seconds; t += 0.5) {
      const c = T.update(0.5, s);
      if (c) cues.push({ ...c, t });
    }
    return cues;
  };
  assert.equal(run(30).length, 0);
  const first = run(20);
  assert.equal(first.length, 1);
  T.scare();
  assert.equal(run(tension.AFTERMATH - 1).length, 0, "quiet after a scare");
  const many = run(3000);
  assert.ok(many.length <= tension.CUES.idle.max - 1, "capped");
  for (let i = 1; i < many.length; i++) assert.ok(many[i].t - many[i - 1].t >= tension.CUES.idle.cooldown - 0.5);
  T.reset();
  assert.equal(run(200, { ...idle, chased: true }).length, 0);
  assert.equal(run(200, { ...idle, quiet: true }).length, 0);
});
