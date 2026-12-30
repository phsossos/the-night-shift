import * as THREE from "three";
import { NavGrid } from "../enemy/Navigation";
import { lineOfSight } from "../enemy/Perception";
import { resolveCircle } from "../player/PlayerController";
import type { Level } from "./kit";

export type KState = "IDLE" | "PATROL" | "INVESTIGATE" | "SEARCH" | "CHASE" | "ATTACK" | "DOOR" | "STUNNED" | "RETURN" | "SCRIPTED";

export interface Prey {
  pos: THREE.Vector3;
  eye: number;
  crouching: boolean;
  flashlight: boolean;
  hidden: boolean;
}
export interface KillerHooks {
  doorState(id: string): string;
  /** he forces the door open; braced doors lose their furniture */
  breach(id: string): void;
  doorBang(id: string): void;
  spotted(): void;
  lost(): void;
  windup(): void;
  strike(): void;
  footstep(run: boolean): void;
}

export class Killer {
  pos = new THREE.Vector3();
  yaw = 0;
  state: KState = "IDLE";
  speed = 0;
  aggressive = false;
  private path: THREE.Vector3[] = [];
  private repathT = 0;
  private timer = 0;
  private attackT = 0;
  private cooldown = 0;
  private awareness = 0;
  private unseen = 0;
  private lastSeen = new THREE.Vector3();
  private patrolI = 0;
  private doorId = "";
  private stuckT = 0;
  private stuckAt = new THREE.Vector3();
  private stepD = 0;
  /** he watched her climb into the wardrobe */
  sawHide = false;
  private level: Level | null = null;
  private nav: NavGrid | null = null;
  private hooks: KillerHooks;

  constructor(hooks: KillerHooks) {
    this.hooks = hooks;
  }

  get active() {
    return !!this.level;
  }
  get zone() {
    return this.level?.id ?? null;
  }

  spawn(level: Level, nav: NavGrid, x: number, z: number, state: KState = "PATROL") {
    this.level = level;
    this.nav = nav;
    this.pos.set(x, 0, z);
    this.state = state;
    this.path = [];
    this.awareness = this.unseen = this.timer = 0;
    this.sawHide = false;
    this.cooldown = 1;
  }
  despawn() {
    this.level = null;
    this.state = "IDLE";
    this.path = [];
  }

  /** true when the head has an unobstructed line to the player */
  canSee(p: Prey) {
    if (!this.level || p.hidden) return false;
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    const range = (p.flashlight ? 15 : 9) * (p.crouching ? 0.6 : 1) * (this.aggressive ? 1.15 : 1);
    if (d > range) return false;
    const facing = (-Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz) / (d || 1);
    if (d > 1.6 && facing < (this.state === "CHASE" ? -0.2 : 0.42)) return false;
    const cols = this.level.colliders.filter((c) => c.door !== "leaf" && !c.clear);
    return lineOfSight(new THREE.Vector3(this.pos.x, 1.8, this.pos.z), new THREE.Vector3(p.pos.x, p.eye, p.pos.z), cols);
  }

  hear(pos: THREE.Vector3, radius: number) {
    if (!this.level || this.state === "CHASE" || this.state === "ATTACK" || this.state === "STUNNED" || this.state === "SCRIPTED" || this.state === "DOOR") return;
    if (this.pos.distanceTo(pos) > radius * (this.aggressive ? 1.3 : 1)) return;
    this.lastSeen.copy(pos).setY(0);
    this.state = "INVESTIGATE";
    this.timer = 0;
    this.path = [];
  }

  stun(sec: number, from: THREE.Vector3) {
    this.state = "STUNNED";
    this.timer = sec;
    this.path = [];
    this.attackT = 0;
    const away = this.pos.clone().sub(from).setY(0).normalize().multiplyScalar(0.7);
    this.pos.add(away);
    if (this.level) resolveCircle(this.pos, 0.3, this.level.colliders);
    this.lastSeen.copy(from).setY(0);
  }

