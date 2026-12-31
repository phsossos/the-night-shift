/** Co-op survival rules shared by the room server and both chapter clients. Pure data and helpers. */
export const MAX_HP = 100;
/** uninterrupted seconds of holding the revive control */
export const REVIVE_MS = 5000;
export const REVIVE_RANGE = 2.0;
/** default bleed-out; the server reads BLEEDOUT_SECONDS to override it */
export const BLEEDOUT_SECONDS = 45;
/** nobody left who could help: the wait is shortened to this */
export const WIPE_SECONDS = 5;
export const REVIVE_HP = 50;
export const REVIVE_HP_SAFE = 70;
/** recovery window after a revive during which damage is ignored */
export const PROTECT_MS = 4000;
export const REGEN_DELAY_MS = 20000;
export const REGEN_PER_SEC = 3;
/** rope length between the rescuer and the body */
export const DRAG_GAP = 0.95;
export const DRAG_MAX_GAP = 2.2;
export const DRAG_NOISE_RADIUS = 9;
export const DRAG_NOISE_MS = 1500;
export const SHOUT_RADIUS = 30;
export const SHOUT_COOLDOWN_MS = 20000;
export const PING_MS = 8000;

export type Condition = "up" | "downed" | "dead";
export type PingKind = "enemy" | "help" | "safe" | "item" | "objective";
export const PING_KINDS: readonly PingKind[] = ["enemy", "help", "safe", "item", "objective"];

export type CoopEventKind =
  | "downed" | "revive_start" | "revive_cancel" | "revived" | "drag_start" | "drag_end" | "dragged_safe" | "died" | "respawned" | "shout";
export interface CoopEvent { kind: CoopEventKind; who: string; by: string }
export interface Ping { id: number; from: string; kind: PingKind; x: number; z: number; zone: string }
export interface CoopNoise { from: string; x: number; z: number; zone: string; radius: number }

type Rect = [minX: number, maxX: number, minZ: number, maxZ: number];
const ALL: Rect = [-1000, 1000, -1000, 1000];

/**
 * Rescue areas, per environment. Inside one, bleed-out runs at half speed and a revive restores more HP.
 * Chapter 1: outside the hospital gate, the basement security room, the foot of the sewer ladder.
 * Chapter 2: the office, the flat, the courtyard and the stairwell (the man in the raincoat never goes there),
 * plus the stair/lift landings of the lobby, floors 7 and 12 and the car park.
 */
export const SAFE_ZONES: Record<string, Rect[]> = {
  surface: [[-24, 24, 24.6, 41]],
  basement: [[88.2, 95.8, -3.7, 5.6]],
  sewer: [[206, 214, -43, -37]],
  office: [ALL], flat: [ALL], court: [ALL], stairs: [ALL],
  lobby: [[5.5, 10.5, -10.5, -6.5]],
  f7: [[12.6, 16, -1.8, 1.8], [-16, -12.6, -1.8, 1.8]],
  f12: [[12.6, 16, -1.8, 1.8], [-16, -12.6, -1.8, 1.8]],
  parking: [[-1.5, 11, 11.8, 15]],
};

export const isSafe = (zone: string, x: number, z: number) =>
  (SAFE_ZONES[zone] ?? []).some(([a, b, c, d]) => x >= a && x <= b && z >= c && z <= d);
