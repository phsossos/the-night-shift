import * as THREE from "three";
import type { Game } from "../game/Game";
import { Timeline } from "../game/Timeline";
import { fallSequence } from "./Cinematics";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Decides when a scare may happen: one at a time, each only once, with breathing room between. */
export class HorrorDirector {
  private game: Game;
  running: Timeline | null = null;
  private cooldown = 0;
  private huntT = 0;
  chaseActive = false;
  private calmT = 0;
  /** seconds remaining of a forced blackout */
  blackout = 0;
  redAlert = 0;

  constructor(game: Game) {
    this.game = game;
  }

  reset() {
    this.running = null;
    this.cooldown = 3;
    this.chaseActive = false;
    this.blackout = 0;
    this.redAlert = 0;
    this.huntT = 0;
    this.game.ai.despawn();
  }

  private get f() {
    return this.game.data.flags;
  }

  private play(t: Timeline) {
    this.running = t;
  }
  private mark(flag: string) {
    this.game.setFlag(flag);
  }

  update(dt: number) {
    const g = this.game, f = this.f, p = g.player.pos, zone = g.data.zone;
    this.blackout = Math.max(0, this.blackout - dt);
    this.redAlert = Math.max(0, this.redAlert - dt);
    this.cooldown -= dt;
    this.triggers(dt);
    if (this.running) {
      this.running.update(dt);
      if (this.running?.done) {
        this.running = null;
        this.cooldown = 7;
      }
      return;
    }
    this.hunts(dt);
    if (g.mode !== "PLAYING") return;

    // zone progress flags come from actually standing in the room
    if (zone === "surface") {
      if (p.z < 9.3 && p.z > -4 && !f.at_lobby) this.mark("at_lobby");
      if (p.z < -4.6 && !f.at_ward) this.mark("at_ward");
      if (p.x < -3.6 && p.z < -28 && !f.at_westcorr) this.mark("at_westcorr");
      (this as any).slip = f.tile_lifted ? ((this as any).slip || 0) + dt : 0;
      // In co-op the floor collapse affects the whole room, not only players standing by the tile.
      // Keep the proximity trigger for single-player so its original pacing is unchanged.
      const atCollapse = Math.hypot(p.x + 20, p.z + 30) < 1.9;
      if ((this as any).slip > 3 && !f.fell && (g.mp.active || atCollapse)) {
        g.cinematic(fallSequence(g));
        return;
      }
    } else if (zone === "basement") {
      if (p.x > 106 && p.x < 118 && p.z > -4 && !f.at_lab) this.mark("at_lab");
      if (p.x > 88 && p.x < 96 && p.z > -4 && !f.at_security) this.mark("at_security");
      if (p.x > 138.5 && !f.at_reactor) this.mark("at_reactor");
    }
    // Keep story progress/collapse logic above, but skip all regular entity encounters in test mode.
    if (g.entitySpawningDisabled) return;
    if (this.cooldown > 0) return;

    if (zone === "surface") {
      if (!f.sc_hand && f.room_104 && p.x > 2 && p.z < -12 && p.z > -20) this.handprint();
    } else if (zone === "basement") {
      if (!f.first_reveal && f.body_checked && !this.chaseActive) this.reveal();
      else if (!f.sc_close && !f.sc_chase && f.console_booted && p.z < -8 && p.x > 120) this.closeEncounter();
      else if (!f.sc_chase && f.got_senior_card) this.startChase();
    } else if (!f.sc_sewer && p.z < -27 && p.x < 188) this.sewerScare();
  }

  private triggers(dt: number) {
    // events that must react immediately, regardless of the cooldown
    const g = this.game;
    if (this.chaseActive && !this.running) {
      const calm = !g.ai.chasing;
      this.calmT = calm ? this.calmT + dt : 0;
      this.redAlert = 1;
      if (this.calmT > 6 || (g.ai.state === "PATROL" && calm)) {
        this.chaseActive = false;
        this.redAlert = 0;
        g.ui.toast("The alarm dies. For now, you have lost it.");
        g.requestSave("after_chase");
      }
    }
  }

