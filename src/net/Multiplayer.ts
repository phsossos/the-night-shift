import * as THREE from "three";
import { Client, type Room } from "@colyseus/sdk";
import { CharacterTemplate, loadCharacter } from "../character/CharacterAsset";
import { RemotePlayer } from "./RemotePlayer";
import {
  DOOR_STATES, ENTITY_AI_STATES, ENTITY_SYNC_HZ, MAX_PLAYERS, NetPlayer, PlayerUpdate, ROOM_NAME, SEND_HZ,
  SharedWorldState, EntityEvent, EntityEventName, EntitySnapshot, ZoneName, WORLD_SYNC_HZ,
  ChatMessage, MAX_CHAT_MESSAGE_LENGTH, emptyEntitySnapshot, emptySharedWorld,
} from "./protocol";
import type { JoinSpawn } from "./protocol";

const safeKey = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_]{1,48}$/.test(v) && !["__proto__", "prototype", "constructor"].includes(v);
const safeItem = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_-]{1,48}$/.test(v);
const isConsumable = (v: string) => /^battery_[a-f]$/.test(v);

function cleanSharedWorld(raw: any): SharedWorldState {
  const clean = emptySharedWorld();
  if (!raw || typeof raw !== "object") return clean;
  if (raw.flags && typeof raw.flags === "object") {
    for (const [key, value] of Object.entries(raw.flags).slice(0, 256))
      if (safeKey(key) && value === true) clean.flags[key] = true;
  }
  if (Array.isArray(raw.consumed)) {
    for (const id of raw.consumed.slice(0, 16))
      if (typeof id === "string" && isConsumable(id) && !clean.consumed.includes(id)) clean.consumed.push(id);
  }
  if (Array.isArray(raw.inventory)) {
    for (const id of raw.inventory.slice(0, 96))
      if (safeItem(id) && !clean.consumed.includes(id) && !clean.inventory.includes(id)) clean.inventory.push(id);
  }
  if (raw.doors && typeof raw.doors === "object") {
    for (const [id, state] of Object.entries(raw.doors).slice(0, 128))
      if (safeKey(id) && DOOR_STATES.includes(state as any)) clean.doors[id] = state as any;
  }
  return clean;
}

const cloneSharedWorld = (s: SharedWorldState): SharedWorldState => ({
  flags: { ...s.flags }, inventory: [...s.inventory], consumed: [...s.consumed], doors: { ...s.doors },
});

function cleanEntitySnapshot(raw: any): EntitySnapshot {
  const clean = emptyEntitySnapshot();
  if (!raw || typeof raw !== "object") return clean;
  const n = (v: unknown, lo: number, hi: number, fallback: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;
  const zone: ZoneName = raw.zone === "basement" || raw.zone === "sewer" ? raw.zone : "surface";
  const state = ENTITY_AI_STATES.includes(raw.state) ? raw.state : "DORMANT";
  return {
    zone, x: n(raw.x, -500, 500, 0), z: n(raw.z, -500, 500, 0),
    facing: n(raw.facing, -Math.PI * 4, Math.PI * 4, 0), speed: n(raw.speed, 0, 6, 0),
    state, targetId: typeof raw.targetId === "string" ? raw.targetId.slice(0, 64) : "",
    seesPlayer: raw.seesPlayer === true,
    lastSeenX: n(raw.lastSeenX, -500, 500, 0), lastSeenZ: n(raw.lastSeenZ, -500, 500, 0),
  };
}

const cloneEntitySnapshot = (s: EntitySnapshot): EntitySnapshot => ({ ...s });

function cleanChatMessage(raw: any): ChatMessage | null {
  if (!raw || typeof raw !== "object" || typeof raw.text !== "string") return null;
      const text = raw.text.replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_CHAT_MESSAGE_LENGTH);
  if (!text) return null;
  return {
    senderId: typeof raw.senderId === "string" ? raw.senderId.slice(0, 64) : "",
    name: typeof raw.name === "string" ? raw.name.replace(/[\x00-\x1f<>]/g, "").trim().slice(0, 16) || "Player" : "Player",
    text,
    at: typeof raw.at === "number" && Number.isFinite(raw.at) ? raw.at : Date.now(),
  };
}

