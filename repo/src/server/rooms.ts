/** THE LAST SHIFT co-op rooms. In memory, served by /api/mp over plain HTTP so the game needs no second server. */
import { ITEMS } from "@/story/Items";
import { ZONES as CH2_ZONES } from "@/chapter2/story";
import { emptyCh3Shared, isZone3, registerCh3 } from "./ch3";
import {
  ACTION_NAMES, DOOR_STATES, MAX_PLAYERS, SPAWNS, ZONE_NAMES,
  emptySharedWorld, emptyEntitySnapshot, emptyCh2Shared, mergeCh2Shared, ENTITY_AI_STATES,
  type DoorState, type NetPlayer, type PlayerUpdate, type SharedWorldState, type EntitySnapshot, type ChatMessage, MAX_CHAT_MESSAGE_LENGTH,
  MAX_SDP_LENGTH, type VoicePeer, type VoiceSignal,
} from "@/net/protocol";
import { CoopRules, freshCoop } from "@/server/coop";

type Handler = (client: Client, payload: any) => void;

export class Client {
  lastSeen = Date.now();
  batch = 0;
  seq = 0;
  queue: [number, string, unknown][] = [];
  constructor(readonly sessionId: string) {}
  send(type: string, payload?: unknown) {
    // only the newest snapshot of these matters; do not let a sleeping tab pile them up
    if (type === "entity:state" || type === "world:state" || type === "ch2:state" || type === "voice:roster") this.queue = this.queue.filter((q) => q[1] !== type);
    this.queue.push([++this.seq, type, payload]);
    if (this.queue.length > 200) this.queue.shift();
  }
}

const num = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
const safeKey = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_]{1,48}$/.test(v) && !["__proto__", "prototype", "constructor"].includes(v);
const BATTERY_IDS = new Set(["battery_a", "battery_b", "battery_c", "battery_d", "battery_e", "battery_f"]);
const safeItem = (v: unknown): v is string => typeof v === "string" &&
  /^[a-zA-Z0-9_-]{1,48}$/.test(v) && (Object.prototype.hasOwnProperty.call(ITEMS, v) || BATTERY_IDS.has(v));
const safeConsumable = (v: unknown): v is string => typeof v === "string" && BATTERY_IDS.has(v);

function copyShared(s: SharedWorldState): SharedWorldState {
  return { flags: { ...s.flags }, inventory: [...s.inventory], consumed: [...s.consumed], doors: { ...s.doors } };
}

export class ShiftRoom {
  readonly state = { players: new Map<string, NetPlayer>() };
  readonly clients = new Map<string, Client>();
  private handlers = new Map<string, Handler>();
  /** 1 until somebody reaches Chapter 1's good ending, then the whole room lives in Chapter 2. */
  chapter: 1 | 2 = 1;
  private ch2 = emptyCh2Shared();
  private ch3 = emptyCh3Shared();
  private sharedWorld: SharedWorldState = emptySharedWorld();
  /** Session IDs in join order; the oldest connected/reserved player anchors late-join spawns. */
  private joinOrder: string[] = [];
  /** One elected client simulates the room's single shared entity. */
  private entityOwner = "";
  private entityState: EntitySnapshot = emptyEntitySnapshot();
  private entitySpawningDisabled = false;
  private chatHistory: ChatMessage[] = [];
  private chatLastSent = new Map<string, number>();
  private voice = new Map<string, { nonce: string; mic: boolean }>();

  readonly coop = new CoopRules({
    players: this.state.players,
    lastSeen: (id) => this.clients.get(id)?.lastSeen ?? 0,
    broadcast: (type, payload) => this.broadcast(type, payload),
    entityNoise: (n) => {
      if (this.chapter === 1) this.clients.get(this.entityOwner)?.send("entity:noise", { playerId: n.from, x: n.x, z: n.z, zone: n.zone, radius: n.radius });
    },
  });

  private voiceRoster(): VoicePeer[] {
    return [...this.voice].map(([id, v]) => [id, v.nonce, v.mic]);
  }

  private onMessage(type: string, handler: Handler) {
    this.handlers.set(type, handler);
  }
  private broadcast(type: string, payload?: unknown) {
    for (const c of this.clients.values()) c.send(type, payload);
  }
  dispatch(client: Client, type: string, payload: unknown) {
    this.handlers.get(type)?.(client, payload);
  }

