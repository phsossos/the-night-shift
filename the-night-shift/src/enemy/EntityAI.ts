import * as THREE from "three";
import type { Collider } from "../world/Builder";
import type { Door } from "../interactions/Door";
import type { Locker } from "../world/World";
import { resolveCircle } from "../player/PlayerController";
import { EntityModel } from "./EntityModel";
import { NavGrid } from "./Navigation";
import { lineOfSight, Senses, vision } from "./Perception";
import type { EntitySnapshot } from "../net/protocol";

export type AIState = "IDLE" | "PATROL" | "INVESTIGATE" | "SEARCH" | "CHASE" | "ATTACK" | "RETURN" | "SCRIPTED" | "DORMANT";

export class EntityAI {
  model = new EntityModel();
  state: AIState = "DORMANT";
  pos = new THREE.Vector3();
  facing = 0;
  private path: THREE.Vector3[] = [];
  private repathT = 0;
  private timer = 0;
  private detect = 0;
  /** how long light has been visible through locker slats right in front of it */
  leak = 0;
  private lostT = 0;
  private searchLeft = 0;
  private stuckT = 0;
  private stuckPos = new THREE.Vector3();
  private doorT = 0;
  private stagger = 0;
  lastSeen = new THREE.Vector3();
  private patrol: THREE.Vector3[] = [];
  private patrolI = 0;
  /** locker the entity watched the player climb into */
  private sawHide: Locker | null = null;
  nav!: NavGrid;
  cols: Collider[] = [];
  doors: Door[] = [];
  aggression = 1;
  seesPlayer = false;
  speed = 0;
  /** Only the elected room authority may mutate the simulation. */
  authority = true;
  targetId = "";
  private remoteTarget = new THREE.Vector3();
  private remoteFacing = 0;
  private remoteHasSnapshot = false;
  private remoteMode: "idle" | "walk" | "investigate" | "search" | "run" | "attack" | "stare" = "idle";
  onCatch: (targetId: string) => void = () => {};
  onSpot: (targetId: string) => void = () => {};

  get active() {
    return this.state !== "DORMANT" && this.state !== "SCRIPTED";
  }
  get chasing() {
    return this.state === "CHASE" || this.state === "ATTACK";
  }

  spawn(x: number, z: number, patrol: [number, number][], nav: NavGrid, cols: Collider[], doors: Door[]) {
    if (!this.authority) return;
    this.pos.set(x, 0, z);
    this.targetId = "";
    this.nav = nav;
    this.cols = cols;
    this.doors = doors;
    this.patrol = patrol.map(([a, b]) => new THREE.Vector3(a, 0, b));
    this.patrolI = 0;
    this.state = "PATROL";
    this.path = [];
    this.detect = 0;
    this.sawHide = null;
    this.stagger = 0;
    this.model.root.visible = true;
    this.sync();
  }

  /** co-op: after putting somebody down it walks away instead of standing over the body */
  disengage() {
    if (!this.active) return;
    this.detect = 0;
    this.sawHide = null;
    this.path = [];
    this.set("RETURN");
  }

  /** co-op: a torch held in its face while somebody is being revived */
  stun(sec: number) {
    if (this.chasing) this.stagger = Math.max(this.stagger, sec);
  }

  despawn() {
    if (!this.authority) return;
    this.state = "DORMANT";
    this.targetId = "";
    this.model.root.visible = false;
    this.seesPlayer = false;
    this.detect = 0;
    this.sawHide = null;
  }

  /** Scripted events take over the body (jumpscares, cutscenes). */
  script(x: number, z: number, facing: number) {
    if (!this.authority) return;
    this.state = "SCRIPTED";
    this.pos.set(x, 0, z);
    this.facing = facing;
    this.speed = 0;
    this.model.root.visible = true;
    this.sync();
  }

  private sync() {
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.y = this.facing;
  }

  private goTo(t: THREE.Vector3) {
    const p = this.nav.path(this.pos, t);
    this.path = p ?? [];
    return !!p;
  }

  private set(s: AIState) {
    this.state = s;
    this.path = [];
    this.repathT = 0;
    this.timer = 0;
  }

  chase(from: THREE.Vector3, playerId = this.targetId) {
    if (!this.authority) return;
    if (playerId) this.targetId = playerId;
    this.lastSeen.copy(from);
    this.lostT = 0;
    if (!this.chasing) {
      this.set("CHASE");
      this.stagger = 1.3; // a shriek before it moves: the player's window to react
      this.onSpot(this.targetId);
    }
  }