export class Multiplayer {
  readonly group = new THREE.Group();
  readonly remotes = new Map<string, RemotePlayer>();
  slot = 0;
  onLost: () => void = () => {};
  onWorldState: (state: SharedWorldState) => void = () => {};
  onConnectionStatus: (status: "reconnecting" | "connected") => void = () => {};
  onEntityOwner: (ownerId: string) => void = () => {};
  onEntityState: (state: EntitySnapshot) => void = () => {};
  onEntityEvent: (event: EntityEvent & { x?: number; z?: number }) => void = () => {};
  onEntityNoise: (noise: { playerId: string; x: number; z: number; zone: ZoneName; radius: number }) => void = () => {};
  onEntitySpawningDisabled: (disabled: boolean) => void = () => {};
  onChatHistory: (messages: ChatMessage[]) => void = () => {};
  onChatMessage: (message: ChatMessage) => void = () => {};
  private room: Room | null = null;
  private entityOwner = "";
  private entityState = emptyEntitySnapshot();
  entitySpawningDisabled = false;
  private entitySendAt = 0;
  private template: CharacterTemplate | null = null;
  private lights: THREE.SpotLight[] = [];
  private sendClock = 0;
  private worldClock = 0;
  private attempt = 0;
  private sharedWorld = emptySharedWorld();
  private sentSharedWorld = emptySharedWorld();

  get active() {
    return !!this.room;
  }
  get sessionId() {
    return this.room?.sessionId ?? "";
  }
  get worldState() {
    return cloneSharedWorld(this.sharedWorld);
  }
  get entityAuthority() {
    return this.room ? !!this.sessionId && this.entityOwner === this.sessionId : true;
  }
  get latestEntityState() {
    return cloneEntitySnapshot(this.entityState);
  }
  get teamPlayers(): Array<{ id: string; player: NetPlayer }> {
    const out: Array<{ id: string; player: NetPlayer }> = [];
    (this.room?.state as any)?.players?.forEach((p: any, id: string) => {
      out.push({ id, player: (typeof p.toJSON === "function" ? p.toJSON() : p) as NetPlayer });
    });
    return out;
  }

  constructor() {
    // Lights are created once: adding one later would recompile every material mid-game.
    // They stay hidden in single player so it renders exactly as before.
    for (let i = 0; i < MAX_PLAYERS - 1; i++) {
      const l = new THREE.SpotLight(0xfff1d8, 0, 18, 0.45, 0.6, 1.5);
      l.visible = false;
      this.lights.push(l);
      this.group.add(l, l.target);
    }
  }

