/**
 * Companion AI (An, Linh), creature senses and behaviour, and the Encounter Director that paces them.
 * Simulated by one client only (the room's elected owner in co-op).
 */
import * as THREE from "three";
import type { NavGrid } from "../enemy/Navigation";
import { resolveCircle } from "../player/PlayerController";
import type { Collider } from "../world/Builder";
import type { Actor } from "./actor";
import { holdHands, V } from "./actor";
import type { Creature, Kind } from "./creatures";
import type { Hide } from "./kit";
import type { Zone3 } from "./story";

export interface Target { id: string; pos: THREE.Vector3; yaw: number; speed: number; crouch: boolean; light: boolean; hidden: boolean; downed: boolean }
export interface World {
  nav: NavGrid;
  cols: Collider[];
  hides: Hide[];
  players: Target[];
  sees(a: THREE.Vector3, b: THREE.Vector3): boolean;
  inWater(p: THREE.Vector3): boolean;
  bark(id: string): void;
}

/** path follower with collision; returns the ground speed actually achieved */
export class Mover {
  private path: THREE.Vector3[] = [];
  private repath = 0;
  private stuck = 0;
  private goal = V(1e9, 0, 0);

  step(pos: THREE.Vector3, to: THREE.Vector3, speed: number, dt: number, w: World, radius = 0.28) {
    this.repath -= dt;
    if (this.repath <= 0 || this.goal.distanceTo(to) > 0.8) {
      this.repath = 0.45 + Math.random() * 0.15;
      this.goal.copy(to);
      this.path = w.nav.path(pos, to) ?? [];
    }
    while (this.path.length > 1 && Math.hypot(this.path[0].x - pos.x, this.path[0].z - pos.z) < 0.35) this.path.shift();
    const next = this.path[0] ?? to;
    const dx = next.x - pos.x, dz = next.z - pos.z, d = Math.hypot(dx, dz);
    if (d < 0.05) return 0;
    const before = V().copy(pos);
    const s = Math.min(d, speed * dt);
    pos.x += (dx / d) * s;
    pos.z += (dz / d) * s;
    resolveCircle(pos, radius, w.cols);
    const moved = Math.hypot(pos.x - before.x, pos.z - before.z);
    this.stuck = moved < s * 0.25 ? this.stuck + dt : 0;
    if (this.stuck > 1) { this.stuck = 0; this.repath = 0; this.path.shift(); }
    return moved / Math.max(dt, 1e-4);
  }
  reset() { this.path = []; this.repath = 0; }
}

export type CompanionState = "follow" | "wait" | "investigate" | "watch" | "warn" | "protect" | "interrupt" | "help" | "recover" | "idle" | "nervous" | "fear" | "hide" | "inspect" | "scripted";
export type CompanionCommand = "follow" | "wait" | "hidden";

export class Companion {
  /** Companions stay out of the active party until explicitly called. */
  command: CompanionCommand = "hidden";
  state: CompanionState = "wait";
  readonly actor: Actor;
  readonly who: "an" | "linh";
  private mover = new Mover();
  private cooldown = 0;
  private warnT = 0;
  private chatT = 25 + Math.random() * 30;
  private stateT = 0;
  private waitPos = V();
  holding = false;
  constructor(who: "an" | "linh", actor: Actor) {
    this.who = who;
    this.actor = actor;
    this.waitPos.copy(actor.root.position);
  }

  /** Apply a player order. Positioning/rejoining is handled by Chapter3 with the active nav grid. */
  setCommand(command: CompanionCommand) {
    this.command = command;
    this.mover.reset();
    this.holding = false;
    this.actor.releaseAll();
    this.actor.speed = 0;
    if (command === "hidden") {
      this.actor.root.visible = false;
      this.state = "wait";
      return;
    }
    this.actor.root.visible = true;
    if (command === "wait") {
      this.waitPos.copy(this.pos);
      this.state = "wait";
    } else {
      this.state = "follow";
    }
  }
  get pos() { return this.actor.root.position; }

  /** beside and behind the leader, so it never stands in the camera */
  private slot(t: Target) {
    const back = V(Math.sin(t.yaw), 0, Math.cos(t.yaw));
    const right = V(Math.cos(t.yaw), 0, -Math.sin(t.yaw));
    return this.who === "an"
      ? t.pos.clone().addScaledVector(back, 1.7).addScaledVector(right, -0.9)
      : t.pos.clone().addScaledVector(back, 0.7).addScaledVector(right, 0.75);
  }