  private face(to: THREE.Vector3, dt: number, rate = 6) {
    const want = Math.atan2(-(to.x - this.pos.x), -(to.z - this.pos.z));
    const d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
    this.yaw += THREE.MathUtils.clamp(d, -rate * dt, rate * dt);
  }

  /** walk toward a goal through the nav grid; returns true on arrival */
  private go(goal: THREE.Vector3, v: number, dt: number) {
    if (!this.level || !this.nav) return true;
    if (this.pos.distanceTo(goal) < 0.45) return true;
    this.repathT -= dt;
    if (!this.path.length || this.repathT <= 0) {
      this.nav.doorState = (id) => (this.hooks.doorState(id) === "locked" ? "locked" : this.hooks.doorState(id) === "closed" ? "closed" : "open");
      this.path = this.nav.path(this.pos, goal) ?? [];
      this.repathT = this.state === "CHASE" ? 0.35 : 1.5;
      if (!this.path.length) return true;
    }
    const next = this.path[0];
    // a shut door on the way has to be dealt with first
    for (const door of Object.values(this.level.doors)) {
      const s = this.hooks.doorState(door.id);
      if (s !== "closed") continue;
      if (door.pos.distanceTo(this.pos.clone().setY(1.1)) < 1.05) {
        const ahead = next.clone().sub(this.pos), to = door.pos.clone().sub(this.pos).setY(0);
        if (ahead.dot(to) > 0) {
          this.doorId = door.id;
          this.state = "DOOR";
          this.timer = door.brace && door.brace.k > 0.5 ? (this.aggressive ? 7 : 10) : 1.2;
          return false;
        }
      }
    }
    const dx = next.x - this.pos.x, dz = next.z - this.pos.z, d = Math.hypot(dx, dz);
    const step = Math.min(d, v * dt);
    if (d > 1e-3) {
      this.pos.x += (dx / d) * step;
      this.pos.z += (dz / d) * step;
      resolveCircle(this.pos, 0.26, this.level.colliders.filter((c) => !c.door));
      this.face(next, dt, 9);
    }
    if (d < 0.22) this.path.shift();
    return false;
  }

  private nextPatrol() {
    if (!this.level) return;
    this.patrolI = (this.patrolI + 1 + (Math.random() < 0.3 ? 1 : 0)) % Math.max(1, this.level.patrol.length);
    this.path = [];
  }

