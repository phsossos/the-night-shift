// node --test tests/chapter2/story.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";

const load = async (entry) => {
  const out = buildSync({ entryPoints: [entry], bundle: true, format: "esm", write: false, platform: "neutral" }).outputFiles[0].text;
  return import("data:text/javascript," + encodeURIComponent(out));
};
const S = await load("src/chapter2/story.ts");
const { S: strings } = await load("src/chapter2/strings.ts");
const full = (o = {}) => ({ ...S.newData(), evidence: [...S.REQUIRED_EVIDENCE], flags: { transmitted: true }, elapsed: 100, ...o });

test("gate: normal needs all key photos, transmission and the deadline", () => {
  assert.equal(S.gateEnding(full()), "normal");
  assert.equal(S.gateEnding(full({ elapsed: S.DEADLINE })), "normal");
  assert.equal(S.gateEnding(full({ elapsed: S.DEADLINE + 1 })), "bad");
  assert.equal(S.gateEnding(full({ flags: {} })), "bad");
  assert.equal(S.gateEnding(full({ flags: { transmitted: true, transmitted_late: true } })), "bad");
  for (const missing of S.REQUIRED_EVIDENCE)
    assert.equal(S.gateEnding(full({ evidence: S.REQUIRED_EVIDENCE.filter((e) => e !== missing) })), "bad", missing);
});

test("simp: needs the tape, three clues, restraint and two deliberate choices", () => {
  const d = full({ clues: ["kc_tape", "kc_drawing", "kc_letter"] });
  assert.equal(S.confrontStep(d, 0, "tape"), "continue");
  assert.equal(S.confrontStep(d, 1, "cooperate"), "simp");
  assert.equal(S.confrontStep(d, 0, "strike"), "hostile");
  assert.equal(S.confrontStep(d, 1, "flee"), "hostile");
  assert.equal(S.simpReady(full({ clues: ["kc_drawing", "kc_letter", "kc_photo"] })), false, "tape is mandatory");
  assert.equal(S.simpReady(full({ clues: ["kc_tape", "kc_letter"] })), false);
  assert.equal(S.simpReady({ ...d, strikes: S.MAX_STRIKES + 1 }), false);
});

test("true: all three secrets", () => {
  assert.equal(S.trueReady(full({ secrets: [...S.SECRETS] })), true);
  assert.equal(S.trueReady(full({ secrets: S.SECRETS.slice(1) })), false);
});

test("saves are validated; corrupt optional fields fall back", () => {
  for (const bad of [null, 1, "x", {}, { v: 2 }, { v: 1, zone: "moon", flags: {}, pos: [0, 0] }, { v: 1, zone: "f7", flags: {}, pos: [0, "a"] }])
    assert.equal(S.sanitize(bad), null);
  const d = S.sanitize({ v: 1, zone: "f7", flags: {}, pos: [1, 2], evidence: "no", elapsed: "NaN", clues: [1, "kc_tape"] });
  assert.deepEqual(d.evidence, []);
  assert.deepEqual(d.clues, ["kc_tape"]);
  assert.equal(d.elapsed, 0);
});

test("every string has English and Vietnamese, and every mission is named", () => {
  for (const [k, v] of Object.entries(strings)) assert.ok(v.length === 2 && v.every((s) => s.trim()), k);
  for (const m of S.MISSIONS) for (const k of [m.id, ...m.items]) assert.ok(strings[k], k);
  for (const k of [...S.REQUIRED_EVIDENCE, ...S.OPTIONAL_EVIDENCE]) assert.ok(strings[k] && strings[k + "_d"], k);
  for (const e of S.ENDING_IDS) assert.ok(strings["e_" + e] && strings[`e_${e}_d`], e);
});