  /** bring a lost companion back without popping into view */
  rejoin(t: Target, w: World, force = false) {
    const back = V(Math.sin(t.yaw), 0, Math.cos(t.yaw));
    for (const d of [2, 1.3, 3, 0.8]) {
      const p = t.pos.clone().addScaledVector(back, d).addScaledVector(V(back.z, 0, -back.x), this.who === "an" ? -0.5 : 0.5);
      const n = w.nav.cellOf(p.x, p.z);
      if (n >= 0 && (force || w.sees(t.pos.clone().setY(1.2), p.clone().setY(1.2)))) { this.pos.set(p.x, 0, p.z); break; }
    }
    resolveCircle(this.pos, 0.28, w.cols);
    this.mover.reset();
  }

  update(dt: number, w: World, leader: Target, threats: Enemy[], partner: Companion | null) {
    if (this.state === "scripted" || this.command === "hidden" || !this.actor.root.visible) return;
    const a = this.actor;
    this.cooldown -= dt;
    this.warnT -= dt;
    this.chatT -= dt;
    this.stateT -= dt;
    let threat: Enemy | null = null, near = 1e9;
    for (const e of threats) {
      if (!e.active) continue;
      const d = e.pos.distanceTo(this.pos);
      if (d < near) { near = d; threat = e; }
    }
    // Linh hears things long before anyone sees them
    const range = this.who === "linh" ? 20 : 13;
    const aware = !!threat && near < range && (this.who === "linh" || w.sees(this.pos.clone().setY(1.5), threat.pos.clone().setY(1.2)) || near < 7);
    if (aware && this.warnT <= 0 && threat!.kind !== "warden") {
      this.warnT = 22;
      w.bark(this.who === "linh" ? (threat!.kind === "imitator" ? "linh_fake" : threat!.kind === "drowner" ? "linh_water" : "linh_warn") : threat!.kind === "listener" ? "an_warn_listener" : "an_warn");
    }
    const hunting = threat && (threat.state === "chase" || threat.state === "attack") ? threat : null;
    const waiting = this.command === "wait";
    const toLeader = this.pos.distanceTo(leader.pos);
    let dest = waiting ? this.waitPos.clone() : this.slot(leader);
    let speed = 0;
    let stop = 0.45;

    if (this.who === "an") {
      if (hunting && this.cooldown <= 0 && hunting.pos.distanceTo(leader.pos) < 4.5 && near < 8 && (!waiting || toLeader < 5.5)) {
        this.state = "protect";
        dest = hunting.pos.clone().lerp(leader.pos, 0.3);
        stop = 0.2;
        if (near < (hunting.kind === "warden" ? 2.6 : 1.6)) {
          this.state = "interrupt";
          hunting.stagger(hunting.kind === "warden" ? 2.2 : hunting.kind === "husk" ? 3 : 4.5);
          this.cooldown = hunting.kind === "warden" ? 30 : 40;
          this.stateT = 6;
          w.bark("an_protect");
          const at = () => hunting.pos.clone().setY(hunting.kind === "warden" ? 1.7 : 1.15);
          a.reach("R", at);
          a.reach("L", at);
          setTimeout(() => { a.reach("R", null); a.reach("L", null); }, 900);
        }
        speed = 4.2;
      } else if (this.stateT > 0 && this.cooldown > 20) {
        this.state = "recover";
      } else if (leader.downed && toLeader < 10) {
        // Emergency help can override a wait order, but only when An is close enough to reach her.
        this.state = "help";
        dest = leader.pos.clone();
        stop = 0.9;
      } else if (waiting) {
        this.state = "wait";
        dest = this.waitPos;
        stop = 0.08;
      } else if (aware) this.state = near < 9 ? "warn" : "watch";
      else this.state = "follow";
    } else {
      if (hunting && hunting.kind !== "drowner" && (!waiting || near < 7)) {
        this.state = "hide";
        // the nearest hiding place that is away from the threat, else behind her brother
        const spot = w.hides.filter((h) => h.exit.distanceTo(this.pos) < 9 && h.exit.distanceTo(hunting.pos) > 6).sort((x, y) => x.exit.distanceTo(this.pos) - y.exit.distanceTo(this.pos))[0];
        dest = spot ? spot.exit.clone() : (partner?.pos ?? leader.pos).clone().addScaledVector((partner?.pos ?? leader.pos).clone().sub(hunting.pos).setY(0).normalize(), 1.2);
        if (this.stateT <= 0) { w.bark("linh_hide"); this.stateT = 30; }
      } else if (waiting) {
        this.state = aware && near < 10 ? "nervous" : "wait";
        dest = this.waitPos;
        stop = 0.08;
      } else if (aware && near < 10) this.state = "fear";
      else if (aware) this.state = "nervous";
      else if (leader.speed < 0.1 && this.pos.distanceTo(leader.pos) < 2.5) this.state = "idle";
      else this.state = "follow";
    }

    const d = Math.hypot(dest.x - this.pos.x, dest.z - this.pos.z);
    if (!waiting && (toLeader > 16 || (toLeader > 9 && !w.sees(leader.pos.clone().setY(1.5), this.pos.clone().setY(1.5)) && this.chatT < -20))) this.rejoin(leader, w, toLeader > 30);
    if (d > stop && !(this.holding && toLeader < 0.95)) {
      speed ||= this.state === "hide" ? 3.4 : d > 5 ? 3.9 : d > 2 ? 2.5 : 1.25;
      if (this.state === "recover") speed *= 0.6;
      a.speed = this.mover.step(this.pos, dest, speed, dt, w);
    } else a.speed = 0;
    // never stand inside the player or each other
    for (const other of [leader.pos, partner?.pos]) {
      if (!other) continue;
      const dx = this.pos.x - other.x, dz = this.pos.z - other.z, dd = Math.hypot(dx, dz);
      const min = this.holding && other === leader.pos ? 0.55 : 0.72;
      if (dd < min && dd > 0.001) {
        this.pos.x += (dx / dd) * (min - dd) * Math.min(1, dt * 8);
        this.pos.z += (dz / dd) * (min - dd) * Math.min(1, dt * 8);
        resolveCircle(this.pos, 0.28, w.cols);
      }
    }
    // face and look
    if (a.speed > 0.2) {
      const v = dest.clone().sub(this.pos);
      a.turnTo(this.pos.x + v.x, this.pos.z + v.z, Math.min(1, dt * 7));
    } else if (threat && aware) a.turnTo(threat.pos.x, threat.pos.z, Math.min(1, dt * 3));
    else if (toLeader < 4) a.turnTo(leader.pos.x, leader.pos.z, Math.min(1, dt * 1.2));
    const lookAtThreat = threat && aware;
    a.lookTarget = lookAtThreat ? () => threat!.pos.clone().setY(1.4) : toLeader < 5 && Math.sin(performance.now() / 2600 + (this.who === "an" ? 0 : 2)) > 0.2 ? () => leader.pos.clone().setY(1.55) : null;
    // posture follows state
    a.crouch = leader.crouch && this.state !== "protect" ? true : this.state === "hide" && d <= stop;
    a.pose.tremble = this.who === "linh" && (this.state === "fear" || this.state === "hide") ? 1 : this.state === "recover" ? 0.4 : 0;
    a.pose.slump = this.state === "recover" ? 0.8 : 0;
    a.face.set(
      this.who === "an"
        ? this.state === "protect" || this.state === "interrupt" ? "angry+determined" : this.state === "warn" ? "suspicious+focused" : this.state === "recover" ? "pain" : "focused"
        : this.state === "fear" || this.state === "hide" ? "fear" : this.state === "nervous" ? "nervous" : this.state === "idle" ? "neutral+gentle" : "neutral+nervous",
      this.who === "an" ? 0.55 : 0.7,
    );
    // she takes the player's hand when frightened and close
    if (this.who === "linh" && !waiting) {
      const want = this.state === "fear" && toLeader < 1.3 && !leader.downed;
      if (want && !this.holding) { this.holding = true; w.bark("linh_fear"); }
      if (this.holding) {
        if (toLeader > 1.8 || (this.state !== "fear" && this.state !== "follow") || (this.state === "follow" && Math.random() < dt * 0.08)) { this.holding = false; a.releaseAll(); }
        else {
          const meet = () => leader.pos.clone().lerp(this.pos, 0.55).setY(0.92);
          const side = leader.pos.clone().sub(this.pos).dot(a.right()) >= 0 ? "R" : "L";
          a.reach(side === "R" ? "L" : "R", null);
          a.reach(side, meet);
        }
      }
      if (this.state === "follow" && toLeader > 6 && this.chatT < 0) { w.bark("linh_behind"); this.chatT = 40; }
      else if (this.state === "idle" && this.chatT < 0) {
        this.chatT = 70;
        w.bark(Math.random() > 0.5 ? "linh_sea" : "an_argue");
      }
      if (partner && partner.command === "follow" && this.pos.distanceTo(partner.pos) < 1.2 && a.speed < 0.1 && partner.actor.speed < 0.1 && this.chatT > 55) holdHands(a, partner.actor);
    }
  }
}

