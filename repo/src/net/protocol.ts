/** Shared by the browser client and the /api/mp room. Plain constants, types and pure helpers only. */
import type { Zone2 } from "../chapter2/story";
import type { Zone3 } from "../chapter3/story";
import type { Condition } from "../coop/rules";
export const MAX_PLAYERS = 4;
export const SEND_HZ = 20;
export const WORLD_SYNC_HZ = 4;
/** Entity snapshots are relayed by the elected room authority. */
export const ENTITY_SYNC_HZ = 12;

export type ZoneName = "surface" | "basement" | "sewer";
export type ActionName = "" | "interact" | "pickup" | "push" | "kneel";
export type DoorState = "locked" | "closed" | "open";
export const ACTION_NAMES: readonly ActionName[] = ["", "interact", "pickup", "push", "kneel"];
export const ZONE_NAMES: readonly ZoneName[] = ["surface", "basement", "sewer"];
export const DOOR_STATES: readonly DoorState[] = ["locked", "closed", "open"];

export type EntityAIState = "IDLE" | "PATROL" | "INVESTIGATE" | "SEARCH" | "CHASE" | "ATTACK" | "RETURN" | "SCRIPTED" | "DORMANT";
export const ENTITY_AI_STATES: readonly EntityAIState[] = ["IDLE", "PATROL", "INVESTIGATE", "SEARCH", "CHASE", "ATTACK", "RETURN", "SCRIPTED", "DORMANT"];
export type EntityEventName = "spot" | "catch" | "hide";

export interface EntitySnapshot {
  zone: ZoneName;
  x: number;
  z: number;
  facing: number;
  speed: number;
  state: EntityAIState;
  targetId: string;
  seesPlayer: boolean;
  lastSeenX: number;
  lastSeenZ: number;
}

export interface EntityEvent {
  event: EntityEventName;
  targetId: string;
}

export const MAX_CHAT_MESSAGE_LENGTH = 220;
export interface ChatMessage {
  senderId: string;
  name: string;
  text: string;
  at: number;
}

export const emptyEntitySnapshot = (): EntitySnapshot => ({
  zone: "surface", x: 0, z: 0, facing: 0, speed: 0,
  state: "DORMANT", targetId: "", seesPlayer: false, lastSeenX: 0, lastSeenZ: 0,
});

/** What a client reports about itself. No meshes or textures ever cross the wire. */
export interface PlayerUpdate {
  x: number;
  z: number;
  /** jump height above the floor */
  y: number;
  yaw: number;
  pitch: number;
  zone: ZoneName | Zone2 | Zone3;
  crouch: boolean;
  running: boolean;
  flashlight: boolean;
  action: ActionName;
  downed: boolean;
  hidden: boolean;
  /** this player's own pursuer is close (shown to teammates as "in danger") */
  danger?: boolean;
}

export interface JoinSpawn {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  zone: ZoneName;
}

export interface NetPlayer extends PlayerUpdate {
  name: string;
  /** 0..MAX_PLAYERS-1, decides colour and badge */
  slot: number;
  connected: boolean;
  // ---- owned by the room, never taken from a client update ----
  hp: number;
  cond: Condition;
  /** seconds of bleed-out left */
  bleed: number;
  /** 0..1 revive progress */
  revive: number;
  reviver: string;
  /** who is dragging this player */
  dragger: string;
  /** whom this player is dragging */
  dragging: string;
  safe: boolean;
}

/** Shared progression. Deltas are sent by clients; the server merges and rebroadcasts the canonical snapshot. */
export interface SharedWorldState {
  flags: Record<string, boolean>;
  inventory: string[];
  /** Consumable batteries removed from the shared team inventory. */
  consumed: string[];
  doors: Record<string, DoorState>;
}

export const emptySharedWorld = (): SharedWorldState => ({ flags: {}, inventory: [], consumed: [], doors: {} });

/** Gate area of the hospital (surface zone): four separated spawn points. */
export const SPAWNS: readonly [number, number][] = [[-0.8, 31], [0.8, 31], [-2.2, 31.4], [2.2, 31.4]];
export const SLOT_COLORS = ["#e9b44c", "#5ec8c0", "#d9667b", "#9bd063"];
export const SLOT_BADGES = ["◆", "●", "▲", "■"];

/** Chapter 2 progression the whole room shares. Health, weapons and position stay personal. */
export interface Ch2Shared {
  flags: Record<string, boolean>;
  inv: string[];
  evidence: string[];
  clues: string[];
  secrets: string[];
  doors: Record<string, string>;
}
export const emptyCh2Shared = (): Ch2Shared => ({ flags: {}, inv: [], evidence: [], clues: [], secrets: [], doors: {} });

/** one-time presentation flags: every player has to see these moments for themselves */
const CH2_PERSONAL = /^(braced_|broke_|ending_|seen_court|ding|glimpse|slam_704|lights_f12|confronted|chase_started|cam_hint|roof_hint|fell_together|met_resident)/;
export const ch2SharedFlag = (key: string) => /^[a-zA-Z0-9_]{1,48}$/.test(key) && !["__proto__", "prototype", "constructor"].includes(key) && !CH2_PERSONAL.test(key);

/** Merge an untrusted patch into `target`. Returns true if anything changed. */
export function mergeCh2Shared(target: Ch2Shared, raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const patch = raw as Partial<Ch2Shared>;
  let changed = false;
  for (const [key, value] of Object.entries(patch.flags ?? {}).slice(0, 128)) {
    if (value === true && ch2SharedFlag(key) && !target.flags[key]) { target.flags[key] = true; changed = true; }
  }
  for (const field of ["inv", "evidence", "clues", "secrets"] as const) {
    const list = patch[field];
    if (!Array.isArray(list)) continue;
    for (const id of list.slice(0, 32)) {
      if (typeof id === "string" && /^[a-zA-Z0-9_]{1,48}$/.test(id) && target[field].length < 64 && !target[field].includes(id)) { target[field].push(id); changed = true; }
    }
  }
  for (const [id, state] of Object.entries(patch.doors ?? {}).slice(0, 64)) {
    if (!/^[a-zA-Z0-9_]{1,48}$/.test(id) || !["open", "closed", "locked", "broken"].includes(state)) continue;
    if (target.doors[id] !== state) { target.doors[id] = state; changed = true; }
  }
  return changed;
}

// ---------------- voice chat (WebRTC audio, signalled through the room) ----------------
export const MAX_SDP_LENGTH = 16_000;
/** [sessionId, nonce of that voice join, microphone open] */
export type VoicePeer = [string, string, boolean];
export interface VoiceSignal {
  from: string;
  to: string;
  fromNonce: string;
  toNonce: string;
  type: "offer" | "answer";
  /** pairs an answer with the offer it replies to */
  offerId: string;
  sdp: string;
}
