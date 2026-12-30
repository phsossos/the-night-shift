/**
 * Authoritative co-op survival: HP, downed state, bleed-out, revive and drag.
 * Clients only ask; the room decides using its own clock and its own copy of positions.
 */
import {
  BLEEDOUT_SECONDS, DRAG_MAX_GAP, DRAG_NOISE_MS, DRAG_NOISE_RADIUS, MAX_HP, PING_KINDS, PROTECT_MS,
  REGEN_DELAY_MS, REGEN_PER_SEC, REVIVE_HP, REVIVE_HP_SAFE, REVIVE_MS, REVIVE_RANGE, SHOUT_COOLDOWN_MS,
  SHOUT_RADIUS, WIPE_SECONDS, isSafe, type CoopEventKind, type CoopNoise, type Ping, type PingKind,
} from "@/coop/rules";
import type { NetPlayer } from "@/net/protocol";

/** a rescuer whose connection has been silent this long is no longer "holding" anything */
const SILENT_MS = 1500;

interface Track {
  hurtAt: number;
  protectedUntil: number;
  reviveAt: number;
  noiseAt: number;
  shoutAt: number;
  pingAt: number;
  wasSafe: boolean;
}

export interface CoopIo {
  players: Map<string, NetPlayer>;
  lastSeen(id: string): number;
  broadcast(type: string, payload: unknown): void;
  /** forward a noise to whoever simulates the shared entity */
  entityNoise(noise: CoopNoise): void;
}

const bleedSeconds = () => {
  const v = Number(process.env.BLEEDOUT_SECONDS);
  return Number.isFinite(v) && v >= 10 && v <= 600 ? v : BLEEDOUT_SECONDS;
};

export const freshCoop = () => ({
  hp: MAX_HP, cond: "up" as const, bleed: 0, revive: 0, reviver: "", dragger: "", dragging: "", safe: false, danger: false,
});

export class CoopRules {
  private tracks = new Map<string, Track>();
  private last = 0;
  private pingId = 0;

  constructor(private io: CoopIo, readonly now: () => number = Date.now) {}

  private track(id: string) {
    let t = this.tracks.get(id);
    if (!t) this.tracks.set(id, (t = { hurtAt: 0, protectedUntil: 0, reviveAt: 0, noiseAt: 0, shoutAt: 0, pingAt: 0, wasSafe: false }));
    return t;
  }
  private event(kind: CoopEventKind, who: string, by = "") {
    this.io.broadcast("coop:event", { kind, who, by });
  }
  private near(a: NetPlayer, b: NetPlayer, range: number) {
    return a.zone === b.zone && Math.hypot(a.x - b.x, a.z - b.z) <= range;
  }
  private able(id: string) {
    const p = this.io.players.get(id);
    return p && p.connected && p.cond === "up" && this.now() - this.io.lastSeen(id) < SILENT_MS ? p : null;
  }

  private cancelRevive(targetId: string) {
    const t = this.io.players.get(targetId);
    if (!t?.reviver) return;
    const by = t.reviver;
    t.reviver = "";
    t.revive = 0;
    this.event("revive_cancel", targetId, by);
  }
  private cancelRevivesBy(rescuer: string) {
    for (const [id, p] of this.io.players) if (p.reviver === rescuer) this.cancelRevive(id);
  }
  stopDrag(rescuerId: string) {
    const r = this.io.players.get(rescuerId);
    const targetId = r?.dragging || [...this.io.players].find(([, p]) => p.dragger === rescuerId)?.[0];
    if (!targetId) return;
    if (r) r.dragging = "";
    const t = this.io.players.get(targetId);
    if (t) t.dragger = "";
    this.event("drag_end", targetId, rescuerId);
  }
  /** stop everything this player is doing to somebody else */
  private interrupt(id: string) {
    this.cancelRevivesBy(id);
    this.stopDrag(id);
  }

  damage(id: string, amount: number) {
    const p = this.io.players.get(id);
    const now = this.now();
    if (!p || p.cond !== "up" || !(amount > 0)) return;
    const t = this.track(id);
    if (now < t.protectedUntil) return;
    t.hurtAt = now;
    this.interrupt(id);
    p.hp = Math.max(0, p.hp - Math.min(MAX_HP, amount));
    if (p.hp > 0) return;
    p.cond = "downed";
    p.bleed = bleedSeconds();
    p.hidden = false;
    p.action = "";
    p.running = p.crouch = false;
    p.y = 0;
    t.wasSafe = isSafe(p.zone, p.x, p.z);
    this.event("downed", id);
  }

  startRevive(rescuerId: string, targetId: string) {
    const r = this.able(rescuerId), t = this.io.players.get(targetId);
    // first come, first served: a second rescuer cannot take over a running revive
    if (!r || !t || rescuerId === targetId || t.cond !== "downed" || t.reviver || r.dragging || t.dragger) return false;
    if (!this.near(r, t, REVIVE_RANGE)) return false;
    this.cancelRevivesBy(rescuerId);
    t.reviver = rescuerId;
    t.revive = 0;
    this.track(targetId).reviveAt = this.now();
    this.event("revive_start", targetId, rescuerId);
    return true;
  }
  stopRevive(rescuerId: string) {
    this.cancelRevivesBy(rescuerId);
  }