// ------------------------------------------------------------------ creatures
export type EnemyState = "dormant" | "patrol" | "listen" | "investigate" | "chase" | "attack" | "search" | "stagger";

interface Profile { walk: number; run: number; reach: number; damage: number; sight: number; hearing: number }
const PROFILES: Record<Kind, Profile> = {
  listener: { walk: 0.9, run: 3.4, reach: 1.25, damage: 34, sight: 0, hearing: 1 },
  crawler: { walk: 1.3, run: 3.3, reach: 1.45, damage: 30, sight: 11, hearing: 0.4 },
  imitator: { walk: 0.7, run: 3, reach: 1.2, damage: 25, sight: 9, hearing: 0.3 },
  husk: { walk: 0.8, run: 2.3, reach: 1.6, damage: 45, sight: 12, hearing: 0.6 },
  drowner: { walk: 0.8, run: 1.7, reach: 1.5, damage: 35, sight: 9, hearing: 0.8 },
  warden: { walk: 1.6, run: 2.8, reach: 2.3, damage: 45, sight: 40, hearing: 1 },
};

export class Enemy {
  state: EnemyState = "dormant";
  readonly body: Creature;
  readonly kind: Kind;
  private mover = new Mover();
  private route: [number, number][] = [[0, 0]];
  private leg = 0;
  private t = 0;
  private lost = 0;
  private interest = V();
  private cooldown = 0;
  private hit = false;
  targetId = "";
  burst = 0;
  onStrike: (targetId: string, damage: number) => void = () => {};
  onSpot: () => void = () => {};