  constructor() {
    this.onCreate();
  }

  onCreate() {
    this.onMessage("update", (client: Client, m: Partial<PlayerUpdate>) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !m || typeof m !== "object") return;
      p.yaw = num(m.yaw, -Math.PI * 4, Math.PI * 4, p.yaw);
      p.pitch = num(m.pitch, -1.6, 1.6, 0);
      p.flashlight = m.flashlight === true;
      p.danger = m.danger === true;
      // A downed body stays where it fell; only a teammate dragging it can move it.
      if (p.cond === "downed") return;
      p.x = num(m.x, -500, 500, p.x);
      p.z = num(m.z, -500, 500, p.z);
      p.y = num(m.y, 0, 3, 0);
      const zone = m.zone;
      if (zone && ((ZONE_NAMES as readonly string[]).includes(zone) || (CH2_ZONES as string[]).includes(zone) || isZone3(zone))) p.zone = zone as typeof p.zone;
      p.action = ACTION_NAMES.includes(m.action!) ? m.action! : "";
      p.crouch = m.crouch === true;
      p.running = m.running === true;
      p.hidden = m.hidden === true;
    });

    // Clients may only hurt themselves (their own pursuer, their own screen).
    this.onMessage("coop:hurt", (client: Client, raw: { amount?: unknown }) => this.coop.damage(client.sessionId, num(raw?.amount, 0, 100, 0)));
    this.onMessage("coop:revive", (client: Client, raw: { target?: unknown }) => { this.coop.startRevive(client.sessionId, String(raw?.target ?? "")); });
    this.onMessage("coop:revive:stop", (client: Client) => this.coop.stopRevive(client.sessionId));
    this.onMessage("coop:drag", (client: Client, raw: { target?: unknown }) => { this.coop.startDrag(client.sessionId, String(raw?.target ?? "")); });
    this.onMessage("coop:drag:stop", (client: Client) => this.coop.stopDrag(client.sessionId));
    this.onMessage("coop:body", (client: Client, raw: { x?: unknown; z?: unknown }) => this.coop.moveBody(client.sessionId, raw?.x, raw?.z));
    this.onMessage("coop:respawn", (client: Client) => this.coop.respawn(client.sessionId));
    this.onMessage("coop:ping", (client: Client, raw: { kind?: unknown; x?: unknown; z?: unknown }) => this.coop.ping(client.sessionId, raw?.kind, raw?.x, raw?.z));
    this.onMessage("coop:shout", (client: Client) => this.coop.shout(client.sessionId));

    this.onMessage("chapter:advance", (client: Client) => {
      if (!this.state.players.has(client.sessionId) || this.chapter !== 1) return;
      // the sewer exit only opens once the flood gate has been drained
      if (!this.sharedWorld.flags.drained && !this.sharedWorld.flags.escaped) return;
      this.chapter = 2;
      this.entityState = emptyEntitySnapshot();
      this.coop.reset();
      this.broadcast("chapter:advance");
    });

    registerCh3({
      onMessage: (type, handler) => this.onMessage(type, handler),
      has: (id) => this.state.players.has(id),
      owner: () => this.entityOwner,
      toOwner: (type, payload) => this.clients.get(this.entityOwner)?.send(type, payload),
      to: (id, type, payload) => this.clients.get(id)?.send(type, payload),
      broadcast: (type, payload) => this.broadcast(type, payload),
    }, this.ch3);

    this.onMessage("ch2:request", (client: Client) => {
      if (this.state.players.has(client.sessionId)) client.send("ch2:state", this.ch2);
    });

    this.onMessage("ch2:patch", (client: Client, patch: unknown) => {
      if (!this.state.players.has(client.sessionId) || this.chapter !== 2) return;
      if (mergeCh2Shared(this.ch2, patch)) this.broadcast("ch2:state", this.ch2);
    });

    this.onMessage("chat:request", (client: Client) => {
      if (this.state.players.has(client.sessionId)) client.send("chat:history", this.chatHistory.slice(-40));
    });

    this.onMessage("chat:send", (client: Client, raw: { text?: unknown }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !raw || typeof raw.text !== "string") return;
      const now = Date.now();
      const previous = this.chatLastSent.get(client.sessionId) ?? 0;
      if (now - previous < 650) return;
      const text = raw.text.replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_CHAT_MESSAGE_LENGTH);
      if (!text) return;
      this.chatLastSent.set(client.sessionId, now);
      const message: ChatMessage = { senderId: client.sessionId, name: player.name, text, at: now };
      this.chatHistory.push(message);
      if (this.chatHistory.length > 40) this.chatHistory.shift();
      this.broadcast("chat:message", message);
    });

    this.onMessage("voice:set", (client: Client, raw: { nonce?: unknown; mic?: unknown } | null) => {
      if (!this.state.players.has(client.sessionId)) return;
      const previous = this.voice.get(client.sessionId);
      if (!raw || !safeKey(raw.nonce)) {
        if (!this.voice.delete(client.sessionId)) return;
      } else {
        const mic = raw.mic === true;
        if (previous && previous.nonce === raw.nonce && previous.mic === mic) return;
        this.voice.set(client.sessionId, { nonce: raw.nonce, mic });
      }
      this.broadcast("voice:roster", this.voiceRoster());
    });

    // Relay one WebRTC offer/answer between two players who are both in voice. Audio never touches the server.
    this.onMessage("voice:signal", (client: Client, raw: Partial<VoiceSignal> | null) => {
      if (!raw || typeof raw.to !== "string" || raw.to === client.sessionId) return;
      const mine = this.voice.get(client.sessionId);
      const theirs = this.voice.get(raw.to);
      if (!mine || !theirs || mine.nonce !== raw.fromNonce || theirs.nonce !== raw.toNonce) return;
      if ((raw.type !== "offer" && raw.type !== "answer") || !safeKey(raw.offerId)) return;
      if (typeof raw.sdp !== "string" || raw.sdp.length > MAX_SDP_LENGTH) return;
      const signal: VoiceSignal = {
        from: client.sessionId, to: raw.to, fromNonce: mine.nonce, toNonce: theirs.nonce,
        type: raw.type, offerId: raw.offerId, sdp: raw.sdp,
      };
      this.clients.get(raw.to)?.send("voice:signal", signal);
    });

    this.onMessage("world:request", (client: Client) => {
      if (this.state.players.has(client.sessionId)) client.send("world:state", copyShared(this.sharedWorld));
    });

    this.onMessage("world:patch", (client: Client, patch: Partial<SharedWorldState>) => {
      if (!this.state.players.has(client.sessionId) || !patch || typeof patch !== "object") return;
      let changed = false;
      if (patch.flags && typeof patch.flags === "object") {
        for (const [key, value] of Object.entries(patch.flags).slice(0, 256)) {
          if (safeKey(key) && value === true && !this.sharedWorld.flags[key]) {
            this.sharedWorld.flags[key] = true;
            changed = true;
          }
        }
      }
      if (Array.isArray(patch.consumed)) {
        for (const id of patch.consumed.slice(0, 16)) {
          if (!safeConsumable(id) || this.sharedWorld.consumed.includes(id)) continue;
          this.sharedWorld.consumed.push(id);
          this.sharedWorld.inventory = this.sharedWorld.inventory.filter((item) => item !== id);
          changed = true;
        }
      }
      if (Array.isArray(patch.inventory)) {
        for (const id of patch.inventory.slice(0, 96)) {
          if (safeItem(id) && !this.sharedWorld.consumed.includes(id) && this.sharedWorld.inventory.length < 96 && !this.sharedWorld.inventory.includes(id)) {
            this.sharedWorld.inventory.push(id);
            changed = true;
          }
        }
      }
      if (patch.doors && typeof patch.doors === "object") {
        for (const [id, state] of Object.entries(patch.doors).slice(0, 128)) {
          if (!safeKey(id) || !DOOR_STATES.includes(state as DoorState)) continue;
          if (this.sharedWorld.doors[id] !== state) {
            this.sharedWorld.doors[id] = state as DoorState;
            changed = true;
          }
        }
      }
      if (changed) this.broadcast("world:state", copyShared(this.sharedWorld));
    });

    this.onMessage("entity:request", (client: Client) => {
      if (!this.state.players.has(client.sessionId)) return;
      client.send("entity:owner", this.entityOwner);
      client.send("entity:state", { ...this.entityState });
      client.send("entity:spawn-setting", this.entitySpawningDisabled);
    });

    // Only the elected AI authority may change this room-wide test switch.
    this.onMessage("entity:spawn-setting", (client: Client, raw: unknown) => {
      if (client.sessionId !== this.entityOwner || typeof raw !== "boolean") return;
      this.entitySpawningDisabled = raw;
      if (raw) {
        this.entityState = { ...this.entityState, state: "DORMANT", targetId: "", seesPlayer: false, speed: 0 };
        this.broadcast("entity:state", { ...this.entityState });
      }
      this.broadcast("entity:spawn-setting", this.entitySpawningDisabled);
    });

    this.onMessage("entity:state", (client: Client, raw: Partial<EntitySnapshot>) => {
      if (client.sessionId !== this.entityOwner || !raw || typeof raw !== "object") return;
      const targetId = typeof raw.targetId === "string" && this.state.players.has(raw.targetId) ? raw.targetId : "";
      this.entityState = {
        zone: ZONE_NAMES.includes(raw.zone as any) ? raw.zone! : "surface",
        x: num(raw.x, -500, 500, this.entityState.x),
        z: num(raw.z, -500, 500, this.entityState.z),
        facing: num(raw.facing, -Math.PI * 4, Math.PI * 4, this.entityState.facing),
        speed: num(raw.speed, 0, 6, this.entityState.speed),
        state: ENTITY_AI_STATES.includes(raw.state as any) ? raw.state! : this.entityState.state,
        targetId,
        seesPlayer: raw.seesPlayer === true,
        lastSeenX: num(raw.lastSeenX, -500, 500, this.entityState.lastSeenX),
        lastSeenZ: num(raw.lastSeenZ, -500, 500, this.entityState.lastSeenZ),
      };
      this.broadcast("entity:state", { ...this.entityState });
    });

    this.onMessage("entity:event", (client: Client, raw: { event?: unknown; targetId?: unknown; x?: unknown; z?: unknown }) => {
      if (!raw || typeof raw !== "object") return;
      const event = raw.event;
      const targetId = typeof raw.targetId === "string" && this.state.players.has(raw.targetId) ? raw.targetId : "";
      if (!targetId) return;
      if (event === "hide") {
        if (targetId !== client.sessionId || !this.entityOwner) return;
        const x = num(raw.x, -500, 500, this.state.players.get(targetId)!.x);
        const z = num(raw.z, -500, 500, this.state.players.get(targetId)!.z);
        const owner = this.clients.get(this.entityOwner);
        owner?.send("entity:event", { event, targetId, x, z });
        return;
      }
      if (client.sessionId !== this.entityOwner) return;
      // being caught knocks a player down; the room applies it so the victim cannot ignore it
      if (event === "catch") this.coop.damage(targetId, 100);
      if (event === "spot" || event === "catch") this.broadcast("entity:event", { event, targetId });
    });

    this.onMessage("entity:noise", (client: Client, raw: { radius?: unknown }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !this.entityOwner) return;
      const radius = num(raw?.radius, 0, 60, 0);
      if (radius <= 0) return;
      const owner = this.clients.get(this.entityOwner);
      owner?.send("entity:noise", {
        playerId: client.sessionId, x: player.x, z: player.z, zone: player.zone, radius,
      });
    });
  }

  private chooseEntityOwner() {
    const next = this.joinOrder.find((id) => this.state.players.get(id)?.connected === true) ?? "";
    if (next === this.entityOwner) return;
    this.entityOwner = next;
    if (!next) this.entityState = emptyEntitySnapshot();
    this.broadcast("entity:owner", this.entityOwner);
    this.broadcast("entity:state", { ...this.entityState });
  }

  onJoin(client: Client, options: { name?: unknown }) {
    this.clients.set(client.sessionId, client);
    const taken = new Set<number>();
    this.state.players.forEach((p) => taken.add(p.slot));
    let slot = 0;
    while (taken.has(slot) && slot < MAX_PLAYERS) slot++;
    if (slot >= MAX_PLAYERS) {
      this.clients.delete(client.sessionId);
      throw new Error("Room is full");
    }
    const name = typeof options?.name === "string" ? options.name.replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 16) : "";

    // The first player in the room is the spawn anchor. Late joiners appear at
    // that player's latest server-approved position, including the current zone
    // and facing direction, instead of a hard-coded per-slot lobby spawn.
    const anchorId = this.joinOrder.find((id) => this.state.players.has(id));
    const anchor = anchorId ? this.state.players.get(anchorId) : null;
    const spawnX = anchor ? num(anchor.x, -500, 500, SPAWNS[slot][0]) : SPAWNS[slot][0];
    const spawnZ = anchor ? num(anchor.z, -500, 500, SPAWNS[slot][1]) : SPAWNS[slot][1];
    const spawnYaw = anchor ? num(anchor.yaw, -Math.PI * 4, Math.PI * 4, 0) : 0;
    const spawnPitch = anchor ? num(anchor.pitch, -1.6, 1.6, 0) : 0;
    const spawnZone = anchor && (ZONE_NAMES as readonly string[]).includes(anchor.zone) ? anchor.zone : "surface";

    const p: NetPlayer = {
      name: name || `Explorer ${slot + 1}`, slot, connected: true,
      x: spawnX, y: 0, z: spawnZ, yaw: spawnYaw, pitch: spawnPitch,
      zone: spawnZone, action: "", crouch: false, running: false, flashlight: true, downed: false, hidden: false, ...freshCoop(),
    };
    this.state.players.set(client.sessionId, p);
    this.joinOrder.push(client.sessionId);
    this.chooseEntityOwner();
    // A late joiner receives the canonical room progress before taking control.
    client.send("world:state", copyShared(this.sharedWorld));
    client.send("entity:owner", this.entityOwner);
    client.send("entity:state", { ...this.entityState });
    client.send("entity:spawn-setting", this.entitySpawningDisabled);
    client.send("chat:history", this.chatHistory.slice(-40));
    client.send("voice:roster", this.voiceRoster());
  }

  onDrop(client: Client) {
    const p = this.state.players.get(client.sessionId);
    if (p) p.connected = false;
    this.coop.stopRevive(client.sessionId);
    this.coop.stopDrag(client.sessionId);
    this.chooseEntityOwner();
  }

  onReconnect(client: Client) {
    const p = this.state.players.get(client.sessionId);
    if (p) p.connected = true;
    this.chooseEntityOwner();
    client.send("world:state", copyShared(this.sharedWorld));
    client.send("entity:owner", this.entityOwner);
    client.send("entity:state", { ...this.entityState });
    client.send("entity:spawn-setting", this.entitySpawningDisabled);
    client.send("chat:history", this.chatHistory.slice(-40));
    client.send("voice:roster", this.voiceRoster());
  }

  onLeave(client: Client) {
    this.coop.remove(client.sessionId);
    this.clients.delete(client.sessionId);
    this.state.players.delete(client.sessionId);
    this.joinOrder = this.joinOrder.filter((id) => id !== client.sessionId);
    this.chatLastSent.delete(client.sessionId);
    if (this.voice.delete(client.sessionId)) this.broadcast("voice:roster", this.voiceRoster());
    this.chooseEntityOwner();
  }
}


// ---------------- registry ----------------
const DROP_MS = 6000;
const LEAVE_MS = 45000;
const MAX_ROOMS = 200;
const store = globalThis as unknown as { __tlsRooms?: Map<string, ShiftRoom> };
export const rooms = (store.__tlsRooms ??= new Map<string, ShiftRoom>());

/** Lazy clean-up, run by every request: no timers to leak. */
export function sweep(now = Date.now()) {
  for (const [code, room] of rooms) {
    for (const c of [...room.clients.values()]) {
      if (now - c.lastSeen > LEAVE_MS) room.onLeave(c);
      else if (now - c.lastSeen > DROP_MS && room.state.players.get(c.sessionId)?.connected) room.onDrop(c);
    }
    if (!room.clients.size) rooms.delete(code);
  }
}

export function joinRoom(code: string, name: unknown) {
  sweep();
  let room = rooms.get(code);
  if (!room) {
    if (rooms.size >= MAX_ROOMS) throw new Error("Server is full");
    room = new ShiftRoom();
    rooms.set(code, room);
  }
  const client = new Client(crypto.randomUUID());
  room.onJoin(client, { name });
  return { room, client };
}
