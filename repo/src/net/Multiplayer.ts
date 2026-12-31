import { qaActive } from "../qa/storage";
import * as THREE from "three";
import { HttpRoom } from "./transport";
import { VoiceChat } from "./VoiceChat";
import { CharacterTemplate, loadCharacter } from "../character/CharacterAsset";
import { RemotePlayer } from "./RemotePlayer";
import {
  DOOR_STATES, ENTITY_AI_STATES, ENTITY_SYNC_HZ, MAX_PLAYERS, NetPlayer, PlayerUpdate, SEND_HZ,
  SharedWorldState, EntityEvent, EntityEventName, EntitySnapshot, ZoneName, WORLD_SYNC_HZ,
  ChatMessage, MAX_CHAT_MESSAGE_LENGTH, emptyEntitySnapshot, emptySharedWorld,
  Ch2Shared, emptyCh2Shared, mergeCh2Shared,
} from "./protocol";
import type { CoopEvent, CoopNoise, Ping } from "../coop/rules";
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
  /** somebody in the room finished Chapter 1 the good way */
  onChapterAdvance: () => void = () => {};
  onCoopEvent: (event: CoopEvent) => void = () => {};
  onPing: (ping: Ping) => void = () => {};
  onCoopNoise: (noise: CoopNoise) => void = () => {};
  onCh2State: (state: Ch2Shared) => void = () => {};
  /** Chapter 3 relay messages (see server/ch3.ts) */
  onCh3: (type: string, payload: unknown) => void = () => {};
  ch2State = emptyCh2Shared();
  private ch2Sent = emptyCh2Shared();
  /** hide team mates so a cutscene only ever shows one character */
  cinematic = false;
  private room: HttpRoom | null = null;
  /** lives as long as the room does, so talk carries on across chapters */
  voice: VoiceChat | null = null;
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
  get chapter(): 1 | 2 {
    return this.room?.chapter ?? 1;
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
  /** the room's view of this player */
  get self(): NetPlayer | null {
    return this.room?.state.players.get(this.sessionId)?.toJSON() ?? null;
  }
  /** true for the one client that simulates shared NPCs */
  get isEntityOwner() {
    return this.room ? !!this.sessionId && this.entityOwner === this.sessionId : true;
  }
  send(type: string, payload?: unknown) {
    this.room?.send(type, payload);
  }
  get teamPlayers(): Array<{ id: string; player: NetPlayer }> {
    const out: Array<{ id: string; player: NetPlayer }> = [];
    this.room?.state.players.forEach((p, id) => {
      out.push({ id, player: p.toJSON() });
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
  async join(name: string, code: string): Promise<JoinSpawn> {
    if (qaActive()) throw new Error("Co-op is disabled during a QA test session. Exit the test session first.");
    this.leave();
    const attempt = ++this.attempt;
    this.sharedWorld = emptySharedWorld();
    this.sentSharedWorld = emptySharedWorld();
    this.ch2State = emptyCh2Shared();
    this.ch2Sent = emptyCh2Shared();
    this.entityOwner = "";
    this.entityState = emptyEntitySnapshot();
    this.entitySpawningDisabled = false;
    this.entitySendAt = 0;
    // a missing character model must not lock players out of co-op
    this.template = await loadCharacter().catch((err) => { console.error("Character model failed to load", err); return null; });
    const room = await HttpRoom.join(name, code.trim() || "night");
    // Attach message listeners immediately: the room snapshot can arrive before its first state patch.
    const voice = new VoiceChat((type, payload) => room.send(type, payload), room.sessionId, room.iceServers);
    room.onMessage("voice:roster", (raw: unknown) => voice.handleRoster(raw));
    room.onMessage("voice:signal", (raw: unknown) => void voice.handleSignal(raw));
    room.onMessage("chapter:advance", () => this.onChapterAdvance());
    room.onMessage("coop:event", (raw: unknown) => this.onCoopEvent(raw as CoopEvent));
    room.onMessage("coop:ping", (raw: unknown) => this.onPing(raw as Ping));
    room.onMessage("coop:noise", (raw: unknown) => this.onCoopNoise(raw as CoopNoise));
    for (const type of ["ch3:state", "ch3:travel", "ch3:world", "ch3:noise", "ch3:strike", "ch3:companion"]) room.onMessage(type, (raw: unknown) => this.onCh3(type, raw));
    room.onMessage("ch2:state", (raw: unknown) => {
      const next = emptyCh2Shared();
      mergeCh2Shared(next, raw);
      this.ch2State = next;
      mergeCh2Shared(this.ch2Sent, next);
      this.onCh2State(next);
    });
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

    if (attempt !== this.attempt) {
      room.leave();
      throw new Error("cancelled");
    }

    this.room = room;
    this.voice = voice;
    const ownPlayer = room.state.players.get(room.sessionId);
    if (!ownPlayer) {
      this.room = null;
      room.leave();
      throw new Error("The server did not assign a player spawn.");
    }
    this.slot = ownPlayer.slot;
    room.onStateChange(() => this.sync(room.state));
    room.onLeave(() => {
      if (this.room !== room) return;
      this.room = null;
      this.voice?.destroy();
      this.voice = null;
      this.entityOwner = "";
      const wasDisabled = this.entitySpawningDisabled;
      this.entitySpawningDisabled = false;
      if (wasDisabled) this.onEntitySpawningDisabled(false);
      this.clear();
      this.onLost();
    });
    this.sync(room.state);
    return { x: ownPlayer.x, z: ownPlayer.z, yaw: ownPlayer.yaw, pitch: ownPlayer.pitch, zone: ownPlayer.zone as ZoneName };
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

  playerName(id: string) {
    return this.room?.state.players.get(id)?.name ?? "";
  }

  sendChat(raw: string) {
    if (!this.room) return;
    const text = raw.replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_CHAT_MESSAGE_LENGTH);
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
      const row = p.toJSON() as NetPlayer;
      r.push(row, now);
      const other = state.players.get(row.dragging || row.dragger);
      r.linked = other ? { x: other.x, z: other.z } : null;
    });
    for (const [id, r] of this.remotes)
      if (!seen.has(id)) {
        r.dispose();
        this.remotes.delete(id);
      }
  }

  update(dt: number, camera: THREE.Camera, zone: PlayerUpdate["zone"], local: () => PlayerUpdate, shared?: () => SharedWorldState) {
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
    for (const r of this.remotes.values()) {
      r.update(dt, now, camera, zone);
      if (this.cinematic) {
        r.root.visible = false;
        r.light.intensity = 0;
      }
    }
  }

  /** push shared progress now instead of waiting for the next tick */
  publishWorld(snapshot: SharedWorldState) {
    this.sendWorldDelta(snapshot);
  }

  advanceChapter() {
    this.room?.send("chapter:advance");
  }

  requestCh2() {
    this.room?.send("ch2:request");
  }

  /** Send whatever Chapter 2 progress the room has not heard from us yet. */
  publishCh2(local: Ch2Shared) {
    if (!this.room) return;
    const before = JSON.parse(JSON.stringify(this.ch2Sent)) as Ch2Shared;
    if (!mergeCh2Shared(this.ch2Sent, local)) return;
    const fresh = (list: string[], old: string[]) => list.filter((x) => !old.includes(x));
    this.room.send("ch2:patch", {
      flags: Object.fromEntries(Object.keys(this.ch2Sent.flags).filter((k) => !before.flags[k]).map((k) => [k, true])),
      inv: fresh(this.ch2Sent.inv, before.inv),
      evidence: fresh(this.ch2Sent.evidence, before.evidence),
      clues: fresh(this.ch2Sent.clues, before.clues),
      secrets: fresh(this.ch2Sent.secrets, before.secrets),
      doors: Object.fromEntries(Object.entries(this.ch2Sent.doors).filter(([k, v]) => before.doors[k] !== v)),
    });
  }

  /** Release the renderer's objects while keeping the connection, so the room survives a chapter change. */
  detach() {
    this.template = null;
    this.clear();
    this.group.removeFromParent();
  }

  async attach() {
    this.template = await loadCharacter().catch((err) => { console.error("Character model failed to load", err); return null; });
    for (const l of this.lights) l.visible = true;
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
    this.voice?.destroy();
    this.voice = null;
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
    room?.leave();
  }
}