  constructor(body: Creature) {
    this.body = body;
    this.kind = body.kind;
  }
  get pos() { return this.body.root.position; }
  get active() { return this.state !== "dormant"; }
  get hunting() { return this.state === "chase" || this.state === "attack"; }

  spawn(at: [number, number], route: [number, number][]) {
    this.route = route;
    this.pos.set(at[0], 0, at[1]);
    this.state = "patrol";
    this.leg = 0;
    this.cooldown = 2;
    this.lost = 0;
    this.mover.reset();
    this.body.visible = true;
  }
  despawn() {
    this.state = "dormant";
    this.body.visible = false;
  }
  stagger(sec: number) {
    if (!this.active) return;
    this.state = "stagger";
    this.t = sec;
    this.body.attackT = -1;
  }
  /** a sound in the world: the listener turns toward it even from far away */
  hear(at: THREE.Vector3, radius: number) {
    if (!this.active || this.state === "stagger" || this.state === "attack") return;
    const k = PROFILES[this.kind].hearing;
    if (this.pos.distanceTo(at) > radius * k) return;
    this.interest.copy(at);
    if (this.state !== "chase") { this.state = "investigate"; this.t = 12; }
  }

  private detect(w: World, p: Target) {
    const prof = PROFILES[this.kind];
    if (p.hidden || p.downed) return false;
    const d = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    if (this.kind === "warden") return true;
    if (this.kind === "drowner") return w.inWater(p.pos) && d < prof.sight;
    if (this.kind === "listener") return d < 1.1 || (p.speed > 0.3 && d < (p.speed > 3 ? 14 : p.crouch ? 1.8 : 6));
    const eye = this.pos.clone().setY(this.kind === "crawler" ? 2.6 : 1.6);
    if (d > prof.sight || !w.sees(eye, p.pos.clone().setY(p.crouch ? 0.9 : 1.5))) return d < 1.3 && !p.crouch;
    // the crawler navigates by your torch
    if (this.kind === "crawler") return p.light || (p.speed > 3 && d < 8);
    const facing = V(Math.sin(this.body.root.rotation.y), 0, Math.cos(this.body.root.rotation.y));
    const dot = facing.dot(p.pos.clone().sub(this.pos).setY(0).normalize());
    return (dot > 0.35 && d < prof.sight * (p.crouch ? 0.55 : 1) * (p.light ? 1 : 0.7)) || d < 2.5;
  }

