/**
 * Chapter 2 story state, mission list and THE central ending manager.
 * Pure data + functions: no DOM or three.js, so it can be unit tested in Node.
 */
export type EndingId = "normal" | "bad" | "simp" | "true";
export const ENDING_IDS: EndingId[] = ["normal", "bad", "simp", "true"];

export type Zone2 = "office" | "flat" | "court" | "lobby" | "f7" | "f12" | "stairs" | "roof" | "parking" | "drain" | "depths";
export const ZONES: Zone2[] = ["office", "flat", "court", "lobby", "f7", "f12", "stairs", "roof", "parking", "drain", "depths"];

/** Photographs the police need. All of them are required before transmitting. */
export const REQUIRED_EVIDENCE = ["ev_cctv", "ev_door", "ev_intruder", "ev_research", "ev_van"];
export const OPTIONAL_EVIDENCE = ["ev_message", "ev_log", "ev_wall"];
/** Personal clues about the man in the raincoat. The tape is mandatory. */
export const KILLER_CLUES = ["kc_drawing", "kc_letter", "kc_photo", "kc_tape"];
/** Clues linking the towers to the hospital; all three open the drain hatch. */
export const SECRETS = ["sc_blueprint", "sc_symbol", "sc_recording"];

/** Seconds of active play (after leaving the flat) before help can no longer arrive in time. */
export const DEADLINE = 30 * 60;
/** More landed hits than this and he will never trust her. */
export const MAX_STRIKES = 1;

export interface Ch2Data {
  v: 1;
  zone: Zone2;
  pos: [number, number];
  yaw: number;
  flags: Record<string, boolean>;
  evidence: string[];
  clues: string[];
  secrets: string[];
  inv: string[];
  weapon: string | null;
  weaponUses: number;
  doors: Record<string, string>;
  strikes: number;
  elapsed: number;
  photos: Record<string, string>;
  checkpoint: string;
}

export function newData(): Ch2Data {
  return {
    v: 1, zone: "office", pos: [0, 3], yaw: 0, flags: {}, evidence: [], clues: [], secrets: [], inv: [],
    weapon: null, weaponUses: 0, doors: {}, strikes: 0, elapsed: 0, photos: {}, checkpoint: "start",
  };
}

/** Accepts anything from storage; returns a safe save or null. Optional fields fall back to defaults. */
export function sanitize(raw: unknown): Ch2Data | null {
  const d = raw as Partial<Ch2Data> | null;
  if (!d || typeof d !== "object" || d.v !== 1) return null;
  if (!ZONES.includes(d.zone as Zone2) || !d.flags || typeof d.flags !== "object") return null;
  if (!Array.isArray(d.pos) || d.pos.length !== 2 || !d.pos.every((n) => Number.isFinite(n))) return null;
  const base = newData();
  const strings = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : []);
  const num = (n: unknown, f: number) => (typeof n === "number" && Number.isFinite(n) ? n : f);
  return {
    ...base, ...d,
    evidence: strings(d.evidence), clues: strings(d.clues), secrets: strings(d.secrets), inv: strings(d.inv),
    doors: d.doors && typeof d.doors === "object" ? d.doors : {},
    photos: d.photos && typeof d.photos === "object" ? d.photos : {},
    weapon: typeof d.weapon === "string" ? d.weapon : null,
    weaponUses: num(d.weaponUses, 0), strikes: num(d.strikes, 0), elapsed: num(d.elapsed, 0), yaw: num(d.yaw, 0),
  } as Ch2Data;
}

export const has = (list: string[], all: string[]) => all.every((x) => list.includes(x));
export const evidenceComplete = (d: Ch2Data) => has(d.evidence, REQUIRED_EVIDENCE);
export const simpReady = (d: Ch2Data) =>
  d.clues.includes("kc_tape") && d.clues.filter((c) => KILLER_CLUES.includes(c)).length >= 3 && d.strikes <= MAX_STRIKES;
export const trueReady = (d: Ch2Data) => has(d.secrets, SECRETS);

/** Route 1: leaving through the main gate. Deterministic, never random. */
export function gateEnding(d: Ch2Data): "normal" | "bad" {
  return evidenceComplete(d) && !!d.flags.transmitted && !d.flags.transmitted_late && d.elapsed <= DEADLINE ? "normal" : "bad";
}

export type ConfrontChoice = "tape" | "cooperate" | "strike" | "flee";
/** Route 2: the rooftop. Two deliberate choices in a row: play the tape, then offer to work together. */
export function confrontStep(d: Ch2Data, step: number, choice: ConfrontChoice): "continue" | "simp" | "hostile" {
  if (!simpReady(d)) return "hostile";
  if (step === 0) return choice === "tape" ? "continue" : "hostile";
  return choice === "cooperate" ? "simp" : "hostile";
}

/** Until he has introduced himself, subtitles must not name the man in the raincoat. */
export function speakerLabel(text: string, flags: Record<string, boolean>): string {
  return flags.confronted || flags.knows_name || !text.startsWith("AN:") ? text : (/[À-ỹ]/.test(text) ? "HẮN:" : "HIM:") + text.slice(3);
}

export interface Mission { id: string; items: string[]; done(d: Ch2Data): boolean[] }
const f = (d: Ch2Data, k: string) => !!d.flags[k];

export const MISSIONS: Mission[] = [
  { id: "m1", items: ["m1a", "m1b"], done: (d) => [f(d, "paid"), f(d, "left_office")] },
  { id: "m2", items: ["m2a"], done: (d) => [f(d, "packed")] },
  { id: "m3", items: ["m3a"], done: (d) => [f(d, "read_notice")] },
  { id: "m4", items: ["m4a", "m4b", "m4c"], done: (d) => [d.inv.includes("camera"), d.inv.includes("torch"), f(d, "left_flat")] },
  { id: "m5", items: ["m5a", "m5b"], done: (d) => [f(d, "at_lobby"), f(d, "saw_map")] },
  { id: "m6", items: ["m6a", "m6b"], done: (d) => [f(d, "read_guard"), f(d, "at_f7")] },
  { id: "m7", items: ["m7a", "m7b"], done: (d) => [f(d, "security_open"), f(d, "saw_cctv")] },
  { id: "m8", items: ["m8a"], done: (d) => [f(d, "first_contact")] },
  { id: "m9", items: ["m9a"], done: (d) => [evidenceComplete(d)] },
  { id: "m10", items: ["m10a"], done: (d) => [!!d.weapon || f(d, "had_weapon")] },
  { id: "m11", items: ["m11a"], done: (d) => [f(d, "at_parking")] },
  { id: "m12", items: ["m12a", "m12b"], done: (d) => [f(d, "relay_on"), f(d, "transmitted")] },
  { id: "m13", items: ["m13a"], done: () => [false] },
];

export function currentMission(d: Ch2Data): Mission {
  return MISSIONS.find((m) => !m.done(d).every(Boolean)) ?? MISSIONS[MISSIONS.length - 1];
}