  hear(at: THREE.Vector3, radius: number) {
    if (!this.authority || !this.active) return;
    const d = Math.hypot(at.x - this.pos.x, at.z - this.pos.z);
    const muffled = lineOfSight(new THREE.Vector3(this.pos.x, 1.8, this.pos.z), new THREE.Vector3(at.x, 1.2, at.z), this.cols) ? 1 : 0.65;
    if (d > radius * muffled * this.aggression) return;
    if (this.chasing) return;
    this.lastSeen.copy(at);
    if (this.state !== "INVESTIGATE") this.set("INVESTIGATE");
    this.repathT = 0;
    this.path = [];
  }

  playerHid(l: Locker) {
    if (!this.authority) return;
    if (this.chasing && this.seesPlayer) this.sawHide = l;
    else if (this.chasing) {
      this.lastSeen.copy(l.outside);
      this.set("SEARCH");
      this.searchLeft = 4;
    }
    this.detect = 0;
  }

  /** Remote locker event: the owner client does not have the other player's Locker instance. */
  playerHidAt(outside: THREE.Vector3, playerId: string) {
    if (!this.authority || !this.chasing || this.targetId !== playerId) return;
    this.lastSeen.copy(outside);
    this.set("SEARCH");
    this.searchLeft = 4;
    this.detect = 0;
  }