  update(dt: number, w: World) {
    if (!this.active) return;
    const prof = PROFILES[this.kind];
    const root = this.body.root;
    this.t -= dt;
    this.cooldown -= dt;
    this.burst -= dt;
    let target: Target | null = null, best = 1e9;
    for (const p of w.players) {
      if (!this.detect(w, p)) continue;
      const d = p.pos.distanceTo(this.pos);
      if (d < best) { best = d; target = p; }
    }
    let dest: THREE.Vector3 | null = null;
    let speed = prof.walk;
    if (this.state === "stagger") {
      if (this.t <= 0) { this.state = "search"; this.t = 5; this.cooldown = 2; }
    } else if (this.state === "attack") {
      const p = w.players.find((x) => x.id === this.targetId);
      if (p) this.face(p.pos, dt * 4);
      // damage lands late in the swing; stepping out of reach avoids it
      if (!this.hit && this.body.attackT > 0.75) {
        this.hit = true;
        if (p && !p.hidden && p.pos.distanceTo(this.pos) < prof.reach + 0.45 && w.sees(this.pos.clone().setY(1.2), p.pos.clone().setY(1.2))) this.onStrike(p.id, prof.damage);
      }
      if (this.body.attackT < 0) { this.state = "chase"; this.cooldown = this.kind === "warden" ? 3.2 : 2.6; }
    } else if (target) {
      if (this.state !== "chase") this.onSpot();
      this.state = "chase";
      this.targetId = target.id;
      this.interest.copy(target.pos);
      this.lost = 0;
      dest = target.pos;
      speed = prof.run;
      if (best < prof.reach && this.cooldown <= 0 && w.sees(this.pos.clone().setY(1.2), target.pos.clone().setY(1.2))) {
        this.state = "attack";
        this.hit = false;
        this.body.attack();
      } else if (best < prof.reach * 0.8) dest = null;
    } else if (this.state === "chase") {
      dest = this.interest;
      speed = prof.run * 0.9;
      this.lost += dt;
      if (this.lost > 4 || this.pos.distanceTo(this.interest) < 0.8) { this.state = "search"; this.t = 7; }
    } else if (this.state === "investigate") {
      dest = this.interest;
      speed = prof.walk * 1.5;
      if (this.pos.distanceTo(this.interest) < 1 || this.t <= 0) { this.state = "listen"; this.t = 4; }
    } else if (this.state === "search" || this.state === "listen") {
      if (this.state === "search") root.rotation.y += Math.sin(this.t * 2) * dt * 1.5;
      if (this.t <= 0) this.state = "patrol";
    } else {
      const [x, z] = this.route[this.leg % this.route.length];
      dest = V(x, 0, z);
      if (Math.hypot(x - this.pos.x, z - this.pos.z) < 0.8) { this.leg++; this.state = "listen"; this.t = 2 + Math.random() * 3; }
    }
    if (this.kind === "warden" && this.burst < -7 && this.state === "chase") this.burst = 1.6;
    if (this.burst > 0) speed *= 1.3;
    let moved = 0;
    if (dest) {
      if (this.kind === "drowner") {
        // swims straight; never leaves the water
        const dir = dest.clone().sub(this.pos).setY(0);
        if (dir.length() > 0.3) {
          const next = this.pos.clone().addScaledVector(dir.normalize(), speed * dt);
          if (w.inWater(next)) { this.pos.x = next.x; this.pos.z = next.z; moved = speed; }
          this.face(dest, dt * 3);
        }
      } else {
        const y = this.pos.y;
        moved = this.mover.step(this.pos, dest, speed, dt, w, this.kind === "warden" ? 0.55 : 0.32);
        this.pos.y = y;
        if (moved > 0.15) this.face(dest, dt * 5);
      }
    }
    this.body.speed = moved;
    this.body.mood = this.hunting || this.state === "investigate" ? 1 : 0;
    if (this.kind === "crawler") {
      // travels along the ceiling, drops to the floor to strike
      const want = this.hunting && best < 6 ? 0 : 3.3;
      this.body.ceiling = this.pos.y > 1.7 ? 1 : 0;
      this.pos.y += THREE.MathUtils.clamp(want - this.pos.y, -dt * 7, dt * 1.6);
    }
  }
  private face(p: THREE.Vector3, k: number) {
    const r = this.body.root;
    const want = Math.atan2(p.x - r.position.x, p.z - r.position.z);
    r.rotation.y += Math.atan2(Math.sin(want - r.rotation.y), Math.cos(want - r.rotation.y)) * Math.min(1, k);
  }
}