  /** Resolves with the room spawn selected by the server (anchored to the first player). */
  async join(url: string, name: string, code: string): Promise<JoinSpawn> {
    this.leave();
    const attempt = ++this.attempt;
    this.sharedWorld = emptySharedWorld();
    this.sentSharedWorld = emptySharedWorld();
    this.entityOwner = "";
    this.entityState = emptyEntitySnapshot();
    this.entitySpawningDisabled = false;
    this.entitySendAt = 0;
    this.template = await loadCharacter();
    const room = await new Client(url.trim()).joinOrCreate(ROOM_NAME, { name, code });
    // Configure retries immediately, not after waiting for the first schema patch.
    room.reconnection.enabled = true;
    room.reconnection.maxRetries = 15;
    room.reconnection.minDelay = 150;
    room.reconnection.maxDelay = 1800;
    room.reconnection.minUptime = 0;

    // Attach message listeners immediately: the room snapshot can arrive before its first state patch.
    room.onMessage("world:state", (raw: unknown) => {
      const next = cleanSharedWorld(raw);
      this.sharedWorld = next;
      this.sentSharedWorld = cloneSharedWorld(next);
      this.onWorldState(cloneSharedWorld(next));
    });
    room.onMessage("entity:owner", (raw: unknown) => {
      this.entityOwner = typeof raw === "string" ? raw : "";
      this.onEntityOwner(this.entityOwner);
    });
    room.onMessage("entity:spawn-setting", (raw: unknown) => {
      const disabled = raw === true;
      if (disabled === this.entitySpawningDisabled) return;
      this.entitySpawningDisabled = disabled;
      this.onEntitySpawningDisabled(disabled);
    });
    room.onMessage("chat:history", (raw: unknown) => {
      const messages = Array.isArray(raw) ? raw.map(cleanChatMessage).filter((m): m is ChatMessage => !!m).slice(-40) : [];
      this.onChatHistory(messages);
    });
    room.onMessage("chat:message", (raw: unknown) => {
      const message = cleanChatMessage(raw);
      if (message) this.onChatMessage(message);
    });
    room.onMessage("entity:state", (raw: unknown) => {
      this.entityState = cleanEntitySnapshot(raw);
      if (!this.entityAuthority) this.onEntityState(cloneEntitySnapshot(this.entityState));
    });
    room.onMessage("entity:event", (raw: unknown) => {
      if (!raw || typeof raw !== "object") return;
      const event = (raw as any).event;
      const targetId = typeof (raw as any).targetId === "string" ? (raw as any).targetId.slice(0, 64) : "";
      if ((event === "spot" || event === "catch" || event === "hide") && targetId)
        this.onEntityEvent({ event: event as EntityEventName, targetId, x: typeof (raw as any).x === "number" ? (raw as any).x : undefined, z: typeof (raw as any).z === "number" ? (raw as any).z : undefined });
    });
    room.onMessage("entity:noise", (raw: unknown) => {
      if (!this.entityAuthority || !raw || typeof raw !== "object") return;
      const noise = raw as any;
      if (typeof noise.playerId !== "string" || typeof noise.x !== "number" || typeof noise.z !== "number") return;
      const zone: ZoneName = noise.zone === "basement" || noise.zone === "sewer" ? noise.zone : "surface";
      const radius = typeof noise.radius === "number" ? Math.max(0, Math.min(60, noise.radius)) : 0;
      if (radius > 0) this.onEntityNoise({ playerId: noise.playerId, x: noise.x, z: noise.z, zone, radius });
    });
    room.onDrop(() => this.onConnectionStatus("reconnecting"));
    room.onReconnect(() => {
      this.onConnectionStatus("connected");
      room.send("world:request");
      room.send("entity:request");
    });
    room.send("world:request");
    room.send("entity:request");
    room.send("chat:request");

    try {
      await new Promise<void>((resolve, reject) => {
        let done = false;
        const timer = setTimeout(() => {
          if (done) return;
          done = true;
          reject(new Error("The server did not send the room state."));
        }, 10000);
        const finish = () => {
          if (done || !(room.state as any)?.players?.get(room.sessionId)) return;
          done = true;
          clearTimeout(timer);
          resolve();
        };
        room.onStateChange(finish);
        finish();
      });
    } catch (error) {
      void room.leave();
      throw error;
    }

    if (attempt !== this.attempt) {
      void room.leave();
      throw new Error("cancelled");
    }

    this.room = room;
    const ownPlayer = (room.state as any).players.get(room.sessionId) as NetPlayer;
    if (!ownPlayer) {
      this.room = null;
      void room.leave();
      throw new Error("The server did not assign a player spawn.");
    }
    this.slot = ownPlayer.slot;
    room.onStateChange((s: any) => this.sync(s));
    room.onLeave(() => {
      if (this.room !== room) return;
      this.room = null;
      this.entityOwner = "";
      const wasDisabled = this.entitySpawningDisabled;
      this.entitySpawningDisabled = false;
      if (wasDisabled) this.onEntitySpawningDisabled(false);
      this.clear();
      this.onLost();
    });
    this.sync(room.state);
    return { x: ownPlayer.x, z: ownPlayer.z, yaw: ownPlayer.yaw, pitch: ownPlayer.pitch, zone: ownPlayer.zone };
  }

  publishEntityState(snapshot: EntitySnapshot) {
    if (!this.room || !this.entityAuthority) return;
    const now = performance.now();
    if (now - this.entitySendAt < 1000 / ENTITY_SYNC_HZ) return;
    this.entitySendAt = now;
    this.room.send("entity:state", snapshot);
  }

  setEntitySpawningDisabled(disabled: boolean) {
    if (!this.room || !this.entityAuthority) return false;
    const next = disabled === true;
    if (next !== this.entitySpawningDisabled) {
      this.entitySpawningDisabled = next;
      this.onEntitySpawningDisabled(next);
    }
    this.room.send("entity:spawn-setting", next);
    return true;
  }

  sendChat(raw: string) {
    if (!this.room) return;
    const text = raw.replace(/[\\u0000-\\u001f\\u007f]/g, " ").replace(/\\s+/g, " ").trim().slice(0, MAX_CHAT_MESSAGE_LENGTH);
    if (text) this.room.send("chat:send", { text });
  }

  sendEntityEvent(event: EntityEventName, targetId: string, details?: { x: number; z: number }) {
    if (!this.room || !targetId) return;
    if (event !== "hide" && !this.entityAuthority) return;
    this.room.send("entity:event", { event, targetId, ...(details ?? {}) });
  }