  /** Keeps the entity in play once the story has released it. */
  private hunts(dt: number) {
    const g = this.game, f = this.f, p = g.player.pos;
    if (g.entitySpawningDisabled || g.ai.state !== "DORMANT") return;
    this.huntT += dt;
    if (g.data.zone === "basement" && f.route_released && this.huntT > 4 && g.mode === "PLAYING") {
      const route: [number, number][] = [[84, -6], [100, -6], [114, -6], [127, -6], [116, -12], [106, -11], [96, -11], [86, -11], [109, 0], [124, 0]];
      // never appear near the player: pick the farthest open patrol point
      const open = route.filter(([, z]) => z === -6 || f.door_genroom || z > -8);
      const [x, z] = open.reduce((a, b) => (Math.hypot(b[0] - p.x, b[1] - p.z) > Math.hypot(a[0] - p.x, a[1] - p.z) ? b : a));
      if (Math.hypot(x - p.x, z - p.z) > 16) g.spawnEntity(x, z, [[84, -6], [99, -6], [114, -6], [127, -6], [109, -2], [86, -11], [124, -1], [96, -11], [134, -6]]);
    }
    if (g.data.zone === "sewer" && p.x > 190 && p.z < -36 && g.mode === "PLAYING") {
      g.spawnEntity(178, -20, [[185, -24], [185, -40], [196, -40], [208, -40]]);
      g.ai.hear(v(p.x, 0, p.z), 60);
      g.audio.growl(v(185, 1.5, -26), 1.3);
      g.audio.splash(v(185, 0.2, -30));
      g.ui.subtitle("Something heavy is moving through the water behind you. Keep going. If you have to stop, find somewhere to hide.", 4);
    }
  }

  private shadow() {
    const g = this.game;
    let seen = 0, gone = -1;
    const t = new Timeline(40);
    g.ai.script(-22.8, -30, Math.PI / 2);
    g.audio.clicks(v(-22, 1.8, -30));
    t.frame = (time, dt) => {
      if (gone < 0) {
        const lit = g.flashlight.on && g.lookingAt(v(-22.8, 1.6, -30), 0.975);
        seen += lit ? dt : 0;
        if (seen > 0.45 || g.player.pos.x < -13.5 || time > 25) {
          gone = time;
          g.ai.despawn();
          this.blackout = 0.35;
          g.audio.metal(v(-22, 1, -30), 0.3);
          this.mark("sc_shadow");
        }
      } else if (time > gone + 2.8) {
        // footsteps approaching from behind
        const back = g.forward().negate();
        for (let i = 0; i < 6; i++) setTimeout(() => g.audio.monsterStep(g.player.pos.clone().addScaledVector(back, 6 - i * 0.7).setY(0.2), false), i * 420);
        g.ui.subtitle("Footsteps… right behind me.", 3);
        t.finish();
      }
    };
    this.play(t);
  }

  private patient() {
    const g = this.game;
    this.mark("sc_patient");
    let seen = 0;
    const t = new Timeline(9, () => g.ai.despawn());
    // a silhouette just behind the window of room 102 (never inside the room)
    g.ai.script(1.15, -9.7, Math.PI / 2);
    g.audio.cloth();
    t.at(0.8, () => g.audio.scrape(v(2, 1.5, -9.6)));
    t.frame = (_time, dt) => {
      if (g.lookingAt(v(2, 1.7, -9.6), 0.86)) seen += dt;
      if (seen > 0.55) {
        g.audio.stinger();
        g.player.shake = 0.35;
        this.blackout = 0.25;
        t.finish();
      }
    };
    this.play(t);
  }

  private handprint() {
    const g = this.game;
    const t = new Timeline(3);
    t.at(1.1, () => {
      this.mark("sc_hand");
      g.audio.bang(v(2, 1.6, -17.8), 1);
      g.audio.stinger();
      g.player.shake = 0.8;
      g.ui.subtitle("Something just hit the other side of the glass.", 3);
    });
    t.at(2.2, () => g.audio.monsterStep(v(0, 0.2, -22), true));
    this.play(t);
  }