  update(dt: number, prey: Prey) {
    if (!this.level || this.state === "SCRIPTED") {
      this.speed = 0;
      return;
    }
    const before = this.pos.clone();
    this.cooldown = Math.max(0, this.cooldown - dt);
    const visible = this.state !== "STUNNED" && this.canSee(prey);
    const dist = Math.hypot(prey.pos.x - this.pos.x, prey.pos.z - this.pos.z);
    if (visible) {
      this.lastSeen.copy(prey.pos).setY(0);
      this.unseen = 0;
      // awareness builds with proximity so a distant glimpse gives time to react
      this.awareness = Math.min(1, this.awareness + dt * (dist < 3 ? 3 : dist < 8 ? 1.1 : 0.6));
      if (this.awareness >= 1 && !["CHASE", "ATTACK", "DOOR"].includes(this.state)) {
        this.state = "CHASE";
        this.path = [];
        this.hooks.spotted();
      }
    } else this.awareness = Math.max(0, this.awareness - dt * 0.35);
    const patrol = this.level.patrol;
    const fast = this.aggressive ? 3.55 : 3.15;

    switch (this.state) {
      case "IDLE":
        this.timer -= dt;
        if (this.timer <= 0) this.state = "PATROL";
        break;
      case "RETURN":
      case "PATROL": {
        if (!patrol.length) break;
        const p = patrol[this.patrolI % patrol.length];
        if (this.go(new THREE.Vector3(p[0], 0, p[1]), this.aggressive ? 1.6 : 1.15, dt)) {
          this.nextPatrol();
          if (this.state === "PATROL") { this.state = "IDLE"; this.timer = 1.4 + Math.random() * 2; }
          else this.state = "PATROL";
        }
        break;
      }
      case "INVESTIGATE":
        if (this.go(this.lastSeen, 1.9, dt)) { this.state = "SEARCH"; this.timer = 7; }
        break;
      case "SEARCH": {
        this.timer -= dt;
        if (!this.path.length && this.nav) {
          const t = this.nav.randomNear(this.lastSeen, 3.5);
          this.path = this.nav.path(this.pos, t) ?? [];
          this.repathT = 3;
        }
        if (this.path.length) this.go(this.path[this.path.length - 1], 1.5, dt);
        else this.yaw += dt * 1.4;
        if (this.timer <= 0) { this.state = "RETURN"; this.path = []; this.sawHide = false; this.hooks.lost(); }
        break;
      }
      case "CHASE": {
        if (!visible) this.unseen += dt;
        if (prey.hidden && this.sawHide) {
          if (dist < 1.4) this.beginAttack();
          else this.go(this.lastSeen, fast, dt);
        } else if (visible && dist < 1.45 && this.cooldown <= 0) this.beginAttack();
        else if (this.go(visible ? prey.pos.clone().setY(0) : this.lastSeen, dist < 1.45 ? 0 : fast, dt) || this.unseen > 3) {
          if (this.unseen > 1.5) { this.state = "SEARCH"; this.timer = this.aggressive ? 14 : 9; this.path = []; }
        }
        if (visible) this.face(prey.pos, dt, 8);
        break;
      }
      case "ATTACK": {
        // wind-up is the player's window to block or step back
        this.attackT += dt;
        if (this.attackT < 0.45) this.face(prey.pos, dt, 4);
        if (this.attackT >= 0.75) {
          const inFront = dist > 0 && (-Math.sin(this.yaw) * (prey.pos.x - this.pos.x) - Math.cos(this.yaw) * (prey.pos.z - this.pos.z)) / dist > 0.4;
          if (dist < 1.75 && inFront && (visible || (prey.hidden && this.sawHide))) this.hooks.strike();
          if (this.state === "ATTACK") { this.state = "CHASE"; this.cooldown = 1.6; }
        }
        break;
      }
      case "DOOR": {
        const door = this.level.doors[this.doorId];
        if (!door || this.hooks.doorState(this.doorId) !== "closed") { this.state = visible ? "CHASE" : "SEARCH"; this.timer = 6; break; }
        this.face(door.pos, dt);
        const beat = Math.floor(this.timer / 1.2);
        this.timer -= dt;
        if (Math.floor(this.timer / 1.2) !== beat && this.timer > 0) this.hooks.doorBang(this.doorId);
        if (this.timer <= 0) {
          this.hooks.breach(this.doorId);
          this.state = this.awareness > 0.3 || this.unseen < 3 ? "CHASE" : "SEARCH";
          this.timer = 8;
          this.path = [];
        }
        break;
      }
      case "STUNNED":
        this.timer -= dt;
        if (this.timer <= 0) { this.state = "CHASE"; this.unseen = 0; this.cooldown = 0.8; this.path = []; }
        break;
    }

    this.speed = before.distanceTo(this.pos) / Math.max(dt, 1e-4);
    this.stepD += before.distanceTo(this.pos);
    if (this.stepD > 0.85) { this.stepD = 0; this.hooks.footstep(this.speed > 2.4); }
    // never stay wedged in a doorway
    this.stuckT += dt;
    if (this.stuckT > 2.5) {
      if (this.path.length && this.stuckAt.distanceTo(this.pos) < 0.15 && this.state !== "DOOR") {
        this.path = [];
        this.nextPatrol();
        if (this.state === "INVESTIGATE") { this.state = "SEARCH"; this.timer = 5; }
      }
      this.stuckT = 0;
      this.stuckAt.copy(this.pos);
    }
  }

  private beginAttack() {
    this.state = "ATTACK";
    this.attackT = 0;
    this.hooks.windup();
  }
}
