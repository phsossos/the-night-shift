/** THE LAST SHIFT co-op server (Colyseus). `npm run server` */
import { Server, Room, type Client, WebSocketTransport } from "colyseus";
import { schema, t } from "@colyseus/schema";
import { ITEMS } from "../src/story/Items.ts";
import {
  ACTION_NAMES, DOOR_STATES, MAX_PLAYERS, PORT, ROOM_NAME, SPAWNS, ZONE_NAMES,
  emptySharedWorld, emptyEntitySnapshot, ENTITY_AI_STATES,
  type DoorState, type PlayerUpdate, type SharedWorldState, type EntitySnapshot, type ChatMessage, MAX_CHAT_MESSAGE_LENGTH,
} from "../src/net/protocol.ts";

const Player = schema({
  name: t.string(), slot: t.uint8(), connected: t.boolean(),
  x: t.float32(), y: t.float32(), z: t.float32(), yaw: t.float32(), pitch: t.float32(),
  zone: t.string(), action: t.string(), crouch: t.boolean(), running: t.boolean(), flashlight: t.boolean(), downed: t.boolean(), hidden: t.boolean(),
}, "Player");

const State = schema({ players: t.map(Player) }, "ShiftState");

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

class ShiftRoom extends Room {
  maxClients = MAX_PLAYERS;
  state: any = new State();
  patchRate = 50;
  maxMessagesPerSecond = 40;
  private sharedWorld: SharedWorldState = emptySharedWorld();
  /** Session IDs in join order; the oldest connected/reserved player anchors late-join spawns. */
  private joinOrder: string[] = [];
  /** One elected client simulates the room's single shared entity. */
  private entityOwner = "";
  private entityState: EntitySnapshot = emptyEntitySnapshot();
  private entitySpawningDisabled = false;
  private chatHistory: ChatMessage[] = [];
  private chatLastSent = new Map<string, number>();

  onCreate() {
    this.onMessage("update", (client: Client, m: Partial<PlayerUpdate>) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !m || typeof m !== "object") return;
      p.x = num(m.x, -500, 500, p.x);
      p.z = num(m.z, -500, 500, p.z);
      p.y = num(m.y, 0, 3, 0);
      p.yaw = num(m.yaw, -Math.PI * 4, Math.PI * 4, p.yaw);
      p.pitch = num(m.pitch, -1.6, 1.6, 0);
      const zone = m.zone;
      if (zone && ZONE_NAMES.includes(zone)) p.zone = zone;
      p.action = ACTION_NAMES.includes(m.action!) ? m.action : "";
      p.crouch = m.crouch === true;
      p.running = m.running === true;
      p.flashlight = m.flashlight === true;
      p.downed = m.downed === true;
      p.hidden = m.hidden === true;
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
      const text = raw.text.replace(/[\\x00-\\x1f\\x7f]/g, " ").replace(/\\s+/g, " ").trim().slice(0, MAX_CHAT_MESSAGE_LENGTH);
      if (!text) return;
      this.chatLastSent.set(client.sessionId, now);
      const message: ChatMessage = { senderId: client.sessionId, name: player.name, text, at: now };
      this.chatHistory.push(message);
      if (this.chatHistory.length > 40) this.chatHistory.shift();
      this.broadcast("chat:message", message);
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
        const x = num(raw.x, -500, 500, this.state.players.get(targetId).x);
        const z = num(raw.z, -500, 500, this.state.players.get(targetId).z);
        const owner = this.clients.find((candidate) => candidate.sessionId === this.entityOwner);
        owner?.send("entity:event", { event, targetId, x, z });
        return;
      }
      if (client.sessionId !== this.entityOwner) return;
      if (event === "spot" || event === "catch") this.broadcast("entity:event", { event, targetId });
    });

    this.onMessage("entity:noise", (client: Client, raw: { radius?: unknown }) => {
      const player = this.state.players.get(client.sessionId);
      if (!player || !this.entityOwner) return;
      const radius = num(raw?.radius, 0, 60, 0);
      if (radius <= 0) return;
      const owner = this.clients.find((candidate) => candidate.sessionId === this.entityOwner);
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
    const taken = new Set<number>();
    this.state.players.forEach((p: any) => taken.add(p.slot));
    let slot = 0;
    while (taken.has(slot) && slot < MAX_PLAYERS) slot++;
    if (slot >= MAX_PLAYERS) throw new Error("Room is full");
    const p = new Player();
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
    const spawnZone = anchor && ZONE_NAMES.includes(anchor.zone) ? anchor.zone : "surface";

    Object.assign(p, {
      name: name || `Explorer ${slot + 1}`, slot, connected: true,
      x: spawnX, y: 0, z: spawnZ, yaw: spawnYaw, pitch: spawnPitch,
      zone: spawnZone, action: "", crouch: false, running: false, flashlight: true, downed: false, hidden: false,
    });
    this.state.players.set(client.sessionId, p);
    this.joinOrder.push(client.sessionId);
    this.chooseEntityOwner();
    // Log the authoritative assignment so a bad deployment can be diagnosed in Render logs.
    console.info(`[last_shift] join slot=${slot} anchor=${anchor ? anchor.slot : "none"} zone=${spawnZone} x=${spawnX.toFixed(2)} z=${spawnZ.toFixed(2)}`);
    // A late joiner receives the canonical room progress before taking control.
    client.send("world:state", copyShared(this.sharedWorld));
    client.send("entity:owner", this.entityOwner);
    client.send("entity:state", { ...this.entityState });
    client.send("entity:spawn-setting", this.entitySpawningDisabled);
    client.send("chat:history", this.chatHistory.slice(-40));
  }

  /** Hold the seat briefly so the SDK can reconnect automatically after a network drop. */
  async onDrop(client: Client) {
    const p = this.state.players.get(client.sessionId);
    if (p) p.connected = false;
    this.chooseEntityOwner();
    try {
      await this.allowReconnection(client, 30);
    } catch {
      /* timed out: onLeave removes the player */
    }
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
  }

  onLeave(client: Client) {
    this.state.players.delete(client.sessionId);
    this.joinOrder = this.joinOrder.filter((id) => id !== client.sessionId);
    this.chatLastSent.delete(client.sessionId);
    this.chooseEntityOwner();
  }
}

const port = Number(process.env.PORT) || PORT;
const game = new Server({ transport: new WebSocketTransport() });
game.define(ROOM_NAME, ShiftRoom).filterBy(["code"]);
await game.listen(port, "0.0.0.0");
console.log(`THE LAST SHIFT co-op server listening on port ${port}`);