// ------------------------------------------------------------------ pacing
export interface Encounter { zone: Zone3; kind: Kind; when: (flags: Record<string, boolean>) => boolean; delay: number; at: [number, number]; route?: [number, number][]; until?: (flags: Record<string, boolean>) => boolean }

export const ENCOUNTERS: Encounter[] = [
  { zone: "residential", kind: "imitator", when: (f) => !!f.phone, delay: 6, at: [-93, 3], route: [[-93, 3], [-93, 0]] },
  { zone: "gas", kind: "listener", when: (f) => !!f.power_town, delay: 9, at: [74, -20], route: [[74, -20], [74, 11], [52, 12], [41, -8], [48, -20]] },
  { zone: "school", kind: "listener", when: () => true, delay: 14, at: [62, -50] },
  { zone: "service", kind: "crawler", when: (f) => !!(f.handle_a || f.handle_b), delay: 4, at: [11, 9] },
  { zone: "laba", kind: "imitator", when: (f) => !!f.heard_lam, delay: 5, at: [16, 0] },
  { zone: "labb", kind: "husk", when: (f) => !!f.file10, delay: 6, at: [2, 15] },
  { zone: "isolation", kind: "imitator", when: (f) => !f.linh_freed, delay: 8, at: [-8, 8], route: [[-8, 8]] },
  { zone: "flooded", kind: "drowner", when: () => true, delay: 8, at: [4, -10] },
  { zone: "core", kind: "warden", when: (f) => !!f.core_off, delay: 1, at: [0, -12] },
  { zone: "escape", kind: "warden", when: (f) => !f.escaped, delay: 4, at: [0, 33], route: [[0, -58]] },
];

/** One creature per area, introduced after a grace period, never near or in front of the player, with calm after a chase. */
export class Director {
  private timer = 0;
  private calm = 0;
  private current: Encounter | null = null;

  reset() {
    this.timer = 0;
    this.calm = 0;
    this.current = null;
  }

  update(dt: number, zone: Zone3, flags: Record<string, boolean>, w: World, enemy: (k: Kind) => Enemy, live: Enemy[], routes: [number, number][][]) {
    this.calm -= dt;
    for (const e of live) if (e.hunting) this.calm = 25;
    if (this.current) return;
    const enc = ENCOUNTERS.find((x) => x.zone === zone && x.when(flags));
    if (!enc) return;
    if ((this.timer += dt) < enc.delay || (this.calm > 0 && enc.kind !== "warden")) return;
    const route = enc.route ?? routes[0] ?? [enc.at];
    const lead = w.players[0];
    if (!lead) return;
    // choose the spawn: far enough, and behind a wall or behind the player
    const forward = V(-Math.sin(lead.yaw), 0, -Math.cos(lead.yaw));
    const ok = (p: [number, number]) => {
      const v = V(p[0], 0, p[1]).sub(lead.pos).setY(0);
      return v.length() > 9 && (enc.kind === "warden" || enc.kind === "imitator" || v.normalize().dot(forward) < 0.3 || !w.sees(lead.pos.clone().setY(1.6), V(p[0], 1.4, p[1])));
    };
    // the chase only ever starts behind her: wait until she is far enough from where it comes out
    const at = enc.zone === "escape" ? (ok(enc.at) ? enc.at : undefined) : [enc.at, ...route].find(ok);
    if (!at) return;
    this.current = enc;
    enemy(enc.kind).spawn(at, route);
  }
}
