/** Shared by the browser client and server/index.ts. Plain constants and types only. */
export const ROOM_NAME = "last_shift";
export const MAX_PLAYERS = 4;
export const SEND_HZ = 20;
export const WORLD_SYNC_HZ = 4;
/** Entity snapshots are relayed by the elected room authority. */
export const ENTITY_SYNC_HZ = 12;
export const PORT = 2567;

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
  zone: ZoneName;
  crouch: boolean;
  running: boolean;
  flashlight: boolean;
  action: ActionName;
  downed: boolean;
  hidden: boolean;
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