  private follow(dt: number, speed: number) {
    if (!this.path.length) return true;
    const t = this.path[0];
    const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.16) {
      this.path.shift();
      return !this.path.length;
    }
    // doors: it has to open them, which takes time and makes noise
    for (const door of this.doors) {
      if (door.state !== "closed") continue;
      if (Math.hypot(door.pos.x - this.pos.x, door.pos.z - this.pos.z) < 1.15 && Math.hypot(door.pos.x - t.x, door.pos.z - t.z) < d + 0.4) {
        this.doorT += dt;
        this.speed = 0;
        if (this.doorT > (this.chasing ? 1.5 : 1)) {
          door.open(true);
          this.doorT = -0.7;
        }
        return false;
      }
    }
    if (this.doorT < 0) {
      this.doorT = Math.min(0, this.doorT + dt);
      this.speed = 0;
      return false;
    }
    const want = Math.atan2(dx, dz);
    const diff = Math.atan2(Math.sin(want - this.facing), Math.cos(want - this.facing));
    this.facing += diff * Math.min(1, dt * 7);
    const v = speed * (Math.abs(diff) > 1.2 ? 0.35 : 1);
    const step = Math.min(d, v * dt);
    this.pos.x += (dx / d) * step;
    this.pos.z += (dz / d) * step;
    // never through walls or closed doors
    resolveCircle(this.pos, 0.25, this.cols, 0.55, true);
    this.speed = v;
    return false;
  }

  update(dt: number, t: number, senses: Senses | Senses[], camPos: THREE.Vector3) {
    if (!this.authority || this.state === "DORMANT") return;
    if (this.state === "SCRIPTED") {
      this.sync();
      this.model.animate(dt, t, this.speed, this.speed > 2.4 ? "run" : this.speed > 0.1 ? "walk" : "stare", camPos);
      return;
    }
    const targets = Array.isArray(senses) ? senses : [senses];
    if (!targets.length) return;
    const eye = new THREE.Vector3(this.pos.x, 2.15, this.pos.z);
    const scored = targets.map((sense) => ({
      sense,
      see: vision(eye, this.facing, sense, this.cols, this.state !== "PATROL"),
      distance: Math.hypot(sense.playerPos.x - this.pos.x, sense.playerPos.z - this.pos.z),
    }));
    const visible = scored.filter((entry) => entry.see > 0).sort((a, b) => b.see - a.see || a.distance - b.distance);
    const current = scored.find((entry) => entry.sense.playerId === this.targetId);
    const chosen = visible[0] ?? current ?? scored.filter((entry) => !entry.sense.hidden).sort((a, b) => a.distance - b.distance)[0] ?? scored[0];
    const s = chosen.sense;
    const see = chosen.see;
    if (s.playerId) this.targetId = s.playerId;
    this.seesPlayer = see > 0;
    const dist = chosen.distance;
    this.detect = see > 0 ? this.detect + see * dt * 1.7 * this.aggression : Math.max(0, this.detect - dt * 0.6);
    this.detect = Math.min(1.2, this.detect);
    if (this.detect >= 1 && see > 0) this.chase(s.playerPos, s.playerId);
    else if (see > 0 && this.detect > 0.4 && !this.chasing && this.state !== "INVESTIGATE") {
      this.lastSeen.copy(s.playerPos);
      this.set("INVESTIGATE");
    }
    // a light leaking from inside a locker right next to it
    const leaking = s.hidden && s.flashlight && dist < 1.8 && !this.sawHide && this.state === "SEARCH";
    this.leak = leaking ? this.leak + dt : 0;
    if (this.leak > 2.5) this.sawHide = this.pendingLocker;

    this.speed = 0;
    this.timer += dt;
    this.repathT -= dt;
    let anim: "idle" | "walk" | "investigate" | "search" | "run" | "attack" = "idle";

    if (this.sawHide) {
      anim = "run";
      if (this.repathT < 0) { this.goTo(this.sawHide.outside); this.repathT = 1; }
      if (this.follow(dt, 2.6) || Math.hypot(this.sawHide.outside.x - this.pos.x, this.sawHide.outside.z - this.pos.z) < 0.5) {
        this.facing = Math.atan2(this.sawHide.inside.x - this.pos.x, this.sawHide.inside.z - this.pos.z);
        this.sawHide = null;
        this.set("ATTACK");
        this.onCatch(this.targetId);
      }
    } else if (this.state === "CHASE") {
      anim = "run";
      if (see > 0) {
        this.lastSeen.copy(s.playerPos);
        this.lostT = 0;
      } else this.lostT += dt;
      // brief momentum after losing sight, then only the last known position
      if (this.lostT > 0 && this.lostT < 0.35 && !s.hidden) this.lastSeen.copy(s.playerPos);
      if (this.stagger > 0) {
        this.stagger -= dt;
        anim = "attack";
        this.facing = Math.atan2(this.lastSeen.x - this.pos.x, this.lastSeen.z - this.pos.z);
      } else {
        if (this.repathT < 0) { this.goTo(this.lastSeen); this.repathT = 0.3; }
        const arrived = this.follow(dt, 3.4 * Math.min(1.08, this.aggression));
        if (arrived && this.lostT > 1) {
          this.set("SEARCH");
          this.searchLeft = 5;
        }
        if (dist < 1.15 && !s.hidden && (see > 0 || lineOfSight(eye, new THREE.Vector3(s.playerPos.x, 1, s.playerPos.z), this.cols))) {
          this.set("ATTACK");
          this.onCatch(this.targetId);
        }
      }
    } else if (this.state === "ATTACK") {
      anim = "attack";
      this.facing = Math.atan2(s.playerPos.x - this.pos.x, s.playerPos.z - this.pos.z);
    } else if (this.state === "INVESTIGATE") {
      anim = "walk";
      if (this.repathT < 0 && !this.path.length) {
        if (!this.goTo(this.lastSeen)) this.goTo(this.nav.randomNear(this.lastSeen, 3));
        this.repathT = 1.5;
      }
      if (this.follow(dt, 1.75)) {
        anim = "investigate";
        if (this.timer > 1 && this.repathT < -2.5) { this.set("SEARCH"); this.searchLeft = 3; }
      }
    } else if (this.state === "SEARCH") {
      anim = "walk";
      if (this.timer > 32) this.set("RETURN");
      else if (!this.path.length) {
        anim = "search";
        if (this.repathT < -2.2) {
          if (this.searchLeft-- <= 0) this.set("RETURN");
          else {
            // sometimes it goes to stand outside a nearby locker and listen (it cannot see inside)
            const l = this.pendingLocker;
            const check = l && this.searchLeft === 2 && l.outside.distanceTo(this.lastSeen) < 8;
            this.goTo(check ? l.outside : this.nav.randomNear(this.lastSeen, 5));
            this.repathT = 0;
          }
        }
      } else {
        this.follow(dt, 1.5);
        this.repathT = 0;
      }
    } else if (this.state === "RETURN" || this.state === "PATROL") {
      anim = "walk";
      if (!this.path.length) {
        if (!this.goTo(this.patrol[this.patrolI])) this.patrolI = (this.patrolI + 1) % this.patrol.length;
      }
      if (this.follow(dt, 1.15 * this.aggression)) {
        this.patrolI = (this.patrolI + 1 + (Math.random() < 0.25 ? 1 : 0)) % this.patrol.length;
        this.state = "IDLE";
        this.timer = 0;
      }
    } else if (this.state === "IDLE") {
      if (this.timer > 3) this.set("PATROL");
    }

    // unstick: if it wants to move but does not, pick a new route
    if (this.path.length && this.doorT === 0) {
      this.stuckT += dt;
      if (this.stuckT > 1.5) {
        if (this.stuckPos.distanceTo(this.pos) < 0.2) {
          this.path = [];
          this.patrolI = (this.patrolI + 1) % this.patrol.length;
          this.goTo(this.nav.randomNear(this.pos, 2));
        }
        this.stuckT = 0;
        this.stuckPos.copy(this.pos);
      }
    }
    if (this.doorT > 0 && !this.path.length) this.doorT = 0;

    this.sync();
    const look = this.seesPlayer || this.state === "ATTACK" || this.detect > 0.2 ? camPos : this.state === "INVESTIGATE" ? this.lastSeen.clone().setY(1) : undefined;
    this.model.animate(dt, t, this.speed, this.speed < 0.1 && anim === "walk" ? "idle" : anim, look);
  }

  /** Rebuild local navigation references after an authority hand-off. */
  prepareAuthority(nav: NavGrid, cols: Collider[], doors: Door[], patrol: [number, number][]) {
    this.nav = nav;
    this.cols = cols;
    this.doors = doors;
    this.patrol = patrol.map(([x, z]) => new THREE.Vector3(x, 0, z));
    if (this.patrol.length === 0) this.patrol = [this.pos.clone()];
    this.patrolI = Math.min(this.patrolI, this.patrol.length - 1);
    this.path = [];
    this.repathT = 0;
    this.stuckT = 0;
    this.stuckPos.copy(this.pos);
  }

  /** Render an authoritative snapshot without running a second local AI simulation. */
  applySnapshot(snapshot: EntitySnapshot, _dt: number, _t: number, _camPos: THREE.Vector3) {
    const next = new THREE.Vector3(snapshot.x, 0, snapshot.z);
    if (!this.remoteHasSnapshot || this.state === "DORMANT" || this.state === "SCRIPTED" || this.state !== snapshot.state || this.pos.distanceTo(next) > 6) {
      this.pos.copy(next);
      this.facing = snapshot.facing;
    }
    this.remoteTarget.copy(next);
    this.remoteFacing = snapshot.facing;
    this.remoteHasSnapshot = true;
    this.state = snapshot.state;
    this.speed = snapshot.speed;
    this.targetId = snapshot.targetId;
    this.seesPlayer = snapshot.seesPlayer;
    this.lastSeen.set(snapshot.lastSeenX, 0, snapshot.lastSeenZ);
    this.model.root.visible = snapshot.state !== "DORMANT";
    this.sync();
    if (snapshot.state === "SCRIPTED") this.remoteMode = "stare";
    else if (snapshot.state === "CHASE") this.remoteMode = snapshot.speed > 0.1 ? "run" : "attack";
    else if (snapshot.state === "ATTACK") this.remoteMode = "attack";
    else if (snapshot.state === "INVESTIGATE") this.remoteMode = snapshot.speed > 0.1 ? "walk" : "investigate";
    else if (snapshot.state === "SEARCH") this.remoteMode = snapshot.speed > 0.1 ? "walk" : "search";
    else this.remoteMode = snapshot.speed > 0.1 ? "walk" : "idle";
  }

  /** Smoothly follow the room-authority snapshots between network packets. */
  updateRemote(dt: number, t: number, camPos: THREE.Vector3) {
    if (this.authority || !this.remoteHasSnapshot) return;
    const k = 1 - Math.exp(-dt * 18);
    this.pos.lerp(this.remoteTarget, k);
    const diff = Math.atan2(Math.sin(this.remoteFacing - this.facing), Math.cos(this.remoteFacing - this.facing));
    this.facing += diff * k;
    this.sync();
    this.model.animate(dt, t, this.speed, this.remoteMode, camPos);
  }

  pendingLocker: Locker | null = null;
}