  startDrag(rescuerId: string, targetId: string) {
    const r = this.able(rescuerId), t = this.io.players.get(targetId);
    if (!r || !t || rescuerId === targetId || t.cond !== "downed" || t.dragger || t.reviver || r.dragging) return false;
    if (!this.near(r, t, REVIVE_RANGE)) return false;
    this.cancelRevivesBy(rescuerId);
    t.dragger = rescuerId;
    r.dragging = targetId;
    this.event("drag_start", targetId, rescuerId);
    return true;
  }

  /** the rescuer's client resolves walls; the room only accepts positions that stay within reach */
  moveBody(rescuerId: string, x: unknown, z: unknown) {
    const r = this.io.players.get(rescuerId);
    const t = r?.dragging ? this.io.players.get(r.dragging) : undefined;
    if (!r || !t || t.dragger !== rescuerId || typeof x !== "number" || typeof z !== "number") return;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    if (Math.hypot(x - r.x, z - r.z) > DRAG_MAX_GAP || Math.hypot(x - t.x, z - t.z) > DRAG_MAX_GAP) return;
    t.x = x;
    t.z = z;
  }

  respawn(id: string) {
    const p = this.io.players.get(id);
    if (!p || p.cond !== "dead") return;
    Object.assign(p, freshCoop());
    this.track(id).protectedUntil = this.now() + PROTECT_MS;
    this.event("respawned", id);
  }

  ping(id: string, kind: unknown, x: unknown, z: unknown) {
    const p = this.io.players.get(id);
    if (!p || p.cond === "dead" || !PING_KINDS.includes(kind as PingKind)) return;
    if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const t = this.track(id), now = this.now();
    if (now - t.pingAt < 900) return;
    t.pingAt = now;
    // a ping marks something the sender can see, not an arbitrary point across the map
    if (Math.hypot(x - p.x, z - p.z) > 20) return;
    const ping: Ping = { id: ++this.pingId, from: id, kind: kind as PingKind, x, z, zone: p.zone };
    this.io.broadcast("coop:ping", ping);
  }

  /** a deliberate shout: draws the entity toward the shouter so somebody else can work */
  shout(id: string) {
    const p = this.able(id);
    if (!p) return;
    const t = this.track(id), now = this.now();
    if (now - t.shoutAt < SHOUT_COOLDOWN_MS) return;
    t.shoutAt = now;
    this.noise(id, p, SHOUT_RADIUS);
    this.event("shout", id);
  }

  private noise(from: string, p: NetPlayer, radius: number) {
    const n: CoopNoise = { from, x: p.x, z: p.z, zone: p.zone, radius };
    this.io.entityNoise(n);
    this.io.broadcast("coop:noise", n);
  }

  /** a player left the room for good */
  remove(id: string) {
    this.interrupt(id);
    for (const p of this.io.players.values()) {
      if (p.dragging === id) p.dragging = "";
      if (p.reviver === id) { p.reviver = ""; p.revive = 0; }
      if (p.dragger === id) p.dragger = "";
    }
    this.tracks.delete(id);
  }

  /** the room moved to a new chapter: everyone starts it on their feet */
  reset() {
    for (const p of this.io.players.values()) Object.assign(p, freshCoop());
    this.tracks.clear();
  }

  tick() {
    const now = this.now();
    const dt = this.last ? Math.min(2, Math.max(0, (now - this.last) / 1000)) : 0;
    this.last = now;
    const players = this.io.players;
    for (const [id, p] of players) {
      const t = this.track(id);
      p.safe = isSafe(p.zone, p.x, p.z);
      if (p.cond === "up") {
        if (p.hp < MAX_HP && now - t.hurtAt > REGEN_DELAY_MS) p.hp = Math.min(MAX_HP, p.hp + REGEN_PER_SEC * dt);
        if (p.dragging) {
          const body = players.get(p.dragging);
          if (!this.able(id) || p.hidden || !body || body.cond !== "downed" || !this.near(p, body, DRAG_MAX_GAP + 0.4)) this.stopDrag(id);
          else if (now - t.noiseAt > DRAG_NOISE_MS) {
            t.noiseAt = now;
            this.noise(id, p, DRAG_NOISE_RADIUS);
          }
        }
        continue;
      }
      if (p.cond !== "downed") continue;

      if (p.dragger && !this.able(p.dragger)) this.stopDrag(p.dragger);
      if (p.dragger && p.safe && !t.wasSafe) this.event("dragged_safe", id, p.dragger);
      t.wasSafe = p.safe;

      if (p.reviver) {
        const r = this.able(p.reviver);
        if (!r || !this.near(r, p, REVIVE_RANGE)) this.cancelRevive(id);
        else {
          p.revive = Math.min(1, (now - t.reviveAt) / REVIVE_MS);
          if (p.revive >= 1) {
            const by = p.reviver;
            Object.assign(p, freshCoop(), { hp: p.safe ? REVIVE_HP_SAFE : REVIVE_HP, safe: p.safe });
            t.protectedUntil = now + PROTECT_MS;
            t.hurtAt = now;
            this.event("revived", id, by);
          }
          continue; // bleeding pauses while somebody is working on the wound
        }
      }

      const helpers = [...players].some(([other, q]) => other !== id && q.connected && q.cond === "up");
      if (!helpers) p.bleed = Math.min(p.bleed, WIPE_SECONDS);
      p.bleed = Math.max(0, p.bleed - dt * (p.safe ? 0.5 : 1));
      if (p.bleed <= 0) {
        if (p.dragger) this.stopDrag(p.dragger);
        p.cond = "dead";
        p.reviver = "";
        p.revive = 0;
        this.event("died", id);
      }
    }
  }
}