  private reveal() {
    const g = this.game;
    let seen = 0, out = -1;
    const at = v(97.5, 0, -6);
    const t = new Timeline(30);
    t.at(1.4, () => {
      g.audio.metal(v(90, 1, -6), 1);
      g.ui.subtitle("A metal object just hit the floor. Right behind me.", 3);
      g.ai.script(at.x, at.z, -Math.PI / 2);
    });
    t.frame = (time, dt) => {
      if (time < 1.4) return;
      if (out < 0) {
        if (g.lookingAt(v(at.x, 1.8, at.z), 0.93)) {
          if (seen === 0) g.audio.stinger();
          seen += dt;
        }
        if (seen > 3 || time > 16 || g.player.pos.distanceTo(at) < 7) {
          out = time;
          this.blackout = 2;
          g.audio.bang(at, 0.8);
        }
      } else if (time > out + 0.3 && g.ai.state === "SCRIPTED") g.ai.despawn();
      if (out >= 0 && time > out + 2.2) {
        this.mark("first_reveal");
        g.ui.subtitle("It's gone. It was waiting for me to look away.", 4);
        g.requestSave("reveal");
        t.finish();
      }
    };
    this.play(t);
  }

  private closeEncounter() {
    const g = this.game;
    this.mark("sc_close");
    const t = new Timeline(9, () => g.ai.despawn());
    const from = v(130 - 0.8, 0, -6), to = v(126.3, 0, -7.45);
    g.ai.script(from.x, from.z, -Math.PI / 2);
    t.at(0.2, () => g.ui.subtitle("A shadow passes the observation window…", 3));
    t.at(3.6, () => g.audio.scrape(v(126.3, 1.6, -8)));
    t.at(6.2, () => {
      g.audio.bang(v(126.3, 1.6, -8), 1.1);
      g.audio.shriek(v(126.3, 2, -8));
      g.player.shake = 1;
    });
    t.at(6.6, () => (this.blackout = 0.7));
    t.at(6.8, () => g.ai.despawn());
    t.frame = (time) => {
      if (g.ai.state !== "SCRIPTED") return;
      const k = Math.min(1, time / 3.2);
      g.ai.pos.lerpVectors(from, to, k);
      g.ai.speed = k < 1 ? 1.2 : 0;
      g.ai.facing = k < 1 ? Math.atan2(to.x - from.x, to.z - from.z) : Math.atan2(g.player.pos.x - to.x, g.player.pos.z - to.z);
    };
    this.play(t);
  }

  private startChase() {
    const g = this.game, f = this.f;
    if (g.entitySpawningDisabled) return;
    this.mark("sc_chase");
    this.chaseActive = true;
    this.calmT = 0;
    g.audio.alarm();
    g.ui.subtitle("CONTAINMENT ALERT. It heard you. Run, break its line of sight, and hide!", 5);
    const far = g.player.pos.x > 105 ? 84 : 128;
    g.spawnEntity(far, -6, [[84, -6], [99, -6], [114, -6], [127, -6], [86, -11], [124, -1]]);
    g.ai.facing = far < 100 ? Math.PI / 2 : -Math.PI / 2;
    g.ai.aggression = 1.1;
    g.ai.chase(g.player.pos);
    if (f.door_control) g.world.doors.control.open(true);
  }

  private sewerScare() {
    const g = this.game;
    this.mark("sc_sewer");
    const t = new Timeline(8, () => g.ai.despawn());
    g.audio.splash(v(185, 0.2, -24));
    g.ui.subtitle("Something is splashing behind me.", 3);
    g.ai.script(181, -20.3, Math.PI / 2);
    t.frame = (time, dt) => {
      if (g.ai.state !== "SCRIPTED") return;
      if (time < 2.2) {
        g.ai.pos.x += dt * 1.8;
        g.ai.speed = 1.8;
      } else {
        g.ai.speed = 0;
        g.ai.facing = Math.atan2(g.player.pos.x - g.ai.pos.x, g.player.pos.z - g.ai.pos.z);
      }
    };
    t.at(3, () => g.audio.clicks(v(185, 1.8, -21)));
    t.at(6.5, () => {
      this.blackout = 0.4;
      g.audio.splash(v(180, 0.2, -20));
      g.ai.despawn();
    });
    this.play(t);
  }
}