  /** The server forwards a player's noise using that player's current server-approved position. */
  sendEntityNoise(radius: number) {
    if (!this.room) return;
    this.room.send("entity:noise", { radius: Math.max(0, Math.min(60, radius)) });
  }

  private sync(state: any) {
    if (!this.template) return;
    const now = performance.now();
    const seen = new Set<string>();
    state.players.forEach((p: any, id: string) => {
      if (id === this.sessionId) return;
      seen.add(id);
      let r = this.remotes.get(id);
      if (!r) {
        const used = new Set([...this.remotes.values()].map((x) => x.light));
        const light = this.lights.find((l) => !used.has(l));
        if (!light) return;
        r = new RemotePlayer(this.template!, light);
        this.remotes.set(id, r);
        this.group.add(r.root);
      }
      r.push(p.toJSON() as NetPlayer, now);
    });
    for (const [id, r] of this.remotes)
      if (!seen.has(id)) {
        r.dispose();
        this.remotes.delete(id);
      }
  }

  update(dt: number, camera: THREE.Camera, zone: "surface" | "basement" | "sewer", local: () => PlayerUpdate, shared?: () => SharedWorldState) {
    if (!this.room) return;
    this.sendClock += dt;
    if (this.sendClock >= 1 / SEND_HZ) {
      this.sendClock %= 1 / SEND_HZ;
      this.room.send("update", local());
    }
    if (shared) {
      this.worldClock += dt;
      if (this.worldClock >= 1 / WORLD_SYNC_HZ) {
        this.worldClock %= 1 / WORLD_SYNC_HZ;
        this.sendWorldDelta(shared());
      }
    }
    const now = performance.now();
    for (const r of this.remotes.values()) r.update(dt, now, camera, zone);
  }

  private sendWorldDelta(snapshot: SharedWorldState) {
    if (!this.room) return;
    const flags: Record<string, true> = {};
    for (const [key, value] of Object.entries(snapshot.flags)) {
      if (value === true && !this.sentSharedWorld.flags[key] && safeKey(key)) {
        flags[key] = true;
        this.sentSharedWorld.flags[key] = true;
      }
    }
    const consumed = this.sentSharedWorld.inventory.filter((id) =>
      isConsumable(id) && !snapshot.inventory.includes(id) && !this.sentSharedWorld.consumed.includes(id));
    for (const id of consumed) {
      this.sentSharedWorld.consumed.push(id);
      this.sentSharedWorld.inventory = this.sentSharedWorld.inventory.filter((item) => item !== id);
    }
    const inventory = snapshot.inventory.filter((id) =>
      safeItem(id) && !this.sentSharedWorld.consumed.includes(id) && !this.sentSharedWorld.inventory.includes(id));
    for (const id of inventory) this.sentSharedWorld.inventory.push(id);
    const doors: Record<string, string> = {};
    for (const [id, state] of Object.entries(snapshot.doors)) {
      if (safeKey(id) && DOOR_STATES.includes(state) && this.sentSharedWorld.doors[id] !== state) {
        doors[id] = state;
        this.sentSharedWorld.doors[id] = state;
      }
    }
    if (Object.keys(flags).length || inventory.length || consumed.length || Object.keys(doors).length)
      this.room.send("world:patch", { flags, inventory, consumed, doors });
  }

  /** Distance to a team mate standing in the beam, so the torch can dim instead of burning them white. */
  inBeam(from: THREE.Vector3, forward: THREE.Vector3) {
    let best = Infinity;
    for (const r of this.remotes.values()) {
      if (!r.root.visible) continue;
      const to = r.root.position.clone().setY(r.root.position.y + (r.latest.crouch ? 0.8 : 1.2)).sub(from);
      const d = to.length();
      if (d < best && to.dot(forward) / d > 0.9) best = d;
    }
    return best;
  }

  private clear() {
    for (const r of this.remotes.values()) r.dispose();
    this.remotes.clear();
    for (const l of this.lights) {
      l.visible = false;
      l.intensity = 0;
    }
  }

  leave() {
    this.attempt++;
    const room = this.room;
    this.room = null;
    this.clear();
    this.sendClock = this.worldClock = 0;
    this.sharedWorld = emptySharedWorld();
    this.sentSharedWorld = emptySharedWorld();
    this.entityOwner = "";
    this.entityState = emptyEntitySnapshot();
    const wasDisabled = this.entitySpawningDisabled;
    this.entitySpawningDisabled = false;
    if (wasDisabled) this.onEntitySpawningDisabled(false);
    this.entitySendAt = 0;
    void room?.leave();
  }
}
