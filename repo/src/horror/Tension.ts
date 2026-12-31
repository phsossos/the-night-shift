/**
 * The horror director: watches how she plays and asks for a sound or a flicker at the right moment.
 * It never spawns or moves monsters. Everything is rate limited, and it backs off after a real scare.
 */
export type Cue = "idle" | "light" | "dread";

export interface TensionSignals {
  moving: boolean;
  running: boolean;
  /** torch on somewhere dark */
  litInDark: boolean;
  /** 0 = nothing near, 1 = on top of her */
  danger: number;
  chased: boolean;
  /** safe rooms, menus, cutscene-heavy areas */
  quiet: boolean;
}

export const CUES: Record<Cue, { after: number; cooldown: number; max: number }> = {
  idle: { after: 35, cooldown: 75, max: 6 },
  light: { after: 80, cooldown: 140, max: 3 },
  dread: { after: 3, cooldown: 60, max: 8 },
};
/** minimum time between any two cues, and the breather after a big scare */
export const GAP = 22;
export const AFTERMATH = 45;

export class Tension {
  private t = 0;
  private held: Record<Cue, number> = { idle: 0, light: 0, dread: 0 };
  private ready: Record<Cue, number> = { idle: 0, light: 0, dread: 0 };
  private count: Record<Cue, number> = { idle: 0, light: 0, dread: 0 };
  private calmUntil = GAP;
  private run = 0;

  /** 0..1, how out of breath a long sprint has left her */
  get winded() {
    return Math.min(1, Math.max(0, (this.run - 4) / 4));
  }

  scare() {
    this.calmUntil = Math.max(this.calmUntil, this.t + AFTERMATH);
  }

  reset() {
    this.t = this.run = 0;
    this.calmUntil = GAP;
    for (const k of Object.keys(CUES) as Cue[]) this.held[k] = this.ready[k] = this.count[k] = 0;
  }

  /** returns at most one cue; `variant` rotates so the same sound is not played twice running */
  update(dt: number, s: TensionSignals): { cue: Cue; variant: number } | null {
    this.t += dt;
    this.run = s.running ? Math.min(8, this.run + dt) : Math.max(0, this.run - dt * 1.5);
    if (s.chased) {
      this.scare();
      return null;
    }
    this.held.idle = !s.moving && !s.quiet ? this.held.idle + dt : 0;
    this.held.light = s.litInDark && !s.quiet ? this.held.light + dt : Math.max(0, this.held.light - dt * 2);
    this.held.dread = s.danger > 0.15 && s.danger < 0.65 ? this.held.dread + dt : 0;
    if (s.quiet || this.t < this.calmUntil) return null;
    for (const cue of ["dread", "idle", "light"] as const) {
      const c = CUES[cue];
      if (this.held[cue] < c.after || this.t < this.ready[cue] || this.count[cue] >= c.max) continue;
      this.held[cue] = 0;
      this.ready[cue] = this.t + c.cooldown;
      this.calmUntil = this.t + GAP;
      return { cue, variant: this.count[cue]++ % 3 };
    }
    return null;
  }
}
