/** The bridge between the QA panel and whichever chapter is running. */
import type { Language } from "../game/GameState";
import type { Scenario } from "./catalog";

export interface Waypoint { id: string; go(): void }
export interface QaHost {
  chapter: 1 | 2 | 3;
  inRoom(): boolean;
  language(): Language;
  setLanguage(l: Language): void;
  /** the live save data of this run */
  data(): unknown;
  info(): [string, string][];
  waypoints(): Waypoint[];
  /** "heal" | "hurt" | "critical" | "battery" | "lowBattery" | "torch" | "reset" | "skip" | "die" */
  tool(name: string): boolean;
  /** dialogue lines that can be spoken on the spot */
  say?(key: string): void;
  fx(name: "bloom" | "fog" | "overlay", on: boolean): void;
  entity?: { disabled(): boolean; canControl(): boolean; set(disabled: boolean): void };
}

/** only ever set from the panel, which requires a test session */
export const cheats = { god: false, stamina: false };

let host: QaHost | null = null;
export const getHost = () => host;
export function registerHost(h: QaHost) {
  host = h;
  return () => { if (host === h) host = null; };
}

let pending: Scenario | null = null;
let listener: ((s: Scenario) => void) | null = null;
export function onLaunch(fn: (s: Scenario) => void) {
  listener = fn;
  return () => { if (listener === fn) listener = null; };
}
export function requestLaunch(s: Scenario) {
  pending = s;
  listener?.(s);
}
/** called by a chapter once it has finished loading */
export function takeLaunch<C extends 1 | 2 | 3>(chapter: C): Extract<Scenario, { chapter: C }> | null {
  if (pending?.chapter !== chapter) return null;
  const s = pending as Extract<Scenario, { chapter: C }>;
  pending = null;
  return s;
}
